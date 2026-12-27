-- 21_fix_hardcoded_country.sql
-- Four functions still pointed at the deleted fictional country NHR (11111111-…).
-- Point them at a real country instead: Sudan (SD), resolved at run time.

\set ON_ERROR_STOP on
begin;

do $$
declare
  d text;
  r record;
begin
  for r in
    select p.oid
      from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.prosrc ilike '%11111111-1111-1111-1111-111111111111%'
  loop
    d := pg_get_functiondef(r.oid);
    d := replace(d,
          '''11111111-1111-1111-1111-111111111111''',
          '(select id from public.countries where code = ''SD'')');
    execute d;
  end loop;
end $$;

commit;

select p.proname, (p.prosrc ilike '%11111111-1111%') as still_hardcoded
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname in ('cmd_register','c_owner_country','market_match','tick_market_desk')
 order by 1;
