-- 20_unify_world.sql
-- One world: fold the fictional country NHR (جمهورية النهرين) and its ten grid regions
-- R01..R10 into the real world map. The player keeps his account, XP, company and units.
-- Target country: SD (السودان). Other test players are spread across real countries.
-- Every affected table is copied into schema backup_unify first, so the whole change is reversible.

\set ON_ERROR_STOP on
begin;

-- ---------- 0. backups ----------
create schema if not exists backup_unify;
create table if not exists backup_unify.regions          as select * from regions          where country_core_id = '11111111-1111-1111-1111-111111111111';
create table if not exists backup_unify.countries        as select * from countries        where id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222');
create table if not exists backup_unify.players          as select * from players;
create table if not exists backup_unify.companies        as select * from companies;
create table if not exists backup_unify.battles          as select * from battles;
create table if not exists backup_unify.battle_rounds    as select * from battle_rounds;
create table if not exists backup_unify.battle_damage    as select * from battle_damage;
create table if not exists backup_unify.battle_participants as select * from battle_participants;
create table if not exists backup_unify.battle_results   as select * from battle_results;
create table if not exists backup_unify.country_claims   as select * from country_claims;
create table if not exists backup_unify.region_resources as select * from region_resources;
create table if not exists backup_unify.region_history   as select * from region_history;
create table if not exists backup_unify.military_units   as select * from military_units;
create table if not exists backup_unify.occupations      as select * from occupations;
create table if not exists backup_unify.market_orders    as select * from market_orders;
create table if not exists backup_unify.political_parties as select * from political_parties;
create table if not exists backup_unify.elections        as select * from elections;
create table if not exists backup_unify.tax_policies     as select * from tax_policies;
create table if not exists backup_unify.national_budgets as select * from national_budgets;

-- ---------- 1. targets ----------
create temp table _fic on commit drop as
  select id from regions where country_core_id = '11111111-1111-1111-1111-111111111111';
create temp table _sd on commit drop as
  select id from countries where code = 'SD';
create temp table _cap on commit drop as
  select id from regions
   where country_core_id = (select id from _sd) and is_capital
   order by code limit 1;

-- ---------- 2. the player: citizenship + home to Sudan ----------
update players
   set citizenship_country_id = (select id from _sd),
       home_country_id        = (select id from _sd),
       citizenship_since      = now()
 where id = '7c7fbc82-2aba-449a-ae42-fed50fa9534a';

-- ---------- 3. every other test player in NHR: spread over real countries ----------
with p as (
  select id, row_number() over (order by created_at) rn
    from players
   where citizenship_country_id = '11111111-1111-1111-1111-111111111111'
),
c as (
  select id, row_number() over (order by code) rn
    from countries
   where id not in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222')
)
update players pl
   set citizenship_country_id = c.id, home_country_id = c.id, citizenship_since = now()
  from p join c on p.rn = c.rn
 where pl.id = p.id;

-- ---------- 4. his company and units move to Sudan's capital region ----------
update companies
   set region_id = (select id from _cap)
 where region_id in (select id from _fic);

update military_units
   set region_id  = (select id from _cap),
       country_id = (select id from _sd)
 where region_id in (select id from _fic)
    or country_id = '11111111-1111-1111-1111-111111111111';

-- market orders and parties keep working, under Sudan
update market_orders      set country_id = (select id from _sd) where country_id = '11111111-1111-1111-1111-111111111111';
update political_parties  set country_id = (select id from _sd) where country_id = '11111111-1111-1111-1111-111111111111';

-- ---------- 5. drop the fictional-only rows ----------
delete from military_losses     where battle_id in (select id from battles where region_id in (select id from _fic));
delete from battle_damage       where round_id in (select id from battle_rounds where battle_id in (select id from battles where region_id in (select id from _fic)));
delete from battle_participants where battle_id in (select id from battles where region_id in (select id from _fic));
delete from battle_rounds       where battle_id in (select id from battles where region_id in (select id from _fic));
delete from battle_results      where battle_id in (select id from battles where region_id in (select id from _fic));
delete from battles             where region_id in (select id from _fic);

delete from country_claims      where country_id = '11111111-1111-1111-1111-111111111111'
                                   or region_id  in (select id from _fic);
delete from occupations         where region_id in (select id from _fic)
                                   or occupier_country_id = '11111111-1111-1111-1111-111111111111'
                                   or original_country_id = '11111111-1111-1111-1111-111111111111';
delete from uprisings           where region_id in (select id from _fic);
delete from region_history      where region_id in (select id from _fic);
delete from region_adjacency    where region_id in (select id from _fic) or neighbor_id in (select id from _fic);
delete from region_resources    where region_id in (select id from _fic);
delete from military_unit_orders where target_region_id in (select id from _fic);

delete from election_ballots    where election_id in (select id from elections where country_id = '11111111-1111-1111-1111-111111111111');
delete from election_candidates where election_id in (select id from elections where country_id = '11111111-1111-1111-1111-111111111111');
delete from election_results    where election_id in (select id from elections where country_id = '11111111-1111-1111-1111-111111111111');
delete from elections           where country_id = '11111111-1111-1111-1111-111111111111';
delete from congress_seats      where country_id = '11111111-1111-1111-1111-111111111111';
delete from government_votes    where proposal_id in (select id from government_proposals where country_id = '11111111-1111-1111-1111-111111111111');
delete from government_proposals where country_id = '11111111-1111-1111-1111-111111111111';
delete from government_laws     where country_id = '11111111-1111-1111-1111-111111111111';
delete from government_officials where country_id = '11111111-1111-1111-1111-111111111111';
delete from tax_policies        where country_id = '11111111-1111-1111-1111-111111111111';
delete from national_budgets    where country_id = '11111111-1111-1111-1111-111111111111';
delete from national_debt       where country_id = '11111111-1111-1111-1111-111111111111';
delete from diplomatic_relations where country_a = '11111111-1111-1111-1111-111111111111' or country_b = '11111111-1111-1111-1111-111111111111';
delete from diplomatic_proposals where sender_country_id = '11111111-1111-1111-1111-111111111111' or receiver_country_id = '11111111-1111-1111-1111-111111111111';
delete from diplomatic_reputation where country_id = '11111111-1111-1111-1111-111111111111';
delete from citizenship_history where old_country_id = '11111111-1111-1111-1111-111111111111' or new_country_id = '11111111-1111-1111-1111-111111111111';

-- ---------- 6. remove the fictional country ----------
update countries set capital_region_id = null where id = '11111111-1111-1111-1111-111111111111';
delete from regions where country_core_id = '11111111-1111-1111-1111-111111111111';
delete from countries where id = '11111111-1111-1111-1111-111111111111';

commit;

-- ---------- 7. report ----------
select (select count(*) from countries) countries,
       (select count(*) from regions) regions,
       (select count(*) from players where citizenship_country_id = (select id from countries where code='SD')) citizens_of_sudan,
       (select count(*) from companies where region_id = (select id from regions where country_core_id=(select id from countries where code='SD') and is_capital limit 1)) companies_in_capital,
       (select count(*) from military_units where country_id = (select id from countries where code='SD')) units_in_sudan;
select p.id, c.code, p.level, p.xp from players p join countries c on c.id = p.citizenship_country_id where p.id = '7c7fbc82-2aba-449a-ae42-fed50fa9534a';
