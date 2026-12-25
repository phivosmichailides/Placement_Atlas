
-- Public handles are intentionally separated from private profile details.
create table if not exists public.atlas_member_handles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint atlas_username_format check (username ~ '^[a-z][a-z0-9_]{2,23}$')
);
create table if not exists public.atlas_member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 2 and 80),
  last_name text not null check (char_length(btrim(last_name)) between 2 and 80),
  birth_date date not null check (birth_date between date '1900-01-01' and date '2100-01-01'),
  university text not null check (char_length(btrim(university)) between 2 and 120),
  study_year text not null check (study_year in ('year1','year2','year3','year4','pre_reg')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.atlas_member_handles enable row level security;
alter table public.atlas_member_profiles enable row level security;
revoke all on public.atlas_member_handles from anon, authenticated;
revoke all on public.atlas_member_profiles from anon, authenticated;
grant select,insert,update on public.atlas_member_handles to authenticated;
grant select,insert,update on public.atlas_member_profiles to authenticated;
create policy atlas_handles_read on public.atlas_member_handles for select to authenticated using (true);
create policy atlas_handles_insert on public.atlas_member_handles for insert to authenticated with check ((select auth.uid())=user_id);
create policy atlas_handles_update on public.atlas_member_handles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy atlas_profiles_read on public.atlas_member_profiles for select to authenticated using ((select auth.uid())=user_id);
create policy atlas_profiles_insert on public.atlas_member_profiles for insert to authenticated with check ((select auth.uid())=user_id);
create policy atlas_profiles_update on public.atlas_member_profiles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create function public.atlas_save_member_profile(
  p_first_name text, p_last_name text, p_username text,
  p_birth_date date, p_university text, p_study_year text
)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'Sign in to create a profile.' using errcode='28000'; end if;
  if p_username is distinct from lower(p_username) or
     p_username !~ '^[a-z][a-z0-9_]{2,23}$' then
    raise exception 'Choose a username of 3–24 lowercase letters, numbers or underscores, starting with a letter.'
      using errcode='22023';
  end if;
  if p_birth_date > current_date then raise exception 'Enter a valid date of birth.' using errcode='22023'; end if;
  insert into public.atlas_member_handles(user_id,username,updated_at)
  values(v_user,p_username,now())
  on conflict (user_id) do update set username=excluded.username,updated_at=now();
  insert into public.atlas_member_profiles(user_id,first_name,last_name,birth_date,university,study_year,updated_at)
  values(v_user,btrim(p_first_name),btrim(p_last_name),p_birth_date,btrim(p_university),p_study_year,now())
  on conflict (user_id) do update
  set first_name=excluded.first_name,last_name=excluded.last_name,birth_date=excluded.birth_date,
      university=excluded.university,study_year=excluded.study_year,updated_at=now();
end;
$$;
revoke all on function public.atlas_save_member_profile(text,text,text,date,text,text) from public, anon;
grant execute on function public.atlas_save_member_profile(text,text,text,date,text,text) to authenticated;
