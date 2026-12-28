-- 59_citizens_and_mercenaries.sql
-- Citizens fight. Any player can join a battle their country is in, on their own account,
-- with their own weapon and ammunition, and the country takes the region if its side wins.
-- The garrison players stay as the world's defence and fight beside them.
-- Mercenaries: a country posts a contract, a foreign player enlists, and the country's
-- treasury pays the wage when they join a battle for it.

\set ON_ERROR_STOP on
begin;

insert into public.world_configuration (key, value)
values ('mercenary', '{"min_wage": 100, "max_wage": 500000, "max_battles": 10}'::jsonb)
on conflict (key) do update set value = public.world_configuration.value || excluded.value;

create table if not exists public.mercenary_contracts (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries(id) on delete cascade,
  wage bigint not null check (wage > 0),
  battles int not null default 1 check (battles between 1 and 50),
  status text not null default 'open' check (status in ('open','closed')),
  created_by uuid references public.players(id),
  created_at timestamptz not null default public.game_now()
);
alter table public.mercenary_contracts enable row level security;

create table if not exists public.mercenary_enlistments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.mercenary_contracts(id) on delete cascade,
  country_id uuid not null references public.countries(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  wage bigint not null,
  battles_left int not null,
  battles_fought int not null default 0,
  status text not null default 'active' check (status in ('active','ended')),
  created_at timestamptz not null default public.game_now(),
  ended_at timestamptz
);
alter table public.mercenary_enlistments enable row level security;
create index if not exists mercenary_enlistments_player on public.mercenary_enlistments(player_id, status);

-- 1. which side a player may fight on, in this battle
create or replace function public.battle_side_for(p_player uuid, p_battle uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $function$
  with b as (select * from public.battles where id = p_battle),
       p as (select * from public.players where id = p_player)
  select case
    when b.attacker_country_id = p.citizenship_country_id then 'attacker'
    when b.defender_country_id = p.citizenship_country_id then 'defender'
    else (
      select case when e.country_id = b.attacker_country_id then 'attacker'
                  when e.country_id = b.defender_country_id then 'defender' end
        from public.mercenary_enlistments e
       where e.player_id = p_player and e.status = 'active' and e.battles_left > 0
         and e.country_id in (b.attacker_country_id, b.defender_country_id)
       limit 1)
  end
  from b, p;
$function$;

-- 2. a mercenary's wage is paid by the country when they actually join a fight
create or replace function public.pay_mercenary(p_player uuid, p_battle uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  b public.battles; e public.mercenary_enlistments; v_balance bigint;
begin
  select * into b from public.battles where id = p_battle;
  select * into e from public.mercenary_enlistments
   where player_id = p_player and status = 'active' and battles_left > 0
     and country_id in (b.attacker_country_id, b.defender_country_id)
   order by created_at limit 1
   for update;
  if not found then return jsonb_build_object('paid', false); end if;

  v_balance := public.wallet_balance('country', e.country_id, 'money');
  if coalesce(v_balance, 0) < e.wage then
    raise exception 'country_cannot_pay';
  end if;

  perform public.move_money('country', e.country_id, 'player', p_player, e.wage,
    'mercenary_wage', e.id, 'merc:' || e.id::text || ':' || p_battle::text);

  update public.mercenary_enlistments
     set battles_left = battles_left - 1,
         battles_fought = battles_fought + 1,
         status = case when battles_left - 1 <= 0 then 'ended' else status end,
         ended_at = case when battles_left - 1 <= 0 then public.game_now() else ended_at end
   where id = e.id;

  return jsonb_build_object('paid', true, 'wage', e.wage, 'country', e.country_id);
end $function$;

-- 3. join a battle: your units, your weapon, your ammunition
create or replace function public.cmd_battle_join(p_battle uuid, p_key text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  p public.players; v_prev jsonb; b public.battles; v_side text;
  v_units int := 0; v_paid jsonb; v_health int; v_region uuid;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'battle_join', p_key);
  if v_prev is not null then return v_prev; end if;

  select * into b from public.battles where id = p_battle for update;
  if not found or b.status <> 'active' then raise exception 'battle_not_active'; end if;
  if public.game_now() >= b.ends_at then raise exception 'battle_over'; end if;

  v_side := public.battle_side_for(p.id, p_battle);
  if v_side is null then raise exception 'not_your_war'; end if;

  if v_side = 'defender' then
    v_region := b.region_id;
    insert into public.battle_participants(battle_id, unit_id, side, initial_health, current_health, morale)
    select p_battle, u.id, 'defender', u.health, u.health, u.morale
      from public.military_units u
     where u.owner_id = p.id and u.region_id = v_region and u.health > 0
       and u.status in ('deployed','garrison')
       and not exists (select 1 from public.battle_participants bp
                        where bp.battle_id = p_battle and bp.unit_id = u.id);
  else
    insert into public.battle_participants(battle_id, unit_id, side, initial_health, current_health, morale)
    select p_battle, u.id, 'attacker', u.health, u.health, u.morale
      from public.military_units u
      join public.regions r on r.id = u.region_id
     where u.owner_id = p.id and u.health > 0 and u.status in ('deployed','garrison')
       and r.current_controller_id = b.attacker_country_id
       and exists (select 1 from public.region_adjacency a
                    where a.region_id = r.id and a.neighbor_id = b.region_id)
       and not exists (select 1 from public.battle_participants bp
                        where bp.battle_id = p_battle and bp.unit_id = u.id);
  end if;
  get diagnostics v_units = row_count;

  if v_units = 0 then raise exception 'no_units_to_join_with'; end if;

  update public.military_units set status = 'in_battle'
   where id in (select unit_id from public.battle_participants where battle_id = p_battle)
     and status <> 'in_battle';

  v_health := coalesce((public.player_combat(p.id)->>'health')::int, 1000);
  insert into public.battle_players(battle_id, player_id, side, initial_health, current_health)
  values (p_battle, p.id, v_side, v_health, v_health)
  on conflict (battle_id, player_id) do nothing;

  v_paid := public.pay_mercenary(p.id, p_battle);

  perform public.audit(p.id, 'battle_joined', 'battle', p_battle,
    jsonb_build_object('side', v_side, 'units', v_units, 'mercenary', v_paid));
  perform public.emit_event('battle_joined', p_battle,
    jsonb_build_object('player', p.id, 'side', v_side, 'units', v_units));

  return public.receipt_put(p.id, 'battle_join', p_key,
    jsonb_build_object('ok', true, 'side', v_side, 'units', v_units, 'mercenary', v_paid));
end $function$;

-- 4. what a player can join right now
create or replace function public.view_battle_joinable()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare v_player uuid := public.current_player_id();
begin
  if v_player is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'battles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'region_name', r.name_ar, 'ends_at', b.ends_at,
        'side', public.battle_side_for(v_player, b.id),
        'already_in', exists (select 1 from public.battle_players bp
                               where bp.battle_id = b.id and bp.player_id = v_player),
        'attacker_name', (select name_ar from public.countries where id = b.attacker_country_id),
        'defender_name', (select name_ar from public.countries where id = b.defender_country_id)
      ) order by b.ends_at)
      from public.battles b
      join public.regions r on r.id = b.region_id
     where b.status = 'active' and public.game_now() < b.ends_at
       and public.battle_side_for(v_player, b.id) is not null
    ), '[]'::jsonb),
    'mercenary', public.view_mercenary_market()
  );
end $function$;

-- 5. mercenary contracts: a country offers, a foreigner enlists
create or replace function public.cmd_post_mercenary_contract(p_wage bigint, p_battles int, p_key text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  p public.players; v_prev jsonb; v_min bigint; v_max bigint; v_max_battles int; v_id uuid;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'post_mercenary', p_key);
  if v_prev is not null then return v_prev; end if;
  if p.citizenship_country_id is null then raise exception 'no_country'; end if;
  perform public.require_official(p.id, p.citizenship_country_id, 'military_orders');

  v_min := coalesce((public.cfg('mercenary')->>'min_wage')::bigint, 100);
  v_max := coalesce((public.cfg('mercenary')->>'max_wage')::bigint, 500000);
  v_max_battles := coalesce((public.cfg('mercenary')->>'max_battles')::int, 10);
  if p_wage is null or p_wage < v_min or p_wage > v_max then raise exception 'wage_out_of_range'; end if;
  if p_battles is null or p_battles < 1 or p_battles > v_max_battles then raise exception 'battles_out_of_range'; end if;

  insert into public.mercenary_contracts(country_id, wage, battles, created_by)
  values (p.citizenship_country_id, p_wage, p_battles, p.id) returning id into v_id;

  perform public.audit(p.id, 'mercenary_contract_posted', 'country', p.citizenship_country_id,
    jsonb_build_object('contract', v_id, 'wage', p_wage, 'battles', p_battles));
  return public.receipt_put(p.id, 'post_mercenary', p_key,
    jsonb_build_object('ok', true, 'contract', v_id));
end $function$;

create or replace function public.cmd_close_mercenary_contract(p_contract uuid, p_key text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare p public.players; v_prev jsonb; c public.mercenary_contracts;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'close_mercenary', p_key);
  if v_prev is not null then return v_prev; end if;
  select * into c from public.mercenary_contracts where id = p_contract for update;
  if not found then raise exception 'unknown_contract'; end if;
  perform public.require_official(p.id, c.country_id, 'military_orders');
  update public.mercenary_contracts set status = 'closed' where id = p_contract;
  return public.receipt_put(p.id, 'close_mercenary', p_key, jsonb_build_object('ok', true));
end $function$;

create or replace function public.cmd_enlist_mercenary(p_contract uuid, p_key text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare p public.players; v_prev jsonb; c public.mercenary_contracts; v_id uuid;
begin
  p := public.require_player();
  v_prev := public.receipt_get(p.id, 'enlist_mercenary', p_key);
  if v_prev is not null then return v_prev; end if;

  select * into c from public.mercenary_contracts where id = p_contract and status = 'open' for update;
  if not found then raise exception 'contract_closed'; end if;
  if c.country_id = p.citizenship_country_id then raise exception 'own_country'; end if;
  if exists (select 1 from public.mercenary_enlistments
              where player_id = p.id and country_id = c.country_id and status = 'active') then
    raise exception 'already_enlisted';
  end if;

  insert into public.mercenary_enlistments(contract_id, country_id, player_id, wage, battles_left)
  values (c.id, c.country_id, p.id, c.wage, c.battles) returning id into v_id;

  perform public.audit(p.id, 'mercenary_enlisted', 'country', c.country_id,
    jsonb_build_object('contract', c.id, 'wage', c.wage));
  return public.receipt_put(p.id, 'enlist_mercenary', p_key,
    jsonb_build_object('ok', true, 'enlistment', v_id, 'wage', c.wage, 'battles', c.battles));
end $function$;

create or replace function public.view_mercenary_market()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare v_player uuid := public.current_player_id();
begin
  return jsonb_build_object(
    'contracts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'country_name', k.name_ar, 'wage', c.wage, 'battles', c.battles,
        'own_country', c.country_id = (select citizenship_country_id from public.players where id = v_player),
        'enlisted', exists (select 1 from public.mercenary_enlistments e
                             where e.contract_id = c.id and e.player_id = v_player and e.status = 'active')
      ) order by c.wage desc)
      from public.mercenary_contracts c join public.countries k on k.id = c.country_id
     where c.status = 'open'
    ), '[]'::jsonb),
    'my_enlistments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'country_name', k.name_ar, 'wage', e.wage,
        'battles_left', e.battles_left, 'battles_fought', e.battles_fought, 'status', e.status))
      from public.mercenary_enlistments e join public.countries k on k.id = e.country_id
     where e.player_id = v_player and e.status = 'active'
    ), '[]'::jsonb)
  );
end $function$;

commit;
