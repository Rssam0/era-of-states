-- 51_view_my_combat.sql
-- What the army screen shows: the weapon in hand, the ammunition behind it, and the
-- numbers the server will use for the next hit. Read-only; the client decides nothing.

\set ON_ERROR_STOP on
begin;

create or replace function public.view_my_combat()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare v_player uuid := public.current_player_id(); v_c jsonb;
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  v_c := public.player_combat(v_player);
  return v_c || jsonb_build_object(
    'crates', coalesce((select jsonb_object_agg(kind, quantity) from public.player_crates
                         where player_id = v_player), '{}'::jsonb),
    'equipped_id', (select weapon_id from public.player_loadout where player_id = v_player),
    'weapons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id, 'code', w.weapon_code, 'name_ar', t.name_ar, 'condition', w.condition,
        'damage_min', t.damage_min, 'damage_max', t.damage_max, 'crit_min', t.crit_min,
        'crit_max', t.crit_max, 'ammo_code', t.ammo_code, 'value', t.value,
        'broken', w.broken_at is not null, 'equipped', w.id = (select weapon_id from public.player_loadout where player_id = v_player))
        order by t.sort_order, w.condition desc)
        from public.player_weapons w join public.weapon_types t on t.code = w.weapon_code
       where w.player_id = v_player), '[]'::jsonb)
  );
end $function$;

commit;
