-- 40_hourly_income.sql
-- What the last completed hourly cycle actually paid this player, so the top bar can
-- show the cycle time and its income together.

\set ON_ERROR_STOP on

create or replace function public.player_hourly_income(p_player uuid, p_hour timestamptz)
returns bigint
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce(sum(le.amount), 0)::bigint
    from public.ledger_entries le
    join public.ledger_transactions lt on lt.id = le.transaction_id
    join public.wallets w on w.id = le.wallet_id
   where p_hour is not null
     and w.owner_type = 'player'
     and w.owner_id = p_player
     and le.amount > 0
     and (lt.metadata->>'period')::timestamptz = p_hour;
$function$;

create or replace function public.view_my_hourly_income()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_player uuid := public.current_player_id();
  v_hour timestamptz;
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  select max(scheduled_at) into v_hour
    from public.game_ticks
   where tick_type = 'hourly' and status = 'done';
  return jsonb_build_object(
    'last_hourly', v_hour,
    'income', public.player_hourly_income(v_player, v_hour)
  );
end $function$;

revoke all on function public.view_my_hourly_income() from public;
grant execute on function public.view_my_hourly_income() to authenticated;

select public.view_my_hourly_income() is null as ok;
