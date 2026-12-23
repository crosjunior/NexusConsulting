-- =====================================================================
-- NexusConsulting · 016 · Correção de nx_save_instrument_full
-- rule_tests.esperado é boolean NOT NULL; versões 009 e 010 inseriam text
-- ('Disparar' / 'verdadeiro' / 'falso'), causando rollback ao salvar
-- qualquer diagnóstico com casos de teste.
-- =====================================================================

create or replace function public.nx_save_instrument_full(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t uuid := public.current_tenant();
  inst_id uuid;
  existing public.instruments;
  sec jsonb; q jsonb; r jsonb; tc jsonb;
  sec_id uuid; q_id uuid; r_id uuid;
  sec_map jsonb := '{}'::jsonb;
  q_map jsonb := '{}'::jsonb;
  r_map jsonb := '{}'::jsonb;
  si int := 0; qi int; ri int := 0;
  v_tipo_q public.pergunta_tipo;
  v_op public.regra_op;
  v_acao public.regra_acao;
  v_esperado boolean;
  v_esp_txt text;
begin
  if t is null or not public.has_cap('editar') then
    raise exception 'Sem permissão para salvar diagnósticos.';
  end if;
  if coalesce(trim(p_payload->>'nome'), '') = '' then
    raise exception 'Informe o nome do diagnóstico.';
  end if;

  if nullif(p_payload->>'id', '') is not null and (p_payload->>'id') ~ '^[0-9a-f-]{36}$' then
    select * into existing from public.instruments where id = (p_payload->>'id')::uuid and tenant_id = t;
  end if;

  if existing.id is not null then
    inst_id := existing.id;
    update public.instruments set
      nome = trim(p_payload->>'nome'),
      descricao = coalesce(p_payload->>'descricao', descricao),
      objetivo = coalesce(p_payload->>'objetivo', objetivo),
      tipo = coalesce(nullif(trim(p_payload->>'tipo'), ''), tipo),
      metodologia = coalesce(nullif(trim(p_payload->>'metodologia'), ''), metodologia),
      tempo_minutos = coalesce((p_payload->>'tempo_minutos')::int, tempo_minutos),
      tempo_estimado = case when coalesce((p_payload->>'tempo_minutos')::int, 0) > 0 then (p_payload->>'tempo_minutos') || ' min' else 'sem tempo definido' end,
      data_inicio = nullif(p_payload->>'data_inicio', '')::date,
      data_limite = nullif(p_payload->>'data_limite', '')::date,
      identificacao = coalesce(p_payload->'identificacao', identificacao),
      anonimo = coalesce((p_payload->'identificacao'->>'modo') = 'anonimo', (p_payload->>'anonimo')::boolean, anonimo),
      resultado_exibir = coalesce((p_payload->>'resultado_exibir')::boolean, resultado_exibir),
      resultado_email = coalesce((p_payload->>'resultado_email')::boolean, resultado_email),
      mensagem_final = coalesce(p_payload->>'mensagem_final', mensagem_final),
      result_config = coalesce(p_payload->'result_config', result_config),
      updated_at = now()
    where id = inst_id and tenant_id = t;

    if existing.status <> 'rascunho' then
      return jsonb_build_object('instrument_id', inst_id, 'status', existing.status, 'versao', existing.versao, 'metadata_only', true);
    end if;

    delete from public.rule_tests where instrument_id = inst_id and tenant_id = t;
    delete from public.rules where instrument_id = inst_id and tenant_id = t;
    delete from public.questions where instrument_id = inst_id and tenant_id = t;
    delete from public.instrument_sections where instrument_id = inst_id and tenant_id = t;
  else
    insert into public.instruments (
      tenant_id, nome, metodologia, tipo, descricao, objetivo, versao, status,
      tempo_minutos, tempo_estimado, data_inicio, data_limite,
      identificacao, anonimo, resultado_exibir, resultado_email, mensagem_final, result_config
    ) values (
      t, trim(p_payload->>'nome'),
      coalesce(nullif(trim(p_payload->>'metodologia'), ''), 'custom'),
      coalesce(nullif(trim(p_payload->>'tipo'), ''), 'Diagnóstico'),
      p_payload->>'descricao', p_payload->>'objetivo',
      greatest(1, coalesce((p_payload->>'versao')::int, 1)),
      'rascunho',
      greatest(0, coalesce((p_payload->>'tempo_minutos')::int, 0)),
      case when coalesce((p_payload->>'tempo_minutos')::int, 0) > 0 then (p_payload->>'tempo_minutos') || ' min' else 'sem tempo definido' end,
      nullif(p_payload->>'data_inicio', '')::date,
      nullif(p_payload->>'data_limite', '')::date,
      coalesce(p_payload->'identificacao', '{"modo":"anonimo","campos":[]}'::jsonb),
      coalesce((p_payload->'identificacao'->>'modo') = 'anonimo', (p_payload->>'anonimo')::boolean, true),
      coalesce((p_payload->>'resultado_exibir')::boolean, false),
      coalesce((p_payload->>'resultado_email')::boolean, false),
      p_payload->>'mensagem_final',
      coalesce(p_payload->'result_config', '{"formato":"completo","mostrar_indice":true,"mostrar_dimensoes":true,"mostrar_forcas_riscos":true,"mostrar_recomendacoes":true,"mostrar_comentarios":true,"visibilidade":"equipe","perfis":["dono","consultor","analista"],"usuarios":[]}'::jsonb)
    ) returning id into inst_id;
  end if;

  -- Seções e perguntas
  if jsonb_typeof(p_payload->'secoes') = 'array' then
    for sec in select * from jsonb_array_elements(p_payload->'secoes') loop
      si := si + 1;
      insert into public.instrument_sections (tenant_id, instrument_id, ordem, nome, dimensao, peso, descricao)
        values (t, inst_id, si, coalesce(nullif(trim(sec->>'nome'), ''), 'Seção ' || si),
                coalesce(nullif(trim(sec->>'dim'), ''), nullif(trim(sec->>'dimensao'), ''), nullif(trim(sec->>'nome'), ''), 'Geral'),
                coalesce((sec->>'peso')::numeric, 1), sec->>'descricao')
        returning id into sec_id;
      if coalesce(sec->>'id', '') <> '' then
        sec_map := sec_map || jsonb_build_object(sec->>'id', sec_id::text);
      end if;

      qi := 0;
      if jsonb_typeof(sec->'perguntas') = 'array' then
        for q in select * from jsonb_array_elements(sec->'perguntas') loop
          continue when coalesce(trim(coalesce(q->>'t', q->>'enunciado', '')), '') = '';
          qi := qi + 1;
          begin
            v_tipo_q := coalesce(q->>'tipo', 'escala5')::public.pergunta_tipo;
          exception when others then
            v_tipo_q := 'escala5'::public.pergunta_tipo;
          end;
          insert into public.questions (
            tenant_id, instrument_id, section_id, ordem, enunciado, tipo, opcoes,
            escala_min, escala_max, rotulo_min, rotulo_max, obrigatoria, permite_na, item_reverso
          ) values (
            t, inst_id, sec_id, qi,
            trim(coalesce(q->>'t', q->>'enunciado')),
            v_tipo_q,
            coalesce(q->'opcoes', '[]'::jsonb),
            (q->>'min')::int, (q->>'max')::int, q->>'rotMin', q->>'rotMax',
            coalesce((q->>'obrig')::boolean, true),
            coalesce((q->>'na')::boolean, false),
            coalesce((q->>'rev')::boolean, false)
          ) returning id into q_id;
          if coalesce(q->>'id', '') <> '' then
            q_map := q_map || jsonb_build_object(q->>'id', q_id::text);
          end if;
        end loop;
      end if;
    end loop;
  end if;

  -- Regras condicionais
  if jsonb_typeof(p_payload->'regras') = 'array' then
    for r in select * from jsonb_array_elements(p_payload->'regras') loop
      continue when coalesce(r->>'src', '') = '' or not (q_map ? (r->>'src'));
      ri := ri + 1;
      begin
        v_op := coalesce(r->>'op', 'eq')::public.regra_op;
        v_acao := coalesce(r->>'acao', 'mostrar')::public.regra_acao;
      exception when others then continue; end;
      insert into public.rules (
        tenant_id, instrument_id, ordem, origem_question_id, operador, valor, acao,
        alvo_question_id, alvo_section_id, pontos, terminal
      ) values (
        t, inst_id, ri, (q_map->>(r->>'src'))::uuid, v_op, r->>'val', v_acao,
        case when v_acao in ('mostrar','ocultar') and (q_map ? coalesce(r->>'alvo','')) then (q_map->>(r->>'alvo'))::uuid else null end,
        case when v_acao = 'ir' and (sec_map ? coalesce(r->>'alvo','')) then (sec_map->>(r->>'alvo'))::uuid else null end,
        (r->>'pts')::numeric, coalesce((r->>'terminal')::boolean, false)
      ) returning id into r_id;
      if coalesce(r->>'id', '') <> '' then
        r_map := r_map || jsonb_build_object(r->>'id', r_id::text);
      end if;
    end loop;
  end if;

  -- Casos de teste (conversão segura de esperado -> boolean)
  if jsonb_typeof(p_payload->'testes') = 'array' then
    for tc in select * from jsonb_array_elements(p_payload->'testes') loop
      continue when coalesce(trim(tc->>'nome'), '') = '';
      v_esp_txt := lower(trim(coalesce(tc->>'esperado', 'true')));
      v_esperado := case
        when v_esp_txt in ('false','f','0','falso','nao','não','no','não disparar','nao disparar') then false
        else true
      end;
      insert into public.rule_tests (tenant_id, instrument_id, rule_id, nome, entrada, esperado)
        values (
          t, inst_id,
          case when r_map ? coalesce(tc->>'regra','') then (r_map->>(tc->>'regra'))::uuid else null end,
          trim(tc->>'nome'), coalesce(tc->>'entrada',''), v_esperado
        );
    end loop;
  end if;

  return jsonb_build_object('instrument_id', inst_id, 'status', 'rascunho', 'sec_map', sec_map, 'q_map', q_map);
end $$;

revoke execute on function public.nx_save_instrument_full(jsonb) from public, anon;
grant execute on function public.nx_save_instrument_full(jsonb) to authenticated;
