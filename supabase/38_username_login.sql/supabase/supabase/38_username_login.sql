-- 38_username_login.sql
-- Sign in with the commander name as well as with the email.
-- Supabase Auth only issues a password grant for an email, so the site asks this
-- function for the email behind a commander name, and only after the password
-- has been checked here against the stored bcrypt hash. Nothing is disclosed
-- without a correct password, and repeated failures are throttled.

\set ON_ERROR_STOP on
begin;

-- commander names are unique regardless of letter case
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

create table if not exists public.login_attempts (
  id bigserial primary key,
  login text not null,
  ok boolean not null,
  at timestamptz not null default now()
);
alter table public.login_attempts enable row level security;
create index if not exists login_attempts_login_at_idx
  on public.login_attempts (lower(login), at desc);

create or replace function public.resolve_login_email(p_login text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_login text := btrim(coalesce(p_login, ''));
  v_uid uuid;
  v_email text;
  v_hash text;
  v_fail int;
begin
  if v_login = '' or coalesce(p_password, '') = '' then
    return jsonb_build_object('error', 'bad_login');
  end if;

  select count(*) into v_fail
    from public.login_attempts
   where lower(login) = lower(v_login)
     and not ok
     and at > now() - interval '15 minutes';
  if v_fail >= 10 then
    return jsonb_build_object('error', 'too_many_attempts');
  end if;

  select u.id, u.email, u.encrypted_password
    into v_uid, v_email, v_hash
    from public.profiles pr
    left join public.account_links l on l.player_id = pr.id
    left join auth.users u on u.id = coalesce(l.auth_uid, pr.id)
   where lower(pr.username) = lower(v_login)
   limit 1;

  if v_uid is null or v_email is null or v_hash is null then
    insert into public.login_attempts(login, ok) values (v_login, false);
    return jsonb_build_object('error', 'bad_login');
  end if;

  if extensions.crypt(p_password, v_hash) <> v_hash then
    insert into public.login_attempts(login, ok) values (v_login, false);
    return jsonb_build_object('error', 'bad_login');
  end if;

  insert into public.login_attempts(login, ok) values (v_login, true);
  return jsonb_build_object('email', v_email);
end $function$;

revoke all on function public.resolve_login_email(text, text) from public;
grant execute on function public.resolve_login_email(text, text) to anon, authenticated;

commit;

select public.resolve_login_email('RSSAM', 'wrong-on-purpose') as bad_case,
       (select count(*) from public.login_attempts) as attempts;
