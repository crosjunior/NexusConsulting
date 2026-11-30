# Backup completo e clonagem do Supabase · projeto NexusConsulting

Projeto de origem: **NexusConsulting** (`imbpwknjiumqerppztia`, us-east-2, Postgres 17).
Ele hospeda o **NexusConsulting** e o **domeli** (tabelas `myhome_*`, schema `myhome_private`). O kit copia **o projeto inteiro**.

## O que é copiado

| Item | Como | Observação |
|---|---|---|
| Schema completo (tabelas, funções, triggers, RLS, views, tipos, schemas `public` e `myhome_private`) | `supabase db dump` | |
| Todos os dados (inclusive `auth.users` com senhas criptografadas, perfis, empresas, workspace, respostas, auditoria) | `supabase db dump --data-only` | Usuários entram no novo projeto com a mesma senha |
| Histórico de migrações (64) | schema `supabase_migrations` | |
| Agendamentos pg_cron (13) | `cron_jobs.sql` | URLs trocadas para o novo projeto |
| Segredos do Vault (`myhome_purge_token`, `myhome_data_key`) | `vault_secrets.tsv` | Recriados com a chave do novo projeto. **`myhome_data_key` é a chave dos dados criptografados do domeli: sem ela esses dados ficam ilegíveis.** |
| Edge Functions (12: `nx-email`, `nx-admin-users` e 10 `myhome-*`) | `supabase functions download/deploy` | Mesmo `verify_jwt` (desligado em todas) |
| Nomes dos secrets das Edge Functions | `edge_secrets.env.template` | **O Supabase nunca devolve os valores**: preencha à mão (ex.: `RESEND_API_KEY`) |
| Configuração do Auth (URLs, SMTP, templates, provedores) | API de gestão | Se a API recusar algum campo, ajuste no painel |
| Storage | buckets `evidencias`, `documentos`, `myhome-files` | Hoje há **0 arquivos**; os buckets vão nos dados |

## Pré-requisitos (uma vez)
1. **Docker Desktop** aberto (o `supabase db dump` usa Docker).
2. **Supabase CLI**: `npm i -g supabase` (ou `scoop install supabase` no Windows).
3. **psql 17**, **jq** e **curl**. No Windows, rode os scripts no **Git Bash** ou **WSL**.
4. **Projeto novo e vazio** criado na outra conta (de preferência na mesma região, us-east-2).
5. **Senhas dos bancos** (antigo e novo) e um **token pessoal** em https://supabase.com/dashboard/account/tokens.

## Passo a passo
```bash
cp config.env.example config.env     # preencha refs, connection strings e token
bash 1_exportar.sh                   # gera ./export
# preencha export/secrets/edge_secrets.env.template → salve como export/secrets/edge_secrets.env
bash 2_importar.sh                   # restaura tudo no projeto novo
psql "$OLD_DB_URL" -f 3_conferir.sql # compare com:
psql "$NEW_DB_URL" -f 3_conferir.sql
```

## Depois de restaurar
1. **Apontar o NexusConsulting para o novo projeto:** em `src/stu_sb.js`, troque `SB_URL` e `SB_KEY` (publishable key do novo projeto), rode `./build.sh` e publique na Vercel. Faça o mesmo no domeli.
2. **Auth → URL Configuration:** confira Site URL e Redirect URLs (`https://rh.carlossilvajr.com.br`, `https://nexusconsulting-kappa.vercel.app` e os do domeli).
3. **Resend:** cadastre `RESEND_API_KEY` (e `EMAIL_FROM`, se usar) nos secrets do novo projeto.
4. Usuários precisam **entrar de novo** (as sessões antigas não valem no novo projeto). As senhas continuam as mesmas.
5. Só desative o projeto antigo depois de conferir a contagem (`3_conferir.sql`) e testar login, link público e e-mails.

## Segurança
- `config.env` e a pasta `export/` contêm senhas, chaves e dados pessoais (LGPD). **Não envie para o Git** (já estão no `.gitignore`), guarde criptografado e apague quando terminar.
