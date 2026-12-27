-- 30_capital_regions.sql
-- PREPARED, NOT APPLIED. The database still has the old capital flags; run this only when work resumes.
-- Give every country a capital region that really is its capital.
-- Arabic names and coordinates come from Wikidata (P36 capital, ar label, P625 point).
\set ON_ERROR_STOP on
begin;

create schema if not exists backup_unify;
create table if not exists backup_unify.regions_pre_capitals as select * from regions;

-- 1. flag moves: the capital region already exists, the flag sat elsewhere
update regions set is_capital = false where country_core_id = (select id from countries where code = 'MR');
update regions set is_capital = true where code = 'MR-14';
update regions set is_capital = false where country_core_id = (select id from countries where code = 'LA');
update regions set is_capital = true where code = 'LA-VT';
update regions set is_capital = false where country_core_id = (select id from countries where code = 'RU');
update regions set is_capital = true where code = 'RU-MOW';
update regions set is_capital = false where country_core_id = (select id from countries where code = 'AR');
update regions set is_capital = true where code = 'AR-C';
update regions set is_capital = false where country_core_id = (select id from countries where code = 'BO');
update regions set is_capital = true where code = 'BO-L';
update regions set is_capital = false where country_core_id = (select id from countries where code = 'BY');
update regions set is_capital = true where code = 'BY-HM';

-- 2. new capital regions
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'GQ-CAP', 'سيوداد دي لا باز', 'Ciudad de la Paz', c.id, c.id, 'urban', 300000, 50, 1.591667, 10.822222, true, 30
  from countries c where c.code = 'GQ'
   and not exists (select 1 from regions r2 where r2.code = 'GQ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NI-CAP', 'ماناغوا', 'Managua', c.id, c.id, 'urban', 300000, 50, 12.154681, -86.273725, true, 30
  from countries c where c.code = 'NI'
   and not exists (select 1 from regions r2 where r2.code = 'NI-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'US-CAP', 'واشنطن العاصمة', 'Washington, D.C.', c.id, c.id, 'urban', 300000, 50, 38.895000, -77.036667, true, 30
  from countries c where c.code = 'US'
   and not exists (select 1 from regions r2 where r2.code = 'US-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'DE-CAP', 'برلين', 'Berlin', c.id, c.id, 'urban', 300000, 50, 52.516667, 13.383333, true, 30
  from countries c where c.code = 'DE'
   and not exists (select 1 from regions r2 where r2.code = 'DE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CH-CAP', 'برن', 'Bern', c.id, c.id, 'urban', 300000, 50, 46.947980, 7.447430, true, 30
  from countries c where c.code = 'CH'
   and not exists (select 1 from regions r2 where r2.code = 'CH-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'EG-CAP', 'القاهرة', 'Cairo', c.id, c.id, 'urban', 300000, 50, 30.044444, 31.235833, true, 30
  from countries c where c.code = 'EG'
   and not exists (select 1 from regions r2 where r2.code = 'EG-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'FR-CAP', 'باريس', 'Paris', c.id, c.id, 'urban', 300000, 50, 48.856667, 2.352222, true, 30
  from countries c where c.code = 'FR'
   and not exists (select 1 from regions r2 where r2.code = 'FR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'LT-CAP', 'فيلنيوس', 'Vilnius', c.id, c.id, 'urban', 300000, 50, 54.687222, 25.280000, true, 30
  from countries c where c.code = 'LT'
   and not exists (select 1 from regions r2 where r2.code = 'LT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'IT-CAP', 'روما', 'Rome', c.id, c.id, 'urban', 300000, 50, 41.893056, 12.482778, true, 30
  from countries c where c.code = 'IT'
   and not exists (select 1 from regions r2 where r2.code = 'IT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BE-CAP', 'مدينة بروكسل', 'Brussels', c.id, c.id, 'urban', 300000, 50, 50.846667, 4.351667, true, 30
  from countries c where c.code = 'BE'
   and not exists (select 1 from regions r2 where r2.code = 'BE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'HT-CAP', 'بورت أو برانس', 'Port-au-Prince', c.id, c.id, 'urban', 300000, 50, 18.546944, -72.340278, true, 30
  from countries c where c.code = 'HT'
   and not exists (select 1 from regions r2 where r2.code = 'HT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'JM-CAP', 'كينغستون', 'Kingston', c.id, c.id, 'urban', 300000, 50, 17.971389, -76.793056, true, 30
  from countries c where c.code = 'JM'
   and not exists (select 1 from regions r2 where r2.code = 'JM-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'KW-CAP', 'مدينة الكويت', 'Kuwait City', c.id, c.id, 'urban', 300000, 50, 29.375000, 47.980000, true, 30
  from countries c where c.code = 'KW'
   and not exists (select 1 from regions r2 where r2.code = 'KW-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'LK-CAP', 'كولمبو', 'Colombo', c.id, c.id, 'urban', 300000, 50, 6.926667, 79.860556, true, 30
  from countries c where c.code = 'LK'
   and not exists (select 1 from regions r2 where r2.code = 'LK-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PG-CAP', 'بورت مورسبي', 'Port Moresby', c.id, c.id, 'urban', 300000, 50, -9.478889, 147.149444, true, 30
  from countries c where c.code = 'PG'
   and not exists (select 1 from regions r2 where r2.code = 'PG-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'ZA-CAP', 'بلومفونتين', 'Bloemfontein', c.id, c.id, 'urban', 300000, 50, -29.100000, 26.216667, true, 30
  from countries c where c.code = 'ZA'
   and not exists (select 1 from regions r2 where r2.code = 'ZA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'FJ-CAP', 'سوفا', 'Suva', c.id, c.id, 'urban', 300000, 50, -18.126667, 178.440000, true, 30
  from countries c where c.code = 'FJ'
   and not exists (select 1 from regions r2 where r2.code = 'FJ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'TT-CAP', 'بورت أوف سبين', 'Port of Spain', c.id, c.id, 'urban', 300000, 50, 10.666667, -61.516667, true, 30
  from countries c where c.code = 'TT'
   and not exists (select 1 from regions r2 where r2.code = 'TT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SB-CAP', 'هونيارا', 'Honiara', c.id, c.id, 'urban', 300000, 50, -9.433333, 159.950000, true, 30
  from countries c where c.code = 'SB'
   and not exists (select 1 from regions r2 where r2.code = 'SB-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PR-CAP', 'سان خوان', 'San Juan', c.id, c.id, 'urban', 300000, 50, 18.465278, -66.116667, true, 30
  from countries c where c.code = 'PR'
   and not exists (select 1 from regions r2 where r2.code = 'PR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NP-CAP', 'كتمندو', 'Kathmandu', c.id, c.id, 'urban', 300000, 50, 27.710000, 85.320000, true, 30
  from countries c where c.code = 'NP'
   and not exists (select 1 from regions r2 where r2.code = 'NP-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BZ-CAP', 'بلموبان', 'Belmopan', c.id, c.id, 'urban', 300000, 50, 17.250000, -88.767500, true, 30
  from countries c where c.code = 'BZ'
   and not exists (select 1 from regions r2 where r2.code = 'BZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CR-CAP', 'سان خوسيه', 'San José', c.id, c.id, 'urban', 300000, 50, 9.932739, -84.079614, true, 30
  from countries c where c.code = 'CR'
   and not exists (select 1 from regions r2 where r2.code = 'CR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SV-CAP', 'سان سلفادور', 'San Salvador', c.id, c.id, 'urban', 300000, 50, 13.697597, -89.191156, true, 30
  from countries c where c.code = 'SV'
   and not exists (select 1 from regions r2 where r2.code = 'SV-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'AU-CAP', 'كانبرا', 'Canberra', c.id, c.id, 'urban', 300000, 50, -35.293056, 149.126944, true, 30
  from countries c where c.code = 'AU'
   and not exists (select 1 from regions r2 where r2.code = 'AU-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'HN-CAP', 'تيغوسيغالبا', 'Tegucigalpa', c.id, c.id, 'urban', 300000, 50, 14.105783, -87.204706, true, 30
  from countries c where c.code = 'HN'
   and not exists (select 1 from regions r2 where r2.code = 'HN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PA-CAP', 'مدينة بنما', 'Panama City', c.id, c.id, 'urban', 300000, 50, 8.971111, -79.534722, true, 30
  from countries c where c.code = 'PA'
   and not exists (select 1 from regions r2 where r2.code = 'PA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'DZ-CAP', 'الجزائر العاصمة', 'Algiers', c.id, c.id, 'urban', 300000, 50, 36.776389, 3.058611, true, 30
  from countries c where c.code = 'DZ'
   and not exists (select 1 from regions r2 where r2.code = 'DZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'TN-CAP', 'تونس', 'Tunis', c.id, c.id, 'urban', 300000, 50, 36.800833, 10.180000, true, 30
  from countries c where c.code = 'TN'
   and not exists (select 1 from regions r2 where r2.code = 'TN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'LY-CAP', 'طرابلس', 'Tripoli', c.id, c.id, 'urban', 300000, 50, 32.887500, 13.187500, true, 30
  from countries c where c.code = 'LY'
   and not exists (select 1 from regions r2 where r2.code = 'LY-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'DJ-CAP', 'جيبوتي', 'Djibouti', c.id, c.id, 'urban', 300000, 50, 11.595000, 43.148056, true, 30
  from countries c where c.code = 'DJ'
   and not exists (select 1 from regions r2 where r2.code = 'DJ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'IR-CAP', 'طهران', 'Tehran', c.id, c.id, 'urban', 300000, 50, 35.688889, 51.389722, true, 30
  from countries c where c.code = 'IR'
   and not exists (select 1 from regions r2 where r2.code = 'IR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'ID-CAP', 'جاكرتا', 'Jakarta', c.id, c.id, 'urban', 300000, 50, -6.175278, 106.826944, true, 30
  from countries c where c.code = 'ID'
   and not exists (select 1 from regions r2 where r2.code = 'ID-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'ER-CAP', 'أسمرة', 'Asmara', c.id, c.id, 'urban', 300000, 50, 15.333333, 38.916667, true, 30
  from countries c where c.code = 'ER'
   and not exists (select 1 from regions r2 where r2.code = 'ER-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'TR-CAP', 'أنقرة', 'Ankara', c.id, c.id, 'urban', 300000, 50, 39.935760, 32.838690, true, 30
  from countries c where c.code = 'TR'
   and not exists (select 1 from regions r2 where r2.code = 'TR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'TD-CAP', 'انجمينا', 'N''Djamena', c.id, c.id, 'urban', 300000, 50, 12.110000, 15.050000, true, 30
  from countries c where c.code = 'TD'
   and not exists (select 1 from regions r2 where r2.code = 'TD-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NE-CAP', 'نيامي', 'Niamey', c.id, c.id, 'urban', 300000, 50, 13.515000, 2.117500, true, 30
  from countries c where c.code = 'NE'
   and not exists (select 1 from regions r2 where r2.code = 'NE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SA-CAP', 'الرياض', 'Riyadh', c.id, c.id, 'urban', 300000, 50, 24.638333, 46.715000, true, 30
  from countries c where c.code = 'SA'
   and not exists (select 1 from regions r2 where r2.code = 'SA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'RS-CAP', 'بلغراد', 'Belgrade', c.id, c.id, 'urban', 300000, 50, 44.817778, 20.456944, true, 30
  from countries c where c.code = 'RS'
   and not exists (select 1 from regions r2 where r2.code = 'RS-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SN-CAP', 'دكار', 'Dakar', c.id, c.id, 'urban', 300000, 50, 14.672556, -17.432000, true, 30
  from countries c where c.code = 'SN'
   and not exists (select 1 from regions r2 where r2.code = 'SN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'GW-CAP', 'بيساو', 'Bissau', c.id, c.id, 'urban', 300000, 50, 11.860000, -15.583333, true, 30
  from countries c where c.code = 'GW'
   and not exists (select 1 from regions r2 where r2.code = 'GW-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'LR-CAP', 'مونروفيا', 'Monrovia', c.id, c.id, 'urban', 300000, 50, 6.310556, -10.804722, true, 30
  from countries c where c.code = 'LR'
   and not exists (select 1 from regions r2 where r2.code = 'LR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SY-CAP', 'دمشق', 'Damascus', c.id, c.id, 'urban', 300000, 50, 33.513056, 36.291944, true, 30
  from countries c where c.code = 'SY'
   and not exists (select 1 from regions r2 where r2.code = 'SY-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BF-CAP', 'واغادوغو', 'Ouagadougou', c.id, c.id, 'urban', 300000, 50, 12.368611, -1.527500, true, 30
  from countries c where c.code = 'BF'
   and not exists (select 1 from regions r2 where r2.code = 'BF-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SL-CAP', 'فريتاون', 'Freetown', c.id, c.id, 'urban', 300000, 50, 8.487222, -13.235556, true, 30
  from countries c where c.code = 'SL'
   and not exists (select 1 from regions r2 where r2.code = 'SL-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NG-CAP', 'أبوجا', 'Abuja', c.id, c.id, 'urban', 300000, 50, 9.055556, 7.491389, true, 30
  from countries c where c.code = 'NG'
   and not exists (select 1 from regions r2 where r2.code = 'NG-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'TG-CAP', 'لومي', 'Lomé', c.id, c.id, 'urban', 300000, 50, 6.130000, 1.215833, true, 30
  from countries c where c.code = 'TG'
   and not exists (select 1 from regions r2 where r2.code = 'TG-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BJ-CAP', 'بورتو نوفو', 'Porto-Novo', c.id, c.id, 'urban', 300000, 50, 6.483333, 2.616667, true, 30
  from countries c where c.code = 'BJ'
   and not exists (select 1 from regions r2 where r2.code = 'BJ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CM-CAP', 'ياوندي', 'Yaoundé', c.id, c.id, 'urban', 300000, 50, 3.857778, 11.518056, true, 30
  from countries c where c.code = 'CM'
   and not exists (select 1 from regions r2 where r2.code = 'CM-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'OM-CAP', 'مسقط', 'Muscat', c.id, c.id, 'urban', 300000, 50, 23.613889, 58.592222, true, 30
  from countries c where c.code = 'OM'
   and not exists (select 1 from regions r2 where r2.code = 'OM-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'GA-CAP', 'ليبرفيل', 'Libreville', c.id, c.id, 'urban', 300000, 50, 0.407778, 9.440278, true, 30
  from countries c where c.code = 'GA'
   and not exists (select 1 from regions r2 where r2.code = 'GA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CD-CAP', 'كينشاسا', 'Kinshasa', c.id, c.id, 'urban', 300000, 50, -4.321944, 15.311944, true, 30
  from countries c where c.code = 'CD'
   and not exists (select 1 from regions r2 where r2.code = 'CD-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CG-CAP', 'برازافيل', 'Brazzaville', c.id, c.id, 'urban', 300000, 50, -4.269444, 15.271111, true, 30
  from countries c where c.code = 'CG'
   and not exists (select 1 from regions r2 where r2.code = 'CG-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CY-CAP', 'نيقوسيا', 'Nicosia', c.id, c.id, 'urban', 300000, 50, 35.172500, 33.365000, true, 30
  from countries c where c.code = 'CY'
   and not exists (select 1 from regions r2 where r2.code = 'CY-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'QA-CAP', 'الدوحة', 'Doha', c.id, c.id, 'urban', 300000, 50, 25.286111, 51.529444, true, 30
  from countries c where c.code = 'QA'
   and not exists (select 1 from regions r2 where r2.code = 'QA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'KE-CAP', 'نيروبي', 'Nairobi', c.id, c.id, 'urban', 300000, 50, -1.286389, 36.817222, true, 30
  from countries c where c.code = 'KE'
   and not exists (select 1 from regions r2 where r2.code = 'KE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BH-CAP', 'المنامة', 'Manama', c.id, c.id, 'urban', 300000, 50, 26.216667, 50.583333, true, 30
  from countries c where c.code = 'BH'
   and not exists (select 1 from regions r2 where r2.code = 'BH-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'UG-CAP', 'كامبالا', 'Kampala', c.id, c.id, 'urban', 300000, 50, 0.313611, 32.581111, true, 30
  from countries c where c.code = 'UG'
   and not exists (select 1 from regions r2 where r2.code = 'UG-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'AO-CAP', 'لواندا', 'Luanda', c.id, c.id, 'urban', 300000, 50, -8.815000, 13.230000, true, 30
  from countries c where c.code = 'AO'
   and not exists (select 1 from regions r2 where r2.code = 'AO-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'KM-CAP', 'موروني', 'Moroni', c.id, c.id, 'urban', 300000, 50, -11.703611, 43.253611, true, 30
  from countries c where c.code = 'KM'
   and not exists (select 1 from regions r2 where r2.code = 'KM-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SZ-CAP', 'مبابان', 'Mbabane', c.id, c.id, 'urban', 300000, 50, -26.316667, 31.133333, true, 30
  from countries c where c.code = 'SZ'
   and not exists (select 1 from regions r2 where r2.code = 'SZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BW-CAP', 'غابورون', 'Gaborone', c.id, c.id, 'urban', 300000, 50, -24.656944, 25.908611, true, 30
  from countries c where c.code = 'BW'
   and not exists (select 1 from regions r2 where r2.code = 'BW-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'ZW-CAP', 'هراري', 'Harare', c.id, c.id, 'urban', 300000, 50, -17.829167, 31.052222, true, 30
  from countries c where c.code = 'ZW'
   and not exists (select 1 from regions r2 where r2.code = 'ZW-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MU-CAP', 'بورت لويس', 'Port Louis', c.id, c.id, 'urban', 300000, 50, -20.161944, 57.498889, true, 30
  from countries c where c.code = 'MU'
   and not exists (select 1 from regions r2 where r2.code = 'MU-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NA-CAP', 'ويندهوك', 'Windhoek', c.id, c.id, 'urban', 300000, 50, -22.570000, 17.083611, true, 30
  from countries c where c.code = 'NA'
   and not exists (select 1 from regions r2 where r2.code = 'NA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'AF-CAP', 'كابل', 'Kabul', c.id, c.id, 'urban', 300000, 50, 34.532778, 69.165833, true, 30
  from countries c where c.code = 'AF'
   and not exists (select 1 from regions r2 where r2.code = 'AF-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'KR-CAP', 'سول', 'Seoul', c.id, c.id, 'urban', 300000, 50, 37.560000, 126.990000, true, 30
  from countries c where c.code = 'KR'
   and not exists (select 1 from regions r2 where r2.code = 'KR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'AZ-CAP', 'باكو', 'Baku', c.id, c.id, 'urban', 300000, 50, 40.366656, 49.835183, true, 30
  from countries c where c.code = 'AZ'
   and not exists (select 1 from regions r2 where r2.code = 'AZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BN-CAP', 'بندر سري بكاوان', 'Bandar Seri Begawan', c.id, c.id, 'urban', 300000, 50, 4.916667, 114.916667, true, 30
  from countries c where c.code = 'BN'
   and not exists (select 1 from regions r2 where r2.code = 'BN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'TL-CAP', 'ديلي', 'Dili', c.id, c.id, 'urban', 300000, 50, -8.553611, 125.578333, true, 30
  from countries c where c.code = 'TL'
   and not exists (select 1 from regions r2 where r2.code = 'TL-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MV-CAP', 'ماليه', 'Malé', c.id, c.id, 'urban', 300000, 50, 4.175000, 73.508333, true, 30
  from countries c where c.code = 'MV'
   and not exists (select 1 from regions r2 where r2.code = 'MV-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'GY-CAP', 'جورج تاون', 'Georgetown', c.id, c.id, 'urban', 300000, 50, 6.805833, -58.150833, true, 30
  from countries c where c.code = 'GY'
   and not exists (select 1 from regions r2 where r2.code = 'GY-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BA-CAP', 'سراييفو', 'Sarajevo', c.id, c.id, 'urban', 300000, 50, 43.856389, 18.413056, true, 30
  from countries c where c.code = 'BA'
   and not exists (select 1 from regions r2 where r2.code = 'BA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'KP-CAP', 'بيونغيانغ', 'Pyongyang', c.id, c.id, 'urban', 300000, 50, 39.016667, 125.747500, true, 30
  from countries c where c.code = 'KP'
   and not exists (select 1 from regions r2 where r2.code = 'KP-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'RO-CAP', 'بوخارست', 'Bucharest', c.id, c.id, 'urban', 300000, 50, 44.413361, 26.097778, true, 30
  from countries c where c.code = 'RO'
   and not exists (select 1 from regions r2 where r2.code = 'RO-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'AL-CAP', 'تيرانا', 'Tirana', c.id, c.id, 'urban', 300000, 50, 41.328333, 19.818056, true, 30
  from countries c where c.code = 'AL'
   and not exists (select 1 from regions r2 where r2.code = 'AL-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MD-CAP', 'كيشيناو', 'Chișinău', c.id, c.id, 'urban', 300000, 50, 47.022778, 28.835278, true, 30
  from countries c where c.code = 'MD'
   and not exists (select 1 from regions r2 where r2.code = 'MD-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MN-CAP', 'أولان باتور', 'Ulaanbaatar', c.id, c.id, 'urban', 300000, 50, 47.921357, 106.905515, true, 30
  from countries c where c.code = 'MN'
   and not exists (select 1 from regions r2 where r2.code = 'MN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'ME-CAP', 'بودغوريتسا', 'Podgorica', c.id, c.id, 'urban', 300000, 50, 42.441389, 19.262778, true, 30
  from countries c where c.code = 'ME'
   and not exists (select 1 from regions r2 where r2.code = 'ME-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NZ-CAP', 'ويلينغتون', 'Wellington', c.id, c.id, 'urban', 300000, 50, -41.288889, 174.777222, true, 30
  from countries c where c.code = 'NZ'
   and not exists (select 1 from regions r2 where r2.code = 'NZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MT-CAP', 'البلد', 'Valletta', c.id, c.id, 'urban', 300000, 50, 35.897778, 14.512500, true, 30
  from countries c where c.code = 'MT'
   and not exists (select 1 from regions r2 where r2.code = 'MT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'XK-CAP', 'برشتينة', 'Pristina', c.id, c.id, 'urban', 300000, 50, 42.666667, 21.166667, true, 30
  from countries c where c.code = 'XK'
   and not exists (select 1 from regions r2 where r2.code = 'XK-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'YE-CAP', 'عدن', 'Aden', c.id, c.id, 'urban', 300000, 50, 12.800000, 45.033333, true, 30
  from countries c where c.code = 'YE'
   and not exists (select 1 from regions r2 where r2.code = 'YE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'YT-CAP', 'مامودزو', 'Mamoudzou', c.id, c.id, 'urban', 300000, 50, -12.781389, 45.231667, true, 30
  from countries c where c.code = 'YT'
   and not exists (select 1 from regions r2 where r2.code = 'YT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PS-CAP', 'رام الله', 'Ramallah', c.id, c.id, 'urban', 300000, 50, 31.896944, 35.201667, true, 30
  from countries c where c.code = 'PS'
   and not exists (select 1 from regions r2 where r2.code = 'PS-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BI-CAP', 'غيتيغا', 'Gitega', c.id, c.id, 'urban', 300000, 50, -3.428333, 29.925000, true, 30
  from countries c where c.code = 'BI'
   and not exists (select 1 from regions r2 where r2.code = 'BI-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PL-CAP', 'وارسو', 'Warsaw', c.id, c.id, 'urban', 300000, 50, 52.230000, 21.011111, true, 30
  from countries c where c.code = 'PL'
   and not exists (select 1 from regions r2 where r2.code = 'PL-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'UZ-CAP', 'طشقند', 'Tashkent', c.id, c.id, 'urban', 300000, 50, 41.311111, 69.279722, true, 30
  from countries c where c.code = 'UZ'
   and not exists (select 1 from regions r2 where r2.code = 'UZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MK-CAP', 'إسكوبية', 'Skopje', c.id, c.id, 'urban', 300000, 50, 41.996111, 21.431667, true, 30
  from countries c where c.code = 'MK'
   and not exists (select 1 from regions r2 where r2.code = 'MK-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SI-CAP', 'لبلانة', 'Ljubljana', c.id, c.id, 'urban', 300000, 50, 46.051389, 14.506111, true, 30
  from countries c where c.code = 'SI'
   and not exists (select 1 from regions r2 where r2.code = 'SI-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BG-CAP', 'صوفيا', 'Sofia', c.id, c.id, 'urban', 300000, 50, 42.697886, 23.321726, true, 30
  from countries c where c.code = 'BG'
   and not exists (select 1 from regions r2 where r2.code = 'BG-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NO-CAP', 'أوسلو', 'Oslo', c.id, c.id, 'urban', 300000, 50, 59.913333, 10.738889, true, 30
  from countries c where c.code = 'NO'
   and not exists (select 1 from regions r2 where r2.code = 'NO-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PT-CAP', 'لشبونة', 'Lisbon', c.id, c.id, 'urban', 300000, 50, 38.708042, -9.139016, true, 30
  from countries c where c.code = 'PT'
   and not exists (select 1 from regions r2 where r2.code = 'PT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'NL-CAP', 'أمستردام', 'Amsterdam', c.id, c.id, 'urban', 300000, 50, 52.366667, 4.883333, true, 30
  from countries c where c.code = 'NL'
   and not exists (select 1 from regions r2 where r2.code = 'NL-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CN-CAP', 'بكين', 'Beijing', c.id, c.id, 'urban', 300000, 50, 39.904030, 116.407526, true, 30
  from countries c where c.code = 'CN'
   and not exists (select 1 from regions r2 where r2.code = 'CN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'IN-CAP', 'نيو دلهي', 'New Delhi', c.id, c.id, 'urban', 300000, 50, 28.613889, 77.208889, true, 30
  from countries c where c.code = 'IN'
   and not exists (select 1 from regions r2 where r2.code = 'IN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'GE-CAP', 'تبليسي', 'Tbilisi', c.id, c.id, 'urban', 300000, 50, 41.722500, 44.792500, true, 30
  from countries c where c.code = 'GE'
   and not exists (select 1 from regions r2 where r2.code = 'GE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CZ-CAP', 'براغ', 'Prague', c.id, c.id, 'urban', 300000, 50, 50.087500, 14.421389, true, 30
  from countries c where c.code = 'CZ'
   and not exists (select 1 from regions r2 where r2.code = 'CZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'UY-CAP', 'مونتفيدو', 'Montevideo', c.id, c.id, 'urban', 300000, 50, -34.905917, -56.191311, true, 30
  from countries c where c.code = 'UY'
   and not exists (select 1 from regions r2 where r2.code = 'UY-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BD-CAP', 'دكا', 'Dhaka', c.id, c.id, 'urban', 300000, 50, 23.728889, 90.394444, true, 30
  from countries c where c.code = 'BD'
   and not exists (select 1 from regions r2 where r2.code = 'BD-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'HR-CAP', 'زغرب', 'Zagreb', c.id, c.id, 'urban', 300000, 50, 45.813056, 15.977222, true, 30
  from countries c where c.code = 'HR'
   and not exists (select 1 from regions r2 where r2.code = 'HR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PH-CAP', 'مانيلا', 'Manila', c.id, c.id, 'urban', 300000, 50, 14.595833, 120.977222, true, 30
  from countries c where c.code = 'PH'
   and not exists (select 1 from regions r2 where r2.code = 'PH-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MX-CAP', 'مدينة مكسيكو', 'Mexico City', c.id, c.id, 'urban', 300000, 50, 19.353773, -99.135890, true, 30
  from countries c where c.code = 'MX'
   and not exists (select 1 from regions r2 where r2.code = 'MX-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'KZ-CAP', 'أستانة', 'Astana', c.id, c.id, 'urban', 300000, 50, 51.133333, 71.433333, true, 30
  from countries c where c.code = 'KZ'
   and not exists (select 1 from regions r2 where r2.code = 'KZ-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'GR-CAP', 'أثينا', 'Athens', c.id, c.id, 'urban', 300000, 50, 37.984167, 23.728056, true, 30
  from countries c where c.code = 'GR'
   and not exists (select 1 from regions r2 where r2.code = 'GR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'VE-CAP', 'كاراكاس', 'Caracas', c.id, c.id, 'urban', 300000, 50, 10.506111, -66.914444, true, 30
  from countries c where c.code = 'VE'
   and not exists (select 1 from regions r2 where r2.code = 'VE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'GT-CAP', 'غواتيمالا العاصمة', 'Guatemala City', c.id, c.id, 'urban', 300000, 50, 14.641667, -90.513333, true, 30
  from countries c where c.code = 'GT'
   and not exists (select 1 from regions r2 where r2.code = 'GT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CU-CAP', 'هافانا', 'Havana', c.id, c.id, 'urban', 300000, 50, 23.136667, -82.358889, true, 30
  from countries c where c.code = 'CU'
   and not exists (select 1 from regions r2 where r2.code = 'CU-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'AT-CAP', 'فيينا', 'Vienna', c.id, c.id, 'urban', 300000, 50, 48.208333, 16.372500, true, 30
  from countries c where c.code = 'AT'
   and not exists (select 1 from regions r2 where r2.code = 'AT-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'DK-CAP', 'كوبنهاغن', 'Copenhagen', c.id, c.id, 'urban', 300000, 50, 55.676111, 12.568889, true, 30
  from countries c where c.code = 'DK'
   and not exists (select 1 from regions r2 where r2.code = 'DK-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SE-CAP', 'ستوكهولم', 'Stockholm', c.id, c.id, 'urban', 300000, 50, 59.329444, 18.068611, true, 30
  from countries c where c.code = 'SE'
   and not exists (select 1 from regions r2 where r2.code = 'SE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'FI-CAP', 'هلسنكي', 'Helsinki', c.id, c.id, 'urban', 300000, 50, 60.170833, 24.937500, true, 30
  from countries c where c.code = 'FI'
   and not exists (select 1 from regions r2 where r2.code = 'FI-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'IE-CAP', 'دبلن', 'Dublin', c.id, c.id, 'urban', 300000, 50, 53.349722, -6.260278, true, 30
  from countries c where c.code = 'IE'
   and not exists (select 1 from regions r2 where r2.code = 'IE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'IS-CAP', 'ريكيافيك', 'Reykjavík', c.id, c.id, 'urban', 300000, 50, 64.147500, -21.935000, true, 30
  from countries c where c.code = 'IS'
   and not exists (select 1 from regions r2 where r2.code = 'IS-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'EE-CAP', 'تالين', 'Tallinn', c.id, c.id, 'urban', 300000, 50, 59.437222, 24.745000, true, 30
  from countries c where c.code = 'EE'
   and not exists (select 1 from regions r2 where r2.code = 'EE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'LV-CAP', 'ريغا', 'Riga', c.id, c.id, 'urban', 300000, 50, 56.947500, 24.106944, true, 30
  from countries c where c.code = 'LV'
   and not exists (select 1 from regions r2 where r2.code = 'LV-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SK-CAP', 'براتيسلافا', 'Bratislava', c.id, c.id, 'urban', 300000, 50, 48.148160, 17.106740, true, 30
  from countries c where c.code = 'SK'
   and not exists (select 1 from regions r2 where r2.code = 'SK-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'HU-CAP', 'بودابست', 'Budapest', c.id, c.id, 'urban', 300000, 50, 47.498333, 19.040833, true, 30
  from countries c where c.code = 'HU'
   and not exists (select 1 from regions r2 where r2.code = 'HU-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'KH-CAP', 'بنوم بنه', 'Phnom Penh', c.id, c.id, 'urban', 300000, 50, 11.569583, 104.921028, true, 30
  from countries c where c.code = 'KH'
   and not exists (select 1 from regions r2 where r2.code = 'KH-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'VN-CAP', 'هانوي', 'Hanoi', c.id, c.id, 'urban', 300000, 50, 21.024500, 105.841170, true, 30
  from countries c where c.code = 'VN'
   and not exists (select 1 from regions r2 where r2.code = 'VN-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'TW-CAP', 'تايبيه', 'Taipei', c.id, c.id, 'urban', 300000, 50, 25.037500, 121.562500, true, 30
  from countries c where c.code = 'TW'
   and not exists (select 1 from regions r2 where r2.code = 'TW-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'MY-CAP', 'كوالالمبور', 'Kuala Lumpur', c.id, c.id, 'urban', 300000, 50, 3.147778, 101.695278, true, 30
  from countries c where c.code = 'MY'
   and not exists (select 1 from regions r2 where r2.code = 'MY-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CA-CAP', 'أوتاوا', 'Ottawa', c.id, c.id, 'urban', 300000, 50, 45.424722, -75.695000, true, 30
  from countries c where c.code = 'CA'
   and not exists (select 1 from regions r2 where r2.code = 'CA-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SS-CAP', 'جوبا', 'Juba', c.id, c.id, 'urban', 300000, 50, 4.853889, 31.582500, true, 30
  from countries c where c.code = 'SS'
   and not exists (select 1 from regions r2 where r2.code = 'SS-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'AM-CAP', 'يريفان', 'Yerevan', c.id, c.id, 'urban', 300000, 50, 40.181389, 44.514444, true, 30
  from countries c where c.code = 'AM'
   and not exists (select 1 from regions r2 where r2.code = 'AM-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'SO-CAP', 'مقديشو', 'Mogadishu', c.id, c.id, 'urban', 300000, 50, 2.039167, 45.341944, true, 30
  from countries c where c.code = 'SO'
   and not exists (select 1 from regions r2 where r2.code = 'SO-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BS-CAP', 'ناساو', 'Nassau', c.id, c.id, 'urban', 300000, 50, 25.078056, -77.338611, true, 30
  from countries c where c.code = 'BS'
   and not exists (select 1 from regions r2 where r2.code = 'BS-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'CO-CAP', 'بوغوتا', 'Bogotá', c.id, c.id, 'urban', 300000, 50, 4.609710, -74.081750, true, 30
  from countries c where c.code = 'CO'
   and not exists (select 1 from regions r2 where r2.code = 'CO-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'BR-CAP', 'برازيليا', 'Brasília', c.id, c.id, 'urban', 300000, 50, -15.793889, -47.882778, true, 30
  from countries c where c.code = 'BR'
   and not exists (select 1 from regions r2 where r2.code = 'BR-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PE-CAP', 'ليما', 'Lima', c.id, c.id, 'urban', 300000, 50, -12.060000, -77.037500, true, 30
  from countries c where c.code = 'PE'
   and not exists (select 1 from regions r2 where r2.code = 'PE-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'EC-CAP', 'كيتو', 'Quito', c.id, c.id, 'urban', 300000, 50, -0.220000, -78.512500, true, 30
  from countries c where c.code = 'EC'
   and not exists (select 1 from regions r2 where r2.code = 'EC-CAP');
insert into regions (code, name_ar, name_en, country_core_id, current_controller_id, terrain, population, infrastructure, x, y, is_capital, defense_level)
select 'PY-CAP', 'أسونسيون', 'Asunción', c.id, c.id, 'urban', 300000, 50, -25.280000, -57.634444, true, 30
  from countries c where c.code = 'PY'
   and not exists (select 1 from regions r2 where r2.code = 'PY-CAP');

-- 3. keep capital_region_id in step with the flag
update countries c set capital_region_id = (select r.id from regions r where r.country_core_id = c.id and r.is_capital limit 1)
 where exists (select 1 from regions r where r.country_core_id = c.id and r.is_capital);

commit;

select count(*) countries, (select count(*) from regions) regions,
       (select count(*) from countries c where exists (select 1 from regions r where r.country_core_id=c.id and r.is_capital)) with_capital
  from countries;
