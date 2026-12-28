-- 33_rank_for_player.sql
-- The rank a player holds right now, from their lifetime damage dealt, plus how far the next
-- rank is. Lifetime damage is the sum of damage their own units inflicted in battle.

\set ON_ERROR_STOP on
begin;

create or replace function public.player_lifetime_damage(p uuid)
returns numeric
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce(sum(d.damage), 0)
    from battle_damage d
    join military_units u on u.id = d.attacking_unit_id
   where u.owner_id = p;
$$;

create or replace function public.view_my_rank()
returns jsonb
language plpgsql security definer
set search_path to 'public'
as $$
declare
  p public.players;
  v_damage numeric;
begin
  p := public.require_player();
  v_damage := public.player_lifetime_damage(p.id);
  return jsonb_build_object('lifetime_damage', v_damage) || public.player_rank(v_damage);
end $$;

grant execute on function public.view_my_rank() to authenticated;
grant execute on function public.player_lifetime_damage(uuid) to authenticated;

commit;
select 'ok' as done;
