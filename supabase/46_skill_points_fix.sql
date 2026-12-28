-- 46_skill_points_fix.sql
-- Level n costs n points, so reaching a level costs the sum from start_level+1 to level.
-- The first version summed 1..(level-start) instead, which undercharged the points spent.

\set ON_ERROR_STOP on

create or replace function public.skill_points_spent(p_player uuid)
returns int
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce(sum(
           (l.level * (l.level + 1) / 2) - (d.start_level * (d.start_level + 1) / 2)
         ), 0)::int
    from public.player_skill_levels l
    join public.skill_defs d on d.code = l.skill_code
   where l.player_id = p_player;
$function$;

select public.skill_points_spent('b687fa87-7861-402e-abfc-9bfbe6e353e6') as spent_now;
