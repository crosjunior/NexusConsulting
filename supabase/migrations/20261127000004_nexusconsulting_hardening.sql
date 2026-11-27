-- funções de gatilho não precisam ser chamadas via API
revoke execute on function public.plan_history(), public.sum_contract_hours(), public.touch_updated_at(), public.opp_defaults(), public.check_project_phase(),
  public.check_campaign(), public.check_cycle(), public.check_participant(), public.check_instrument_draft(), public.protect_version(), public.block_change()
  from public, anon, authenticated;
-- rascunhos do respondente: acesso só pelas funções save_draft/public_campaign (bloqueio explícito)
drop policy if exists p_none on public.response_drafts;
create policy p_none on public.response_drafts for all to authenticated using (false) with check (false);
