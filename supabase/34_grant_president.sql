-- 34_grant_president.sql
-- Give the owner's account the leadership of Sudan, a large but sane treasury and stockpile,
-- and a high military rank, all through the game's own tables so every screen shows it.

\set ON_ERROR_STOP on
begin;

create schema if not exists backup_unify;
create table if not exists backup_unify.wallets_pre_grant as select * from wallets;
create table if not exists backup_unify.country_inventory_pre_grant as select * from country_inventory;
create table if not exists backup_unify.player_inventory_pre_grant as select * from player_inventory;
create table if not exists backup_unify.officials_pre_grant as select * from government_officials;

-- 1. presidency
delete from government_officials
 where country_id = (select id from countries where code = 'SD')
   and office_code = 'president';

insert into government_officials (country_id, player_id, office_code, department, starts_at, ends_at)
values ((select id from countries where code = 'SD'),
        '7c7fbc82-2aba-449a-ae42-fed50fa9534a',
        'president', 'executive', public.game_now(), null);


-- 2. money, posted through the ledger so the books still balance
do $$
declare
  v_player uuid := '7c7fbc82-2aba-449a-ae42-fed50fa9534a';
  v_country uuid := (select id from countries where code = 'SD');
  v_sink uuid := public.wallet_of('households', '00000000-0000-0000-0000-000000000000');
  v_player_grant bigint := 5000000;    -- 5 million personal credits
  v_country_grant bigint := 50000000;  -- 50 million in the national treasury
begin
  perform public.post_transaction('admin_grant', v_player, 'admin-grant:president:' || v_player::text,
    jsonb_build_array(
      jsonb_build_object('wallet', v_sink, 'amount', -(v_player_grant + v_country_grant)),
      jsonb_build_object('wallet', public.wallet_of('player', v_player), 'amount', v_player_grant),
      jsonb_build_object('wallet', public.wallet_of('country', v_country), 'amount', v_country_grant)
    ), '{"note":"starting position grant"}');
end $$;

-- 3. stockpiles: the country and the player both get a working amount of every resource
insert into country_inventory (country_id, resource_code, quantity)
select (select id from countries where code = 'SD'), r.code, 100000
  from resources r
on conflict (country_id, resource_code)
do update set quantity = 100000;

insert into player_inventory (player_id, resource_code, quantity)
select '7c7fbc82-2aba-449a-ae42-fed50fa9534a', r.code, 10000
  from resources r
on conflict (player_id, resource_code)
do update set quantity = greatest(player_inventory.quantity, 10000);

-- 4. military rank: a career-damage figure that lands high on the real ladder
alter table players add column if not exists career_damage numeric not null default 0;

update players set career_damage = 10000000000
 where id = '7c7fbc82-2aba-449a-ae42-fed50fa9534a';

create or replace function public.player_lifetime_damage(p uuid)
returns numeric
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce((select career_damage from players where id = p), 0)
       + coalesce((select sum(d.damage)
                     from battle_damage d
                     join military_units u on u.id = d.attacking_unit_id
                    where u.owner_id = p), 0);
$$;

commit;

select (select count(*) from government_officials o join countries c on c.id=o.country_id
         where c.code='SD' and o.office_code='president' and o.ends_at is null) as presidents,
       (select balance_cached from wallets where owner_type='player' and owner_id='7c7fbc82-2aba-449a-ae42-fed50fa9534a') as player_wallet,
       (select balance_cached from wallets where owner_type='country' and owner_id=(select id from countries where code='SD')) as country_treasury,
       (select count(*) from country_inventory where country_id=(select id from countries where code='SD')) as country_stock_types,
       (select career_damage from players where id='7c7fbc82-2aba-449a-ae42-fed50fa9534a') as career_damage;
