-- Placement Atlas: the shared platform model. NOT APPLIED. Kept out of supabase/migrations on purpose so that no tool
-- runs it by accident. Needs 001_multi_profession.sql first. See docs/expansion/07-platform-design.md.
--
-- Adds to 001 and removes nothing from it. The pharmacy workspace, the member tables and storage are not used here.
-- Of auth, only auth.users (id) and auth.uid() are used. Undo with 002_platform_model_down.sql.
begin;

-- Shared lists -----------------------------------------------------------------------------------------------------
-- 001 allowed three fixed ids. A new profession is now a new row.
alter table public.professions drop constraint professions_id_check;
alter table public.professions add constraint professions_id_format check (id ~ '^[a-z][a-z0-9-]{1,39}$');

create table public.countries (id text primary key check (id ~ '^[A-Z]{2}$'), name text not null);
comment on table public.countries is 'Countries whose recruitment is covered. Nations of the UK are rows in regions.';
insert into public.countries values ('GB', 'United Kingdom');

-- The pathway itself, which outlives any release. What was published about it in one release is in pathway_details,
-- so loading a draft cannot change text that people can already read.
create table public.training_pathways (
  profession text not null references public.professions, id text not null,
  name text not null,
  primary key (profession, id)
);
comment on table public.training_pathways is 'One row for each training pathway of a profession, for example ukfp. Every recruitment cycle belongs to one.';
insert into public.training_pathways values
  ('medicine', 'ukfp', 'UK Foundation Programme'), ('dentistry', 'dft', 'Dental Foundation Training'), ('dentistry', 'dvt', 'Dental Vocational Training, Scotland');
insert into public.training_pathways select distinct c.profession, c.pathway, upper(c.pathway) from public.recruitment_cycles c on conflict do nothing;

-- 001's loader inserts the first four columns by position, so new columns go last and may be empty.
alter table public.recruitment_cycles
  add column entry_year smallint check (entry_year between 2000 and 2100),   -- the year people start, if published
  add column country text references public.countries,
  add column status text check (status in ('upcoming', 'open', 'closed')),   -- set by hand; empty means not recorded
  add constraint recruitment_cycles_training_pathway foreign key (profession, pathway) references public.training_pathways (profession, id);
create index recruitment_cycles_pathway on public.recruitment_cycles (profession, pathway);
create index recruitment_cycles_country on public.recruitment_cycles (country);
create function atlas_private.add_pathway() returns trigger language plpgsql set search_path = '' as $$
begin
  insert into public.training_pathways values (new.profession, new.pathway, upper(new.pathway)) on conflict do nothing;
  return new;
end $$;
create trigger add_pathway before insert on public.recruitment_cycles for each row execute function atlas_private.add_pathway();

-- Releases: history and safe correction ----------------------------------------------------------------------------
alter table public.data_releases
  add column slot text,                                              -- what this is a list of: 'ukfp:2027:schools'
  add column supersedes text references public.data_releases;        -- the release this one corrects

-- 'med-ukfp-2027-schools' in cycle 'ukfp:2027' fills 'ukfp:2027:schools'. An id with nothing after the year gets a slot of its own.
create function atlas_private.default_slot(release_id text, cycle_id text) returns text language sql immutable set search_path = '' as $$
  select cycle_id || ':' || coalesce(nullif(split_part(release_id, '-' || split_part(cycle_id, ':', 2) || '-', 2), ''), release_id)
$$;
update public.data_releases set slot = atlas_private.default_slot(id, cycle_id);
alter table public.data_releases alter column slot set not null,
  add constraint data_releases_slot_cycle check (starts_with(slot, cycle_id || ':'));   -- two cycles can never compete for a slot
create unique index data_releases_one_published on public.data_releases (slot) where state = 'published';
create index data_releases_cycle on public.data_releases (cycle_id, profession);
create index data_releases_supersedes on public.data_releases (supersedes);

create table atlas_private.release_log (
  id bigint generated always as identity primary key, release_id text not null,   -- no link: the log outlives a replaced draft
  action text not null check (action in ('loaded', 'published', 'superseded', 'withdrawn')),
  other_release text,                                                             -- the release it replaced, or was replaced by
  row_counts jsonb not null, done_by text not null default session_user, done_at timestamptz not null default clock_timestamp()
);
comment on table atlas_private.release_log is 'Which release was loaded, published, superseded or withdrawn, when, by which database user, and how many rows it had.';
create index release_log_release on atlas_private.release_log (release_id);

create function atlas_private.row_counts(which text) returns jsonb language plpgsql stable set search_path = '' as $$
declare t text; n bigint; found_rows jsonb := '{}';
begin
  for t in select c.relname from pg_catalog.pg_class c join pg_catalog.pg_attribute a on a.attrelid = c.oid
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attname = 'release_id' and not a.attisdropped order by 1 loop
    execute format('select count(*) from public.%I where release_id = $1', t) into n using which;
    if n > 0 then found_rows := found_rows || jsonb_build_object(t, n); end if;
  end loop;
  return found_rows;
end $$;

-- Once published, a release is history. It can be withdrawn or published again, but not edited, turned back into a
-- draft or deleted. This also stops 001's load_release, which deletes the old copy before it loads a new one.
create function atlas_private.guard_release() returns trigger language plpgsql set search_path = '' as $$
declare old_one public.data_releases;
begin
  if tg_op = 'DELETE' then
    if old.state <> 'draft' then raise exception 'release % is kept as history; load the correction under a new id', old.id; end if;
    return old;
  end if;
  if new.slot is null then new.slot := atlas_private.default_slot(new.id, new.cycle_id); end if;
  if tg_op = 'UPDATE' and old.state <> 'draft' then
    if new.state = 'draft' then raise exception 'release % is kept as history and cannot be a draft again', old.id; end if;
    if (to_jsonb(new) - array['state', 'published_at']) is distinct from (to_jsonb(old) - array['state', 'published_at']) then
      raise exception 'release % is kept as history and cannot be edited', old.id;
    end if;
  end if;
  if new.supersedes is not null and (tg_op = 'INSERT' or old.state = 'draft') then
    select * into old_one from public.data_releases where id = new.supersedes;
    if not found then raise exception 'release % replaces %, which is not loaded', new.id, new.supersedes; end if;
    if old_one.state = 'draft' then raise exception 'release % replaces %, which was never published', new.id, new.supersedes; end if;
    if old_one.slot <> new.slot then raise exception 'release % replaces %, which is a list of something else (%)', new.id, new.supersedes, old_one.slot; end if;
  end if;
  if new.state = 'published' then
    if exists (select 1 from public.data_sources where release_id = new.id and reuse = 'hold') then
      raise exception 'release % has a source on hold and cannot be published', new.id;
    end if;
    if exists (select 1 from public.data_releases where slot = new.slot and state = 'published' and id <> new.id) then
      raise exception 'another release of % is published; use supersede_release', new.slot;   -- the unique index settles a race
    end if;
  end if;
  return new;
end $$;

create function atlas_private.log_release() returns trigger language plpgsql set search_path = '' as $$
declare successor text := nullif(current_setting('atlas.superseded_by', true), '');
begin
  if tg_op = 'INSERT' then
    if exists (select 1 from public.data_releases where id = new.id) then
      insert into atlas_private.release_log (release_id, action, row_counts) values (new.id, 'loaded', atlas_private.row_counts(new.id));
    end if;
  elsif new.state is distinct from old.state then
    insert into atlas_private.release_log (release_id, action, other_release, row_counts) values (new.id,
      case when new.state = 'published' then 'published' when successor is not null then 'superseded' else 'withdrawn' end,
      case when new.state = 'published' then new.supersedes else successor end, atlas_private.row_counts(new.id));
  end if;
  return null;
end $$;

-- Provenance -------------------------------------------------------------------------------------------------------
alter table public.data_sources
  alter column retrieved drop not null, alter column sha256 drop not null,
  add column verified_on date,                 -- when a person last checked it
  add column verified_by text,                 -- a role or a session, never a person's name
  add column reuse text check (reuse in ('publish', 'facts-and-links', 'hold')),   -- empty means not recorded
  add column licence_url text, add column attribution text,
  add column first_retrieved date,
  add column access_note text;                 -- how it was read, when a program was not allowed to read it
-- A missing fingerprint is allowed only for a page that a person read. This is checked at the end of the transaction,
-- because load_release adds the source first and load_platform adds the note.
create function atlas_private.check_hand_read() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.data_sources s where s.release_id = new.release_id and s.id = new.id and (s.sha256 is null or s.retrieved is null)
    and (s.verified_on is null or coalesce(btrim(s.access_note), '') = '')) then
    raise exception 'source % has no fingerprint or retrieval date, so it needs an access note and the date a person checked it', new.id using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger data_sources_hand_read after insert or update on public.data_sources deferrable initially deferred
  for each row when (new.sha256 is null or new.retrieved is null) execute function atlas_private.check_hand_read();

create table public.record_lineage (
  release_id text not null references public.data_releases on delete cascade, position int not null check (position > 0),
  table_name text not null, record_id text not null, field text not null,
  original_value text, new_value text, rule text not null,
  primary key (release_id, position)
);
comment on table public.record_lineage is 'Each value that the import changed: what the source said, what is stored, and the rule that changed it.';
create index record_lineage_record on public.record_lineage (release_id, table_name, record_id);
create table public.data_conflicts (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  subject text not null, field text not null,
  differing jsonb not null check (jsonb_typeof(differing) = 'array' and jsonb_array_length(differing) >= 2),   -- [{value, src}]
  resolution text, note text,
  primary key (release_id, id)
);
comment on table public.data_conflicts is 'Where two sources disagree: every published value with its source, and what was decided.';
create function atlas_private.check_conflict() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from jsonb_array_elements(new.differing) v where v -> 'value' is null
    or not exists (select 1 from public.data_sources s where s.release_id = new.release_id and s.id = v ->> 'src')) then
    raise exception 'conflict % has a value with no source in this release', new.id using errcode = '23503';
  end if;
  return new;
end $$;
create trigger check_conflict before insert or update on public.data_conflicts for each row execute function atlas_private.check_conflict();
create table public.quality_reports (
  release_id text primary key references public.data_releases on delete cascade,
  generated_at timestamptz not null, report jsonb not null check (jsonb_typeof(report) = 'object')
);
comment on table public.quality_reports is 'The latest data quality report for a release. The one thing about a published release that may be written again.';

-- Dates ------------------------------------------------------------------------------------------------------------
-- UK clock text to a real time. A date alone means the start of that day, or for an end its last second.
create function atlas_private.uk_time(clock text, is_end boolean) returns timestamptz language plpgsql stable set search_path = '' as $$
begin
  if clock is null then return null; end if;
  if clock !~ '^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?)?$' then raise exception 'not a UK date or time: %', clock using errcode = '22007'; end if;
  if length(clock) > 10 then return replace(clock, 'T', ' ')::timestamp at time zone 'Europe/London'; end if;
  if is_end then return ((clock::date + 1)::timestamp at time zone 'Europe/London') - interval '1 second'; end if;
  return clock::date::timestamp at time zone 'Europe/London';
end $$;
alter table public.timeline_events add column starts_at timestamptz, add column ends_at timestamptz, add column is_deadline boolean;
create function atlas_private.set_event_times() returns trigger language plpgsql set search_path = '' as $$
begin
  new.starts_at := atlas_private.uk_time(new.starts, false); new.ends_at := atlas_private.uk_time(new.ends, true);
  -- Unless the file says, an end published with a clock time is a deadline. "By 1 December" or a week of induction is not.
  new.is_deadline := coalesce(new.is_deadline, length(new.ends) > 10, false);
  return new;
end $$;
create trigger set_event_times before insert or update on public.timeline_events for each row execute function atlas_private.set_event_times();
update public.timeline_events set starts = starts;
alter table public.timeline_events alter column is_deadline set not null;
create index timeline_events_ends_at on public.timeline_events (ends_at) where is_deadline;

-- Places -----------------------------------------------------------------------------------------------------------
comment on table public.sites is 'Hospitals, surgeries, pharmacies and other places of training, for every profession.';
alter table public.sites add column nation text, add column region_id text, add column employer_id text, add column original_id text;   -- original_id: what the source calls it
alter table public.dental_schemes add column original_id text;
-- The same limits that sites already has.
alter table public.dental_practices
  add column original_id text, add column precision text check (precision in ('postcode', 'town', 'district', 'unmapped')),   -- last, because 001 inserts by position
  add constraint dental_practices_lat_uk check (lat between 49.8 and 61), add constraint dental_practices_lng_uk check (lng between -8.7 and 1.9),
  add constraint dental_practices_point check ((lat is null) = (lng is null));

-- General catalogue, one release at a time -------------------------------------------------------------------------
create table public.pathway_details (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, short text not null, nations text[] not null default '{}', length_months smallint check (length_months > 0), how text, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources
);
comment on table public.pathway_details is 'What one release says about a training pathway: nations, length and how it works.';
create table public.allocation_stages (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  pathway text not null, position smallint not null check (position > 0), label text not null, decided_by text, note text, src text not null,
  primary key (release_id, id), unique (release_id, pathway, position), foreign key (release_id, src) references public.data_sources
);
comment on table public.allocation_stages is 'The steps of one recruitment cycle, in order, and who decides each.';
create table public.regions (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, kind text not null check (kind in ('nation', 'region', 'area')), nation text not null, parent_id text, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources,
  foreign key (release_id, parent_id) references public.regions (release_id, id),
  check (parent_id <> id), check (kind <> 'nation' or parent_id is null)
);
comment on table public.regions is 'Nations, regions and areas as a release names them, each with the larger place it is in.';
create table public.specialties (              -- our own word list, so it names no source
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, family text,
  primary key (release_id, id)
);
comment on table public.specialties is 'The specialty names used for one profession, grouped into families.';
create table public.employers (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, kind text, original_id text, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources
);
comment on table public.employers is 'Organisations that employ trainees. Never a named person.';
create table public.catalogue_items (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  kind text not null, title text not null, original_id text, region_id text, employer_id text,
  places int check (places >= 0),              -- 0 is a published answer; empty means not published
  start_date date, details jsonb not null default '{}' check (jsonb_typeof(details) = 'object'), src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources,
  foreign key (release_id, region_id) references public.regions (release_id, id), foreign key (release_id, employer_id) references public.employers (release_id, id)
);
comment on table public.catalogue_items is 'Programmes of a profession that has no tables of its own, which today is pharmacy. What is particular to it is in details.';
create table public.item_rotations (
  release_id text not null references public.data_releases on delete cascade, item_id text not null, position smallint not null check (position > 0),
  setting text not null, weeks numeric(5, 1) check (weeks > 0),
  site_id text, site_basis text not null check (site_basis in ('stated', 'employer', 'unknown')),
  primary key (release_id, item_id, position), foreign key (release_id, item_id) references public.catalogue_items on delete cascade,
  foreign key (release_id, site_id) references public.sites (release_id, id), check ((site_basis = 'unknown') = (site_id is null))
);
comment on table public.item_rotations is 'The rotations of a catalogue item in order, with weeks and, where known, the site.';
create table public.item_sites (
  release_id text not null references public.data_releases on delete cascade, item_id text not null, site_id text not null, position smallint check (position > 0),
  primary key (release_id, item_id, site_id), foreign key (release_id, item_id) references public.catalogue_items on delete cascade,
  foreign key (release_id, site_id) references public.sites (release_id, id)
);
comment on table public.item_sites is 'Sites named for a catalogue item when the source does not say which rotation is where.';
create table public.compensation (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  item_id text, pathway text, basis text not null check (basis in ('salary', 'hourly', 'scale')),
  amount numeric(10, 2) not null check (amount > 0), amount_max numeric(10, 2) check (amount_max >= amount),   -- no row means not published
  currency text not null check (currency ~ '^[A-Z]{3}$'), period text not null check (period in ('year', 'hour')), pay_year text, note text, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources,
  foreign key (release_id, item_id) references public.catalogue_items on delete cascade, check (num_nonnulls(item_id, pathway) = 1)
);
comment on table public.compensation is 'Published pay for one catalogue item or for a whole pathway, with its pay year and source.';
create table public.working_hours (
  release_id text not null references public.data_releases on delete cascade, item_id text not null,
  weekly numeric(5, 2) not null check (weekly > 0 and weekly <= 168), pattern text, note text, src text not null,
  primary key (release_id, item_id), foreign key (release_id, src) references public.data_sources,
  foreign key (release_id, item_id) references public.catalogue_items on delete cascade
);
comment on table public.working_hours is 'Published weekly hours of a catalogue item.';
create table public.eligibility_rules (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  item_id text, pathway text, rule text not null, value text not null check (value in ('yes', 'no', 'unknown', 'text')), body text, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources,
  foreign key (release_id, item_id) references public.catalogue_items on delete cascade,
  check (num_nonnulls(item_id, pathway) <= 1), check (value <> 'text' or body is not null)
);
comment on table public.eligibility_rules is 'What a source says about who can apply, for example sponsorship. A stated fact, never a verdict about a person.';

alter table public.sites add constraint sites_region foreign key (release_id, region_id) references public.regions (release_id, id),
  add constraint sites_employer foreign key (release_id, employer_id) references public.employers (release_id, id);

-- What 001 leaves open ---------------------------------------------------------------------------------------------
-- These tables reach their release only through another table. Without a direct link, a draft with programmes cannot be
-- loaded a second time: its sources are deleted before the programmes that name them.
alter table public.school_demand add constraint school_demand_release foreign key (release_id) references public.data_releases on delete cascade;
alter table public.programmes add constraint programmes_release foreign key (release_id) references public.data_releases on delete cascade;
alter table public.programme_placements add constraint programme_placements_release foreign key (release_id) references public.data_releases on delete cascade;
alter table public.scheme_results add constraint scheme_results_release foreign key (release_id) references public.data_releases on delete cascade;
alter table public.scheme_practices add constraint scheme_practices_release foreign key (release_id) references public.data_releases on delete cascade,
  add constraint scheme_practices_source foreign key (release_id, src) references public.data_sources;   -- the one record that could name no real source

-- Every foreign key gets an index.
do $$
declare t text;
begin
  foreach t in array array['timeline_events', 'allocation_rules', 'sites', 'foundation_schools', 'programme_groups', 'programmes', 'dental_schemes', 'dental_practices', 'scheme_practices',
    'pathway_details', 'allocation_stages', 'regions', 'employers', 'catalogue_items', 'compensation', 'working_hours', 'eligibility_rules'] loop
    execute format('create index %I on public.%I (release_id, src)', t || '_src', t);
  end loop;
end $$;
create index scheme_practices_practice on public.scheme_practices (release_id, practice_id);
create index beta_access_profession on public.beta_access (profession);
create index sites_region_idx on public.sites (release_id, region_id);
create index sites_employer_idx on public.sites (release_id, employer_id);
create index regions_parent on public.regions (release_id, parent_id);
create index catalogue_items_region on public.catalogue_items (release_id, region_id);
create index catalogue_items_employer on public.catalogue_items (release_id, employer_id);
create index item_rotations_site on public.item_rotations (release_id, site_id);
create index item_sites_site on public.item_sites (release_id, site_id);
create index compensation_item on public.compensation (release_id, item_id);
create index eligibility_rules_item on public.eligibility_rules (release_id, item_id);

-- People -----------------------------------------------------------------------------------------------------------
-- cycle_id is text, not a link: a person can work on a cycle that is not in this database, or from a file on their device.
create table public.user_preferences (
  user_id uuid not null references auth.users (id) on delete cascade, profession text not null references public.professions,
  cycle_id text not null check (octet_length(cycle_id) between 1 and 100), kind text not null check (octet_length(kind) between 1 and 60),   -- what is being compared: school, scheme, programme
  must_haves jsonb not null default '[]' check (jsonb_typeof(must_haves) in ('array', 'object') and octet_length(must_haves::text) <= 20000),
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences) = 'object' and octet_length(preferences::text) <= 50000),
  emphasis jsonb check (jsonb_typeof(emphasis) = 'object' and octet_length(emphasis::text) <= 4000),   -- a whole dimension turned up or down
  revision int not null default 1, updated_at timestamptz not null default now(),
  primary key (user_id, profession, cycle_id, kind)
);
comment on table public.user_preferences is 'What a person asked for in one cycle. Must-haves, which can rule an option out, are apart from preferences, which only move it.';
create table public.user_shortlist_items (
  user_id uuid not null references auth.users (id) on delete cascade, profession text not null references public.professions,
  cycle_id text not null check (octet_length(cycle_id) between 1 and 100), item_ref text not null check (octet_length(item_ref) between 1 and 500),
  note text check (octet_length(note) <= 4000), added_at timestamptz not null default now(),
  primary key (user_id, profession, cycle_id, item_ref)
);
comment on table public.user_shortlist_items is 'Options a person saved. Separate from any ranking.';
create table public.user_rankings (
  user_id uuid not null references auth.users (id) on delete cascade, profession text not null references public.professions,
  cycle_id text not null check (octet_length(cycle_id) between 1 and 100), list_key text not null check (octet_length(list_key) between 1 and 200),
  revision int not null default 1, updated_at timestamptz not null default now(),
  primary key (user_id, profession, cycle_id, list_key)
);
comment on table public.user_rankings is 'One ordered list of a person, for one cycle. Last year''s list stays.';
create table public.user_ranking_items (
  user_id uuid not null, profession text not null, cycle_id text not null, list_key text not null,
  position int not null check (position between 1 and 5000),
  item_ref text not null check (octet_length(item_ref) between 1 and 500),   -- text on purpose: it outlives a withdrawn release
  note text check (octet_length(note) <= 4000),
  primary key (user_id, profession, cycle_id, list_key, position),
  unique (user_id, profession, cycle_id, list_key, item_ref),
  foreign key (user_id, profession, cycle_id, list_key) references public.user_rankings on delete cascade
);
comment on table public.user_ranking_items is 'The options in a ranking, in order from 1, each with the person''s own note.';
-- Positions start at 1 and are unique, so a list has no gap when it has as many rows as its last position. It runs with the
-- owner's rights because the service that deletes an account has none on these tables. It only checks; it returns nothing.
create function atlas_private.check_ranking() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- The lock makes two writes to one list take turns, so neither can miss the other's rows.
  perform 1 from public.user_rankings r where (r.user_id, r.profession, r.cycle_id, r.list_key) in (select t.user_id, t.profession, t.cycle_id, t.list_key from touched t) for update;
  if exists (select 1 from public.user_ranking_items i where (i.user_id, i.profession, i.cycle_id, i.list_key) in (select t.user_id, t.profession, t.cycle_id, t.list_key from touched t)
    group by i.user_id, i.profession, i.cycle_id, i.list_key having count(*) <> max(i.position)) then
    raise exception 'A ranking cannot have a gap.' using errcode = '23514';
  end if;
  return null;
end $$;
create trigger no_gap_insert after insert on public.user_ranking_items referencing new table as touched for each statement execute function atlas_private.check_ranking();
create trigger no_gap_delete after delete on public.user_ranking_items referencing old table as touched for each statement execute function atlas_private.check_ranking();
create table public.user_saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade, profession text not null references public.professions,
  cycle_id text not null check (octet_length(cycle_id) between 1 and 100), name text not null check (octet_length(btrim(name)) between 1 and 200),
  query text not null check (octet_length(query) <= 4000), created_at timestamptz not null default now(),   -- the filters as they appear in the address
  unique (user_id, profession, cycle_id, name)
);
comment on table public.user_saved_searches is 'Filters a person gave a name to.';
create index user_preferences_profession on public.user_preferences (profession);
create index user_shortlist_items_profession on public.user_shortlist_items (profession);
create index user_rankings_profession on public.user_rankings (profession);
create index user_saved_searches_profession on public.user_saved_searches (profession);

-- Whoever writes must name the next revision. A write that leaves the revision out is refused, not waved through.
create function atlas_private.step_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.revision := 1;
  elsif new.revision is distinct from old.revision + 1 then
    raise exception 'This was changed on another device. Load the newer copy before you save.' using errcode = 'PT409';
  end if;
  new.updated_at := now(); return new;
end $$;
create trigger step_revision before insert or update on public.user_preferences for each row execute function atlas_private.step_revision();
create trigger step_revision before insert or update on public.user_rankings for each row execute function atlas_private.step_revision();

-- Who can see what -------------------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pathway_details', 'allocation_stages', 'regions', 'specialties', 'employers', 'catalogue_items', 'item_rotations', 'item_sites', 'compensation',
    'working_hours', 'eligibility_rules', 'record_lineage', 'data_conflicts', 'quality_reports', 'countries', 'training_pathways'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    if t not in ('countries', 'training_pathways') then
      execute format('create policy "open releases" on public.%I for select to anon, authenticated using (release_id in (select r.id from public.data_releases r))', t);
    end if;
  end loop;
  foreach t in array array['user_preferences', 'user_shortlist_items', 'user_rankings', 'user_ranking_items', 'user_saved_searches'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, delete on public.%I to authenticated', t);
    execute format('create policy "read own" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "add own" on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and atlas_private.can_see(profession))', t);
    execute format('create policy "delete own" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
    if t <> 'user_ranking_items' then   -- a list is saved whole, so its rows are replaced and never changed
      execute format('grant update on public.%I to authenticated', t);
      -- A person who loses access to a profession can still read and delete what they saved, but not add to it.
      execute format('create policy "change own" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and atlas_private.can_see(profession))', t);
    end if;
  end loop;
end $$;
create policy "everyone" on public.countries for select to anon, authenticated using (true);
create policy "open professions" on public.training_pathways for select to anon, authenticated using (atlas_private.can_see(profession));
-- Nobody but the owner has rights to these. Row level security is a second lock.
alter table atlas_private.review_queue enable row level security;
alter table atlas_private.release_log enable row level security;
revoke all on atlas_private.release_log from public, anon, authenticated;

-- Saving and exporting ---------------------------------------------------------------------------------------------
-- These run as the signed-in person, so row level security applies to every line. expected_revision is the revision the
-- device last saw, or 0 if it has never seen a saved copy. Each returns the new revision. A stale one is refused with
-- PT409, which PostgREST turns into HTTP 409. 001's 40001 would arrive as a server error, which some clients try again.
create function public.save_workspace(p_profession text, p_state jsonb, p_expected_revision int) returns int language plpgsql set search_path = '' as $$
declare me uuid := (select auth.uid()); saved int;
begin
  if me is null then raise exception 'Sign in to save.' using errcode = '42501'; end if;
  if coalesce(p_expected_revision, 0) = 0 then
    insert into public.profession_workspaces (user_id, profession, state) values (me, p_profession, p_state) on conflict do nothing returning revision into saved;
  else
    update public.profession_workspaces set state = p_state where user_id = me and profession = p_profession and revision = p_expected_revision returning revision into saved;
  end if;
  if saved is null then raise exception 'This was changed on another device. Load the newer copy before you save.' using errcode = 'PT409'; end if;
  return saved;
end $$;

create function public.save_preferences(p_profession text, p_cycle_id text, p_kind text, p_must_haves jsonb, p_preferences jsonb, p_emphasis jsonb, p_expected_revision int)
returns int language plpgsql set search_path = '' as $$
declare me uuid := (select auth.uid()); saved int;
begin
  if me is null then raise exception 'Sign in to save.' using errcode = '42501'; end if;
  if coalesce(p_expected_revision, 0) = 0 then
    insert into public.user_preferences (user_id, profession, cycle_id, kind, must_haves, preferences, emphasis)
      values (me, p_profession, p_cycle_id, p_kind, p_must_haves, p_preferences, p_emphasis) on conflict do nothing returning revision into saved;
  else
    update public.user_preferences set must_haves = p_must_haves, preferences = p_preferences, emphasis = p_emphasis, revision = p_expected_revision + 1
      where user_id = me and profession = p_profession and cycle_id = p_cycle_id and kind = p_kind and revision = p_expected_revision returning revision into saved;
  end if;
  if saved is null then raise exception 'This was changed on another device. Load the newer copy before you save.' using errcode = 'PT409'; end if;
  return saved;
end $$;

-- p_items is the whole list in order: [{"item": "med:ukfp:2027:severn", "note": "near family"}]. The order gives the positions.
create function public.save_ranking(p_profession text, p_cycle_id text, p_list_key text, p_items jsonb, p_expected_revision int)
returns int language plpgsql set search_path = '' as $$
declare me uuid := (select auth.uid()); saved int;
begin
  if me is null then raise exception 'Sign in to save.' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'A ranking must be a list.' using errcode = '22023'; end if;
  if jsonb_array_length(p_items) > 5000 then raise exception 'A ranking can hold 5,000 options at most.' using errcode = '22023'; end if;
  if (select count(*) <> count(distinct x ->> 'item') from jsonb_array_elements(p_items) x) then
    raise exception 'Every option in a ranking needs an id, and can appear only once.' using errcode = '22023';
  end if;
  if coalesce(p_expected_revision, 0) = 0 then
    insert into public.user_rankings (user_id, profession, cycle_id, list_key) values (me, p_profession, p_cycle_id, p_list_key) on conflict do nothing returning revision into saved;
  else
    update public.user_rankings set revision = p_expected_revision + 1
      where user_id = me and profession = p_profession and cycle_id = p_cycle_id and list_key = p_list_key and revision = p_expected_revision returning revision into saved;
  end if;
  if saved is null then raise exception 'This was changed on another device. Load the newer copy before you save.' using errcode = 'PT409'; end if;
  delete from public.user_ranking_items where user_id = me and profession = p_profession and cycle_id = p_cycle_id and list_key = p_list_key;
  insert into public.user_ranking_items (user_id, profession, cycle_id, list_key, position, item_ref, note)
    select me, p_profession, p_cycle_id, p_list_key, x.n, x.item ->> 'item', x.item ->> 'note' from jsonb_array_elements(p_items) with ordinality x (item, n);
  return saved;
end $$;

-- Everything these tables hold about the signed-in person. Each part is named after its table. The filter repeats what row
-- level security already does, so that a mistake in one is caught by the other.
create function public.export_my_data() returns jsonb language plpgsql stable set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'Sign in to export your data.' using errcode = '42501'; end if;
  return jsonb_build_object('exported_at', now(), 'user_id', me,
    'beta_access', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.profession), '[]') from public.beta_access t where t.user_id = me),
    'profession_workspaces', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.profession), '[]') from public.profession_workspaces t where t.user_id = me),
    'user_preferences', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.profession, t.cycle_id, t.kind), '[]') from public.user_preferences t where t.user_id = me),
    'user_shortlist_items', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.profession, t.cycle_id, t.added_at, t.item_ref), '[]') from public.user_shortlist_items t where t.user_id = me),
    'user_rankings', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.profession, t.cycle_id, t.list_key), '[]') from public.user_rankings t where t.user_id = me),
    'user_ranking_items', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.profession, t.cycle_id, t.list_key, t.position), '[]') from public.user_ranking_items t where t.user_id = me),
    'user_saved_searches', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.profession, t.cycle_id, t.name), '[]') from public.user_saved_searches t where t.user_id = me));
end $$;

-- Loading ----------------------------------------------------------------------------------------------------------
-- Takes any release file. 001's loader reads what it knows, then this reads the additions. All or nothing, always a draft.
create function atlas_private.load_platform(doc jsonb) returns text language plpgsql set search_path = '' as $$
declare r jsonb := doc -> 'release'; rid text; prof text := r ->> 'profession'; cyc public.recruitment_cycles; bad text;
begin
  set constraints public.data_sources_hand_read, public.data_releases_loaded deferred;
  rid := atlas_private.load_release(doc);

  update public.data_releases d set supersedes = r ->> 'supersedes',
    slot = coalesce(r ->> 'slot', (select o.slot from public.data_releases o where o.id = r ->> 'supersedes'), d.slot) where d.id = rid;
  -- A cycle is one row for good. A file can fill a gap in it but not change what is there.
  select c.* into cyc from public.recruitment_cycles c join public.data_releases d on d.cycle_id = c.id where d.id = rid;
  if cyc.entry_year <> (r ->> 'entryYear')::int or cyc.country <> r ->> 'country' then raise exception 'release % disagrees with cycle % about its entry year or country', rid, cyc.id; end if;
  update public.recruitment_cycles set entry_year = coalesce(entry_year, (r ->> 'entryYear')::int2), country = coalesce(country, r ->> 'country') where id = cyc.id;

  update public.data_sources s set verified_on = (x.value ->> 'verifiedOn')::date, verified_by = x.value ->> 'verifiedBy', reuse = x.value ->> 'reuse', licence_url = x.value ->> 'licenceUrl',
    attribution = x.value ->> 'attribution', first_retrieved = (x.value ->> 'firstRetrieved')::date, access_note = x.value ->> 'accessNote'
    from jsonb_each(doc -> 'sources') x where s.release_id = rid and s.id = x.key;
  update public.timeline_events t set is_deadline = (x ->> 'isDeadline')::boolean from jsonb_array_elements(coalesce(doc -> 'timeline', '[]')) x
    where t.release_id = rid and t.id = x ->> 'id' and x ->> 'isDeadline' is not null;
  update public.dental_schemes s set original_id = x ->> 'originalId' from jsonb_array_elements(coalesce(doc -> 'schemes', '[]')) x where s.release_id = rid and s.id = x ->> 'id' and x ? 'originalId';
  update public.dental_practices p set precision = x ->> 'precision', original_id = x ->> 'originalId' from jsonb_array_elements(coalesce(doc -> 'practices', '[]')) x where p.release_id = rid and p.id = x ->> 'id';

  insert into public.training_pathways select prof, x ->> 'id', x ->> 'name' from jsonb_array_elements(coalesce(doc -> 'pathways', '[]')) x on conflict do nothing;
  insert into public.pathway_details (release_id, id, name, short, nations, length_months, how, src)
    select rid, x ->> 'id', x ->> 'name', x ->> 'short', array(select jsonb_array_elements_text(coalesce(x -> 'nations', '[]'))),
      coalesce(x ->> 'lengthMonths', substring(x ->> 'length' from '^(\d+) months$'))::int2, x ->> 'how', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'pathways', '[]')) x;
  insert into public.allocation_stages (release_id, id, pathway, position, label, decided_by, note, src)
    select rid, x ->> 'id', x ->> 'pathway', (x ->> 'order')::int2, x ->> 'label', x ->> 'decidedBy', x ->> 'note', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'stages', '[]')) x;
  insert into public.regions (release_id, id, name, kind, nation, parent_id, src)
    select rid, x ->> 'id', x ->> 'name', x ->> 'kind', x ->> 'nation', x ->> 'parent', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'regions', '[]')) x;
  insert into public.specialties (release_id, id, name, family)
    select rid, x ->> 'id', x ->> 'name', x ->> 'family' from jsonb_array_elements(coalesce(doc -> 'specialties', '[]')) x;
  insert into public.employers (release_id, id, name, kind, original_id, src)
    select rid, x ->> 'id', x ->> 'name', x ->> 'kind', x ->> 'originalId', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'employers', '[]')) x;
  update public.sites s set nation = x ->> 'nation', region_id = x ->> 'regionId', employer_id = x ->> 'employerId', original_id = x ->> 'originalId'
    from jsonb_array_elements(coalesce(doc -> 'sites', '[]')) x where s.release_id = rid and s.id = x ->> 'id';
  insert into public.catalogue_items (release_id, id, kind, title, original_id, region_id, employer_id, places, start_date, details, src)
    select rid, x ->> 'id', x ->> 'kind', x ->> 'title', x ->> 'originalId', x ->> 'regionId', x ->> 'employerId', (x ->> 'places')::int, (x ->> 'startDate')::date, coalesce(x -> 'details', '{}'), x ->> 'src'
    from jsonb_array_elements(coalesce(doc -> 'items', '[]')) x;
  insert into public.item_rotations (release_id, item_id, position, setting, weeks, site_id, site_basis)
    select rid, x ->> 'itemId', (x ->> 'order')::int2, x ->> 'setting', (x ->> 'weeks')::numeric, x ->> 'siteId', x ->> 'siteBasis' from jsonb_array_elements(coalesce(doc -> 'rotations', '[]')) x;
  insert into public.item_sites (release_id, item_id, site_id, position)
    select rid, x ->> 'itemId', x ->> 'siteId', (x ->> 'order')::int2 from jsonb_array_elements(coalesce(doc -> 'itemSites', '[]')) x;
  insert into public.compensation (release_id, id, item_id, pathway, basis, amount, amount_max, currency, period, pay_year, note, src)
    select rid, x ->> 'id', x ->> 'itemId', x ->> 'pathway', x ->> 'basis', (x ->> 'amount')::numeric, (x ->> 'amountMax')::numeric, x ->> 'currency', x ->> 'period', x ->> 'payYear', x ->> 'note', x ->> 'src'
    from jsonb_array_elements(coalesce(doc -> 'compensation', '[]')) x;
  insert into public.working_hours (release_id, item_id, weekly, pattern, note, src)
    select rid, x ->> 'itemId', (x ->> 'weekly')::numeric, x ->> 'pattern', x ->> 'note', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'hours', '[]')) x;
  insert into public.eligibility_rules (release_id, id, item_id, pathway, rule, value, body, src)
    select rid, x ->> 'id', x ->> 'itemId', x ->> 'pathway', x ->> 'rule', x ->> 'value', x ->> 'text', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'eligibility', '[]')) x;
  insert into public.data_conflicts (release_id, id, subject, field, differing, resolution, note)
    select rid, x ->> 'id', x ->> 'subject', x ->> 'field', x -> 'values', x ->> 'resolution', x ->> 'note' from jsonb_array_elements(coalesce(doc -> 'conflicts', '[]')) x;

  -- A dentistry file cannot carry a rule, a stage or pay for a medicine pathway, or the reverse.
  select u.pathway into bad from (select pathway from public.allocation_stages where release_id = rid union all select pathway from public.compensation where release_id = rid
    union all select pathway from public.eligibility_rules where release_id = rid) u
    where u.pathway is not null and not exists (select 1 from public.training_pathways p where p.profession = prof and p.id = u.pathway) limit 1;
  if bad is not null then raise exception 'pathway % is not a % pathway', bad, prof; end if;

  set constraints public.data_sources_hand_read, public.data_releases_loaded immediate;   -- check and log now, not when the caller commits
  set constraints public.data_sources_hand_read, public.data_releases_loaded deferred;
  return rid;
end $$;

-- Publishes a correction and withdraws the release it names, both or neither. The old release stays in the database.
create function atlas_private.supersede_release(new_id text) returns void language plpgsql set search_path = '' as $$
declare old_id text;
begin
  select supersedes into old_id from public.data_releases where id = new_id and state = 'draft' for update;
  if not found then raise exception 'release % is not a draft', new_id; end if;
  if old_id is null then raise exception 'release % does not name a release to replace; use publish_release', new_id; end if;
  perform set_config('atlas.superseded_by', new_id, true);
  update public.data_releases set state = 'withdrawn' where id = old_id and state = 'published';
  if not found then raise exception 'release % is not published, so there is nothing to replace; use publish_release', old_id; end if;
  perform set_config('atlas.superseded_by', '', true);
  update public.data_releases set state = 'published', published_at = now() where id = new_id;
end $$;

-- Locks on history. Created last, so that nothing above is stopped by them. ------------------------------------------
create trigger guard_release before insert or update or delete on public.data_releases for each row execute function atlas_private.guard_release();
create constraint trigger data_releases_loaded after insert on public.data_releases deferrable initially deferred for each row execute function atlas_private.log_release();   -- at the end, when the rows can be counted
create trigger log_state after update of state on public.data_releases for each row execute function atlas_private.log_release();

create function atlas_private.seal() returns trigger language plpgsql set search_path = '' as $$
declare s text;
begin
  -- The lock makes a change to a draft and its publication take turns.
  if tg_op <> 'INSERT' then
    select state into s from public.data_releases where id = old.release_id for share;
    if s <> 'draft' then raise exception 'release % is kept as history and cannot be edited', old.release_id; end if;
  end if;
  if tg_op <> 'DELETE' then
    select state into s from public.data_releases where id = new.release_id for share;
    if s <> 'draft' then raise exception 'release % is kept as history and cannot be edited', new.release_id; end if;
    return new;
  end if;
  return old;
end $$;
do $$
declare t text;
begin
  for t in select c.relname from pg_catalog.pg_class c join pg_catalog.pg_attribute a on a.attrelid = c.oid
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attname = 'release_id' and not a.attisdropped and c.relname <> 'quality_reports' loop
    execute format('create trigger sealed before insert or update or delete on public.%I for each row execute function atlas_private.seal()', t);
  end loop;
end $$;

revoke all on function atlas_private.add_pathway(), atlas_private.default_slot(text, text), atlas_private.row_counts(text), atlas_private.guard_release(), atlas_private.log_release(),
  atlas_private.check_hand_read(), atlas_private.check_conflict(), atlas_private.uk_time(text, boolean), atlas_private.set_event_times(), atlas_private.step_revision(), atlas_private.check_ranking(),
  atlas_private.load_platform(jsonb), atlas_private.supersede_release(text), atlas_private.seal() from public, anon, authenticated;
revoke all on function public.save_workspace(text, jsonb, int), public.save_preferences(text, text, text, jsonb, jsonb, jsonb, int), public.save_ranking(text, text, text, jsonb, int),
  public.export_my_data() from public, anon, authenticated;
grant execute on function public.save_workspace(text, jsonb, int), public.save_preferences(text, text, text, jsonb, jsonb, jsonb, int), public.save_ranking(text, text, text, jsonb, int),
  public.export_my_data() to authenticated;

commit;
