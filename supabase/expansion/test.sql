-- Access and integrity checks. Runs against a throwaway database only (see test.sh).
\set ON_ERROR_STOP on
create function pg_temp.fails(cmd text, what text) returns void language plpgsql as $$
begin
  begin execute cmd; exception when others then raise notice 'ok   refused: % (%)', what, sqlerrm; return; end;
  raise exception 'NOT REFUSED: %', what;
end $$;
create function pg_temp.is(got bigint, want bigint, what text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'WRONG: % (got %, wanted %)', what, got, want; end if; raise notice 'ok   %', what; end $$;
create function pg_temp.act_as(who text, id uuid default null) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(id::text, ''), false); execute format('set role %I', who); end $$;
grant execute on all functions in schema pg_temp to public;
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''

select atlas_private.load_release(:'medicine'::jsonb), atlas_private.load_release(:'dentistry'::jsonb);
select pg_temp.is((select count(*) from public.foundation_schools), 18, '18 foundation schools loaded');
select pg_temp.is((select sum(accepted) from public.scheme_results where year = 2025), 927, '927 dental places in 2025, as in the source');
select pg_temp.fails(format('select atlas_private.load_release(%L::jsonb)', :'sample'), 'fictional data');

-- Nothing shows while the professions are off, or a release is a draft.
select atlas_private.publish_release(id) from public.data_releases;
select pg_temp.act_as('anon'); select pg_temp.is((select count(*) from public.foundation_schools), 0, 'off: visitors see no schools'); reset role;
update public.professions set access = 'beta' where id = 'medicine'; insert into public.beta_access (user_id, profession) values (:A, 'medicine');
select pg_temp.act_as('anon'); select pg_temp.is((select count(*) from public.foundation_schools), 0, 'beta: visitors see no schools'); reset role;
select pg_temp.act_as('authenticated', :B); select pg_temp.is((select count(*) from public.foundation_schools), 0, 'beta: people not invited see no schools'); select pg_temp.is((select count(*) from public.beta_access), 0, 'beta: nobody sees who else is invited'); reset role;
select pg_temp.act_as('authenticated', :A); select pg_temp.is((select count(*) from public.foundation_schools), 18, 'beta: invited people see schools'); select pg_temp.is((select count(*) from public.dental_schemes), 0, 'a medicine invitation does not open dentistry');
select pg_temp.fails($$insert into public.beta_access (user_id, profession) values ('00000000-0000-0000-0000-00000000000a', 'dentistry')$$, 'inviting yourself');
select pg_temp.fails($$update public.foundation_schools set name = 'x'$$, 'changing the catalogue'); select pg_temp.fails($$update public.professions set access = 'on'$$, 'opening a profession');
select pg_temp.fails($$select atlas_private.load_release('{}')$$, 'loading a release from the app'); select pg_temp.fails($$select * from atlas_private.review_queue$$, 'reading the review queue'); reset role;
update public.data_releases set state = 'withdrawn' where profession = 'medicine';
select pg_temp.act_as('authenticated', :A); select pg_temp.is((select count(*) from public.foundation_schools), 0, 'a withdrawn release disappears'); reset role;

-- Saved choices belong to one person and one profession.
select pg_temp.act_as('authenticated', :A);
insert into public.profession_workspaces (user_id, profession, state) values (:A, 'medicine', '{"stage":"applied"}');
select pg_temp.fails($$insert into public.profession_workspaces (user_id, profession, state) values ('00000000-0000-0000-0000-00000000000b', 'medicine', '{}')$$, 'writing as someone else');
select pg_temp.fails($$insert into public.profession_workspaces (user_id, profession, state) values ('00000000-0000-0000-0000-00000000000a', 'dentistry', '{}')$$, 'saving to a closed profession');
select pg_temp.fails($$insert into public.profession_workspaces (user_id, profession, state) values ('00000000-0000-0000-0000-00000000000a', 'pharmacy', '{}')$$, 'using it for pharmacy');
select pg_temp.fails($$update public.profession_workspaces set state = '{"imports":[]}'$$, 'uploading a loaded Oriel file');
select pg_temp.fails($$update public.profession_workspaces set state = jsonb_build_object('x', (select string_agg(md5(i::text), '') from generate_series(1, 20000) i))$$, 'an oversized workspace');
update public.profession_workspaces set state = '{"stage":"school"}', revision = 1;
select pg_temp.is((select revision from public.profession_workspaces), 2, 'each save moves the revision on');
select pg_temp.fails($$update public.profession_workspaces set state = '{}', revision = 1$$, 'overwriting a newer save from another device'); reset role;
select pg_temp.act_as('authenticated', :B); select pg_temp.is((select count(*) from public.profession_workspaces), 0, 'one person cannot read another''s choices');
with gone as (delete from public.profession_workspaces returning 1) select pg_temp.is((select count(*) from gone), 0, 'one person cannot delete another''s choices'); reset role;
select pg_temp.act_as('anon'); select pg_temp.fails($$select * from public.profession_workspaces$$, 'visitors reading saved choices'); reset role;

-- Links cannot cross releases, and small numbers cannot carry ranks.
select pg_temp.fails($$insert into public.scheme_results select release_id, id, 2019, 3, 100, 200 from public.dental_schemes limit 1$$, 'ranks for fewer than five people');
select pg_temp.fails($$insert into public.programme_groups values ('den-2027-schemes', 'g', 's', 'n', null, 'no-such-source')$$, 'a record with no source');
select pg_temp.fails($$insert into public.programmes select 'med-ukfp-2027-schools', 'p', 'group-from-another-release', 'c', null, 'Standard', 1, (select id from public.data_sources where release_id = 'med-ukfp-2027-schools' limit 1)$$, 'a programme in a group from another release');

-- Every new table is protected.
select pg_temp.is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 0, 'every public table has row level security on');
-- Removing a person removes what they saved.
delete from auth.users where id = :A; select pg_temp.is((select count(*) from public.profession_workspaces) + (select count(*) from public.beta_access), 0, 'deleting an account deletes its choices and invitation');
select pg_temp.is((select count(*) from public.oriel_user_workspaces where workspace = '{"version":1,"storage":{"phivos-desk-v2":"kept"}}'), 1, 'the pharmacy workspace is untouched');
