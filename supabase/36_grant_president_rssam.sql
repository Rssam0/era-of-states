-- 36_grant_president_rssam.sql
-- Move the Sudan presidency, the personal grant and the top military rank onto the
-- account the owner actually uses (RSSAM, b687fa87), through the game's own tables.

\set ON_ERROR_STOP on
begin;

create schema if not exists backup_unify;
create table if not exists backup_unify.officials_pre_rssam as select * from government_officials;
create table if not exists backup_unify.players_pre_rssam as select id, career_damage, claim_code from players;

-- 1. presidency: close the previous term so the country has exactly one president
update government_officials
   set ends_at = public.game_now()
 where country_id = (select id from countries where code = 'SD')
   and office_code = 'president'
   and ends_at is null
   and player_id <> 'b687fa87-7861-402e-abfc-9bfbe6e353e6';

insert into government_officials (country_id, player_id, office_code, department, starts_at, ends_at)
select (select id from countries where code = 'SD'),
       'b687fa87-7861-402e-abfc-9bfbe6e353e6',
       'president', 'executive', public.game_now(), null
 where not exists (
   select 1 from government_officials
    where country_id = (select id from countries where code = 'SD')
      and office_code = 'president'
      and ends_at is null
      and player_id = 'b687fa87-7861-402e-abfc-9bfbe6e353e6');

-- 2. personal money through the ledger (country treasury already funded)
do $$
declare
  v_player uuid := 'b687fa87-7861-402e-abfc-9bfbe6e353e6';
  v_sink uuid := public.wallet_of('households', '00000000-0000-0000-0000-000000000000');
  v_grant bigint := 5000000;
begin
  perform public.post_transaction('admin_grant', v_player, 'admin-grant:president:rssam:' || v_player::text,
    jsonb_build_array(
      jsonb_build_object('wallet', v_sink, 'amount', -v_grant),
      jsonb_build_object('wallet', public.wallet_of('player', v_player), 'amount', v_grant)
    ), '{"note":"starting position grant"}');
end $$;

-- 3. player stockpile
insert into player_inventory (player_id, resource_code, quantity)
select 'b687fa87-7861-402e-abfc-9bfbe6e353e6', r.code, 10000
  from resources r
on conflict (player_id, resource_code)
do update set quantity = greatest(player_inventory.quantity, 10000);

-- 4. top military rank
update players set career_damage = 10000000000
 where id = 'b687fa87-7861-402e-abfc-9bfbe6e353e6';

-- 5. the claim code follows the account the owner will attach his email to
update players
   set claim_code = null
 where id = '7c7fbc82-2aba-449a-ae42-fed50fa9534a'
   and claim_code = 'ERA-7F3K-9Q2M';

update players
   set claim_code = 'ERA-7F3K-9Q2M'
 where id = 'b687fa87-7861-402e-abfc-9bfbe6e353e6';

commit;

select (select count(*) from government_officials o join countries c on c.id=o.country_id
         where c.code='SD' and o.office_code='president' and o.ends_at is null) as presidents,
       (select player_id from government_officials o join countries c on c.id=o.country_id
         where c.code='SD' and o.office_code='president' and o.ends_at is null) as president_id,
       (select balance_cached from wallets where owner_type='player' and owner_id='b687fa87-7861-402e-abfc-9bfbe6e353e6') as rssam_wallet,
       (select count(*) from player_inventory where player_id='b687fa87-7861-402e-abfc-9bfbe6e353e6') as rssam_stock_types,
       (select career_damage from players where id='b687fa87-7861-402e-abfc-9bfbe6e353e6') as rssam_damage,
       (select claim_code from players where id='b687fa87-7861-402e-abfc-9bfbe6e353e6') as rssam_claim;
