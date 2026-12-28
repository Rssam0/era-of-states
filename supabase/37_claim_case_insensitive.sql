-- 37_claim_case_insensitive.sql
-- Character claiming must not fail on letter case: the owner types "rssam" or "RSSAM".
-- Usernames are Arabic or Latin and case is not meaningful to the player.

\set ON_ERROR_STOP on

create or replace function public.cmd_claim_player(p_username text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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
   where lower(pr.username) = lower(v_name)
     and p.claim_code is not null
     and upper(p.claim_code) = upper(v_code);

  if not found then raise exception 'bad_claim'; end if;

  insert into account_links(auth_uid, player_id) values (v_uid, v_player.id);
  update players set claim_code = null where id = v_player.id;
  perform public.audit(v_uid, 'account_claimed', 'player', v_player.id, jsonb_build_object('username', v_name));

  return jsonb_build_object('ok', true, 'player_id', v_player.id, 'username', v_name);
end $function$;
