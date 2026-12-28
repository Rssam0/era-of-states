-- 55_my_battles_fix.sql
-- Migration 54 put the ordering outside jsonb_agg, which is not valid SQL, so the function
-- raised on every call and the card stayed empty. The order belongs inside the aggregate.

\set ON_ERROR_STOP on
begin;

create or replace function public.view_my_battles()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare v_player uuid := public.current_player_id();
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'battles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'region_name', r.name_ar, 'status', b.status,
        'starts_at', b.starts_at, 'ends_at', b.ends_at, 'side', bp.side,
        'health', bp.current_health, 'max_health', bp.initial_health,
        'damage_dealt', bp.damage_dealt, 'damage_taken', bp.damage_taken,
        'hits', bp.hits, 'crits', bp.crits, 'misses', bp.misses,
        'ammo_used', bp.ammo_used, 'crates', bp.crates,
        'attacker_strength', public.battle_side_strength(b.id, 'attacker'),
        'defender_strength', public.battle_side_strength(b.id, 'defender'),
        'rounds', (select count(*) from public.battle_rounds br where br.battle_id = b.id)
      ) order by (b.status = 'active') desc, b.starts_at desc)
      from public.battle_players bp
      join public.battles b on b.id = bp.battle_id
      join public.regions r on r.id = b.region_id
     where bp.player_id = v_player
       and (b.status = 'active' or b.starts_at > public.game_now() - interval '24 hours')
    ), '[]'::jsonb),
    'crates', coalesce((
      select jsonb_object_agg(kind, quantity) from public.player_crates where player_id = v_player
    ), '{}'::jsonb)
  );
end $function$;

commit;
