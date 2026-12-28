-- 50_adjacency_fix.sql
-- A real bug found while wiring the battle: the attack check compared map anchor
-- coordinates, but the world map's neighbours are the ones in region_adjacency, so a
-- genuine border (West Darfur to Wadi Fira) was refused. The neighbour table decides
-- now, and the coordinate rule stays only as a fallback for regions without rows.

\set ON_ERROR_STOP on
begin;

CREATE OR REPLACE FUNCTION public.cmd_attack_region(p_from_region uuid, p_target_region uuid, p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.players;
  v_prev jsonb;
  v_from public.regions;
  v_target public.regions;
  v_battle uuid;
  v_units int;
  v_minutes int := public.cfg_i('battle_duration_minutes');
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'attack_region', p_key);
  if v_prev is not null then return v_prev; end if;

  select * into v_from from public.regions where id = p_from_region;
  select * into v_target from public.regions where id = p_target_region;
  if v_from.id is null or v_target.id is null then raise exception 'unknown_region'; end if;
  if v_from.current_controller_id <> p.citizenship_country_id then raise exception 'must_attack_from_your_territory'; end if;
  if v_target.current_controller_id = p.citizenship_country_id then raise exception 'already_yours'; end if;
  -- adjacency comes from the map's own neighbour table; the coordinate check stays as a
  -- fallback for regions that have no neighbour rows
  if not exists (select 1 from public.region_adjacency a
                  where a.region_id = p_from_region and a.neighbor_id = p_target_region)
     and abs(v_from.x - v_target.x) + abs(v_from.y - v_target.y) <> 1 then
    raise exception 'regions_not_adjacent';
  end if;
  if exists (select 1 from public.battles where region_id = p_target_region and status = 'active') then
    raise exception 'battle_already_running';
  end if;

  select count(*) into v_units from public.military_units
   where owner_id = p.id and region_id = p_from_region and status in ('deployed','garrison') and health > 0;
  if v_units = 0 then raise exception 'no_units_in_region'; end if;

  insert into public.battles(region_id, attacker_country_id, defender_country_id, started_by, starts_at, ends_at)
  values (p_target_region, p.citizenship_country_id, v_target.current_controller_id, p.id,
          public.game_now(), public.game_now() + make_interval(mins => v_minutes))
  returning id into v_battle;

  insert into public.battle_participants(battle_id, unit_id, side, initial_health, current_health, morale)
  select v_battle, id, 'attacker', health, health, morale
    from public.military_units
   where owner_id = p.id and region_id = p_from_region and status in ('deployed','garrison') and health > 0;

  insert into public.battle_participants(battle_id, unit_id, side, initial_health, current_health, morale)
  select v_battle, id, 'defender', health, health, morale
    from public.military_units
   where region_id = p_target_region and country_id = v_target.current_controller_id and health > 0;

  update public.military_units set status = 'in_battle'
   where id in (select unit_id from public.battle_participants where battle_id = v_battle);

  perform public.audit(p.id, 'battle_started', 'battle', v_battle,
    jsonb_build_object('region', p_target_region, 'attacker', p.citizenship_country_id, 'defender', v_target.current_controller_id));
  perform public.emit_event('battle_started', v_battle, jsonb_build_object('region', p_target_region));

  return public.receipt_put(p.id, 'attack_region', p_key,
    jsonb_build_object('ok', true, 'battle_id', v_battle,
      'ends_at', (select ends_at from public.battles where id = v_battle)));
end $function$
;

commit;
