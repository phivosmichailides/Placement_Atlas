-- Removes everything 001_multi_profession.sql added. Deletes saved medicine and dentistry choices, so export
-- public.profession_workspaces first if anyone has used it. The pharmacy table is not touched.
begin;
drop table if exists public.profession_workspaces, public.beta_access, public.scheme_practices, public.dental_practices, public.scheme_results, public.dental_schemes,
  public.programme_placements, public.programmes, public.programme_groups, public.school_demand, public.foundation_schools, public.sites, public.allocation_rules,
  public.timeline_events, public.data_sources, public.data_releases, public.recruitment_cycles, public.professions;
drop schema if exists atlas_private cascade;
commit;
