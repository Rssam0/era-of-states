-- 52_readiness_adjacency.sql
-- The pre-battle check kept the old coordinate rule while the attack itself moved to the
-- neighbour table, so the check refused a border the attack would have allowed. Same rule
-- in both places now.

\set ON_ERROR_STOP on
begin;

CREATE OR REPLACE FUNCTION public.view_battle_ready(p_from_region uuid, p_target_region uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  p public.players;
  v_from public.regions; v_target public.regions;
  v_me jsonb; v_foe jsonb; v_preview jsonb;
  v_units int; v_blocks text[] := '{}'; v_warn text[] := '{}';
  v_def_player uuid;
  v_health int; v_ammo numeric; v_cond int; v_loaded boolean;
begin
  p := public.require_player();
  select * into v_from from public.regions where id = p_from_region;
  select * into v_target from public.regions where id = p_target_region;
  if v_from.id is null or v_target.id is null then
    return jsonb_build_object('can_attack', false, 'blocks', jsonb_build_array('unknown_region'));
  end if;

  if v_from.current_controller_id <> p.citizenship_country_id then
    v_blocks := array_append(v_blocks, 'must_attack_from_your_territory');
  end if;
  if v_target.current_controller_id = p.citizenship_country_id then
    v_blocks := array_append(v_blocks, 'already_yours');
  end if;
  if not exists (select 1 from public.region_adjacency a
                  where a.region_id = p_from_region and a.neighbor_id = p_target_region)
     and abs(v_from.x - v_target.x) + abs(v_from.y - v_target.y) <> 1 then
    v_blocks := array_append(v_blocks, 'regions_not_adjacent');
  end if;
  if exists (select 1 from public.battles where region_id = p_target_region and status = 'active') then
    v_blocks := array_append(v_blocks, 'battle_already_running');
  end if;

  select count(*) into v_units from public.military_units
   where owner_id = p.id and region_id = p_from_region and status in ('deployed','garrison') and health > 0;
  if v_units = 0 then v_blocks := array_append(v_blocks, 'no_units_in_region'); end if;

  v_me := public.player_combat(p.id);
  v_health := coalesce((v_me->>'health')::int, 1000);
  v_loaded := coalesce((v_me->>'loaded')::boolean, false);
  v_ammo := coalesce((v_me->>'ammo')::numeric, 0);
  v_cond := coalesce((v_me->'weapon'->>'condition')::int, 0);

  if v_me->'weapon' is null then
    v_warn := array_append(v_warn, 'no_weapon');
  elsif not v_loaded then
    v_warn := array_append(v_warn, 'no_ammo');
  end if;
  if v_cond > 0 and v_cond <= 5 then v_warn := array_append(v_warn, 'weapon_worn'); end if;
  if v_health < 300 then v_warn := array_append(v_warn, 'low_health'); end if;

  select player_id into v_def_player
    from public.government_officials
   where country_id = v_target.current_controller_id and office_code = 'president' and ends_at is null
   limit 1;
  if v_def_player is null then v_def_player := p.id; end if;
  v_foe := public.player_combat(v_def_player);
  v_preview := public.combat_preview(p.id, v_def_player);

  return jsonb_build_object(
    'can_attack', coalesce(array_length(v_blocks, 1), 0) = 0,
    'blocks', to_jsonb(v_blocks),
    'warnings', to_jsonb(v_warn),
    'from_region', jsonb_build_object('id', v_from.id, 'name_ar', v_from.name_ar),
    'target_region', jsonb_build_object('id', v_target.id, 'name_ar', v_target.name_ar),
    'units_in_region', v_units,
    'health', v_health,
    'weapon', v_me->'weapon',
    'loaded', v_loaded,
    'ammo', v_ammo,
    'ammo_code', v_me->>'ammo_code',
    'hits_left', v_cond,
    'per_hit', v_preview,
    'target', jsonb_build_object('health', v_foe->>'health', 'armor', v_foe->>'armor', 'dodge', v_foe->>'dodge')
  );
end $function$
;

commit;
