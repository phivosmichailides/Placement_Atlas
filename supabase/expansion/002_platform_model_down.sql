-- Removes everything 002_platform_model.sql added and leaves 001 as it was. Run it before 001's own down file.
--
-- It deletes data, so export first: every person's preferences, shortlists, rankings and saved searches; the general
-- catalogue, provenance and release log. It also deletes what 001's stricter rules cannot hold: any release with a
-- source that has no fingerprint, and any profession other than pharmacy, medicine and dentistry with its releases,
-- cycles, invitations and workspaces. Other releases stay, in the state they were in. The pharmacy workspace is not touched.
--
-- 001 has nowhere for a release's slot or the release it replaced. Where they cannot be worked out from the id, a note is left in
-- atlas_private.review_queue (kind 'slot'), and 002 reads it if it is applied again. Do not delete those rows before then.
-- The entry year, country and status of a cycle, and the names of pathways, are lost. Write down any that were set by hand.
begin;

-- Triggers first: they would refuse the deletions below.
do $$
declare t record;
begin
  for t in select c.relname, g.tgname from pg_catalog.pg_trigger g join pg_catalog.pg_class c on c.oid = g.tgrelid where c.relnamespace = 'public'::regnamespace and g.tgname in ('sealed', 'never_emptied') loop
    execute format('drop trigger %I on public.%I', t.tgname, t.relname);
  end loop;
end $$;
drop trigger guard_release on public.data_releases;
drop trigger data_releases_loaded on public.data_releases;
drop trigger log_state on public.data_releases;
drop trigger data_sources_hand_read on public.data_sources;
drop trigger set_event_times on public.timeline_events;
drop trigger add_pathway on public.recruitment_cycles;
drop trigger guard_cycle on public.recruitment_cycles;

alter policy "open professions" on public.recruitment_cycles using (atlas_private.can_see(profession));
alter policy "change own" on public.profession_workspaces with check (user_id = (select auth.uid()));
create or replace function atlas_private.publish_release(which text) returns void language sql set search_path = '' as $$
  update public.data_releases set state = 'published', published_at = now() where id = which and state = 'draft'
$$;

drop function public.save_workspace(text, jsonb, int), public.save_preferences(text, text, text, jsonb, jsonb, jsonb, int), public.save_ranking(text, text, text, jsonb, int), public.export_my_data();
alter table public.sites drop column nation, drop column region_id, drop column employer_id, drop column original_id;   -- the links and indexes go with them
drop table public.user_saved_searches, public.user_ranking_items, public.user_rankings, public.user_shortlist_items, public.user_preferences,
  public.scheme_facts, public.area_facts, public.eligibility_rules, public.working_hours, public.compensation, public.item_sites, public.item_rotations, public.catalogue_items, public.employers, public.specialties, public.regions,
  public.allocation_stages, public.pathway_details, public.quality_reports, public.data_conflicts, public.record_lineage, atlas_private.release_log;
insert into atlas_private.review_queue (release_id, kind, subject, detail)
  select r.id, 'slot', r.slot, coalesce(r.supersedes, '') from public.data_releases r where r.supersedes is not null or r.slot <> atlas_private.default_slot(r.id, r.cycle_id) order by r.id;
drop function atlas_private.load_platform(jsonb), atlas_private.load_reports(text, jsonb, jsonb), atlas_private.plain_date(text), atlas_private.exact(text, int),
  atlas_private.refuse_truncate(), atlas_private.guard_cycle(), atlas_private.check_room(), atlas_private.supersede_release(text), atlas_private.seal(), atlas_private.guard_release(), atlas_private.log_release(),
  atlas_private.row_counts(text), atlas_private.default_slot(text, text), atlas_private.check_hand_read(), atlas_private.check_conflict(), atlas_private.set_event_times(),
  atlas_private.uk_time(text, boolean), atlas_private.step_revision(), atlas_private.check_ranking(), atlas_private.add_pathway();

alter table public.data_releases drop column supersedes, drop constraint data_releases_slot_cycle, drop column slot, drop column entry_year, drop column country;   -- the indexes go with their columns
do $$
declare gone text;
begin
  with d as (delete from public.data_releases r where r.profession not in ('pharmacy', 'medicine', 'dentistry')
    or exists (select 1 from public.data_sources s where s.release_id = r.id and (s.sha256 is null or s.retrieved is null)) returning r.id)
  select string_agg(id, ', ' order by id) into gone from d;
  if gone is not null then raise notice 'deleted releases that 001 cannot hold: %', gone; end if;
  delete from atlas_private.review_queue q where q.kind = 'slot' and not exists (select 1 from public.data_releases r where r.id = q.release_id);
end $$;

alter table public.recruitment_cycles drop constraint recruitment_cycles_training_pathway, drop column entry_year, drop column country, drop column status;
drop table public.training_pathways, public.countries;
delete from public.profession_workspaces where profession not in ('medicine', 'dentistry');
alter table public.profession_workspaces drop constraint profession_workspaces_profession, drop constraint profession_workspaces_profession_check;
alter table public.profession_workspaces add constraint profession_workspaces_profession_check check (profession in ('medicine', 'dentistry'));
drop index public.profession_workspaces_profession_idx;
delete from public.beta_access where profession not in ('pharmacy', 'medicine', 'dentistry');
delete from public.recruitment_cycles where profession not in ('pharmacy', 'medicine', 'dentistry');
delete from public.professions where id not in ('pharmacy', 'medicine', 'dentistry');
alter table public.professions drop constraint professions_id_format;
alter table public.professions add constraint professions_id_check check (id in ('pharmacy', 'medicine', 'dentistry'));

alter table public.data_sources drop column verified_on, drop column verified_by, drop column reuse, drop column licence_url, drop column attribution, drop column first_retrieved, drop column access_note,
  alter column retrieved set not null, alter column sha256 set not null;
alter table public.timeline_events drop column starts_at, drop column ends_at, drop column is_deadline;
alter table public.dental_practices drop constraint dental_practices_lat_uk, drop constraint dental_practices_lng_uk, drop constraint dental_practices_point, drop column precision, drop column original_id;
alter table public.dental_schemes drop column original_id;
comment on table public.sites is null;

alter table public.school_demand drop constraint school_demand_release;
alter table public.programmes drop constraint programmes_release;
alter table public.programme_placements drop constraint programme_placements_release;
alter table public.scheme_results drop constraint scheme_results_release;
alter table public.scheme_practices drop constraint scheme_practices_release, drop constraint scheme_practices_source;
drop index public.timeline_events_src, public.allocation_rules_src, public.sites_src, public.foundation_schools_src, public.programme_groups_src, public.programmes_src, public.dental_schemes_src,
  public.dental_practices_src, public.scheme_practices_src, public.scheme_practices_practice, public.beta_access_profession, public.recruitment_cycles_pathway, public.data_releases_cycle;
alter table atlas_private.review_queue disable row level security;

commit;
