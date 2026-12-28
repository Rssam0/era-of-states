-- 58_hits_counter.sql
-- "hits" counted every shot fired, so a card could show six hits and six misses out of six
-- shots. It counts landed hits now; misses still count the rest.

\set ON_ERROR_STOP on
begin;

CREATE OR REPLACE FUNCTION public.battle_player_phase(p_battle uuid, p_round uuid, p_round_no integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
       set hits = hits + case when coalesce((h->>'hit')::boolean, false) then 1 else 0 end,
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
    v_hits := v_hits + case when coalesce((h->>'hit')::boolean, false) then 1 else 0 end;
  end loop;

  return jsonb_build_object('hits', v_hits, 'attacker_damage', v_atk_damage,
                            'defender_damage', v_def_damage, 'weapons_broken', v_breaks);
end $function$
;

commit;
