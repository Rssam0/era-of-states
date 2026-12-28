-- remove the test character قائد0936 and its throwaway email account
\set ON_ERROR_STOP on
begin;

create temp table t as select 'ed11a04a-63d6-430f-a2f6-ac9c3da8400c'::uuid as pid;
-- safety: only proceed if the profile really is the test account
do $$
begin
  if not exists (select 1 from public.profiles where id = 'ed11a04a-63d6-430f-a2f6-ac9c3da8400c' and username = 'قائد0936') then
    raise exception 'refusing: profile is not the test account';
  end if;
end $$;

delete from public.company_managers where player_id in (select pid from t);
delete from public.job_applications where player_id in (select pid from t);
delete from public.employment_contracts where player_id in (select pid from t);
delete from public.manager_listings where player_id in (select pid from t);
delete from public.market_fills where buyer_id in (select pid from t) or seller_id in (select pid from t);
delete from public.market_orders where player_id in (select pid from t);
delete from public.military_units where owner_id in (select pid from t);
delete from public.battles where started_by in (select pid from t);
delete from public.diplomatic_proposals where sender_player_id in (select pid from t);
delete from public.party_memberships where player_id in (select pid from t);
delete from public.election_candidates where player_id in (select pid from t);
delete from public.government_officials where player_id in (select pid from t);
delete from public.government_votes where voter_id in (select pid from t);
delete from public.government_proposals where proposer_id in (select pid from t);
delete from public.player_missions where player_id in (select pid from t);
delete from public.mission_events where player_id in (select pid from t);
delete from public.player_achievements where player_id in (select pid from t);
delete from public.player_cosmetics where player_id in (select pid from t);
delete from public.player_premium where player_id in (select pid from t);
delete from public.command_receipts where player_id in (select pid from t);
delete from public.player_onboarding where player_id in (select pid from t);
delete from public.account_links where player_id in (select pid from t);

-- wallets, inventory, stats and skills key off the player id
delete from public.ledger_entries where wallet_id in (select id from public.wallets where owner_type = 'player' and owner_id in (select pid from t));
delete from public.wallets where owner_type = 'player' and owner_id in (select pid from t);
delete from public.player_inventory where player_id in (select pid from t);
delete from public.player_stats where player_id in (select pid from t);
delete from public.player_skills where player_id in (select pid from t);

delete from public.political_parties where leader_id in (select pid from t);
delete from public.players where id in (select pid from t);
delete from public.profiles where id in (select pid from t);

-- the throwaway email account that character belonged to
delete from auth.identities where user_id = 'ed11a04a-63d6-430f-a2f6-ac9c3da8400c';
delete from auth.users where id = 'ed11a04a-63d6-430f-a2f6-ac9c3da8400c';

commit;

select (select count(*) from public.profiles where username = 'قائد0936') as profile_left,
       (select count(*) from public.players where id = 'ed11a04a-63d6-430f-a2f6-ac9c3da8400c') as player_left,
       (select count(*) from auth.users where email = 'rssam.probe@gmail.com') as auth_left;
