-- 45_ammo_rules_xp_curve.sql
-- Two rule blocks from the live game: how ammunition multiplies attack and what an
-- unloaded firearm does, and the real XP curve. Both as data.

\set ON_ERROR_STOP on
begin;

-- 1. ammunition as a multiplier, and the unloaded fallback
--    Source is a community codex built on engine tests, not an official document,
--    so these are editable rules, not gospel.
insert into public.world_configuration (key, value)
values ('military', '{
  "unloaded_attack": 40,
  "unloaded_keeps_crit": false,
  "unloaded_keeps_precision": false,
  "ammo_multiplier_light": 1.10,
  "ammo_multiplier_normal": 1.20,
  "ammo_multiplier_heavy": 1.40
}'::jsonb)
on conflict (key) do update set value = public.world_configuration.value || excluded.value;

-- 2. XP curve: XP needed to go from a level to the next
create table if not exists public.xp_curve (
  level int primary key,
  xp_needed int not null
);

insert into public.xp_curve (level, xp_needed)
select g,
  case
    when g between 2 and 4 then 100
    when g between 5 and 7 then 200
    when g = 8 then 300
    when g = 9 then 400
    when g between 10 and 25 then 400 + (g - 9) * 100
    when g between 26 and 30 then 2000
    when g between 31 and 40 then 2500
    when g between 41 and 50 then 3000
  end
from generate_series(2, 50) g
on conflict (level) do update set xp_needed = excluded.xp_needed;

-- the old progression function now reads the table, falling back to the old shape past 50
create or replace function public.xp_next_level(p_level int)
returns bigint
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce((select xp_needed::bigint from public.xp_curve where level = p_level + 1),
                  100::bigint + 100::bigint * greatest(p_level - 1, 0));
$function$;

insert into public.world_configuration (key, value)
values ('xp_sources', '{
  "daily_tasks": 10, "daily_xp_each": 10, "daily_bonus": 100,
  "weekly_tasks": 10, "weekly_xp_each": 30, "weekly_bonus": 300,
  "starter_tasks": 14, "starter_xp_each": 50, "starter_bonus": 500
}'::jsonb)
on conflict (key) do update set value = public.world_configuration.value || excluded.value;

commit;

select (select count(*) from public.xp_curve) as curve_rows,
       public.xp_next_level(1) as xp_1_to_2,
       public.xp_next_level(9) as xp_9_to_10,
       public.xp_next_level(25) as xp_25_to_26,
       public.xp_next_level(49) as xp_49_to_50,
       (select value from public.world_configuration where key = 'military') as military;
