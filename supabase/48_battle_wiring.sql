-- 48_battle_wiring.sql
-- The hit formula now fights. Every round, each player in the battle fires one hit at an
-- enemy player, and that hit is resolved by combat_hit: ammunition is spent, weapon
-- condition wears, crits and armour and dodge apply, loot rolls, and the damage lands on
-- the target's battle health. Unit damage stays where it was; players now add to it.

\set ON_ERROR_STOP on
begin;

-- 1. side strength counts the players standing, not only the units
create or replace function public.battle_side_strength(p_battle uuid, p_side text)
returns integer
language sql
stable security definer
set search_path to 'public'
as $function$
  select coalesce((select sum(bp.current_health) from public.battle_participants bp
                    where bp.battle_id = p_battle and bp.side = p_side), 0)::int
       + coalesce((select sum(bpp.current_health) from public.battle_players bpp
                    where bpp.battle_id = p_battle and bpp.side = p_side), 0)::int;
$function$;

-- 2. every unit owner in the battle is a player in it, with battle health from the health skill
create or replace function public.battle_ensure_players(p_battle uuid)
returns int
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_rows int;
begin
  insert into public.battle_players(battle_id, player_id, side, initial_health, current_health)
  select p_battle, x.owner_id, x.side,
         coalesce((public.player_combat(x.owner_id)->>'health')::int, 1000),
         coalesce((public.player_combat(x.owner_id)->>'health')::int, 1000)
    from (select distinct mu.owner_id, bp.side
            from public.battle_participants bp
            join public.military_units mu on mu.id = bp.unit_id
           where bp.battle_id = p_battle) x
  on conflict (battle_id, player_id) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows;
end $function$;

-- 3. one firing phase: each living player shoots one enemy player
create or replace function public.battle_player_phase(p_battle uuid, p_round uuid, p_round_no int)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  a record; d record; h jsonb;
  v_dmg int; v_ammo numeric; v_cond int; v_weapon uuid; v_ammo_code text;
  v_broken boolean; v_scrap int; v_lead_price numeric;
  v_atk_damage int := 0; v_def_damage int := 0; v_hits int := 0; v_breaks int := 0;
begin
  perform public.battle_ensure_players(p_battle);
  select coalesce(base_price, 12) into v_lead_price from public.resources where code = 'lead';

  for a in select * from public.battle_players
            where battle_id = p_battle and current_health > 0
            order by side, player_id
  loop
    select bp.* into d
      from public.battle_players bp
     where bp.battle_id = p_battle
       and bp.side <> a.side
       and bp.current_health > 0
     order by public.roll01(p_battle::text || ':' || p_round_no::text || ':' ||
                            a.player_id::text || ':' || bp.player_id::text)
     limit 1;
    if d.player_id is null then continue; end if;

    h := public.combat_hit(a.player_id, d.player_id,
           p_battle::text || ':' || p_round_no::text || ':' || a.player_id::text || ':' || d.player_id::text);

    v_dmg := coalesce((h->>'damage')::int, 0);
    v_ammo := coalesce((h->>'ammo_used')::int, 0);
    v_cond := coalesce((h->>'condition_lost')::int, 0);
    v_weapon := nullif(h->>'weapon_id', '')::uuid;
    v_ammo_code := nullif(h->>'ammo_code', '');
    v_broken := coalesce((h->>'weapon_broken')::boolean, false);

    update public.battle_players
       set hits = hits + 1,
           crits = crits + case when coalesce((h->>'crit')::boolean, false) then 1 else 0 end,
           misses = misses + case when coalesce((h->>'hit')::boolean, false) then 0 else 1 end,
           dodges = dodges + case when coalesce((h->>'dodged')::boolean, false) then 1 else 0 end,
           damage_dealt = damage_dealt + v_dmg,
           ammo_used = ammo_used + v_ammo,
           crates = crates + case when coalesce((h->>'crate')::boolean, false) then 1 else 0 end
                               + case when coalesce((h->>'elite_crate')::boolean, false) then 1 else 0 end
     where battle_id = p_battle and player_id = a.player_id;

    if v_ammo > 0 and v_ammo_code is not null then
      update public.player_inventory
         set quantity = greatest(0, quantity - v_ammo)
       where player_id = a.player_id and resource_code = v_ammo_code;
    end if;

    if v_weapon is not null and v_cond > 0 then
      update public.player_weapons
         set condition = greatest(0, condition - v_cond)
       where id = v_weapon;
      if v_broken then
        update public.player_weapons set broken_at = public.game_now()
         where id = v_weapon and broken_at is null;
        if found then
          v_breaks := v_breaks + 1;
          v_scrap := greatest(1, round(
            coalesce((select value from public.weapon_types t
                        join public.player_weapons w on w.weapon_code = t.code
                       where w.id = v_weapon), 0)
            * coalesce((public.cfg('military')->>'broken_weapon_scrap_ratio')::numeric, 0.225)
            / greatest(v_lead_price, 1))::int);
          insert into public.player_inventory(player_id, resource_code, quantity)
          values (a.player_id, 'lead', v_scrap)
          on conflict (player_id, resource_code) do update
            set quantity = public.player_inventory.quantity + excluded.quantity;
          perform public.emit_event('weapon_broken', v_weapon,
            jsonb_build_object('player', a.player_id, 'scrap_lead', v_scrap));
        end if;
      end if;
    end if;

    if coalesce((h->>'crate')::boolean, false) then
      insert into public.player_crates(player_id, kind, quantity) values (a.player_id, 'crate', 1)
      on conflict (player_id, kind) do update set quantity = public.player_crates.quantity + 1;
    end if;
    if coalesce((h->>'elite_crate')::boolean, false) then
      insert into public.player_crates(player_id, kind, quantity) values (a.player_id, 'elite_crate', 1)
      on conflict (player_id, kind) do update set quantity = public.player_crates.quantity + 1;
    end if;

    if v_dmg > 0 then
      update public.battle_players
         set current_health = greatest(0, current_health - v_dmg),
             damage_taken = damage_taken + v_dmg,
             defeated_at = case when current_health - v_dmg <= 0 then public.game_now() else defeated_at end
       where battle_id = p_battle and player_id = d.player_id;
      update public.players set career_damage = career_damage + v_dmg where id = a.player_id;
    end if;

    if a.side = 'attacker' then v_atk_damage := v_atk_damage + v_dmg;
    else v_def_damage := v_def_damage + v_dmg; end if;
    v_hits := v_hits + 1;
  end loop;

  return jsonb_build_object('hits', v_hits, 'attacker_damage', v_atk_damage,
                            'defender_damage', v_def_damage, 'weapons_broken', v_breaks);
end $function$;

-- 4. the pre-battle check: everything the server knows before a shot is fired
create or replace function public.view_battle_ready(p_from_region uuid, p_target_region uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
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
  if abs(v_from.x - v_target.x) + abs(v_from.y - v_target.y) <> 1 then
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
end $function$;

-- 5. my side of a battle
create or replace function public.view_my_battles()
returns jsonb
language plpgsql
stable security definer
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
      ) order by b.starts_at desc)
      from public.battle_players bp
      join public.battles b on b.id = bp.battle_id
      join public.regions r on r.id = b.region_id
     where bp.player_id = v_player and b.status = 'active'
    ), '[]'::jsonb),
    'crates', coalesce((
      select jsonb_object_agg(kind, quantity) from public.player_crates where player_id = v_player
    ), '{}'::jsonb)
  );
end $function$;

-- 6. choose the weapon you fight with
create or replace function public.cmd_equip_weapon(p_weapon uuid, p_key text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare p public.players; v_prev jsonb;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'equip_weapon', p_key);
  if v_prev is not null then return v_prev; end if;
  if not exists (select 1 from public.player_weapons
                  where id = p_weapon and player_id = p.id and broken_at is null and condition > 0) then
    raise exception 'weapon_not_usable';
  end if;
  insert into public.player_loadout(player_id, weapon_id, updated_at)
  values (p.id, p_weapon, public.game_now())
  on conflict (player_id) do update set weapon_id = excluded.weapon_id, updated_at = excluded.updated_at;
  return public.receipt_put(p.id, 'equip_weapon', p_key, jsonb_build_object('ok', true, 'weapon', p_weapon));
end $function$;

-- 7. open a crate: the weapon drop chance is the rule in the military block
create or replace function public.cmd_open_crate(p_kind text, p_key text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  p public.players; v_prev jsonb; v_have int; v_chance numeric; v_roll numeric;
  v_code text; v_cond int;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'open_crate', p_key);
  if v_prev is not null then return v_prev; end if;
  if p_kind not in ('crate','elite_crate') then raise exception 'unknown_crate'; end if;

  select quantity into v_have from public.player_crates
   where player_id = p.id and kind = p_kind for update;
  if coalesce(v_have, 0) < 1 then raise exception 'no_crate'; end if;

  update public.player_crates set quantity = quantity - 1 where player_id = p.id and kind = p_kind;

  v_chance := coalesce((public.cfg('military')->>'weapons_from_crates_chance')::numeric, 30);
  if p_kind = 'elite_crate' then v_chance := least(100, v_chance * 2); end if;
  v_roll := public.roll01(p.id::text || ':' || p_key || ':crate') * 100;

  if v_roll < v_chance then
    select code into v_code from public.weapon_types
     order by public.roll01(p.id::text || ':' || p_key || ':weapon') * (sort_order * sort_order) desc
     limit 1;
    v_cond := 60 + floor(public.roll01(p.id::text || ':' || p_key || ':cond') * 41)::int;
    perform public.add_player_weapon(p.id, v_code, v_cond, 'crate');
    return public.receipt_put(p.id, 'open_crate', p_key,
      jsonb_build_object('ok', true, 'weapon', v_code, 'condition', v_cond));
  end if;

  update public.player_inventory set quantity = quantity + 20
   where player_id = p.id and resource_code = 'lead';
  if not found then
    insert into public.player_inventory(player_id, resource_code, quantity) values (p.id, 'lead', 20);
  end if;
  return public.receipt_put(p.id, 'open_crate', p_key, jsonb_build_object('ok', true, 'weapon', null, 'lead', 20));
end $function$;

CREATE OR REPLACE FUNCTION public.battle_run_round(p_battle uuid, p_slot timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  b public.battles;
  v_round_no int;
  v_round uuid;
  r record;
  v_atk_units int[];
  v_def_units int[];
  v_atk_total int;
  v_def_total int;
  v_atk_damage int;
  v_def_damage int;
  v_reduction numeric;
  v_unit record;
  v_remaining int;
  v_take int;
  v_phase jsonb;
begin
  select * into b from public.battles where id = p_battle for update;
  if not found or b.status <> 'active' then return; end if;
  if p_slot < b.starts_at then return; end if;

  v_round_no := floor(extract(epoch from (least(p_slot, b.ends_at) - b.starts_at)) / (public.cfg_i('battle_round_minutes') * 60))::int + 1;

  insert into public.battle_rounds(battle_id, round_number, executed_at)
  values (p_battle, v_round_no, public.game_now())
  on conflict (battle_id, round_number) do nothing
  returning id into v_round;

  if v_round is null then
    -- this round already happened; the only thing left is resolution
    if p_slot >= b.ends_at then perform public.battle_resolve(p_battle); end if;
    return;
  end if;

  select coalesce(sum(public.unit_stat(mu.unit_type,'attack')
           * case when bp.morale < 10 then 0
                  when bp.morale < 25 then 0.7
                  else 1 + (bp.morale - 50) / 100.0 end
           * (bp.current_health::numeric / greatest(public.unit_stat(mu.unit_type,'health'),1))), 0)::int
    into v_atk_total
    from public.battle_participants bp
    join public.military_units mu on mu.id = bp.unit_id
   where bp.battle_id = p_battle and bp.side = 'attacker' and bp.current_health > 0;

  select coalesce(sum(public.unit_stat(mu.unit_type,'defense')
           * case when bp.morale < 10 then 0.5
                  when bp.morale < 25 then 0.8
                  else 1 + (bp.morale - 50) / 100.0 end
           * (bp.current_health::numeric / greatest(public.unit_stat(mu.unit_type,'health'),1))), 0)::int
    into v_def_total
    from public.battle_participants bp
    join public.military_units mu on mu.id = bp.unit_id
   where bp.battle_id = p_battle and bp.side = 'defender' and bp.current_health > 0;

  -- defender armour reduces incoming damage, capped at 75%
  v_reduction := least(0.75, v_def_total::numeric / (v_def_total + 100));
  v_atk_damage := greatest(1, round(v_atk_total * (1 - v_reduction))::int);
  v_reduction := least(0.75, v_atk_total::numeric / (v_atk_total + 100));
  v_def_damage := greatest(1, round(v_def_total * (1 - v_reduction))::int);

  -- defenders take the attacker's damage
  v_remaining := v_atk_damage;
  for v_unit in select * from public.battle_participants
                where battle_id = p_battle and side = 'defender' and current_health > 0
                order by current_health desc loop
    exit when v_remaining <= 0;
    v_take := least(v_remaining, v_unit.current_health);
    update public.battle_participants set current_health = current_health - v_take
     where battle_id = p_battle and unit_id = v_unit.unit_id;
    update public.military_units set health = greatest(0, health - v_take) where id = v_unit.unit_id;
    insert into public.battle_damage(round_id, attacking_unit_id, defending_unit_id, damage)
    values (v_round, (select unit_id from public.battle_participants
                       where battle_id = p_battle and side = 'attacker' order by unit_id limit 1),
            v_unit.unit_id, v_take);
    v_remaining := v_remaining - v_take;
  end loop;

  -- attackers take the defender's damage
  v_remaining := v_def_damage;
  for v_unit in select * from public.battle_participants
                where battle_id = p_battle and side = 'attacker' and current_health > 0
                order by current_health desc loop
    exit when v_remaining <= 0;
    v_take := least(v_remaining, v_unit.current_health);
    update public.battle_participants set current_health = current_health - v_take
     where battle_id = p_battle and unit_id = v_unit.unit_id;
    update public.military_units set health = greatest(0, health - v_take) where id = v_unit.unit_id;
    insert into public.battle_damage(round_id, attacking_unit_id, defending_unit_id, damage)
    values (v_round, v_unit.unit_id,
            (select unit_id from public.battle_participants
              where battle_id = p_battle and side = 'defender' order by unit_id limit 1), v_take);
    v_remaining := v_remaining - v_take;
  end loop;

  -- players fire before the round closes: one hit each, resolved by the hit formula
  v_phase := public.battle_player_phase(p_battle, v_round, v_round_no);

  update public.battle_participants set morale = greatest(0, morale - 3) where battle_id = p_battle;
  update public.military_units set status = 'destroyed'
   where health <= 0 and id in (select unit_id from public.battle_participants where battle_id = p_battle);

  for r in select mu.owner_id from public.military_units mu
            join public.battle_participants bp on bp.unit_id = mu.id
           where bp.battle_id = p_battle and mu.owner_id not in
                 (select id from public.players where is_npc = true) group by mu.owner_id loop
    perform public.record_mission_event(r.owner_id, 'battle_round', 1, p_battle);
    perform public.award_xp(r.owner_id, public.cfg_i('xp_battle_round'), 'battle_round');
  end loop;

  perform public.emit_event('battle_round', p_battle,
    jsonb_build_object('round', v_round_no, 'attacker_damage', v_atk_damage, 'defender_damage', v_def_damage,
                       'players', v_phase));

  if p_slot >= b.ends_at then perform public.battle_resolve(p_battle); end if;
end $function$
;

commit;
