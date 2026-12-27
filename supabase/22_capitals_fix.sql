-- 22_capitals_fix.sql
-- Capital flags were wrong almost everywhere: the seed flagged a country's largest admin-1
-- region as its capital. This adds Khartoum for Sudan, flags the five countries whose region
-- set does contain a capital region, and keeps countries.capital_region_id in step with the flag.
-- The remaining countries whose region set has no capital region at all are reported, not invented.

\set ON_ERROR_STOP on
begin;

-- ---------- Sudan: Khartoum ----------
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain,
                     population, infrastructure, x, y, is_capital, defense_level)
select 'SD-KH', 'الخرطوم', 'Khartoum', c.id,
       (select r.current_controller_id from regions r
         where r.country_core_id = c.id and r.current_controller_id is not null limit 1),
       'urban', 1200000, 60, 15.5007, 32.5599, true, 40
  from countries c
 where c.code = 'SD'
   and not exists (select 1 from regions r2 where r2.code = 'SD-KH');

update regions set is_capital = false
 where country_core_id = (select id from countries where code = 'SD')
   and code <> 'SD-KH';

-- his company and units sit in the capital, because that is where he is
update companies
   set region_id = (select id from regions where code = 'SD-KH')
 where region_id in (select id from regions where country_core_id = (select id from countries where code = 'SD'));

update military_units
   set region_id = (select id from regions where code = 'SD-KH')
 where country_id = (select id from countries where code = 'SD');

-- ---------- five countries whose capital region already exists ----------
create temp table _fix(country_code text, region_code text) on commit drop;
insert into _fix values
  ('ES', null), ('MA', null), ('MM', null), ('UA', null), ('YE', null);

update _fix f set region_code = (
  select r.code from regions r join countries c on c.id = r.country_core_id
   where c.code = f.country_code
     and (
       (f.country_code = 'ES' and r.name_en = 'Community of Madrid') or
       (f.country_code = 'MA' and r.name_en = 'Rabat-Salé-Kénitra') or
       (f.country_code = 'MM' and r.name_en = 'Naypyidaw') or
       (f.country_code = 'UA' and r.name_en = 'Kyivska') or
       (f.country_code = 'YE' and r.name_en = 'Sana''a')
     )
   limit 1);

update regions r set is_capital = false
 where r.country_core_id in (select c.id from countries c join _fix f on f.country_code = c.code)
   and r.code not in (select region_code from _fix where region_code is not null);

update regions r set is_capital = true
  from _fix f join countries c on c.code = f.country_code
 where r.code = f.region_code and r.country_core_id = c.id;

-- ---------- keep capital_region_id in step with the flag ----------
update countries c
   set capital_region_id = (select r.id from regions r where r.country_core_id = c.id and r.is_capital limit 1)
 where exists (select 1 from regions r where r.country_core_id = c.id and r.is_capital);

commit;

select count(*) as countries_with_capital_flagged
  from countries c
 where exists (select 1 from regions r where r.country_core_id = c.id and r.is_capital);
select r.code, r.name_ar, r.name_en, r.x, r.y, r.is_capital,
       (select count(*) from companies co where co.region_id = r.id) companies,
       (select count(*) from military_units m where m.region_id = r.id) units
  from regions r where r.code = 'SD-KH';
