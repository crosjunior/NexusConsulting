-- =====================================================================
-- Suíte de Testes SQL / RLS — Módulo de Acesso do Profissional (v1.1)
-- Cobre integralmente a Seção 7.3 (Passo 8) + Regras 4.3, 4.4 e 7.2
-- Execução: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/modulo_acesso_profissional_rls_test.sql
-- (Roda dentro de BEGIN ... ROLLBACK para não sujar a base)
-- =====================================================================

begin;

do $$
declare
  v_t1 uuid := gen_random_uuid();
  v_t2 uuid := gen_random_uuid();
  v_c1 uuid := gen_random_uuid();
  v_c2 uuid := gen_random_uuid();
  v_u_prof_a uuid := gen_random_uuid();
  v_u_prof_b uuid := gen_random_uuid();
  v_u_gest_a uuid := gen_random_uuid();
  v_u_gest_outro uuid := gen_random_uuid();
  v_u_rh uuid := gen_random_uuid();
  v_e_gest_a uuid := gen_random_uuid();
  v_e_gest_outro uuid := gen_random_uuid();
  v_e_prof_a uuid := gen_random_uuid();
  v_e_prof_b uuid := gen_random_uuid();
  v_ciclo uuid := gen_random_uuid();
  v_ar_a uuid := gen_random_uuid();
  v_ar_b uuid := gen_random_uuid();
  v_cnt int;
  v_ok boolean;
begin
  -- Setup mínimo de usuários em auth.users + tenants + clients + employees + ciclo
  insert into public.tenants (id, nome) values (v_t1, 'Consultoria Teste A'), (v_t2, 'Consultoria Teste B');
  insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
  values
    (v_u_prof_a, 'profa@teste.local', 'x', now(), jsonb_build_object('tenant_id', v_t1, 'perfil', 'profissional', 'nome', 'Prof A'), 'authenticated', 'authenticated'),
    (v_u_prof_b, 'profb@teste.local', 'x', now(), jsonb_build_object('tenant_id', v_t1, 'perfil', 'profissional', 'nome', 'Prof B'), 'authenticated', 'authenticated'),
    (v_u_gest_a, 'gesta@teste.local', 'x', now(), jsonb_build_object('tenant_id', v_t1, 'perfil', 'gestor', 'nome', 'Gestor A'), 'authenticated', 'authenticated'),
    (v_u_gest_outro, 'gesto@teste.local', 'x', now(), jsonb_build_object('tenant_id', v_t1, 'perfil', 'gestor', 'nome', 'Gestor Outro'), 'authenticated', 'authenticated'),
    (v_u_rh, 'rh@teste.local', 'x', now(), jsonb_build_object('tenant_id', v_t1, 'perfil', 'consultor', 'nome', 'RH Consultor'), 'authenticated', 'authenticated');

  insert into public.clients (id, tenant_id, razao_social, nome_fantasia, status)
  values (v_c1, v_t1, 'Cliente X LTDA', 'Cliente X', 'ativo'),
         (v_c2, v_t2, 'Cliente Y LTDA', 'Cliente Y', 'ativo');

  insert into public.employees (id, tenant_id, client_id, user_id, nome, email, ativo)
  values
    (v_e_gest_a, v_t1, v_c1, v_u_gest_a, 'Gestor A', 'gesta@teste.local', true),
    (v_e_gest_outro, v_t1, v_c1, v_u_gest_outro, 'Gestor Outro', 'gesto@teste.local', true);

  insert into public.employees (id, tenant_id, client_id, user_id, gestor_id, nome, email, ativo)
  values
    (v_e_prof_a, v_t1, v_c1, v_u_prof_a, v_e_gest_a, 'Prof A', 'profa@teste.local', true),
    (v_e_prof_b, v_t1, v_c1, v_u_prof_b, v_e_gest_outro, 'Prof B', 'profb@teste.local', true);

  insert into public.cycles (id, tenant_id, client_id, nome, status)
  values (v_ciclo, v_t1, v_c1, 'Ciclo Teste 360', 'encerrado');

  insert into public.resultados_profissional (tenant_id, cliente_id, ciclo_id, profissional_id, nota_geral_calibrada)
  values (v_t1, v_c1, v_ciclo, v_e_prof_a, 4.2),
         (v_t1, v_c1, v_ciclo, v_e_prof_b, 3.8);

  -- Prof A: aguardando_gestor; Prof B: ativo e dentro do período
  insert into public.acessos_resultado (id, tenant_id, cliente_id, ciclo_id, profissional_id, user_id, gestor_id, status)
  values (v_ar_a, v_t1, v_c1, v_ciclo, v_e_prof_a, v_u_prof_a, v_e_gest_a, 'aguardando_gestor');

  insert into public.acessos_resultado (id, tenant_id, cliente_id, ciclo_id, profissional_id, user_id, gestor_id, status, aprovado_por, aprovado_em, access_start, access_end)
  values (v_ar_b, v_t1, v_c1, v_ciclo, v_e_prof_b, v_u_prof_b, v_e_gest_outro, 'ativo', v_e_gest_outro, now(), now() - interval '1 day', now() + interval '29 days');

  -- TESTE 6 (Trigger): UPDATE status='liberado' sem aprovação -> DEVE FALHAR
  v_ok := false;
  begin
    update public.acessos_resultado set status = 'liberado', access_start = now(), access_end = now() + interval '30 days' where id = v_ar_a;
  exception when others then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FALHA T6: permitiu aguardando_gestor -> liberado sem aprovação'; end if;

  -- TESTE 7 (Imutabilidade do log): UPDATE / DELETE em acessos_resultado_log -> DEVE FALHAR
  perform public.registrar_log_acesso(v_ar_a, 'criado', null, 'aguardando_gestor', 'sistema');
  v_ok := false;
  begin
    delete from public.acessos_resultado_log where acesso_id = v_ar_a;
  exception when others then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FALHA T7: permitiu DELETE no log imutável'; end if;

  -- TESTE 5 (Hierarquia): Gestor de outra linha chama decidir_acesso em Prof A -> DEVE FALHAR
  perform set_config('request.jwt.claim.sub', v_u_gest_outro::text, true);
  perform set_config('role', 'authenticated', true);
  v_ok := false;
  begin
    perform public.decidir_acesso(v_ar_a, 'aprovar');
  exception when others then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FALHA T5: gestor de outra linha conseguiu aprovar'; end if;

  -- TESTE Reprovação < 30 caracteres -> DEVE FALHAR
  perform set_config('request.jwt.claim.sub', v_u_gest_a::text, true);
  v_ok := false;
  begin
    perform public.decidir_acesso(v_ar_a, 'reprovar', 'conversa_feedback', 'curto demais');
  exception when others then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FALHA Reprovação: aceitou justificativa < 30 caracteres'; end if;

  -- TESTE 2 (RLS aguardando_gestor): Prof A consulta resultados_profissional -> 0 linhas
  perform set_config('request.jwt.claim.sub', v_u_prof_a::text, true);
  select count(*) into v_cnt from public.resultados_profissional;
  if v_cnt <> 0 then raise exception 'FALHA T2: Prof A viu % linhas em aguardando_gestor', v_cnt; end if;

  -- TESTE 1 (RLS isolamento entre profissionais): Prof B consulta resultados_profissional -> vê APENAS 1 linha (a própria, não a de A)
  perform set_config('request.jwt.claim.sub', v_u_prof_b::text, true);
  select count(*) into v_cnt from public.resultados_profissional where profissional_id = v_e_prof_a;
  if v_cnt <> 0 then raise exception 'FALHA T1: Prof B leu resultado do Prof A'; end if;
  select count(*) into v_cnt from public.resultados_profissional where profissional_id = v_e_prof_b;
  if v_cnt <> 1 then raise exception 'FALHA T1b: Prof B não leu o próprio resultado'; end if;

  -- TESTE 4 (Somente leitura): Prof B tenta UPDATE em acessos_resultado -> 0 linhas atualizadas / negado
  update public.acessos_resultado set status = 'revogado' where id = v_ar_b;
  get diagnostics v_cnt = row_count;
  if v_cnt <> 0 then raise exception 'FALHA T4: Profissional conseguiu alterar acessos_resultado'; end if;

  -- TESTE 3 (Expirado): access_end no passado -> 0 linhas em resultados_profissional
  reset role;
  update public.acessos_resultado set access_end = now() - interval '1 hour' where id = v_ar_b;
  perform set_config('request.jwt.claim.sub', v_u_prof_b::text, true);
  perform set_config('role', 'authenticated', true);
  select count(*) into v_cnt from public.resultados_profissional where profissional_id = v_e_prof_b;
  if v_cnt <> 0 then raise exception 'FALHA T3: Profissional com access_end expirado ainda leu resultado'; end if;

  -- TESTE Job diário de expiração -> muda para expirado
  reset role;
  perform public.expirar_acessos_diario();
  select count(*) into v_cnt from public.acessos_resultado where id = v_ar_b and status = 'expirado';
  if v_cnt <> 1 then raise exception 'FALHA Job: expirar_acessos_diario não marcou status = expirado'; end if;

  raise notice 'TODOS OS TESTES SQL / RLS PASSARAM COM SUCESSO!';
end $$;

rollback;
