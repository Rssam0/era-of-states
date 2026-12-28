-- 44_skills.sql
-- The progression spine: 13 skills, 0..10 levels, level n costs n points,
-- 4 points at start and 4 more per player level. Every number is data.

\set ON_ERROR_STOP on
begin;

create table if not exists public.skill_defs (
  code text primary key,
  name_ar text not null,
  kind text not null check (kind in ('economic','war')),
  base_value int not null,
  per_level int not null,
  max_level int not null default 10,
  start_level int not null default 0,
  unlock_level int not null default 1,
  unit_ar text not null default '',
  description_ar text not null default '',
  sort_order int not null default 0
);

insert into public.skill_defs (code, name_ar, kind, base_value, per_level, max_level, start_level, unlock_level, unit_ar, description_ar, sort_order) values
  ('energy',          'الطاقة',        'economic', 100, 10, 10, 1,  1, '',   'أقصى طاقة لديك، وتُستهلك في العمل.', 1),
  ('production',      'الإنتاج',       'economic',  30,  3, 10, 1,  1, '',   'نقاط الإنتاج لكل عمل في الشركة.', 2),
  ('companies',       'الشركات',       'economic',   2,  1, 10, 1,  1, '',   'أقصى عدد شركات تملكها.', 3),
  ('management',      'الإدارة',       'economic',   1,  1, 10, 1,  1, '',   'إنتاج العمال واحتمال الأحداث وبطاقات التدريب.', 4),
  ('stamina',         'التحمّل',       'economic', 100,  0,  1, 1,  1, '',   'قيمة ثابتة في الإعداد الحالي.', 5),
  ('attack',          'الهجوم',        'war',      100, 25, 10, 1,  1, '',   'أساس الضرر في كل ضربة.', 6),
  ('precision',       'الدقة',         'war',       50,  5, 10, 0,  1, '',   'احتمال إصابة الهدف، وكل نقطة فوق ١٠٠ تصبح ٤ هجوم.', 7),
  ('criticalChance',  'فرصة الحرج',    'war',       10,  5, 10, 0,  5, '٪',  'احتمال الضربة الحاسمة.', 8),
  ('criticalDamages', 'قوة الحرج',     'war',      100, 20, 10, 0, 10, '٪',  'مضاعف ضرر الضربة الحاسمة.', 9),
  ('armor',           'الدرع',         'war',        0,  6, 10, 0,  5, '',   'يقلل الصحة المفقودة في كل ضربة.', 10),
  ('dodge',           'المراوغة',      'war',        0,  4, 10, 0, 10, '',   'احتمال تفادي الضربة وضياع سلاح الخصم.', 11),
  ('health',          'الصحة',         'war',      100, 10, 10, 0,  5, '',   'أقصى صحة لديك.', 12),
  ('hunger',          'الجوع',         'war',        4,  1, 10, 0, 10, '',   'أقصى جوع لديك، ويُصرف على الوجبات.', 13)
on conflict (code) do update set
  name_ar = excluded.name_ar, kind = excluded.kind, base_value = excluded.base_value,
  per_level = excluded.per_level, max_level = excluded.max_level, start_level = excluded.start_level,
  unlock_level = excluded.unlock_level, unit_ar = excluded.unit_ar,
  description_ar = excluded.description_ar, sort_order = excluded.sort_order;

create table if not exists public.player_skill_levels (
  player_id uuid not null references public.players(id) on delete cascade,
  skill_code text not null references public.skill_defs(code),
  level int not null check (level between 0 and 10),
  primary key (player_id, skill_code)
);
alter table public.player_skill_levels enable row level security;

insert into public.world_configuration (key, value)
values ('skills', '{"points_at_start": 4, "points_per_player_level": 4, "level_cost_multiplier": 1}'::jsonb)
on conflict (key) do update set value = public.world_configuration.value || excluded.value;

-- a new player starts with the starting levels free
create or replace function public.init_player_skills(p_player uuid)
returns void
language sql
security definer
set search_path to 'public'
as $function$
  insert into public.player_skill_levels(player_id, skill_code, level)
  select p_player, d.code, d.start_level from public.skill_defs d
  on conflict (player_id, skill_code) do nothing;
$function$;

create or replace function public.skill_points_earned(p_player uuid)
returns int
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce((public.cfg('skills')->>'points_at_start')::int, 4)
       + coalesce((public.cfg('skills')->>'points_per_player_level')::int, 4) * greatest(coalesce(p.level, 1) - 1, 0)
    from public.players p where p.id = p_player;
$function$;

create or replace function public.skill_points_spent(p_player uuid)
returns int
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce(sum(greatest(l.level - d.start_level, 0) * (greatest(l.level - d.start_level, 0) + 1) / 2), 0)::int
    from public.player_skill_levels l
    join public.skill_defs d on d.code = l.skill_code
   where l.player_id = p_player;
$function$;

create or replace function public.player_skill_value(p_player uuid, p_skill text)
returns int
language sql
stable
security definer
set search_path to 'public'
as $function$
  select d.base_value + d.per_level * coalesce((select l.level from public.player_skill_levels l
                                                 where l.player_id = p_player and l.skill_code = d.code), d.start_level)
    from public.skill_defs d where d.code = p_skill;
$function$;

create or replace function public.cmd_skill_upgrade(p_skill text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_player uuid := public.current_player_id();
  v_def public.skill_defs;
  v_level int;
  v_points int;
  v_cost int;
  v_player_level int;
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  select * into v_def from public.skill_defs where code = p_skill;
  if not found then raise exception 'unknown_skill'; end if;
  perform public.init_player_skills(v_player);
  select level into v_player_level from public.players where id = v_player;
  if v_player_level < v_def.unlock_level then raise exception 'skill_locked'; end if;
  select level into v_level from public.player_skill_levels where player_id = v_player and skill_code = p_skill;
  if coalesce(v_level, v_def.start_level) >= v_def.max_level then raise exception 'skill_maxed'; end if;
  v_cost := (coalesce(v_level, v_def.start_level) + 1) * coalesce((public.cfg('skills')->>'level_cost_multiplier')::int, 1);
  v_points := public.skill_points_earned(v_player) - public.skill_points_spent(v_player);
  if v_points < v_cost then raise exception 'not_enough_points'; end if;
  update public.player_skill_levels set level = coalesce(v_level, v_def.start_level) + 1
   where player_id = v_player and skill_code = p_skill;
  return jsonb_build_object('ok', true, 'skill', p_skill, 'level', coalesce(v_level, v_def.start_level) + 1,
                            'spent', v_cost, 'points_left', v_points - v_cost);
end $function$;

create or replace function public.view_my_skills()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_player uuid := public.current_player_id();
  v_level int;
  v_points int;
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  perform public.init_player_skills(v_player);
  select level into v_level from public.players where id = v_player;
  v_points := public.skill_points_earned(v_player) - public.skill_points_spent(v_player);
  return jsonb_build_object(
    'points', v_points,
    'points_earned', public.skill_points_earned(v_player),
    'points_spent', public.skill_points_spent(v_player),
    'player_level', v_level,
    'skills', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', d.code, 'name_ar', d.name_ar, 'kind', d.kind,
        'level', l.level, 'max_level', d.max_level, 'start_level', d.start_level,
        'value', d.base_value + d.per_level * l.level,
        'next_value', case when l.level < d.max_level then d.base_value + d.per_level * (l.level + 1) else null end,
        'next_cost', case when l.level < d.max_level then (l.level + 1) else null end,
        'unlock_level', d.unlock_level,
        'locked', v_level < d.unlock_level,
        'affordable', (l.level < d.max_level) and (v_points >= (l.level + 1)),
        'unit_ar', d.unit_ar, 'description_ar', d.description_ar
      ) order by d.sort_order)
      from public.skill_defs d
      join public.player_skill_levels l on l.skill_code = d.code and l.player_id = v_player
    ), '[]'::jsonb)
  );
end $function$;

revoke all on function public.cmd_skill_upgrade(text) from public;
revoke all on function public.view_my_skills() from public;
grant execute on function public.cmd_skill_upgrade(text) to authenticated;
grant execute on function public.view_my_skills() to authenticated;

commit;

select (select count(*) from public.skill_defs) as skills,
       (select value from public.world_configuration where key = 'skills') as rules;
