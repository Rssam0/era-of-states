-- 47_combat_formula.sql
-- The hit formula stops being a comment and becomes the code that resolves a hit.
-- One hit: attack skill + weapon damage + precision overflow x4, times ammunition and
-- rank multipliers, then hit chance from precision, crit from skill+weapon, armour as flat
-- reduction, dodge as a full miss for the defender, and a loot roll per hit.
-- Every number is read from world_configuration / skill_defs / weapon_types / military_ranks.

\set ON_ERROR_STOP on
begin;

-- 1. rules block
insert into public.world_configuration (key, value)
values ('combat', '{
  "health_multiplier": 10,
  "min_hit_chance": 5,
  "max_hit_chance": 95,
  "failed_hit_ratio": 0.5,
  "min_damage": 1,
  "precision_overflow_attack": 4,
  "crate_loot_divisor": 1,
  "elite_crate_divisor": 100,
  "hits_per_round": 1
}'::jsonb)
on conflict (key) do update set value = public.world_configuration.value || excluded.value;

-- 2. a weapon that hits zero condition breaks and is kept as scrap, not deleted
alter table public.player_weapons add column if not exists broken_at timestamptz;

create table if not exists public.player_loadout (
  player_id uuid primary key references public.players(id) on delete cascade,
  weapon_id uuid references public.player_weapons(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.player_loadout enable row level security;

create table if not exists public.player_crates (
  player_id uuid not null references public.players(id) on delete cascade,
  kind text not null check (kind in ('crate','elite_crate')),
  quantity int not null default 0,
  primary key (player_id, kind)
);
alter table public.player_crates enable row level security;

create table if not exists public.battle_players (
  battle_id uuid not null references public.battles(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  side text not null check (side in ('attacker','defender')),
  initial_health int not null,
  current_health int not null,
  hits int not null default 0,
  crits int not null default 0,
  misses int not null default 0,
  dodges int not null default 0,
  damage_dealt int not null default 0,
  damage_taken int not null default 0,
  ammo_used int not null default 0,
  crates int not null default 0,
  defeated_at timestamptz,
  primary key (battle_id, player_id)
);
alter table public.battle_players enable row level security;

-- 3. deterministic rolls: the same battle, round and pair always produce the same hit,
--    so a repeated or caught-up tick cannot invent a different result
create or replace function public.roll01(p_seed text)
returns numeric
language sql
immutable
as $function$
  select (('x' || substr(md5(p_seed), 1, 8))::bit(32)::bigint % 1000000)::numeric / 1000000.0;
$function$;

-- 4. the weapon in hand: the equipped one if it is usable, otherwise the best usable one
create or replace function public.player_weapon(p_player uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  with usable as (
    select w.id, w.weapon_code, w.condition, t.name_ar, t.damage_min, t.damage_max,
           t.crit_min, t.crit_max, t.ammo_code, t.value,
           ((t.damage_min + t.damage_max) / 2.0) * (w.condition / 100.0) as score
      from public.player_weapons w
      join public.weapon_types t on t.code = w.weapon_code
     where w.player_id = p_player and w.condition > 0 and w.broken_at is null
  ), best as (
    select id from usable order by score desc limit 1
  ), equipped as (
    select weapon_id from public.player_loadout where player_id = p_player
  )
  select jsonb_build_object(
    'id', u.id, 'code', u.weapon_code, 'name_ar', u.name_ar,
    'damage_min', u.damage_min, 'damage_max', u.damage_max,
    'crit_min', u.crit_min, 'crit_max', u.crit_max,
    'ammo_code', u.ammo_code, 'condition', u.condition, 'value', u.value)
    from usable u
   where u.id = coalesce((select e.weapon_id from equipped e
                           where e.weapon_id in (select id from usable)),
                         (select b.id from best b))
   limit 1;
$function$;

-- 5. everything the formula needs about one player
create or replace function public.player_combat(p_player uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  with w as (select public.player_weapon(p_player) as j),
       s as (
         select
           public.player_skill_value(p_player,'attack') as attack,
           public.player_skill_value(p_player,'precision') as precision,
           public.player_skill_value(p_player,'criticalChance') as crit_skill,
           public.player_skill_value(p_player,'criticalDamages') as crit_damage,
           public.player_skill_value(p_player,'armor') as armor,
           public.player_skill_value(p_player,'dodge') as dodge,
           public.player_skill_value(p_player,'health') as health,
           public.player_skill_value(p_player,'lootChance') as loot
       ),
       a as (
         select coalesce((w.j->>'ammo_code'), '') as ammo_code,
                coalesce((w.j->>'condition')::int, 0) as condition
           from w
       ),
       inv as (
         select coalesce((select quantity from public.player_inventory
                           where player_id = p_player and resource_code = a.ammo_code), 0) as qty
           from a
       )
  select jsonb_build_object(
    'attack', s.attack,
    'precision', s.precision,
    'crit_chance', s.crit_skill + coalesce((w.j->>'crit_min')::int, 0),
    'crit_damage', s.crit_damage,
    'armor', s.armor,
    'dodge', s.dodge,
    'health', s.health * coalesce((public.cfg('combat')->>'health_multiplier')::int, 10),
    'loot_chance', s.loot,
    'weapon', w.j,
    'ammo_code', a.ammo_code,
    'ammo', case when coalesce(a.ammo_code,'') = '' then null else (select qty::numeric from inv) end,
    'loaded', (coalesce(a.ammo_code,'') = '' or (select qty from inv) > 0)
  )
  from s, w, a, inv;
$function$;

-- 6. one hit, resolved. Pure: it reports what it would do, the caller applies it.
create or replace function public.combat_hit(p_attacker uuid, p_defender uuid, p_seed text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  atk jsonb; def jsonb; mil jsonb; rk jsonb;
  v_weapon jsonb; v_ammo_code text; v_ammo_qty numeric;
  v_loaded boolean;
  v_attack numeric; v_precision numeric; v_crit_chance numeric; v_crit_damage numeric;
  v_armor numeric; v_dodge numeric; v_loot numeric; v_health int;
  v_mult numeric := 1; v_ammo_mult numeric := 1; v_rank_mult numeric := 1;
  v_roll_hit numeric; v_roll_crit numeric; v_roll_dodge numeric; v_roll_loot numeric; v_roll_elite numeric;
  v_hit boolean; v_crit boolean; v_dodged boolean;
  v_raw numeric; v_damage int; v_dmg_roll int; v_overflow numeric;
  v_crate boolean := false; v_elite boolean := false;
  v_condition_lost int := 0; v_broken boolean := false;
  v_hit_chance numeric;
begin
  atk := public.player_combat(p_attacker);
  def := public.player_combat(p_defender);
  mil := coalesce(public.cfg('military'), '{}'::jsonb);

  -- jsonb null is not SQL null: normalise so "no weapon" behaves as unarmed
  v_weapon := nullif(atk->'weapon', 'null'::jsonb);
  v_ammo_code := coalesce(atk->>'ammo_code', '');
  v_ammo_qty := coalesce((atk->>'ammo')::numeric, 0);
  v_loaded := coalesce((atk->>'loaded')::boolean, false);
  if v_weapon is null then v_loaded := false; end if;

  v_attack := coalesce((atk->>'attack')::numeric, 0);
  v_precision := coalesce((atk->>'precision')::numeric, 50);
  v_crit_chance := coalesce((atk->>'crit_chance')::numeric, 0);
  v_crit_damage := coalesce((atk->>'crit_damage')::numeric, 100);
  v_loot := coalesce((atk->>'loot_chance')::numeric, 0);
  v_armor := coalesce((def->>'armor')::numeric, 0);
  v_dodge := coalesce((def->>'dodge')::numeric, 0);

  -- weapon damage roll, and the precision that spills past 100 becomes attack
  v_dmg_roll := case when v_weapon is null then 0
                     else ((v_weapon->>'damage_min')::int
                       + floor(public.roll01(p_seed || ':dmg')
                         * (((v_weapon->>'damage_max')::int - (v_weapon->>'damage_min')::int) + 1))::int)
                     end;
  v_overflow := greatest(0, v_precision - 100) * coalesce((public.cfg('combat')->>'precision_overflow_attack')::int, 4);

  if v_loaded then
    v_raw := v_attack + v_dmg_roll + v_overflow;
    -- ammunition multiplies rather than adds
    v_ammo_mult := case v_ammo_code
      when 'light_ammo' then coalesce((mil->>'ammo_multiplier_light')::numeric, 1)
      when 'ammo' then coalesce((mil->>'ammo_multiplier_normal')::numeric, 1)
      when 'heavy_ammo' then coalesce((mil->>'ammo_multiplier_heavy')::numeric, 1)
      else 1 end;
  else
    -- an unloaded firearm fires at knife level and keeps neither crit nor weapon precision
    v_raw := coalesce((mil->>'unloaded_attack')::numeric, 40);
    v_crit_chance := 0;
    v_ammo_mult := 1;
  end if;

  -- military rank multiplies damage
  rk := public.player_rank(public.player_lifetime_damage(p_attacker));
  v_rank_mult := 1 + coalesce((rk->>'damage_bonus')::numeric, 0) / 100.0;

  v_mult := v_ammo_mult * v_rank_mult;

  v_hit_chance := least(coalesce((public.cfg('combat')->>'max_hit_chance')::numeric, 95),
                        greatest(coalesce((public.cfg('combat')->>'min_hit_chance')::numeric, 5), v_precision));

  v_roll_hit := public.roll01(p_seed || ':hit');
  v_roll_crit := public.roll01(p_seed || ':crit');
  v_roll_dodge := public.roll01(p_seed || ':dodge');
  v_roll_loot := public.roll01(p_seed || ':loot');
  v_roll_elite := public.roll01(p_seed || ':elite');

  v_hit := v_roll_hit * 100 < v_hit_chance;
  v_crit := v_loaded and v_hit and (v_roll_crit * 100 < v_crit_chance);
  v_dodged := v_roll_dodge * 100 < v_dodge;

  v_raw := v_raw * v_mult;
  if v_crit then v_raw := v_raw * (v_crit_damage / 100.0); end if;
  if not v_hit then v_raw := v_raw * coalesce((public.cfg('combat')->>'failed_hit_ratio')::numeric, 0.5); end if;
  if v_dodged then v_raw := 0; end if;

  v_damage := greatest(case when v_raw <= 0 then 0 else coalesce((public.cfg('combat')->>'min_damage')::int, 1) end,
                       round(v_raw - v_armor))::int;

  -- ammunition is spent on every shot, hit or miss; wear is only lost when the hit lands
  if v_ammo_code <> '' and v_ammo_qty > 0 then
    v_condition_lost := case when v_dodged then 0
                             else coalesce((mil->>'condition_per_hit')::int, 1) end;
    if v_weapon is not null then
      v_broken := ((v_weapon->>'condition')::int - v_condition_lost) <= 0;
    end if;
  elsif v_weapon is not null and v_ammo_code = '' then
    v_condition_lost := case when v_dodged then 0
                             else coalesce((mil->>'condition_per_hit')::int, 1) end;
    v_broken := ((v_weapon->>'condition')::int - v_condition_lost) <= 0;
  end if;

  -- loot: every point of loot chance is 1% crate and 1/100 of that for an elite crate
  if not v_dodged and v_damage > 0 then
    v_crate := v_roll_loot * 100 < v_loot;
    v_elite := v_roll_elite * 100 < v_loot / coalesce((public.cfg('combat')->>'elite_crate_divisor')::numeric, 100);
  end if;

  return jsonb_build_object(
    'hit', v_hit, 'crit', v_crit, 'dodged', v_dodged,
    'attack', round(v_raw)::int,
    'damage', v_damage,
    'weapon_id', v_weapon->>'id',
    'weapon_code', v_weapon->>'code',
    'ammo_code', v_ammo_code,
    'ammo_used', case when v_ammo_code <> '' and v_ammo_qty > 0 then 1 else 0 end,
    'condition_lost', v_condition_lost,
    'weapon_broken', v_broken,
    'crate', v_crate, 'elite_crate', v_elite,
    'hit_chance', round(v_hit_chance, 1),
    'crit_chance', round(v_crit_chance, 1),
    'multipliers', jsonb_build_object('ammo', v_ammo_mult, 'rank', round(v_rank_mult, 3)),
    'target_armor', v_armor,
    'target_dodge', v_dodge,
    'loaded', v_loaded
  );
end $function$;

-- 7. a preview of one hit, for the pre-battle check: no rolls, the honest range
create or replace function public.combat_preview(p_attacker uuid, p_defender uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  with a as (select public.player_combat(p_attacker) as j),
       d as (select public.player_combat(p_defender) as k),
       mil as (select coalesce(public.cfg('military'), '{}'::jsonb) as m),
       parts as (
         select (a.j->>'attack')::numeric as attack,
                coalesce((a.j->>'precision')::numeric, 50) as precision,
                coalesce((a.j->>'crit_chance')::numeric, 0) as crit_chance,
                coalesce((a.j->>'crit_damage')::numeric, 100) as crit_damage,
                coalesce((a.j->>'loot_chance')::numeric, 0) as loot,
                coalesce((d.k->>'armor')::numeric, 0) as armor,
                coalesce((d.k->>'dodge')::numeric, 0) as dodge,
                coalesce((d.k->>'health')::int, 100) as health,
                nullif(a.j->'weapon', 'null'::jsonb) as weapon,
                (coalesce((a.j->>'loaded')::boolean, false) and nullif(a.j->'weapon','null'::jsonb) is not null) as loaded,
                coalesce((a.j->>'ammo')::numeric, 0) as ammo,
                coalesce((a.j->>'ammo_code'), '') as ammo_code,
                coalesce((a.j->'weapon')->>'condition', '0')::int as condition,
                mil.m as m
           from a, d, mil
       )
  select jsonb_build_object(
    'min_damage', greatest(0, round(
        case when loaded then (attack + coalesce((weapon->>'damage_min')::numeric, 0)) *
             (case ammo_code when 'light_ammo' then coalesce((m->>'ammo_multiplier_light')::numeric,1)
                             when 'ammo' then coalesce((m->>'ammo_multiplier_normal')::numeric,1)
                             when 'heavy_ammo' then coalesce((m->>'ammo_multiplier_heavy')::numeric,1)
                             else 1 end)
             else coalesce((m->>'unloaded_attack')::numeric, 40) end
             - armor)::int),
    'max_damage', greatest(0, round(
        case when loaded then (attack + coalesce((weapon->>'damage_max')::numeric, 0)) *
             (case ammo_code when 'light_ammo' then coalesce((m->>'ammo_multiplier_light')::numeric,1)
                             when 'ammo' then coalesce((m->>'ammo_multiplier_normal')::numeric,1)
                             when 'heavy_ammo' then coalesce((m->>'ammo_multiplier_heavy')::numeric,1)
                             else 1 end)
             * (crit_damage / 100.0)
             else coalesce((m->>'unloaded_attack')::numeric, 40) end
             - armor)::int),
    'hit_chance', round(least(95, greatest(5, precision)), 1),
    'crit_chance', round(crit_chance, 1),
    'loot_chance', round(loot, 2),
    'target_health', health,
    'target_armor', armor,
    'target_dodge', dodge,
    'loaded', loaded,
    'ammo', ammo,
    'ammo_code', ammo_code,
    'hits_left', case when condition is null then 0 else condition end
  ) from parts;
$function$;

commit;
