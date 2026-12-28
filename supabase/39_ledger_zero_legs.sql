-- 39_ledger_zero_legs.sql
-- A transaction leg of zero moves nothing, but the ledger refuses a zero amount,
-- which stopped every hourly tick (wages with no tax, or wages of zero) since
-- 27 Dec 13:00 UTC. Drop zero legs before posting; if nothing is left, record the
-- transaction alone so the tick still counts as done and stays idempotent.

\set ON_ERROR_STOP on

create or replace function public.post_transaction(p_ref_type text, p_ref_id uuid, p_idem text, p_entries jsonb, p_meta jsonb default '{}'::jsonb)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_tx uuid;
  v_sum bigint;
  v_e jsonb;
  v_w uuid;
  v_bal bigint;
  v_owner text;
  v_entries jsonb;
begin
  if p_idem is null or btrim(p_idem) = '' then raise exception 'missing_idempotency_key'; end if;

  perform pg_advisory_xact_lock(hashtext('ledger:' || p_idem));

  select id into v_tx from public.ledger_transactions where idempotency_key = p_idem;
  if v_tx is not null then return v_tx; end if;

  -- legs of zero move nothing and are not allowed to be stored
  v_entries := coalesce((
    select jsonb_agg(e)
      from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) e
     where coalesce((e->>'amount')::bigint, 0) <> 0
  ), '[]'::jsonb);

  select coalesce(sum((e->>'amount')::bigint), 0) into v_sum
    from jsonb_array_elements(v_entries) e;
  if v_sum <> 0 then raise exception 'unbalanced_transaction:%', v_sum; end if;

  insert into public.ledger_transactions(reference_type, reference_id, idempotency_key, metadata, ruleset_version)
  values (p_ref_type, p_ref_id, p_idem, p_meta, public.ruleset_version())
  returning id into v_tx;

  for v_e in select * from jsonb_array_elements(v_entries) loop
    v_w := (v_e->>'wallet')::uuid;
    update public.wallets set balance_cached = balance_cached + (v_e->>'amount')::bigint
     where id = v_w
     returning balance_cached, owner_type into v_bal, v_owner;
    if v_bal is null then raise exception 'unknown_wallet:%', v_w; end if;
    if v_bal < 0 and v_owner in ('player','company','escrow') then
      raise exception 'insufficient_funds';
    end if;
    insert into public.ledger_entries(transaction_id, wallet_id, amount)
    values (v_tx, v_w, (v_e->>'amount')::bigint);
  end loop;

  return v_tx;
end $function$;
