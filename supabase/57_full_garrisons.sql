-- 57_full_garrisons.sql
-- One garrison player per border region died in two rounds and left twenty-eight minutes of
-- empty battle. Battles are decided by numbers, so there are three garrison players on the
-- border now, same one tier of gear each, and player battle health is scaled so a hit is a
-- fraction of a pool rather than most of it: health x 40 instead of x 10.

\set ON_ERROR_STOP on
begin;

update public.world_configuration
   set value = value || '{"health_multiplier": 40}'::jsonb
 where key = 'combat';

insert into public.profiles(id, username, is_system)
select v.id, v.username, true
  from (values ('5a000000-0000-4000-8000-000000000001'::uuid, 'حامية الحدود ٢'),
               ('5a000000-0000-4000-8000-000000000002'::uuid, 'حامية الحدود ٣')) v(id, username)
 where not exists (select 1 from public.profiles f where f.id = v.id);

insert into public.players(id, citizenship_country_id, home_country_id, level, xp, is_npc, status)
select v.id, (select current_controller_id from public.regions where id = 'a173b554-fa23-544f-ba97-b7caa217ea62'),
       (select current_controller_id from public.regions where id = 'a173b554-fa23-544f-ba97-b7caa217ea62'),
       1, 0, true, 'active'
  from (values ('5a000000-0000-4000-8000-000000000001'::uuid, 'حامية الحدود ٢'),
               ('5a000000-0000-4000-8000-000000000002'::uuid, 'حامية الحدود ٣')) v(id, username)
 where not exists (select 1 from public.players p where p.id = v.id);

insert into public.player_stats(player_id, health, hunger, energy, morale)
select p.id, 100, 100, 100, 100 from public.players p
 where p.id in ('5a000000-0000-4000-8000-000000000001','5a000000-0000-4000-8000-000000000002')
   and not exists (select 1 from public.player_stats s where s.player_id = p.id);

insert into public.player_weapons(player_id, weapon_code, condition, source)
select p.id, 'rifle', 100, 'garrison' from public.players p
 where p.id in ('5a000000-0000-4000-8000-000000000001','5a000000-0000-4000-8000-000000000002')
   and not exists (select 1 from public.player_weapons w where w.player_id = p.id and w.weapon_code = 'rifle');

insert into public.player_inventory(player_id, resource_code, quantity)
select p.id, 'ammo', 500 from public.players p
 where p.id in ('5a000000-0000-4000-8000-000000000001','5a000000-0000-4000-8000-000000000002')
on conflict (player_id, resource_code) do update
  set quantity = greatest(public.player_inventory.quantity, excluded.quantity);

insert into public.military_units(country_id, owner_id, region_id, unit_type, health, morale, supply, status)
select r.current_controller_id, p.id, r.id, 'infantry', 100, 100, 100, 'garrison'
  from public.regions r
  cross join public.players p
 where r.id in ('a173b554-fa23-544f-ba97-b7caa217ea62',
                'dc9dd32d-0885-5721-974a-dfcb296d96f4',
                'f8b9312f-4a18-5ae9-9977-5abba5ceec44')
   and p.id in ('5a000000-0000-4000-8000-000000000001','5a000000-0000-4000-8000-000000000002')
   and not exists (select 1 from public.military_units u
                    where u.region_id = r.id and u.owner_id = p.id);

commit;

select (select count(distinct owner_id) from public.military_units
         where region_id = 'a173b554-fa23-544f-ba97-b7caa217ea62') as players_in_hajar_lamis,
       (select value->>'health_multiplier' from public.world_configuration where key = 'combat') as health_multiplier,
       (select public.player_combat('5a000000-0000-4000-8000-000000000001')->>'health') as new_player_health;
