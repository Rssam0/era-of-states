-- 35_email_accounts.sql
-- Real accounts: an email/password login can be attached to an existing player row instead of
-- creating a new one. Anonymous sessions were the only identity before, so a lost session meant
-- a lost character; this makes the character outlive the browser.

\set ON_ERROR_STOP on
begin;

create table if not exists public.account_links (
  auth_uid  uuid primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists account_links_player_idx on public.account_links(player_id);

-- a one-time code that lets a signed-in email account claim an existing character
alter table public.players add column if not exists claim_code text;

-- every server function that resolved the player as auth.uid() now follows the link first
create or replace function public.current_player_id()
returns uuid
language sql stable security definer
set search_path to 'public'
as $$
  select coalesce(
    (select player_id from public.account_links where auth_uid = auth.uid()),
    auth.uid()
  );
$$;

create or replace function public.require_player()
returns public.players
language plpgsql stable security definer
set search_path to 'public'
as $$
declare
  p public.players;
  v_id uuid := public.current_player_id();
begin
  if v_id is null then raise exception 'not_authenticated'; end if;
  select * into p from public.players where id = v_id;
  if not found then raise exception 'no_player'; end if;
  return p;
end $$;

-- claiming: the caller proves they hold the code that was issued for that character
create or replace function public.cmd_claim_player(p_username text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_player public.players;
  v_name text := btrim(coalesce(p_username, ''));
  v_code text := btrim(coalesce(p_code, ''));
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from account_links where auth_uid = v_uid) then raise exception 'already_linked'; end if;
  if exists (select 1 from players where id = v_uid) then raise exception 'account_has_player'; end if;

  select p.* into v_player
    from players p join profiles pr on pr.id = p.id
   where pr.username = v_name
     and p.claim_code is not null
     and p.claim_code = v_code;

  if not found then raise exception 'bad_claim'; end if;

  insert into account_links(auth_uid, player_id) values (v_uid, v_player.id);
  update players set claim_code = null where id = v_player.id;
  perform public.audit(v_uid, 'account_claimed', 'player', v_player.id, jsonb_build_object('username', v_name));

  return jsonb_build_object('ok', true, 'player_id', v_player.id, 'username', v_name);
end $$;

grant execute on function public.cmd_claim_player(text, text) to authenticated;
grant execute on function public.current_player_id() to authenticated;

-- a claim code for the owner's character, issued once here and cleared when he claims it
update players set claim_code = 'ERA-7F3K-9Q2M'
 where id = '7c7fbc82-2aba-449a-ae42-fed50fa9534a' and claim_code is null;

commit;

select (select count(*) from players where claim_code is not null) players_with_claim_code,
       (select count(*) from account_links) links;
