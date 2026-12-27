-- 29_world_my_regions.sql
-- The client's world object carried no regions, so any screen that needed the player's own
-- country's regions had to fetch them separately (and some silently got an empty list).
-- Carry them by default: a handful of rows, no extra round trip.

\set ON_ERROR_STOP on
begin;

create or replace function public.view_world()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare p public.players; v_mine uuid;
begin
  p := public.require_player();
  v_mine := p.citizenship_country_id;
  return jsonb_build_object(
    'server_time', public.game_now(),
    'mine', v_mine,
    'countries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'code', c.code, 'name_ar', c.name_ar, 'continent', c.continent,
        'population', c.population, 'government_type', c.government_type,
        'is_faction', c.is_faction, 'is_mine', c.id = v_mine,
        'treasury', public.wallet_balance('country', c.id),
        'regions', (select count(*) from public.regions r where r.country_core_id = c.id),
        'held', (select count(*) from public.regions r where r.current_controller_id = c.id),
        'capital', (select r.name_ar from public.regions r where r.country_core_id = c.id and r.is_capital limit 1)
      ) order by c.name_ar)
      from public.countries c), '[]'::jsonb),
    'my_regions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'code', r.code, 'name_ar', r.name_ar, 'name_en', r.name_en,
        'controller', r.current_controller_id,
        'mine', r.current_controller_id = v_mine,
        'core_country', r.country_core_id,
        'terrain', r.terrain, 'population', r.population,
        'infrastructure', r.infrastructure, 'is_capital', r.is_capital,
        'x', r.x, 'y', r.y) order by r.is_capital desc, r.code)
      from public.regions r where r.country_core_id = v_mine), '[]'::jsonb),
    'totals', jsonb_build_object(
      'countries', (select count(*) from public.countries),
      'regions', (select count(*) from public.regions),
      'continents', (select count(distinct continent) from public.countries)
    )
  );
end $function$;

commit;
select jsonb_array_length(public.view_world() -> 'my_regions') as placeholder;
