-- 42_weapons_skins.sql
-- Weapons as real items, and cosmetic skins worn per weapon: rarity, palette, pattern
-- and an emblem the client draws as artwork. All numbers in world_configuration 'military'.

\set ON_ERROR_STOP on
begin;

-- 1. ammunition materials and goods
insert into public.resources (code, name_ar, category, base_price, icon) values
  ('lead',       'رصاص',          'raw',   12, '🔩'),
  ('light_ammo', 'ذخيرة خفيفة',   'processed', 20, '•'),
  ('ammo',       'ذخيرة',         'processed', 70, '••'),
  ('heavy_ammo', 'ذخيرة ثقيلة',   'processed', 260, '•••')
on conflict (code) do nothing;

-- 2. weapon types
create table if not exists public.weapon_types (
  code text primary key,
  name_ar text not null,
  damage_min int not null,
  damage_max int not null,
  crit_min int not null,
  crit_max int not null,
  ammo_code text references public.resources(code),
  condition_loss int not null default 1,
  value bigint not null default 0,
  sort_order int not null default 0
);

insert into public.weapon_types (code, name_ar, damage_min, damage_max, crit_min, crit_max, ammo_code, condition_loss, value, sort_order) values
  ('knife',  'سكين',   21,  40,  1,  5,  null,         1,  2000, 1),
  ('pistol', 'مسدس',   51,  60,  6, 10,  'light_ammo', 1,  9000, 2),
  ('rifle',  'بندقية', 71,  90, 11, 15,  'ammo',       1, 26000, 3),
  ('sniper', 'قناصة', 101, 130, 16, 20,  'ammo',       1, 64000, 4),
  ('tank',   'دبابة', 141, 170, 26, 35,  'heavy_ammo', 1, 210000, 5),
  ('plane',  'طائرة', 221, 300, 41, 50,  'heavy_ammo', 1, 520000, 6)
on conflict (code) do update set
  name_ar = excluded.name_ar, damage_min = excluded.damage_min, damage_max = excluded.damage_max,
  crit_min = excluded.crit_min, crit_max = excluded.crit_max, ammo_code = excluded.ammo_code,
  condition_loss = excluded.condition_loss, value = excluded.value, sort_order = excluded.sort_order;

-- 3. skins: a real look, defined as palette + pattern + emblem per weapon
create table if not exists public.skin_items (
  code text primary key,
  name_ar text not null,
  weapon_code text references public.weapon_types(code),
  rarity text not null check (rarity in ('common','rare','epic','legendary')),
  palette jsonb not null default '{}'::jsonb,
  pattern text not null default 'plain',
  emblem text,
  value bigint not null default 0,
  sort_order int not null default 0
);

insert into public.skin_items (code, name_ar, weapon_code, rarity, palette, pattern, emblem, value, sort_order) values
  ('knife_steel',   'سكين الفولاذ',      'knife',  'common',    '{"base":"#8b95a1","accent":"#d9dee5","glow":"#aab4c0"}', 'brushed',  null,      1500,   1),
  ('knife_gold',    'سكين ذهبي',         'knife',  'legendary', '{"base":"#c8a25c","accent":"#f0d79a","glow":"#ffd166"}', 'filigree', '☥',       40000,  2),
  ('pistol_carbon', 'مسدس كربون',        'pistol', 'common',    '{"base":"#2b3038","accent":"#5a6472","glow":"#7f8a99"}', 'carbon',   null,      6000,   3),
  ('pistol_neon',   'مسدس نيون',         'pistol', 'epic',      '{"base":"#12233a","accent":"#39d0ff","glow":"#39d0ff"}', 'neon',     '⚡',      32000,  4),
  ('rifle_desert',  'بندقية صحراوية',    'rifle',  'common',    '{"base":"#a9906b","accent":"#d8c39a","glow":"#e8d6b0"}', 'camo',     null,      14000,  5),
  ('rifle_dragon',  'بندقية التنين',     'rifle',  'legendary', '{"base":"#3a1414","accent":"#c8a25c","glow":"#ff6b35"}', 'filigree', '龍',      90000,  6),
  ('sniper_urban',  'قناصة مدن',         'sniper', 'rare',      '{"base":"#4a5158","accent":"#8c949c","glow":"#b6bec6"}', 'camo',     null,      48000,  7),
  ('sniper_aurora', 'قناصة الشفق',       'sniper', 'epic',      '{"base":"#12312f","accent":"#3fe0b0","glow":"#6ff2c8"}', 'neon',     '✦',       120000, 8),
  ('tank_olive',    'دبابة زيتونية',     'tank',   'common',    '{"base":"#4d5a3c","accent":"#6f8055","glow":"#8fa46f"}', 'plain',    null,      160000, 9),
  ('tank_desert',   'دبابة صحراوية',     'tank',   'rare',      '{"base":"#a8926a","accent":"#cbb68c","glow":"#e2cfa6"}', 'camo',     null,      240000, 10),
  ('plane_grey',    'طائرة رمادية',      'plane',  'common',    '{"base":"#5c6570","accent":"#8b95a1","glow":"#aab4c0"}', 'plain',    null,      380000, 11),
  ('plane_black',   'طائرة سوداء',       'plane',  'epic',      '{"base":"#171b20","accent":"#c8a25c","glow":"#ffd166"}', 'stripes',  '✈',       620000, 12)
on conflict (code) do update set
  name_ar = excluded.name_ar, weapon_code = excluded.weapon_code, rarity = excluded.rarity,
  palette = excluded.palette, pattern = excluded.pattern, emblem = excluded.emblem,
  value = excluded.value, sort_order = excluded.sort_order;

-- 4. weapons a player owns, each wearing at most one skin
create table if not exists public.player_weapons (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  weapon_code text not null references public.weapon_types(code),
  condition int not null default 100 check (condition between 0 and 100),
  skin_code text references public.skin_items(code),
  acquired_at timestamptz not null default now(),
  source text not null default 'grant'
);
create index if not exists player_weapons_owner on public.player_weapons (player_id, weapon_code);
alter table public.player_weapons enable row level security;

create table if not exists public.player_skins (
  player_id uuid not null references public.players(id) on delete cascade,
  skin_code text not null references public.skin_items(code),
  acquired_at timestamptz not null default now(),
  source text not null default 'grant',
  primary key (player_id, skin_code)
);
alter table public.player_skins enable row level security;

-- 5. numbers as data
insert into public.world_configuration (key, value)
values ('military', '{
  "ammo_per_hit": 1,
  "condition_per_hit": 1,
  "weapons_from_crates_chance": 30,
  "broken_weapon_scrap_ratio": 0.225,
  "skin_drop_chance": 12
}'::jsonb)
on conflict (key) do update set value = public.world_configuration.value || excluded.value;

-- 6. commands
create or replace function public.add_player_weapon(p_player uuid, p_code text, p_condition int default 100, p_source text default 'grant')
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_id uuid;
begin
  if not exists (select 1 from public.weapon_types where code = p_code) then raise exception 'unknown_weapon'; end if;
  insert into public.player_weapons(player_id, weapon_code, condition, source)
  values (p_player, p_code, greatest(0, least(100, coalesce(p_condition, 100))), coalesce(p_source, 'grant'))
  returning id into v_id;
  return v_id;
end $function$;

create or replace function public.grant_skin(p_player uuid, p_skin text, p_source text default 'grant')
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not exists (select 1 from public.skin_items where code = p_skin) then raise exception 'unknown_skin'; end if;
  insert into public.player_skins(player_id, skin_code, source) values (p_player, p_skin, coalesce(p_source, 'grant'))
  on conflict (player_id, skin_code) do nothing;
  return true;
end $function$;

create or replace function public.cmd_equip_skin(p_weapon_id uuid, p_skin text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_player uuid := public.current_player_id();
  v_weapon public.player_weapons;
  v_skin public.skin_items;
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  select * into v_weapon from public.player_weapons where id = p_weapon_id and player_id = v_player;
  if not found then raise exception 'no_such_weapon'; end if;

  if p_skin is null or btrim(p_skin) = '' then
    update public.player_weapons set skin_code = null where id = p_weapon_id;
    return jsonb_build_object('ok', true, 'skin', null);
  end if;

  select * into v_skin from public.skin_items where code = p_skin;
  if not found then raise exception 'unknown_skin'; end if;
  if v_skin.weapon_code is not null and v_skin.weapon_code <> v_weapon.weapon_code then
    raise exception 'skin_wrong_weapon';
  end if;
  if not exists (select 1 from public.player_skins where player_id = v_player and skin_code = p_skin) then
    raise exception 'skin_not_owned';
  end if;

  update public.player_weapons set skin_code = p_skin where id = p_weapon_id;
  return jsonb_build_object('ok', true, 'skin', p_skin);
end $function$;

create or replace function public.view_my_arsenal()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_player uuid := public.current_player_id();
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'weapons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id, 'code', w.weapon_code, 'name_ar', t.name_ar,
        'condition', w.condition, 'damage_min', t.damage_min, 'damage_max', t.damage_max,
        'ammo_code', t.ammo_code, 'value', t.value,
        'skin', case when w.skin_code is null then null else jsonb_build_object(
          'code', s.code, 'name_ar', s.name_ar, 'rarity', s.rarity,
          'palette', s.palette, 'pattern', s.pattern, 'emblem', s.emblem) end
      ) order by t.sort_order, w.acquired_at)
      from public.player_weapons w
      join public.weapon_types t on t.code = w.weapon_code
      left join public.skin_items s on s.code = w.skin_code
     where w.player_id = v_player
    ), '[]'::jsonb),
    'skins', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', si.code, 'name_ar', si.name_ar, 'rarity', si.rarity,
        'weapon_code', si.weapon_code, 'palette', si.palette, 'pattern', si.pattern, 'emblem', si.emblem
      ) order by si.sort_order)
      from public.player_skins ps join public.skin_items si on si.code = ps.skin_code
     where ps.player_id = v_player
    ), '[]'::jsonb),
    'ammo', coalesce((
      select jsonb_agg(jsonb_build_object('code', pi.resource_code, 'name_ar', r.name_ar, 'quantity', pi.quantity) order by r.name_ar)
        from public.player_inventory pi join public.resources r on r.code = pi.resource_code
       where pi.player_id = v_player and pi.resource_code in ('light_ammo','ammo','heavy_ammo','lead')
    ), '[]'::jsonb)
  );
end $function$;

revoke all on function public.view_my_arsenal() from public;
revoke all on function public.cmd_equip_skin(uuid, text) from public;
grant execute on function public.view_my_arsenal() to authenticated;
grant execute on function public.cmd_equip_skin(uuid, text) to authenticated;

commit;

select (select count(*) from public.weapon_types) as weapons,
       (select count(*) from public.skin_items) as skins,
       (select value from public.world_configuration where key = 'military') as rules;
