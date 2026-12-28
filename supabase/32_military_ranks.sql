-- 32_military_ranks.sql
-- Military rank ladder, taken from the game's own wiki page (warera.wiki/en/military-rank):
-- 120 levels in seven classes, earned by cumulative lifetime damage, each granting a permanent
-- damage bonus. Nothing here is invented; the numbers are the page's table.
\set ON_ERROR_STOP on
begin;

create table if not exists public.military_ranks (
  level int primary key,
  class_en text not null, class_ar text not null,
  name_en text not null, name_ar text not null,
  damage_bonus numeric not null, total_damage numeric not null
);

delete from public.military_ranks;
insert into public.military_ranks values (1, 'Initiate', 'مبتدئ', 'Initiate', 'مبتدئ', 0.0, 0);
insert into public.military_ranks values (2, 'Initiate', 'مبتدئ', '1★ Initiate', '١★ مبتدئ', 0.5, 500);
insert into public.military_ranks values (3, 'Initiate', 'مبتدئ', '2★ Initiate', '٢★ مبتدئ', 1.0, 1000);
insert into public.military_ranks values (4, 'Initiate', 'مبتدئ', '3★ Initiate', '٣★ مبتدئ', 1.5, 2000);
insert into public.military_ranks values (5, 'Initiate', 'مبتدئ', 'Trainee', 'متدرّب', 2.5, 4000);
insert into public.military_ranks values (6, 'Initiate', 'مبتدئ', '1★ Trainee', '١★ متدرّب', 3.0, 5000);
insert into public.military_ranks values (7, 'Initiate', 'مبتدئ', '2★ Trainee', '٢★ متدرّب', 3.5, 6000);
insert into public.military_ranks values (8, 'Initiate', 'مبتدئ', '3★ Trainee', '٣★ متدرّب', 4.0, 8000);
insert into public.military_ranks values (9, 'Initiate', 'مبتدئ', 'Recruit', 'مجنّد', 5.0, 10000);
insert into public.military_ranks values (10, 'Initiate', 'مبتدئ', '1★ Recruit', '١★ مجنّد', 5.5, 11400);
insert into public.military_ranks values (11, 'Initiate', 'مبتدئ', '2★ Recruit', '٢★ مجنّد', 6.0, 12700);
insert into public.military_ranks values (12, 'Initiate', 'مبتدئ', '3★ Recruit', '٣★ مجنّد', 6.5, 15300);
insert into public.military_ranks values (13, 'Initiate', 'مبتدئ', 'Cadet', 'طالب عسكري', 7.5, 18000);
insert into public.military_ranks values (14, 'Initiate', 'مبتدئ', '1★ Cadet', '١★ طالب عسكري', 8.0, 20400);
insert into public.military_ranks values (15, 'Initiate', 'مبتدئ', '2★ Cadet', '٢★ طالب عسكري', 8.5, 22700);
insert into public.military_ranks values (16, 'Initiate', 'مبتدئ', '3★ Cadet', '٣★ طالب عسكري', 9.0, 27300);
insert into public.military_ranks values (17, 'Initiate', 'مبتدئ', 'Private', 'جندي', 10.0, 32000);
insert into public.military_ranks values (18, 'Initiate', 'مبتدئ', '1★ Private', '١★ جندي', 10.5, 35000);
insert into public.military_ranks values (19, 'Initiate', 'مبتدئ', '2★ Private', '٢★ جندي', 11.0, 38000);
insert into public.military_ranks values (20, 'Initiate', 'مبتدئ', '3★ Private', '٣★ جندي', 11.5, 44000);
insert into public.military_ranks values (21, 'Initiate', 'مبتدئ', 'Trooper', 'مقاتل', 12.5, 50000);
insert into public.military_ranks values (22, 'Initiate', 'مبتدئ', '1★ Trooper', '١★ مقاتل', 13.0, 55000);
insert into public.military_ranks values (23, 'Initiate', 'مبتدئ', '2★ Trooper', '٢★ مقاتل', 13.5, 60000);
insert into public.military_ranks values (24, 'Initiate', 'مبتدئ', '3★ Trooper', '٣★ مقاتل', 14.0, 70000);
insert into public.military_ranks values (25, 'Initiate', 'مبتدئ', 'Specialist', 'أخصائي', 15.0, 80000);
insert into public.military_ranks values (26, 'Initiate', 'مبتدئ', '1★ Specialist', '١★ أخصائي', 15.5, 87500);
insert into public.military_ranks values (27, 'Initiate', 'مبتدئ', '2★ Specialist', '٢★ أخصائي', 16.0, 95000);
insert into public.military_ranks values (28, 'Initiate', 'مبتدئ', '3★ Specialist', '٣★ أخصائي', 16.5, 110000);
insert into public.military_ranks values (29, 'Initiate', 'مبتدئ', 'Corporal', 'عريف', 17.5, 125000);
insert into public.military_ranks values (30, 'Initiate', 'مبتدئ', '1★ Corporal', '١★ عريف', 18.0, 138000);
insert into public.military_ranks values (31, 'Initiate', 'مبتدئ', '2★ Corporal', '٢★ عريف', 18.5, 150000);
insert into public.military_ranks values (32, 'Initiate', 'مبتدئ', '3★ Corporal', '٣★ عريف', 19.0, 175000);
insert into public.military_ranks values (33, 'Initiate', 'مبتدئ', 'Sergeant', 'رقيب', 20.0, 200000);
insert into public.military_ranks values (34, 'Initiate', 'مبتدئ', '1★ Sergeant', '١★ رقيب', 20.5, 217000);
insert into public.military_ranks values (35, 'Initiate', 'مبتدئ', '2★ Sergeant', '٢★ رقيب', 21.0, 234000);
insert into public.military_ranks values (36, 'Initiate', 'مبتدئ', '3★ Sergeant', '٣★ رقيب', 21.5, 267000);
insert into public.military_ranks values (37, 'Vanguard', 'طليعة', 'Vanguard', 'طليعة', 22.5, 300000);
insert into public.military_ranks values (38, 'Vanguard', 'طليعة', '1★ Vanguard', '١★ طليعة', 23.0, 325000);
insert into public.military_ranks values (39, 'Vanguard', 'طليعة', '2★ Vanguard', '٢★ طليعة', 23.5, 350000);
insert into public.military_ranks values (40, 'Vanguard', 'طليعة', '3★ Vanguard', '٣★ طليعة', 24.0, 400000);
insert into public.military_ranks values (41, 'Vanguard', 'طليعة', 'Operative', 'عنصر', 25.0, 450000);
insert into public.military_ranks values (42, 'Vanguard', 'طليعة', '1★ Operative', '١★ عنصر', 25.5, 487000);
insert into public.military_ranks values (43, 'Vanguard', 'طليعة', '2★ Operative', '٢★ عنصر', 26.0, 529000);
insert into public.military_ranks values (44, 'Vanguard', 'طليعة', '3★ Operative', '٣★ عنصر', 26.5, 597000);
insert into public.military_ranks values (45, 'Vanguard', 'طليعة', 'Petty Officer', 'ضابط صف', 27.5, 670000);
insert into public.military_ranks values (46, 'Vanguard', 'طليعة', '1★ Petty Officer', '١★ ضابط صف', 28.0, 725000);
insert into public.military_ranks values (47, 'Vanguard', 'طليعة', '2★ Petty Officer', '٢★ ضابط صف', 28.5, 780000);
insert into public.military_ranks values (48, 'Vanguard', 'طليعة', '3★ Petty Officer', '٣★ ضابط صف', 29.0, 890000);
insert into public.military_ranks values (49, 'Vanguard', 'طليعة', 'Chief', 'رئيس عرفاء', 30.0, 1000000);
insert into public.military_ranks values (50, 'Vanguard', 'طليعة', '1★ Chief', '١★ رئيس عرفاء', 30.5, 1090000);
insert into public.military_ranks values (51, 'Vanguard', 'طليعة', '2★ Chief', '٢★ رئيس عرفاء', 31.0, 1170000);
insert into public.military_ranks values (52, 'Vanguard', 'طليعة', '3★ Chief', '٣★ رئيس عرفاء', 31.5, 1330000);
insert into public.military_ranks values (53, 'Vanguard', 'طليعة', 'Warrant Officer', 'ضابط أمر', 32.5, 1500000);
insert into public.military_ranks values (54, 'Vanguard', 'طليعة', '1★ Warrant Officer', '١★ ضابط أمر', 33.0, 1630000);
insert into public.military_ranks values (55, 'Vanguard', 'طليعة', '2★ Warrant Officer', '٢★ ضابط أمر', 33.5, 1750000);
insert into public.military_ranks values (56, 'Vanguard', 'طليعة', '3★ Warrant Officer', '٣★ ضابط أمر', 34.0, 1990000);
insert into public.military_ranks values (57, 'Vanguard', 'طليعة', 'Ensign', 'حامل الراية', 35.0, 2230000);
insert into public.military_ranks values (58, 'Vanguard', 'طليعة', '1★ Ensign', '١★ حامل الراية', 35.5, 2430000);
insert into public.military_ranks values (59, 'Vanguard', 'طليعة', '2★ Ensign', '٢★ حامل الراية', 36.0, 2620000);
insert into public.military_ranks values (60, 'Vanguard', 'طليعة', '3★ Ensign', '٣★ حامل الراية', 36.5, 3010000);
insert into public.military_ranks values (61, 'Lieutenant', 'ملازمون', 'Lieutenant', 'ملازم', 37.5, 3400000);
insert into public.military_ranks values (62, 'Lieutenant', 'ملازمون', '1★ Lieutenant', '١★ ملازم', 38.0, 3670000);
insert into public.military_ranks values (63, 'Lieutenant', 'ملازمون', '2★ Lieutenant', '٢★ ملازم', 38.5, 3940000);
insert into public.military_ranks values (64, 'Lieutenant', 'ملازمون', '3★ Lieutenant', '٣★ ملازم', 39.0, 4470000);
insert into public.military_ranks values (65, 'Lieutenant', 'ملازمون', 'Captain', 'نقيب', 40.0, 5000000);
insert into public.military_ranks values (66, 'Lieutenant', 'ملازمون', '1★ Captain', '١★ نقيب', 40.5, 5450000);
insert into public.military_ranks values (67, 'Lieutenant', 'ملازمون', '2★ Captain', '٢★ نقيب', 41.0, 5900000);
insert into public.military_ranks values (68, 'Lieutenant', 'ملازمون', '3★ Captain', '٣★ نقيب', 41.5, 6800000);
insert into public.military_ranks values (69, 'Lieutenant', 'ملازمون', 'Major', 'رائد', 42.5, 7700000);
insert into public.military_ranks values (70, 'Lieutenant', 'ملازمون', '1★ Major', '١★ رائد', 43.0, 8330000);
insert into public.military_ranks values (71, 'Lieutenant', 'ملازمون', '2★ Major', '٢★ رائد', 43.5, 8950000);
insert into public.military_ranks values (72, 'Lieutenant', 'ملازمون', '3★ Major', '٣★ رائد', 44.0, 10200000);
insert into public.military_ranks values (73, 'Lieutenant', 'ملازمون', 'Lt. Colonel', 'مقدّم', 45.0, 11500000);
insert into public.military_ranks values (74, 'Lieutenant', 'ملازمون', '1★ Lt. Colonel', '١★ مقدّم', 45.5, 12500000);
insert into public.military_ranks values (75, 'Lieutenant', 'ملازمون', '2★ Lt. Colonel', '٢★ مقدّم', 46.0, 13400000);
insert into public.military_ranks values (76, 'Lieutenant', 'ملازمون', '3★ Lt. Colonel', '٣★ مقدّم', 46.5, 15200000);
insert into public.military_ranks values (77, 'Lieutenant', 'ملازمون', 'Colonel', 'عقيد', 47.5, 17000000);
insert into public.military_ranks values (78, 'Lieutenant', 'ملازمون', '1★ Colonel', '١★ عقيد', 48.0, 18500000);
insert into public.military_ranks values (79, 'Lieutenant', 'ملازمون', '2★ Colonel', '٢★ عقيد', 48.5, 20000000);
insert into public.military_ranks values (80, 'Lieutenant', 'ملازمون', '3★ Colonel', '٣★ عقيد', 49.0, 23000000);
insert into public.military_ranks values (81, 'Lieutenant', 'ملازمون', 'Brigadier', 'عميد', 50.0, 26000000);
insert into public.military_ranks values (82, 'Lieutenant', 'ملازمون', '1★ Brigadier', '١★ عميد', 50.5, 28200000);
insert into public.military_ranks values (83, 'Lieutenant', 'ملازمون', '2★ Brigadier', '٢★ عميد', 51.0, 30400000);
insert into public.military_ranks values (84, 'Lieutenant', 'ملازمون', '3★ Brigadier', '٣★ عميد', 51.5, 34700000);
insert into public.military_ranks values (85, 'Lieutenant', 'ملازمون', 'Commodore', 'أمير بحري', 52.5, 39000000);
insert into public.military_ranks values (86, 'Lieutenant', 'ملازمون', '1★ Commodore', '١★ أمير بحري', 53.0, 42200000);
insert into public.military_ranks values (87, 'Lieutenant', 'ملازمون', '2★ Commodore', '٢★ أمير بحري', 53.5, 45400000);
insert into public.military_ranks values (88, 'Lieutenant', 'ملازمون', '3★ Commodore', '٣★ أمير بحري', 54.0, 51700000);
insert into public.military_ranks values (89, 'Lieutenant', 'ملازمون', 'Marshal', 'مشير', 55.0, 58000000);
insert into public.military_ranks values (90, 'Lieutenant', 'ملازمون', '1★ Marshal', '١★ مشير', 55.5, 65000000);
insert into public.military_ranks values (91, 'Lieutenant', 'ملازمون', '2★ Marshal', '٢★ مشير', 56.0, 72000000);
insert into public.military_ranks values (92, 'Lieutenant', 'ملازمون', '3★ Marshal', '٣★ مشير', 56.5, 86000000);
insert into public.military_ranks values (93, 'Admiral', 'أدميرالات', 'Rear Admiral', 'لواء بحري', 57.5, 100000000);
insert into public.military_ranks values (94, 'Admiral', 'أدميرالات', '1★ Rear Admiral', '١★ لواء بحري', 58.0, 114000000);
insert into public.military_ranks values (95, 'Admiral', 'أدميرالات', '2★ Rear Admiral', '٢★ لواء بحري', 58.5, 127000000);
insert into public.military_ranks values (96, 'Admiral', 'أدميرالات', '3★ Rear Admiral', '٣★ لواء بحري', 59.0, 153000000);
insert into public.military_ranks values (97, 'Admiral', 'أدميرالات', 'Vice Admiral', 'فريق بحري', 60.0, 180000000);
insert into public.military_ranks values (98, 'Admiral', 'أدميرالات', '1★ Vice Admiral', '١★ فريق بحري', 60.5, 217000000);
insert into public.military_ranks values (99, 'Admiral', 'أدميرالات', '2★ Vice Admiral', '٢★ فريق بحري', 61.0, 254000000);
insert into public.military_ranks values (100, 'Admiral', 'أدميرالات', '3★ Vice Admiral', '٣★ فريق بحري', 61.5, 327000000);
insert into public.military_ranks values (101, 'Admiral', 'أدميرالات', 'Admiral', 'أدميرال', 62.5, 400000000);
insert into public.military_ranks values (102, 'Admiral', 'أدميرالات', '1★ Admiral', '١★ أدميرال', 63.0, 445000000);
insert into public.military_ranks values (103, 'Admiral', 'أدميرالات', '2★ Admiral', '٢★ أدميرال', 63.5, 489000000);
insert into public.military_ranks values (104, 'Admiral', 'أدميرالات', '3★ Admiral', '٣★ أدميرال', 64.0, 577000000);
insert into public.military_ranks values (105, 'Lt. General', 'فريق', 'Lt. General', 'فريق', 65.0, 666000000);
insert into public.military_ranks values (106, 'Lt. General', 'فريق', '1★ Lt. General', '١★ فريق', 65.5, 694000000);
insert into public.military_ranks values (107, 'Lt. General', 'فريق', '2★ Lt. General', '٢★ فريق', 66.0, 722000000);
insert into public.military_ranks values (108, 'Lt. General', 'فريق', '3★ Lt. General', '٣★ فريق', 66.5, 767000000);
insert into public.military_ranks values (109, 'Lt. General', 'فريق', '4★ Lt. General', '٤★ فريق', 67.0, 833000000);
insert into public.military_ranks values (110, 'Lt. General', 'فريق', '5★ Lt. General', '٥★ فريق', 67.5, 917000000);
insert into public.military_ranks values (111, 'General', 'فريق أول', 'General', 'فريق أول', 68.5, 1000000000);
insert into public.military_ranks values (112, 'General', 'فريق أول', '1★ General', '١★ فريق أول', 69.0, 1090000000);
insert into public.military_ranks values (113, 'General', 'فريق أول', '2★ General', '٢★ فريق أول', 69.5, 1170000000);
insert into public.military_ranks values (114, 'General', 'فريق أول', '3★ General', '٣★ فريق أول', 70.0, 1300000000);
insert into public.military_ranks values (115, 'General', 'فريق أول', '4★ General', '٤★ فريق أول', 70.5, 1500000000);
insert into public.military_ranks values (116, 'General', 'فريق أول', '5★ General', '٥★ فريق أول', 71.0, 1750000000);
insert into public.military_ranks values (117, 'Commander', 'قادة', 'Commander', 'قائد', 72.0, 2000000000);
insert into public.military_ranks values (118, 'Commander', 'قادة', 'High Commander', 'قائد أعلى', 73.0, 3000000000);
insert into public.military_ranks values (119, 'Commander', 'قادة', 'Chief Commander', 'قائد رئيسي', 74.0, 5000000000);
insert into public.military_ranks values (120, 'Commander', 'قادة', 'Supreme Commander', 'القائد الأعلى', 75.0, 10000000000);

create or replace function public.player_rank(p_damage numeric)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'level', r.level, 'name_ar', r.name_ar, 'name_en', r.name_en,
    'class_ar', r.class_ar, 'class_en', r.class_en,
    'damage_bonus', r.damage_bonus, 'total_damage_required', r.total_damage,
    'next_name_ar', n.name_ar, 'next_at', n.total_damage, 'next_bonus', n.damage_bonus)
  from military_ranks r
  left join military_ranks n on n.level = r.level + 1
  where r.level = (select max(level) from military_ranks where total_damage <= coalesce(p_damage,0));
$$;

grant execute on function public.player_rank(numeric) to authenticated, anon;
commit;
select count(*) ranks, min(damage_bonus) min_bonus, max(damage_bonus) max_bonus from military_ranks;
