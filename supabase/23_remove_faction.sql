-- 23_remove_faction.sql
-- The reference shows no faction mechanic: the real game is countries, alliances, military units
-- and parties. الجبهة الشرقية (FRN) was a seed placeholder with one NPC and no land. Remove it,
-- and give its NPC a real country so no row is orphaned.

\set ON_ERROR_STOP on
begin;

create schema if not exists backup_unify;
create table if not exists backup_unify.country_frn as
  select * from countries where id = '22222222-2222-2222-2222-222222222222';
create table if not exists backup_unify.players_frn as
  select * from players where citizenship_country_id = '22222222-2222-2222-2222-222222222222';

update players
   set citizenship_country_id = (select id from countries where code = 'EG'),
       home_country_id        = (select id from countries where code = 'EG')
 where citizenship_country_id = '22222222-2222-2222-2222-222222222222';

delete from national_budgets      where country_id = '22222222-2222-2222-2222-222222222222';
delete from national_debt         where country_id = '22222222-2222-2222-2222-222222222222';
delete from tax_policies          where country_id = '22222222-2222-2222-2222-222222222222';
delete from congress_seats        where country_id = '22222222-2222-2222-2222-222222222222';
delete from government_officials  where country_id = '22222222-2222-2222-2222-222222222222';
delete from government_laws       where country_id = '22222222-2222-2222-2222-222222222222';
delete from diplomatic_reputation where country_id = '22222222-2222-2222-2222-222222222222';
delete from diplomatic_relations  where country_a = '22222222-2222-2222-2222-222222222222' or country_b = '22222222-2222-2222-2222-222222222222';
delete from citizenship_history   where old_country_id = '22222222-2222-2222-2222-222222222222' or new_country_id = '22222222-2222-2222-2222-222222222222';
delete from country_claims        where country_id = '22222222-2222-2222-2222-222222222222';
delete from regions               where country_core_id = '22222222-2222-2222-2222-222222222222';
delete from countries             where id = '22222222-2222-2222-2222-222222222222';

commit;

select (select count(*) from countries) countries,
       (select count(*) from regions) regions,
       (select count(*) from countries where is_faction) faction_countries,
       (select count(*) from players where is_npc) npc_players;
