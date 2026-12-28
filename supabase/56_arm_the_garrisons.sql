-- 56_arm_the_garrisons.sql
-- A fight against an unarmed defender is not a fight: it only ever shows the 40-flat rule.
-- The world's garrison player now carries one tier of gear, a rifle and its ammunition, and
-- the three regions of Chad that border Sudanese territory hold one garrison infantry each.

\set ON_ERROR_STOP on
begin;

insert into public.player_weapons(player_id, weapon_code, condition, source)
select '55555555-5555-5555-5555-555555555555', 'rifle', 100, 'garrison'
 where not exists (select 1 from public.player_weapons
                    where player_id = '55555555-5555-5555-5555-555555555555' and weapon_code = 'rifle');

insert into public.player_inventory(player_id, resource_code, quantity)
values ('55555555-5555-5555-5555-555555555555', 'ammo', 500)
on conflict (player_id, resource_code) do update
  set quantity = greatest(public.player_inventory.quantity, excluded.quantity);

insert into public.military_units(country_id, owner_id, region_id, unit_type, health, morale, supply, status)
select r.current_controller_id, '55555555-5555-5555-5555-555555555555', r.id, 'infantry', 100, 100, 100, 'garrison'
  from public.regions r
 where r.id in ('a173b554-fa23-544f-ba97-b7caa217ea62',
                'dc9dd32d-0885-5721-974a-dfcb296d96f4',
                'f8b9312f-4a18-5ae9-9977-5abba5ceec44')
   and not exists (select 1 from public.military_units u
                    where u.region_id = r.id and u.owner_id = '55555555-5555-5555-5555-555555555555');

commit;

select (select count(*) from public.player_weapons where player_id = '55555555-5555-5555-5555-555555555555') as garrison_weapons,
       (select quantity from public.player_inventory where player_id = '55555555-5555-5555-5555-555555555555' and resource_code = 'ammo') as garrison_ammo,
       (select count(*) from public.military_units where owner_id = '55555555-5555-5555-5555-555555555555' and status = 'garrison') as garrison_units;
