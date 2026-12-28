-- 53_empty_side_fix.sql
-- A battle against a region with no defending units crashed the round: the damage row
-- asked for a defending unit id that did not exist. The row is written only when the
-- opposite side has a unit, so an undefended region resolves instead of erroring.

\set ON_ERROR_STOP on
begin;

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
    select v_round, x.unit_id, v_unit.unit_id, v_take
      from (select unit_id from public.battle_participants
             where battle_id = p_battle and side = 'attacker' order by unit_id limit 1) x;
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
    select v_round, v_unit.unit_id, x.unit_id, v_take
      from (select unit_id from public.battle_participants
             where battle_id = p_battle and side = 'defender' order by unit_id limit 1) x;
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
