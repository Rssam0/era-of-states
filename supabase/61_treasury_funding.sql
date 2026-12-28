-- 61_treasury_funding.sql
-- The state's treasury is the player's to fill, not mine: any official of the country can
-- move money from their own wallet into it, and the amount is theirs to choose.

\set ON_ERROR_STOP on
begin;

create or replace function public.cmd_fund_treasury(p_amount bigint, p_key text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare p public.players; v_prev jsonb; v_balance bigint;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'fund_treasury', p_key);
  if v_prev is not null then return v_prev; end if;
  if p.citizenship_country_id is null then raise exception 'no_country'; end if;
  if not exists (select 1 from public.government_officials
                  where player_id = p.id and country_id = p.citizenship_country_id and ends_at is null) then
    raise exception 'not_authorized';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;

  v_balance := public.wallet_balance('player', p.id);
  if coalesce(v_balance, 0) < p_amount then raise exception 'not_enough_money'; end if;

  perform public.move_money('player', p.id, 'country', p.citizenship_country_id, p_amount,
    'treasury_fund', p.id, 'fund:' || p.id::text || ':' || p_key);
  perform public.audit(p.id, 'treasury_funded', 'country', p.citizenship_country_id,
    jsonb_build_object('amount', p_amount));

  return public.receipt_put(p.id, 'fund_treasury', p_key,
    jsonb_build_object('ok', true, 'amount', p_amount,
                       'treasury', public.wallet_balance('country', p.citizenship_country_id)));
end $function$;

create or replace function public.view_my_country_treasury()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare p public.players;
begin
  p := public.require_player();
  return jsonb_build_object(
    'country_id', p.citizenship_country_id,
    'country_name', (select name_ar from public.countries where id = p.citizenship_country_id),
    'treasury', public.wallet_balance('country', p.citizenship_country_id),
    'wallet', public.wallet_balance('player', p.id),
    'can_fund', exists (select 1 from public.government_officials
                         where player_id = p.id and country_id = p.citizenship_country_id and ends_at is null)
  );
end $function$;

commit;
