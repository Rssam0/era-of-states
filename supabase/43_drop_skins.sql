-- 43_drop_skins.sql
-- Skins are cancelled by the owner's instruction. Remove the skin objects so the
-- build carries only what he asked for; weapons, ammunition and the rules stay.

\set ON_ERROR_STOP on
begin;

drop function if exists public.cmd_equip_skin(uuid, text);
drop function if exists public.grant_skin(uuid, text);

alter table public.player_weapons drop column if exists skin_code;
drop table if exists public.player_skins;
drop table if exists public.skin_items;

create or replace function public.view_my_arsenal()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_player uuid := public.current_player_id();
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'weapons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id, 'code', w.weapon_code, 'name_ar', t.name_ar,
        'condition', w.condition, 'damage_min', t.damage_min, 'damage_max', t.damage_max,
        'ammo_code', t.ammo_code, 'value', t.value
      ) order by t.sort_order, w.acquired_at)
      from public.player_weapons w
      join public.weapon_types t on t.code = w.weapon_code
     where w.player_id = v_player
    ), '[]'::jsonb),
    'ammo', coalesce((
      select jsonb_agg(jsonb_build_object('code', pi.resource_code, 'name_ar', r.name_ar, 'quantity', pi.quantity) order by r.name_ar)
        from public.player_inventory pi join public.resources r on r.code = pi.resource_code
       where pi.player_id = v_player and pi.resource_code in ('light_ammo','ammo','heavy_ammo','lead')
    ), '[]'::jsonb)
  );
end $function$;

revoke all on function public.view_my_arsenal() from public;
grant execute on function public.view_my_arsenal() to authenticated;

commit;

select (select count(*) from public.weapon_types) as weapons,
       (select count(*) from information_schema.tables where table_name in ('skin_items','player_skins')) as skin_tables_left,
       (select count(*) from public.resources where code in ('lead','light_ammo','ammo','heavy_ammo')) as ammo_resources;
