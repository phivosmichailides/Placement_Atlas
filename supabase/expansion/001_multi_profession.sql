-- Placement Atlas: medicine and dentistry. NOT APPLIED. Kept out of supabase/migrations on purpose so that no tool
-- runs it by accident. See docs/expansion/03-database.md.
--
-- Additive only: new tables in public, new helpers in atlas_private. public.oriel_user_workspaces is not touched.
-- Undo with 001_multi_profession_down.sql.
begin;

create schema if not exists atlas_private;
revoke all on schema atlas_private from public;

-- Shared core ------------------------------------------------------------------------------------------------------
create table public.professions (
  id text primary key check (id in ('pharmacy', 'medicine', 'dentistry')),
  name text not null,
  access text not null default 'off' check (access in ('off', 'beta', 'on'))
);
insert into public.professions (id, name, access) values ('pharmacy', 'Pharmacy', 'on'), ('medicine', 'Medicine', 'off'), ('dentistry', 'Dentistry', 'off');

create table public.recruitment_cycles (
  id text primary key,                         -- 'ukfp:2027'
  profession text not null references public.professions,
  pathway text not null,                       -- ukfp, dft, dvt
  label text not null,
  unique (id, profession)
);

-- One import of one set of sources. Everything below belongs to exactly one release, and links cannot cross releases,
-- so two cycles or two professions can never be mixed.
create table public.data_releases (
  id text primary key,
  profession text not null,
  cycle_id text not null,
  title text not null,
  scope text not null,
  data_status text not null check (data_status in ('confirmed', 'provisional', 'historical')),  -- fictional data is refused
  state text not null default 'draft' check (state in ('draft', 'published', 'withdrawn')),
  loaded_at timestamptz not null default now(),
  published_at timestamptz,
  foreign key (cycle_id, profession) references public.recruitment_cycles (id, profession),
  check ((state = 'published') = (published_at is not null) or state = 'withdrawn')
);
create table public.data_sources (
  release_id text not null references public.data_releases on delete cascade,
  id text not null,
  title text not null, publisher text not null, url text not null, cycle text, licence text not null,
  retrieved date not null, sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  primary key (release_id, id)
);
create table public.timeline_events (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  title text not null, stage text not null, pathway text, starts text, ends text,   -- UK clock time as published
  applies_to text[] not null default '{}', status text not null, note text, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources,
  check (starts is not null or ends is not null)
);
create table public.allocation_rules (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  pathway text, body text not null, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources
);
create table public.sites (                    -- hospitals and other places a placement can be
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, postcode text, lat double precision check (lat between 49.8 and 61), lng double precision check (lng between -8.7 and 1.9),
  precision text not null check (precision in ('postcode', 'town', 'district', 'unmapped')), src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources,
  check ((lat is null) = (lng is null))
);

-- Medicine ---------------------------------------------------------------------------------------------------------
create table public.foundation_schools (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, nation text not null, stages text[] not null, details jsonb not null default '{}', src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources
);
create table public.school_demand (            -- describes past years; never used to score a person
  release_id text not null, school_id text not null, year int not null,
  places int not null check (places >= 0), first_choices int not null check (first_choices >= 0),
  main_first_choices int check (main_first_choices between 0 and first_choices),   -- from 2026: without people on the reserve list
  primary key (release_id, school_id, year), foreign key (release_id, school_id) references public.foundation_schools on delete cascade
);
create table public.programme_groups (
  release_id text not null references public.data_releases on delete cascade, id text not null, school_id text not null,  -- the school may be in another release
  name text not null, area text, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources
);
create table public.programmes (
  release_id text not null, id text not null, group_id text not null, code text not null, title text, kind text not null default 'Standard',
  places int check (places >= 0), src text not null,
  primary key (release_id, id), unique (release_id, group_id, code),
  foreign key (release_id, group_id) references public.programme_groups on delete cascade,
  foreign key (release_id, src) references public.data_sources
);
create table public.programme_placements (     -- many per programme, each with its own site or none
  release_id text not null, programme_id text not null, year smallint not null check (year in (1, 2)), position smallint not null check (position between 1 and 6),
  specialty text, also text[] not null default '{}', published_as text, employer text,
  site_id text, site_basis text not null check (site_basis in ('stated', 'employer', 'unknown')),
  primary key (release_id, programme_id, year, position),
  foreign key (release_id, programme_id) references public.programmes on delete cascade,
  foreign key (release_id, site_id) references public.sites (release_id, id),
  check ((site_basis = 'unknown') = (site_id is null))
);
create index programme_placements_site on public.programme_placements (release_id, site_id);
create index programme_placements_specialty on public.programme_placements (specialty);

-- Dentistry --------------------------------------------------------------------------------------------------------
create table public.dental_schemes (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, region text not null, kind text not null, months smallint not null check (months in (12, 24)), in_latest boolean not null, src text not null,
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources
);
create table public.scheme_results (
  release_id text not null, scheme_id text not null, year int not null, accepted int not null check (accepted > 0), median_rank int, last_rank int,
  primary key (release_id, scheme_id, year), foreign key (release_id, scheme_id) references public.dental_schemes on delete cascade,
  check (accepted >= 5 or (median_rank is null and last_rank is null))   -- small numbers could point to one person
);
create table public.dental_practices (
  release_id text not null references public.data_releases on delete cascade, id text not null,
  name text not null, postcode text, lat double precision, lng double precision, surgeries smallint,
  facilities text[] not null default '{}', topics text[] not null default '{}', src text not null,   -- what the page mentions; absence means unknown
  primary key (release_id, id), foreign key (release_id, src) references public.data_sources
);
create table public.scheme_practices (         -- a practice was listed for a scheme in one cycle; it is never a promise
  release_id text not null, scheme_id text not null, practice_id text not null, cycle text not null,
  status text not null check (status in ('general', 'separate')), note text, posts smallint not null default 1, src text not null,
  primary key (release_id, scheme_id, practice_id, cycle, status),
  foreign key (release_id, practice_id) references public.dental_practices on delete cascade
);

-- People -----------------------------------------------------------------------------------------------------------
create table public.beta_access (
  user_id uuid not null references auth.users (id) on delete cascade, profession text not null references public.professions,
  granted_at timestamptz not null default now(), primary key (user_id, profession)
);
-- One row per person per profession. Separate from the pharmacy row, whose sync removes keys it does not know.
create table public.profession_workspaces (
  user_id uuid not null references auth.users (id) on delete cascade,
  profession text not null check (profession in ('medicine', 'dentistry')),
  state jsonb not null check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 400000 and not state ? 'imports'),  -- a loaded Oriel file stays on the device
  revision int not null default 1, updated_at timestamptz not null default now(),
  primary key (user_id, profession)
);
create function atlas_private.next_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  -- The client sends the revision it last saw. A stale one is refused, so two devices cannot silently overwrite each other.
  if new.revision is distinct from old.revision then raise exception 'workspace changed on another device' using errcode = '40001'; end if;
  new.revision := old.revision + 1; new.updated_at := now(); new.user_id := old.user_id; new.profession := old.profession; return new;
end $$;
create trigger next_revision before update on public.profession_workspaces for each row execute function atlas_private.next_revision();

-- Imports that need a person to look. No access from the app.
create table atlas_private.review_queue (
  id bigint generated always as identity primary key, release_id text not null, kind text not null, subject text not null, detail text not null,
  opened_at timestamptz not null default now(), resolved_at timestamptz, resolution text
);

-- Who can see what -------------------------------------------------------------------------------------------------
create function atlas_private.can_see(which text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.professions p where p.id = which and (p.access = 'on' or (p.access = 'beta'
    and exists (select 1 from public.beta_access b where b.profession = which and b.user_id = (select auth.uid())))))
$$;
revoke all on all functions in schema atlas_private from public;
grant usage on schema atlas_private to anon, authenticated;
grant execute on function atlas_private.can_see(text) to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['professions', 'recruitment_cycles', 'data_releases', 'data_sources', 'timeline_events', 'allocation_rules', 'sites', 'foundation_schools', 'school_demand',
    'programme_groups', 'programmes', 'programme_placements', 'dental_schemes', 'scheme_results', 'dental_practices', 'scheme_practices', 'beta_access', 'profession_workspaces'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t not in ('beta_access', 'profession_workspaces') then execute format('grant select on public.%I to anon, authenticated', t); end if;
    if t not in ('professions', 'recruitment_cycles', 'data_releases', 'beta_access', 'profession_workspaces') then
      -- The sub-select makes Postgres work out the open releases once per query instead of once per row.
      execute format('create policy "open releases" on public.%I for select to anon, authenticated using (release_id in (select r.id from public.data_releases r))', t);
    end if;
  end loop;
end $$;
create policy "everyone" on public.professions for select to anon, authenticated using (true);
create policy "open professions" on public.recruitment_cycles for select to anon, authenticated using (atlas_private.can_see(profession));
create policy "open releases" on public.data_releases for select to anon, authenticated using (state = 'published' and atlas_private.can_see(profession));
create policy "own access" on public.beta_access for select to authenticated using (user_id = (select auth.uid()));
grant select on public.beta_access to authenticated;

grant select, insert, update, delete on public.profession_workspaces to authenticated;
create policy "read own" on public.profession_workspaces for select to authenticated using (user_id = (select auth.uid()));
create policy "add own" on public.profession_workspaces for insert to authenticated with check (user_id = (select auth.uid()) and atlas_private.can_see(profession));
create policy "change own" on public.profession_workspaces for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own" on public.profession_workspaces for delete to authenticated using (user_id = (select auth.uid()));

-- Loading ----------------------------------------------------------------------------------------------------------
-- Takes a release file made by scripts/pathways/build.py. All or nothing, always a draft; publishing is a separate step.
create function atlas_private.load_release(doc jsonb) returns text language plpgsql set search_path = '' as $$
declare r jsonb := doc -> 'release'; rid text := r ->> 'id'; cyc text := (r ->> 'pathway') || ':' || (r ->> 'cycle');
begin
  if doc ->> 'schemaVersion' is distinct from '1' then raise exception 'unknown schemaVersion'; end if;
  if r ->> 'dataStatus' = 'fictional' then raise exception 'fictional data cannot be loaded'; end if;
  if exists (select 1 from public.data_releases where id = rid and state = 'published') then raise exception 'release % is published; withdraw it first', rid; end if;
  delete from public.data_releases where id = rid;
  insert into public.recruitment_cycles values (cyc, r ->> 'profession', r ->> 'pathway', upper(r ->> 'pathway') || ' ' || (r ->> 'cycle')) on conflict (id) do nothing;
  insert into public.data_releases (id, profession, cycle_id, title, scope, data_status) values (rid, r ->> 'profession', cyc, r ->> 'title', r ->> 'scope', r ->> 'dataStatus');
  insert into public.data_sources select rid, s.key, s.value ->> 'title', s.value ->> 'publisher', s.value ->> 'url', s.value ->> 'cycle', s.value ->> 'licence', (s.value ->> 'retrieved')::date, s.value ->> 'sha256' from jsonb_each(doc -> 'sources') s;
  insert into public.timeline_events select rid, x ->> 'id', x ->> 'title', x ->> 'stage', x ->> 'pathway', x ->> 'start', x ->> 'end', array(select jsonb_array_elements_text(coalesce(x -> 'appliesTo', '[]'))), x ->> 'status', x ->> 'note', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'timeline', '[]')) x;
  insert into public.allocation_rules select rid, x ->> 'id', x ->> 'pathway', x ->> 'text', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'rules', '[]')) x;
  insert into public.sites select rid, x ->> 'id', x ->> 'name', x ->> 'postcode', (x ->> 'lat')::float8, (x ->> 'lng')::float8, x ->> 'precision', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'sites', '[]')) x;
  insert into public.foundation_schools select rid, x ->> 'id', x ->> 'name', x ->> 'nation', array(select jsonb_array_elements_text(x -> 'stages')), x - array['id', 'name', 'nation', 'stages', 'src', 'firstPreferences'], x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'schools', '[]')) x;
  insert into public.school_demand select rid, x ->> 'id', y.key::int, (y.value ->> 'programmes')::int, (y.value ->> 'firstChoices')::int, (y.value -> 'primary' ->> 'firstChoices')::int from jsonb_array_elements(coalesce(doc -> 'schools', '[]')) x, jsonb_each(coalesce(x -> 'firstPreferences', '{}')) y;
  insert into public.programme_groups select rid, x ->> 'id', x ->> 'schoolId', x ->> 'name', x ->> 'area', x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'groups', '[]')) x;
  insert into public.programmes select rid, x ->> 'id', x ->> 'groupId', x ->> 'code', x ->> 'name', coalesce(x ->> 'kind', 'Standard'), (x ->> 'places')::int, x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'programmes', '[]')) x;
  insert into public.programme_placements select rid, x ->> 'id', (p ->> 'year')::int2, (p ->> 'order')::int2, p ->> 'specialty', array(select jsonb_array_elements_text(coalesce(p -> 'also', '[]'))), p ->> 'title', p ->> 'employer', p ->> 'siteId', p ->> 'siteBasis'
    from jsonb_array_elements(coalesce(doc -> 'programmes', '[]')) x, jsonb_array_elements(x -> 'posts') p;
  insert into public.dental_schemes select rid, x ->> 'id', x ->> 'name', x ->> 'region', x ->> 'kind', (x ->> 'months')::int2, (x ->> 'inLatest')::boolean, x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'schemes', '[]')) x;
  insert into public.scheme_results select rid, x ->> 'id', y.key::int, (y.value ->> 'accepted')::int, (y.value ->> 'median')::numeric::int, (y.value ->> 'last')::int from jsonb_array_elements(coalesce(doc -> 'schemes', '[]')) x, jsonb_each(coalesce(x -> 'history', '{}')) y;
  insert into public.dental_practices select rid, x ->> 'id', x ->> 'name', x ->> 'postcode', (x ->> 'lat')::float8, (x ->> 'lng')::float8, (x ->> 'surgeries')::int2, array(select jsonb_array_elements_text(coalesce(x -> 'facilities', '[]'))), array(select jsonb_array_elements_text(coalesce(x -> 'topics', '[]'))), x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'practices', '[]')) x;
  insert into public.scheme_practices select rid, x ->> 'schemeId', x ->> 'practiceId', x ->> 'cycle', x ->> 'status', x ->> 'note', coalesce((x ->> 'posts')::int2, 1::int2), x ->> 'src' from jsonb_array_elements(coalesce(doc -> 'schemePractices', '[]')) x;
  return rid;
end $$;
create function atlas_private.publish_release(which text) returns void language sql set search_path = '' as $$
  update public.data_releases set state = 'published', published_at = now() where id = which and state = 'draft'
$$;
revoke all on function atlas_private.load_release(jsonb), atlas_private.publish_release(text), atlas_private.next_revision() from public, anon, authenticated;

commit;
