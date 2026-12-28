-- 60_mercenary_currency_fix.sql
-- The wage check asked for a currency called 'money'; the wallet's currency is NHR, so the
-- check read zero and every mercenary was refused with country_cannot_pay even when the
-- treasury was full. The balance now comes from the wallet's own default currency.

\set ON_ERROR_STOP on
begin;

create or replace function public.pay_mercenary(p_player uuid, p_battle uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  b public.battles; e public.mercenary_enlistments; v_balance bigint;
begin
  select * into b from public.battles where id = p_battle;
  select * into e from public.mercenary_enlistments
   where player_id = p_player and status = 'active' and battles_left > 0
     and country_id in (b.attacker_country_id, b.defender_country_id)
   order by created_at limit 1
   for update;
  if not found then return jsonb_build_object('paid', false); end if;

  v_balance := public.wallet_balance('country', e.country_id);
  if coalesce(v_balance, 0) < e.wage then
    raise exception 'country_cannot_pay';
  end if;

  perform public.move_money('country', e.country_id, 'player', p_player, e.wage,
    'mercenary_wage', e.id, 'merc:' || e.id::text || ':' || p_battle::text);

  update public.mercenary_enlistments
     set battles_left = battles_left - 1,
         battles_fought = battles_fought + 1,
         status = case when battles_left - 1 <= 0 then 'ended' else status end,
         ended_at = case when battles_left - 1 <= 0 then public.game_now() else ended_at end
   where id = e.id;

  return jsonb_build_object('paid', true, 'wage', e.wage, 'country', e.country_id);
end $function$;

commit;
