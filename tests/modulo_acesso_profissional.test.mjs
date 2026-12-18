import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const sqlPath = path.join(ROOT, "supabase", "migrations", "20261218000015_modulo_acesso_profissional.sql");
const edgePath = path.join(ROOT, "supabase", "functions", "nx-acesso-profissional", "index.ts");
const frontPath = path.join(ROOT, "src", "stu_acesso_prof.js");

const sql = fs.readFileSync(sqlPath, "utf8");
const edge = fs.readFileSync(edgePath, "utf8");
const front = fs.readFileSync(frontPath, "utf8");

test("1. Migração SQL contém todas as estruturas obrigatórias (Seções 7, 7.2 e 7.3)", () => {
  assert.match(sql, /alter type public\.perfil add value if not exists 'profissional'/i);
  assert.match(sql, /create type public\.evento_acesso as enum/i);
  assert.match(sql, /create table if not exists public\.acessos_resultado\b/i);
  assert.match(sql, /create table if not exists public\.acessos_resultado_log\b/i);
  assert.match(sql, /create table if not exists public\.resultados_profissional\b/i);
  assert.match(sql, /bloquear_alteracao_log/i);
  assert.match(sql, /before update or delete on public\.acessos_resultado_log/i);
  assert.match(sql, /revoke insert, update, delete on public\.acessos_resultado_log from anon, authenticated/i);
  assert.match(sql, /create or replace function public\.profissional_atual\(\)/i);
  assert.match(sql, /create or replace function public\.eh_rh_ou_consultor\(/i);
  assert.match(sql, /create or replace function public\.eh_gestor_de\(/i);
  assert.match(sql, /create or replace function public\.acesso_valido\(/i);
  assert.match(sql, /create or replace function public\.decidir_acesso\(/i);
  assert.match(sql, /create or replace function public\.validar_transicao_acesso\(\)/i);
  assert.match(sql, /force\s+row level security/i);
  assert.match(sql, /cron\.schedule\('expirar-acessos'/i);
});

test("2. Constraint de reprovação exige motivo padronizado e justificativa >= 30 caracteres", () => {
  assert.match(sql, /char_length\(trim\(coalesce\(justificativa_rejeicao,\s*''\)\)\)\s*>=\s*30/i);
  assert.match(sql, /char_length\(trim\(coalesce\(justificativa,''\)\)\)\s*>=\s*30/i);
  assert.match(edge, /justificativa\.trim\(\)\.length < 30/);
  assert.match(front, /len >= 30/);
});

test("3. Edge Function implementa E1 a E8, hash SHA-256, rate limit, idempotência e signOut global", () => {
  for (const fn of ["templateE1", "templateE3", "templateE4", "templateE5", "templateE6", "templateE7", "templateE8"]) {
    assert.ok(edge.includes(`function ${fn}`), `Faltando ${fn}`);
  }
  assert.match(edge, /SHA-256/);
  assert.match(edge, /Idempotency-Key/);
  assert.match(edge, /checkRateLimit/);
  assert.match(edge, /auth\.admin\.signOut\(.*global/);
  // E1 nunca executa aprovar/reprovar direto pelo e-mail
  assert.match(edge, /link_painel_aprovacoes/);
  assert.match(edge, /não executa aprovação\/reprovação diretamente pelo e-mail/i);
  // Máx. 3 reenvios automáticos para token expirado com período válido
  assert.match(edge, /reenvios_count \|\| 0\) >= 3/);
  // Expiração retorna mensagem exata exigida
  assert.match(edge, /Seu período de acesso expirou/);
});

test("4. Regra de anonimato mínimo (mínimo 3 respondentes por grupo — Seção 5.2)", () => {
  // Extrai e executa apAgruparPerspectivas isoladamente
  const m = front.match(/function apAgruparPerspectivas[\s\S]*?\n\}/);
  assert.ok(m, "Função apAgruparPerspectivas não encontrada");
  const fn = new Function(`${m[0]}; return apAgruparPerspectivas;`)();

  // Caso A: Pares=2 e Subordinados=2 -> nenhum isolado tem >= 3, mas juntos somam 4 -> agrupados em "Outros"
  const resA = fn([
    { tipo: "auto", label: "Auto", media: 4.0, n: 1 },
    { tipo: "gestor", label: "Gestor", media: 4.5, n: 1 },
    { tipo: "par", label: "Pares", media: 3.5, n: 2 },
    { tipo: "liderado", label: "Subordinados", media: 4.5, n: 2 }
  ], 3);
  assert.equal(resA.some(x => x.tipo === "par"), false, "Grupo com 2 respondentes não pode aparecer isolado");
  assert.equal(resA.some(x => x.tipo === "liderado"), false, "Grupo com 2 respondentes não pode aparecer isolado");
  const outros = resA.find(x => x.tipo === "outros");
  assert.ok(outros, "Grupos < 3 que somam >= 3 devem ser fundidos em Outros");
  assert.equal(outros.n, 4);
  assert.equal(outros.media, 4);

  // Caso B: Pares=2 sozinho (< 3) -> ocultado completamente
  const resB = fn([
    { tipo: "auto", label: "Auto", media: 4.0, n: 1 },
    { tipo: "par", label: "Pares", media: 3.5, n: 2 }
  ], 3);
  assert.equal(resB.length, 1);
  assert.equal(resB[0].tipo, "auto");

  // Caso C: Pares=3 -> aparece normalmente
  const resC = fn([
    { tipo: "auto", label: "Auto", media: 4.0, n: 1 },
    { tipo: "par", label: "Pares", media: 4.2, n: 3 }
  ], 3);
  assert.equal(resC.some(x => x.tipo === "par"), true);
});

test("5. Máquina de estados proibidos e 6 telas obrigatórias presentes no frontend", () => {
  // Verifica todas as 6 rotas das telas da Seção 8
  for (const r of ["aprovacoes", '"gestao-acessos"', '"primeiro-acesso"', '"prof-home"', '"prof-resultados"', '"acesso-bloqueado"']) {
    assert.ok(front.includes(r), `Rota ausente em stu_acesso_prof.js: ${r}`);
  }
  // Verifica que SQL bloqueia transições proibidas
  assert.match(sql, /Transição proibida:/);
  assert.match(sql, /Liberação exige aprovação do gestor registrada/);
  assert.match(sql, /Ativação exige estado anterior liberado/);
  assert.match(sql, /máximo de 1 prorrogação por ciclo/i);
});
