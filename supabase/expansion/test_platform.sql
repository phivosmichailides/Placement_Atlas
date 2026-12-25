-- Checks for 002_platform_model.sql. Runs against a throwaway database only (see test.sh), in a session of its own after
-- test.sql, so the helpers are made again here. Every programme, employer and figure below is invented for the test.
-- test.sh removes what is named 'test-' after the undo. Anything else that is left must be removed by the undo itself.
\set ON_ERROR_STOP on
create function pg_temp.fails(cmd text, what text, because text default '') returns void language plpgsql as $$
begin
  begin execute cmd; exception when others then
    if position(because in sqlstate || ' ' || sqlerrm) = 0 then raise exception 'REFUSED FOR ANOTHER REASON: % (% %)', what, sqlstate, sqlerrm; end if;
    raise notice 'ok   refused: % (%)', what, sqlerrm; return; end;
  raise exception 'NOT REFUSED: %', what;
end $$;
create function pg_temp.is(got bigint, want bigint, what text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'WRONG: % (got %, wanted %)', what, got, want; end if; raise notice 'ok   %', what; end $$;
create function pg_temp.same(got text, want text, what text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'WRONG: % (got %, wanted %)', what, got, want; end if; raise notice 'ok   %', what; end $$;
create function pg_temp.act_as(who text, id uuid default null) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(id::text, ''), false); execute format('set role %I', who); end $$;
grant execute on all functions in schema pg_temp to public;
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
insert into auth.users values (:A);
select md5(string_agg(w::text || w.xmin::text, '' order by user_id)) as pharmacy_before from public.oriel_user_workspaces w \gset

-- What 001 had already loaded is brought up to date when 002 is applied.
select pg_temp.same((select string_agg(slot, ' ' order by slot) from public.data_releases where id in ('med-ukfp-2027-schools', 'den-2027-schemes')), 'dft:2027:schemes ukfp:2027:schools', 'releases loaded before get a slot');
select pg_temp.is((select count(*) from public.timeline_events where (starts is null) <> (starts_at is null) or (ends is null) <> (ends_at is null)), 0, 'dates loaded before get real times');
select pg_temp.is((select count(*) from public.timeline_events where is_deadline and id in ('med:ukfp:2027:date:school-preferences', 'med:ukfp:2027:date:shadowing', 'den:dvt:2027:date:sc-outcomes')), 1, 'an end with a clock time is a deadline, and a week of induction or "by" a day is not');

-- A pharmacy-shaped release.
create temp table docs (name text primary key, doc jsonb);
insert into docs values ('pharmacy', $j${"schemaVersion": 1,
  "release": {"id": "test-pharmacy-9001-programmes", "profession": "pharmacy", "pathway": "test-training", "cycle": "9001", "title": "Invented for a test", "scope": "Test", "dataStatus": "provisional", "country": "GB", "entryYear": 2091},
  "sources": {"list": {"title": "Invented list", "publisher": "Test", "url": "https://example.org/list", "licence": "none-stated", "retrieved": "2026-12-02", "sha256": "0000000000000000000000000000000000000000000000000000000000000000",
      "reuse": "facts-and-links", "licenceUrl": "https://example.org/licence", "attribution": "Test", "verifiedOn": "2026-12-03", "verifiedBy": "test", "firstRetrieved": "2026-12-01"},
    "other": {"title": "Invented second page", "publisher": "Test", "url": "https://example.org/other", "licence": "none-stated", "retrieved": "2026-12-02", "sha256": "1111111111111111111111111111111111111111111111111111111111111111"}},
  "timeline": [{"id": "before", "title": "t", "stage": "s", "status": "confirmed", "start": "2027-03-27T12:00", "end": "2027-03-27", "src": "list"},
    {"id": "change", "title": "t", "stage": "s", "status": "confirmed", "start": "2027-03-28", "end": "2027-03-28", "src": "list"},
    {"id": "after", "title": "t", "stage": "s", "status": "confirmed", "start": "2027-03-29", "end": "2027-03-29T12:00", "src": "list"},
    {"id": "told", "title": "t", "stage": "s", "status": "confirmed", "end": "2027-10-31", "isDeadline": true, "src": "list"}],
  "sites": [{"id": "s1", "name": "Test Pharmacy", "precision": "town", "lat": 52, "lng": -1, "nation": "England", "regionId": "r1", "employerId": "e1", "originalId": "S-1", "src": "list"}],
  "pathways": [{"id": "test-training", "name": "Test training", "short": "TT", "nations": ["England", "Wales"], "lengthMonths": 12, "src": "list"}],
  "stages": [{"id": "st2", "pathway": "test-training", "order": 2, "label": "Second", "src": "list"}, {"id": "st1", "pathway": "test-training", "order": 1, "label": "First", "decidedBy": "you", "src": "list"}],
  "regions": [{"id": "r1", "name": "Test region", "kind": "region", "nation": "England", "parent": "n1", "src": "list"}, {"id": "n1", "name": "England", "kind": "nation", "nation": "England", "src": "list"}],
  "specialties": [{"id": "sp1", "name": "Test specialty", "family": "Test family"}],
  "employers": [{"id": "e1", "name": "Test Employer", "kind": "Hospital", "originalId": "E-1", "src": "list"}],
  "items": [{"id": "i1", "kind": "programme", "title": "Test One", "originalId": "1", "regionId": "r1", "employerId": "e1", "places": 0, "startDate": "2091-07-26", "details": {"licences": 2}, "src": "list"},
    {"id": "i2", "kind": "programme", "title": "Test Two", "src": "list"}],
  "rotations": [{"itemId": "i1", "order": 1, "setting": "Hospital", "weeks": 26, "siteId": "s1", "siteBasis": "stated"}, {"itemId": "i1", "order": 2, "setting": "General Practice", "weeks": 26, "siteBasis": "unknown"}, {"itemId": "i2", "order": 1, "setting": "Community Pharmacy", "siteBasis": "unknown"}],
  "itemSites": [{"itemId": "i2", "siteId": "s1", "order": 1}],
  "compensation": [{"id": "c1", "itemId": "i1", "basis": "salary", "amount": 20000.5, "currency": "GBP", "period": "year", "payYear": "test year", "src": "list"}, {"id": "c2", "pathway": "test-training", "basis": "scale", "amount": 1, "amountMax": 2, "currency": "GBP", "period": "hour", "src": "list"}],
  "hours": [{"itemId": "i1", "weekly": 37.5, "src": "list"}],
  "eligibility": [{"id": "el1", "itemId": "i1", "rule": "sponsorship", "value": "no", "src": "list"}],
  "conflicts": [{"id": "k1", "subject": "i1", "field": "places", "values": [{"value": 0, "src": "list"}, {"value": 1, "src": "other"}], "resolution": "The list is newer"}]}$j$);
create function pg_temp.pharmacy(id text, more jsonb default '{}') returns jsonb language sql as $$   -- the same file under another id, with changes to its release part
  select jsonb_set(doc, '{release}', doc -> 'release' || jsonb_build_object('id', id) || more) from docs where name = 'pharmacy' $$;

select atlas_private.load_platform(doc) from docs where name = 'pharmacy';
select pg_temp.same((select format('%s|%s|%s|%s|%s|%s', i.title, i.original_id, i.start_date, i.details ->> 'licences', e.name, r.parent_id) from public.catalogue_items i join public.employers e on (e.release_id, e.id) = (i.release_id, i.employer_id)
  join public.regions r on (r.release_id, r.id) = (i.release_id, i.region_id)), 'Test One|1|2091-07-26|2|Test Employer|n1', 'a pharmacy programme loads with its employer and region');
select pg_temp.same((select format('%s %s %s %s %s', nation, region_id, employer_id, original_id, precision) from public.sites where id = 's1'), 'England r1 e1 S-1 town', 'a site is not only for medicine, and keeps its region, employer and original number');
select pg_temp.is((select sum(weeks)::bigint from public.item_rotations where item_id = 'i1'), 52, 'rotations load with their weeks');
select pg_temp.same((select format('%s %s %s, %s hours, sponsorship %s', c.amount, c.currency, c.pay_year, h.weekly, l.value) from public.compensation c join public.working_hours h using (release_id, item_id) join public.eligibility_rules l using (release_id, item_id)),
  '20000.50 GBP test year, 37.50 hours, sponsorship no', 'salary, hours and the sponsorship rule load');
select pg_temp.same((select string_agg(label, ' ' order by position) from public.allocation_stages), 'First Second', 'allocation stages load in order');
select pg_temp.same((select format('%s %s %s', entry_year, country, coalesce(status, 'no status')) from public.recruitment_cycles where id = 'test-training:9001'), '2091 GB no status', 'the cycle gets its entry year and country, and no status that nobody stated');
select pg_temp.same((select format('%s %s %s %s', verified_on, reuse, first_retrieved, licence_url) from public.data_sources where id = 'list' and release_id like 'test-%'), '2026-12-03 facts-and-links 2026-12-01 https://example.org/licence', 'a source keeps its check date, reuse class and licence');
select pg_temp.is((select count(*) from public.data_conflicts c, jsonb_array_elements(c.differing)), 2, 'a conflict keeps every published value');
select pg_temp.is((select places from public.catalogue_items where id = 'i1'), 0, 'a published 0 places stays 0');
select pg_temp.is((select count(*) from public.catalogue_items where id = 'i2' and places is null and start_date is null and region_id is null and employer_id is null and original_id is null and details = '{}'), 1, 'what a file leaves out stays empty');
select pg_temp.is((select count(*) from public.item_rotations where item_id = 'i2' and weeks is null and site_id is null) + (select count(*) from public.compensation where item_id = 'i2') + (select count(*) from public.working_hours where item_id = 'i2'), 1, 'missing weeks, pay and hours are not filled in');

-- Real times, before and after the clocks go forward on 28 March 2027.
create function pg_temp.times(which text) returns text language sql as $$
  select to_char(starts_at at time zone 'UTC', 'MM-DD HH24:MI:SS') || ' to ' || to_char(ends_at at time zone 'UTC', 'MM-DD HH24:MI:SS') from public.timeline_events where id = which and release_id = 'test-pharmacy-9001-programmes' $$;
select pg_temp.same(pg_temp.times('before'), '03-27 12:00:00 to 03-27 23:59:59', 'the day before the clocks change, UK time is UTC and a date alone ends at midnight');
select pg_temp.same(pg_temp.times('change'), '03-28 00:00:00 to 03-28 22:59:59', 'the day the clocks change is 23 hours long');
select pg_temp.same(pg_temp.times('after'), '03-28 23:00:00 to 03-29 11:00:00', 'the day after, UK time is an hour ahead of UTC');
select pg_temp.same((select string_agg(id, ' ' order by id) from public.timeline_events where is_deadline and release_id = 'test-pharmacy-9001-programmes'), 'after told', 'a file can say that a date alone is a deadline');
select pg_temp.fails($$update public.timeline_events set ends = '10 March 2027' where release_id = 'test-pharmacy-9001-programmes'$$, 'a date that is not in the agreed form', '22007');

-- Files with none of the additions, and dentistry files, which already describe their pathways.
insert into docs values ('medicine', jsonb_set(:'medicine'::jsonb, '{release,id}', '"test-med-2027-schools"')), ('dentistry', jsonb_set(:'dentistry'::jsonb, '{release,id}', '"test-den-2027-schemes"'));
select atlas_private.load_platform(doc) from docs where name = 'medicine';
select pg_temp.is((select count(*) from public.foundation_schools where release_id = 'test-med-2027-schools'), 18, 'a file with no additions still loads');
select atlas_private.load_platform(doc) from docs where name = 'dentistry';
select pg_temp.is((select count(*) from public.pathway_details where release_id = 'test-den-2027-schemes' and length_months in (12, 24) and cardinality(nations) > 0), 4, 'the four dental pathways load');
select pg_temp.fails($$select atlas_private.load_platform(jsonb_set(doc, '{eligibility}', '[{"id": "x", "pathway": "ukfp", "rule": "r", "value": "yes", "src": "dft-ranking"}]')) from docs where name = 'dentistry'$$, 'a medicine rule in a dentistry file', 'not a dentistry pathway');
select pg_temp.fails($$select atlas_private.load_platform(jsonb_set(doc, '{release,dataStatus}', '"fictional"')) from docs where name = 'medicine'$$, 'fictional data, through the new loader too', 'fictional');
select pg_temp.fails($$select atlas_private.load_platform(pg_temp.pharmacy('test-x', '{"entryYear": 2092}'))$$, 'a file that changes the entry year of a cycle', 'disagrees');
select pg_temp.fails($$select atlas_private.load_platform(jsonb_set(pg_temp.pharmacy('test-x'), '{conflicts,0,values,1,src}', '"nowhere"'))$$, 'a conflicting value with no source', 'no source');
select pg_temp.fails($$select atlas_private.load_platform(jsonb_set(pg_temp.pharmacy('test-x'), '{items,0,src}', '"nowhere"'))$$, 'an item with no source', '23503');
insert into docs select 'practices', doc || '{"release": {"id": "test-practices", "profession": "dentistry", "pathway": "dft", "cycle": "9001", "title": "Invented", "scope": "Test", "dataStatus": "provisional"}, "timeline": [], "rules": [], "schemes": [], "pathways": [],
  "practices": [{"id": "p1", "name": "Test Practice", "lat": 52, "lng": -1, "precision": "town", "src": "dft-ranking"}]}' from docs where name = 'dentistry';
select atlas_private.load_platform(doc) from docs where name = 'practices';
select pg_temp.same((select precision from public.dental_practices where release_id = 'test-practices'), 'town', 'a practice keeps how exact its position is');
select pg_temp.fails($$update public.dental_practices set lat = 1 where release_id = 'test-practices'$$, 'a practice outside the UK', '23514');
select pg_temp.fails($$update public.dental_practices set lng = null where release_id = 'test-practices'$$, 'half a position', '23514');

-- A draft can be loaded again, including one with programmes.
insert into docs select 'programmes', jsonb_set(:'sample'::jsonb, '{sites}', (select jsonb_agg(s || '{"precision": "town"}') from jsonb_array_elements(:'sample'::jsonb -> 'sites') s))
  || '{"release": {"id": "test-programmes", "profession": "medicine", "pathway": "ukfp", "cycle": "9001", "title": "Invented", "scope": "Test", "dataStatus": "provisional"}}'
  || jsonb_build_object('sources', jsonb_build_object('sample', (:'medicine'::jsonb -> 'sources' -> 'ukfp-timeline')));
select atlas_private.load_platform(doc) from docs where name = 'programmes'; select atlas_private.load_platform(doc) from docs where name = 'programmes';
select pg_temp.is((select count(*) from public.programmes where release_id = 'test-programmes'), 40, 'a draft with programmes can be loaded twice and holds one copy');
select atlas_private.load_platform(doc) from docs where name = 'pharmacy'; select pg_temp.is((select count(*) from public.catalogue_items), 2, 'so can a draft with catalogue items');

-- Sources.
select atlas_private.load_platform(jsonb_set(pg_temp.pharmacy('test-held-9001-held'), '{sources,other,reuse}', '"hold"'));
select pg_temp.fails($$select atlas_private.publish_release('test-held-9001-held')$$, 'publishing a source that is on hold', 'on hold');
select pg_temp.fails($$update public.data_releases set state = 'published', published_at = now() where id = 'test-held-9001-held'$$, 'publishing it by hand', 'on hold');
create function pg_temp.by_hand(more jsonb) returns jsonb language sql as $$ select jsonb_set(pg_temp.pharmacy('byhand-9001-byhand'), '{sources,other}', '{"title": "Read by a person", "publisher": "Test", "url": "https://example.org", "licence": "none-stated"}' || more) $$;
select pg_temp.fails($$select atlas_private.load_platform(pg_temp.by_hand('{"accessNote": "Read by a person"}'))$$, 'a page read by hand with no check date', 'access note');
select pg_temp.fails($$select atlas_private.load_platform(pg_temp.by_hand('{"verifiedOn": "2026-12-03"}'))$$, 'a source with no fingerprint and no explanation', 'access note');
select pg_temp.fails($$select atlas_private.load_platform(pg_temp.by_hand('{"accessNote": " ", "verifiedOn": "2026-12-03"}'))$$, 'an explanation that is blank', 'access note');
select pg_temp.fails($q$do $x$ begin perform atlas_private.load_release(pg_temp.by_hand('{}')); set constraints all immediate; end $x$$q$, 'a source with no fingerprint through the first loader', 'access note');
select atlas_private.load_platform(pg_temp.by_hand('{"accessNote": "The site refuses programs. Read by a person", "verifiedOn": "2026-12-03"}'));
select pg_temp.is((select count(*) from public.data_sources where release_id = 'byhand-9001-byhand' and sha256 is null and retrieved is null), 1, 'a page read by hand loads with its note and date, and no made-up fingerprint');

-- One published release for each list, and history that stays.
select atlas_private.publish_release('test-pharmacy-9001-programmes');
insert into public.quality_reports values ('test-pharmacy-9001-programmes', now(), '{"ok": true}');
select pg_temp.is((select count(*) from public.quality_reports), 1, 'a quality report can be written after publication');
select atlas_private.load_platform(pg_temp.pharmacy('test-second', '{"slot": "test-training:9001:programmes"}'));
select pg_temp.fails($$select atlas_private.publish_release('test-second')$$, 'a second published release of the same list', 'use supersede_release');
alter table public.data_releases disable trigger guard_release;
select pg_temp.fails($$select atlas_private.publish_release('test-second')$$, 'the same, by the index alone', '23505');
alter table public.data_releases enable trigger guard_release;
select pg_temp.fails($$update public.data_releases set slot = 'ukfp:2027:schools' where id = 'test-second'$$, 'a slot in another cycle', '23514');
select pg_temp.fails($$select atlas_private.supersede_release('test-second')$$, 'replacing a release without naming it', 'does not name');
select pg_temp.fails($$select atlas_private.load_platform(pg_temp.pharmacy('test-x', '{"supersedes": "never-loaded"}'))$$, 'replacing a release that is not there', 'not loaded');
select pg_temp.fails($$select atlas_private.load_platform(pg_temp.pharmacy('test-x', '{"supersedes": "test-second"}'))$$, 'replacing a draft', 'never published');
select pg_temp.fails($$select atlas_private.load_platform(pg_temp.pharmacy('test-x', '{"supersedes": "den-2027-schemes", "slot": "test-training:9001:x"}'))$$, 'replacing a list of something else', 'something else');

select atlas_private.load_platform(jsonb_set(jsonb_set(pg_temp.pharmacy('test-bad-correction', '{"supersedes": "test-pharmacy-9001-programmes"}'), '{sources,other,reuse}', '"hold"'), '{items,0,places}', '9'));
select pg_temp.fails($$select atlas_private.supersede_release('test-bad-correction')$$, 'a correction with a source on hold', 'on hold');
select pg_temp.same((select string_agg(state, ' ' order by id) from public.data_releases where id in ('test-bad-correction', 'test-pharmacy-9001-programmes')), 'draft published', 'when a correction fails, the old release is still published');
select atlas_private.load_platform(jsonb_set(pg_temp.pharmacy('test-correction', '{"supersedes": "test-pharmacy-9001-programmes"}'), '{items,0,places}', '3'));
select pg_temp.same((select slot from public.data_releases where id = 'test-correction'), 'test-training:9001:programmes', 'a correction takes the slot of the release it names');
select atlas_private.supersede_release('test-correction');
select pg_temp.same((select string_agg(state, ' ' order by id) from public.data_releases where id in ('test-correction', 'test-pharmacy-9001-programmes')), 'published withdrawn', 'a correction is published and the old release withdrawn in one step');
select pg_temp.is((select places from public.catalogue_items where release_id = 'test-pharmacy-9001-programmes' and id = 'i1'), 0, 'the old release is kept as it was');
select pg_temp.act_as('anon'); select pg_temp.is((select sum(places) from public.catalogue_items)::bigint, 3, 'visitors see only the correction'); reset role;
select pg_temp.fails($$select atlas_private.supersede_release('test-correction')$$, 'replacing the same release twice', 'not a draft');

select pg_temp.fails($$select atlas_private.load_platform(doc) from docs where name = 'pharmacy'$$, 'loading over a withdrawn release', 'kept as history');
select pg_temp.fails($$select atlas_private.load_release(doc) from docs where name = 'pharmacy'$$, 'the same, with the first loader', 'kept as history');
select pg_temp.fails($$delete from public.data_releases where id = 'test-pharmacy-9001-programmes'$$, 'deleting a withdrawn release', 'kept as history');
select pg_temp.fails($$update public.data_releases set state = 'draft', published_at = null where id = 'test-pharmacy-9001-programmes'$$, 'making it a draft again, to delete it', 'cannot be a draft');
select pg_temp.fails($$update public.data_releases set title = 'x' where id = 'test-correction'$$, 'editing a published release', 'cannot be edited');
select pg_temp.fails($$update public.catalogue_items set places = 5 where release_id = 'test-correction'$$, 'editing a programme in it', 'cannot be edited');
select pg_temp.fails($$update public.data_sources set reuse = 'hold' where release_id = 'test-correction'$$, 'putting a source on hold after publication', 'cannot be edited');
select pg_temp.fails($$delete from public.item_rotations where release_id = 'test-pharmacy-9001-programmes'$$, 'deleting rows of a withdrawn release', 'cannot be edited');
select pg_temp.fails($$update public.catalogue_items set release_id = 'test-correction', id = 'moved' where release_id = 'test-second' and id = 'i2'$$, 'moving a row into a published release', 'cannot be edited');
select pg_temp.same((select string_agg(action || coalesce(' ' || other_release, ''), ', ' order by id) from atlas_private.release_log where release_id = 'test-pharmacy-9001-programmes'), 'loaded, loaded, published, superseded test-correction', 'the log says what happened to a release');
select pg_temp.is((select count(*) from atlas_private.release_log where release_id = 'test-correction' and action = 'loaded' and done_by = session_user and (row_counts ->> 'catalogue_items')::int = 2 and (row_counts ->> 'item_rotations')::int = 3), 1, 'the log says who loaded it and how many rows');

-- What visitors and signed-in people can reach.
update public.data_releases set state = 'withdrawn' where id = 'test-correction';
select pg_temp.act_as('anon'); select pg_temp.is((select count(*) from public.catalogue_items) + (select count(*) from public.quality_reports) + (select count(*) from public.data_conflicts) + (select count(*) from public.compensation), 0, 'drafts and withdrawn releases are hidden, with their reports and conflicts');
select pg_temp.is((select count(*) from public.training_pathways where profession <> 'pharmacy'), 0, 'pathways of a closed profession are hidden'); reset role;
select pg_temp.is((select count(*) from pg_class c, unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  and c.relname not like 'user\_%' and c.relname not in ('profession_workspaces', 'oriel_user_workspaces') and (has_table_privilege('anon', c.oid, p) or has_table_privilege('authenticated', c.oid, p))), 0, 'nobody can write to a catalogue table from the app');
select pg_temp.is((select count(*) from pg_class c, unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'user\_%'
  and (has_table_privilege('anon', c.oid, p) or (p in ('TRUNCATE', 'REFERENCES', 'TRIGGER') and has_table_privilege('authenticated', c.oid, p)))), 0, 'visitors have no rights at all on people''s tables');
select pg_temp.same((select string_agg(p.proname, ' ' order by p.proname) from pg_proc p where p.pronamespace in ('public'::regnamespace, 'atlas_private'::regnamespace) and p.proname <> 'set_oriel_workspace_updated_at' and has_function_privilege('authenticated', p.oid, 'execute')),
  'can_see export_my_data save_preferences save_ranking save_workspace', 'signed-in people can call five functions and no others');
select pg_temp.same((select string_agg(p.proname, ' ') from pg_proc p where p.pronamespace in ('public'::regnamespace, 'atlas_private'::regnamespace) and p.proname <> 'set_oriel_workspace_updated_at' and has_function_privilege('anon', p.oid, 'execute')), 'can_see', 'visitors can call one');
update public.data_releases set state = 'published', published_at = now() where id = 'test-pharmacy-9001-programmes';
select pg_temp.act_as('anon'); select pg_temp.is((select places from public.catalogue_items where id = 'i1'), 0, 'if the correction was the mistake, the old release can be published again'); reset role;
select pg_temp.act_as('authenticated', :A); select pg_temp.fails($$select * from atlas_private.release_log$$, 'reading the release log', '42501'); select pg_temp.fails($$select atlas_private.supersede_release('test-second')$$, 'replacing a release from the app', '42501'); reset role;

-- People. Medicine is by invitation: person A has one, person B does not. Pharmacy is open to both.
insert into public.beta_access (user_id, profession) values (:A, 'medicine');
select pg_temp.act_as('authenticated', :A);
select pg_temp.is(public.save_preferences('pharmacy', 'test:2027', 'programme', '[{"rule": "region"}]', '{"weights": {"pay": 3}}', '{"salary": 2}', 0), 1, 'a first save starts at revision 1');
select pg_temp.is((select count(*) from public.user_preferences where must_haves = '[{"rule": "region"}]' and preferences = '{"weights": {"pay": 3}}' and emphasis = '{"salary": 2}'), 1, 'must-haves and preferences are stored apart');
select pg_temp.is(public.save_preferences('pharmacy', 'test:2027', 'programme', '[]', '{}', null, 1), 2, 'a save from an up-to-date device is accepted');
select pg_temp.fails($$select public.save_preferences('pharmacy', 'test:2027', 'programme', '[]', '{"old": 1}', null, 1)$$, 'preferences from an out-of-date device', 'PT409');
select pg_temp.fails($$select public.save_preferences('pharmacy', 'test:2027', 'programme', '[]', '{"old": 1}', null, 0)$$, 'a first save when there is already a copy', 'PT409');
select pg_temp.fails($$update public.user_preferences set preferences = '{"old": 1}'$$, 'a change that does not say which copy it is based on', 'PT409');
select pg_temp.fails($$select public.save_preferences('pharmacy', 'test:2027', 'programme', '[]', jsonb_build_object('x', repeat('x', 60000)), null, 2)$$, 'oversized preferences', '23514');

select pg_temp.is(public.save_ranking('pharmacy', 'test:2027', 'programme', '[{"item": "i1", "note": "near family"}, {"item": "only-on-my-device"}, {"item": "i2"}]', 0), 1, 'a ranking is saved');
select pg_temp.same((select string_agg(position || '=' || item_ref, ' ' order by position) from public.user_ranking_items), '1=i1 2=only-on-my-device 3=i2', 'it can hold an option that is in no release');
select pg_temp.is(public.save_ranking('pharmacy', 'test:2027', 'programme', '[{"item": "i2"}, {"item": "i1", "note": "near family"}]', 1), 2, 'a new order replaces the old one');
select pg_temp.same((select string_agg(position || '=' || item_ref || coalesce(' (' || note || ')', ''), ' ' order by position) from public.user_ranking_items), '1=i2 2=i1 (near family)', 'positions run from 1 with no gap, and notes follow their option');
select pg_temp.fails($$select public.save_ranking('pharmacy', 'test:2027', 'programme', '[{"item": "old"}]', 1)$$, 'a ranking from an out-of-date device', 'PT409');
select pg_temp.fails($$select public.save_ranking('pharmacy', 'test:2027', 'programme', '[{"item": "i1"}, {"item": "i1"}]', 2)$$, 'the same option twice', '22023');
select pg_temp.fails($$select public.save_ranking('pharmacy', 'test:2027', 'programme', '["i1"]', 2)$$, 'an option with no id', '22023');
select pg_temp.fails($$insert into public.user_ranking_items (user_id, profession, cycle_id, list_key, position, item_ref) values ('00000000-0000-0000-0000-00000000000a', 'pharmacy', 'test:2027', 'programme', 2, 'x')$$, 'two options in one place', '23505');
select pg_temp.fails($$insert into public.user_ranking_items (user_id, profession, cycle_id, list_key, position, item_ref) values ('00000000-0000-0000-0000-00000000000a', 'pharmacy', 'test:2027', 'programme', 9, 'x')$$, 'a gap in a ranking', 'cannot have a gap');
select pg_temp.fails($$delete from public.user_ranking_items where position = 1$$, 'a ranking that does not start at 1', 'cannot have a gap');
select pg_temp.same((select string_agg(item_ref, ' ' order by position) from public.user_ranking_items), 'i2 i1', 'a refused save leaves the ranking as it was');
select pg_temp.is(public.save_ranking('pharmacy', 'test:2028', 'programme', '[{"item": "next-year"}]', 0), 1, 'the next cycle has its own ranking');
select pg_temp.is((select count(*) from public.user_ranking_items where cycle_id = 'test:2027'), 2, 'last year''s ranking is still there');
select pg_temp.is(public.save_ranking('medicine', 'ukfp:2027', 'school', '[]', 0), 1, 'an empty ranking can be saved, in a profession the person was invited to');

insert into public.user_shortlist_items (user_id, profession, cycle_id, item_ref, note) values (:A, 'pharmacy', 'test:2027', 'i1', 'A''s note');
insert into public.user_saved_searches (user_id, profession, cycle_id, name, query) values (:A, 'pharmacy', 'test:2027', 'Near home', 'region=test');
select pg_temp.is(public.save_workspace('medicine', '{"stage": "applied"}', 0), 1, 'a workspace is saved');
select pg_temp.is(public.save_workspace('medicine', '{"stage": "school"}', 1), 2, 'and saved again from an up-to-date device');
select pg_temp.fails($$select public.save_workspace('medicine', '{}', 1)$$, 'a workspace from an out-of-date device', 'PT409');
select pg_temp.fails($$select public.save_workspace('medicine', '{}', null)$$, 'a workspace from a device that has not seen the saved one', 'PT409');
select pg_temp.fails($$select public.save_workspace('pharmacy', '{}', 0)$$, 'a second pharmacy workspace', '23514');
select pg_temp.fails($$select public.save_workspace('dentistry', '{}', 0)$$, 'a workspace in a closed profession', '42501');
select pg_temp.fails($$select public.save_preferences('dentistry', 'dft:2027', 'scheme', '[]', '{}', null, 0)$$, 'preferences in a closed profession', '42501');
select pg_temp.fails($$select public.save_ranking('dentistry', 'dft:2027', 'scheme', '[]', 0)$$, 'a ranking in a closed profession', '42501');
select pg_temp.fails($$insert into public.user_shortlist_items (user_id, profession, cycle_id, item_ref) values ('00000000-0000-0000-0000-00000000000a', 'dentistry', 'dft:2027', 'x')$$, 'a shortlist in a closed profession', '42501');
select pg_temp.fails($$insert into public.user_saved_searches (user_id, profession, cycle_id, name, query) values ('00000000-0000-0000-0000-00000000000a', 'dentistry', 'dft:2027', 'x', 'x')$$, 'a saved search in a closed profession', '42501');
select pg_temp.fails($$update public.user_shortlist_items set profession = 'dentistry'$$, 'moving a shortlist into a closed profession', '42501'); reset role;

-- Person B, then a visitor, against everything person A saved.
create function pg_temp.try_everything(who text) returns void language plpgsql as $$
declare t text; n bigint; a constant text := '''00000000-0000-0000-0000-00000000000a''';
begin
  foreach t in array array['user_preferences', 'user_shortlist_items', 'user_rankings', 'user_ranking_items', 'user_saved_searches'] loop
    if who = 'anon' then
      perform pg_temp.fails(format('select * from public.%I', t), 'a visitor reading ' || t, '42501');
      perform pg_temp.fails(format('delete from public.%I', t), 'a visitor deleting ' || t, '42501');
    else
      execute format('select count(*) from public.%I', t) into n; perform pg_temp.is(n, 0, 'one person cannot read another''s ' || t);
      execute format('with gone as (delete from public.%I returning 1) select count(*) from gone', t) into n; perform pg_temp.is(n, 0, 'or delete them');
      if t <> 'user_ranking_items' then execute format('with hit as (update public.%I set cycle_id = ''stolen'' returning 1) select count(*) from hit', t) into n; perform pg_temp.is(n, 0, 'or change them'); end if;
    end if;
    if who = 'anon' or t = 'user_ranking_items' then perform pg_temp.fails(format('update public.%I set cycle_id = ''stolen''', t), case who when 'anon' then 'a visitor' else 'one person' end || ' changing ' || t, '42501'); end if;
  end loop;
  perform pg_temp.fails('insert into public.user_preferences (user_id, profession, cycle_id, kind) values (' || a || ', ''pharmacy'', ''c'', ''k'')', case who when 'anon' then 'a visitor' else 'one person' end || ' adding preferences as someone else', '42501');
  perform pg_temp.fails('insert into public.user_shortlist_items (user_id, profession, cycle_id, item_ref) values (' || a || ', ''pharmacy'', ''c'', ''x'')', case who when 'anon' then 'a visitor' else 'one person' end || ' adding to someone else''s shortlist', '42501');
  perform pg_temp.fails('insert into public.user_rankings (user_id, profession, cycle_id, list_key) values (' || a || ', ''pharmacy'', ''c'', ''x'')', case who when 'anon' then 'a visitor' else 'one person' end || ' adding a ranking as someone else', '42501');
  perform pg_temp.fails('insert into public.user_ranking_items (user_id, profession, cycle_id, list_key, position, item_ref) values (' || a || ', ''pharmacy'', ''test:2027'', ''programme'', 3, ''x'')', case who when 'anon' then 'a visitor' else 'one person' end || ' adding to someone else''s ranking', '42501');
  perform pg_temp.fails('insert into public.user_saved_searches (user_id, profession, cycle_id, name, query) values (' || a || ', ''pharmacy'', ''c'', ''x'', ''x'')', case who when 'anon' then 'a visitor' else 'one person' end || ' adding a search as someone else', '42501');
end $$;
grant execute on function pg_temp.try_everything(text) to public;
select pg_temp.act_as('authenticated', :B); select pg_temp.try_everything('authenticated');
select pg_temp.is(public.save_ranking('pharmacy', 'test:2027', 'programme', '[{"item": "b-only"}]', 0), 1, 'another person''s ranking of the same list is separate');
select pg_temp.fails($$select public.save_ranking('pharmacy', 'test:2028', 'programme', '[]', 1)$$, 'saving over a ranking that belongs to someone else', 'PT409');
insert into public.user_shortlist_items (user_id, profession, cycle_id, item_ref) values (:B, 'pharmacy', 'test:2027', 'b-only');
select pg_temp.fails($$update public.user_shortlist_items set user_id = '00000000-0000-0000-0000-00000000000a'$$, 'giving your own row to someone else', '42501');
select pg_temp.fails($$select public.save_ranking('medicine', 'ukfp:2027', 'school', '[]', 0)$$, 'a ranking in a profession you were not invited to', '42501'); reset role;
select pg_temp.act_as('anon'); select pg_temp.try_everything('anon');
select pg_temp.fails($$select public.export_my_data()$$, 'a visitor exporting', '42501'); select pg_temp.fails($$select public.save_ranking('pharmacy', 'c', 'l', '[]', 0)$$, 'a visitor saving', '42501'); reset role;
select pg_temp.act_as('authenticated'); select pg_temp.fails($$select public.export_my_data()$$, 'an export with no person signed in', '42501'); reset role;

-- The export.
select pg_temp.act_as('authenticated', :A); select public.export_my_data() as mine \gset
reset role;
select pg_temp.is((select count(*) from jsonb_each(:'mine'::jsonb) e, jsonb_array_elements(case when jsonb_typeof(e.value) = 'array' then e.value else '[]' end)), 11, 'the export holds each row the person has');
select pg_temp.is(position('b-only' in :'mine') + position('00000000000b' in :'mine'), 0, 'and nothing of anyone else''s');
select pg_temp.is((select count(*) from pg_class c join pg_attribute a on a.attrelid = c.oid where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attname = 'user_id' and c.relname <> 'oriel_user_workspaces' and not :'mine'::jsonb ? c.relname), 0, 'every table with a person in it is in the export');
select set_config('request.jwt.claim.sub', :A, false); select pg_temp.is(position('b-only' in public.export_my_data()::text), 0, 'the export is filtered even for the database owner');

-- A person who loses their invitation can still take their data out and delete it, but not add to it.
delete from public.beta_access where user_id = :A; select pg_temp.act_as('authenticated', :A);
select pg_temp.is((select count(*) from public.user_rankings where profession = 'medicine'), 1, 'losing an invitation does not hide what the person saved');
select pg_temp.fails($$select public.save_ranking('medicine', 'ukfp:2027', 'school', '[]', 1)$$, 'saving after an invitation has ended', '42501');
with gone as (delete from public.user_rankings where profession = 'medicine' returning 1) select pg_temp.is((select count(*) from gone), 1, 'it can still be deleted'); reset role;

-- The database as a whole, as Supabase's advisers check it.
select pg_temp.is((select count(*) from pg_class c where c.relnamespace in ('public'::regnamespace, 'atlas_private'::regnamespace) and c.relkind = 'r' and not c.relrowsecurity), 0, 'every table, private ones too, has row level security on');
select pg_temp.same((select string_agg(k.conrelid::regclass || '.' || k.conname, ' ') from pg_constraint k where k.contype = 'f' and k.connamespace in ('public'::regnamespace, 'atlas_private'::regnamespace)
  and not exists (select 1 from pg_index i where i.indrelid = k.conrelid and i.indpred is null and i.indisvalid and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(k.conkey)] @> k.conkey)), null, 'every foreign key has an index');
select pg_temp.same((select string_agg(p.proname, ' ') from pg_proc p where p.pronamespace in ('public'::regnamespace, 'atlas_private'::regnamespace) and not coalesce(p.proconfig, '{}') && array['search_path=""', 'search_path=']), null, 'every function has a fixed search path');
select pg_temp.same((select string_agg(p.pronamespace::regnamespace || '.' || p.proname, ' ' order by p.proname) from pg_proc p where p.pronamespace in ('public'::regnamespace, 'atlas_private'::regnamespace) and p.prosecdef), 'atlas_private.can_see atlas_private.check_ranking', 'only two functions run with the owner''s rights, and neither is in the public schema');
select pg_temp.is((select count(*) from (select 1 from pg_policies p, unnest(p.roles) r, unnest(case p.cmd when 'ALL' then array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] else array[p.cmd] end) c where p.schemaname = 'public' and p.permissive = 'PERMISSIVE' group by p.tablename, r, c having count(*) > 1) x), 0, 'no table has two rules for the same person and action');
select pg_temp.is((select count(*) from pg_policies where replace(coalesce(qual, '') || coalesce(with_check, ''), '( SELECT auth.uid() AS uid)', '') like '%auth.uid()%'), 0, 'no rule works out who is asking once per row');
select pg_temp.is((select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'oriel_user_workspaces' and not exists (select 1 from pg_policies p where p.tablename = c.relname)), 0, 'no table is locked by accident');

-- A new profession is a new row. It is left for the undo to remove, as is the release read by hand.
insert into public.professions (id, name) values ('test-profession', 'Test'); insert into public.beta_access (user_id, profession) values (:B, 'test-profession');
insert into public.recruitment_cycles (id, profession, pathway, label) values ('test-new:1', 'test-profession', 'test-new', 'Test');
select pg_temp.is((select count(*) from public.training_pathways where profession = 'test-profession'), 1, 'a new profession needs only a row, and its first cycle makes its pathway');
select pg_temp.fails($$insert into public.professions (id, name) values ('Not an id', 'x')$$, 'a profession id that would not work in an address', '23514');

-- Deleting an account. Supabase does this as a role with no rights on these tables, so the test does too.
create role test_account_service; grant usage on schema auth to test_account_service; grant select, delete on auth.users to test_account_service;
set role test_account_service; delete from auth.users where id = :A; reset role;
revoke all on auth.users from test_account_service; revoke all on schema auth from test_account_service; drop role test_account_service;
select pg_temp.is((select count(*) from public.user_preferences where user_id = :A) + (select count(*) from public.user_shortlist_items where user_id = :A) + (select count(*) from public.user_rankings where user_id = :A)
  + (select count(*) from public.user_ranking_items where user_id = :A) + (select count(*) from public.user_saved_searches where user_id = :A) + (select count(*) from public.profession_workspaces where user_id = :A), 0, 'deleting an account deletes everything the person saved');
select pg_temp.is((select count(*) from public.user_ranking_items), 1, 'and nothing of anyone else''s');
select pg_temp.same((select md5(string_agg(w::text || w.xmin::text, '' order by user_id)) from public.oriel_user_workspaces w), :'pharmacy_before', 'the pharmacy workspace row was not written to');
