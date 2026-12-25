
alter table public.atlas_member_handles
  drop constraint atlas_username_format;
alter table public.atlas_member_handles
  add constraint atlas_username_format
  check (username ~ '^[a-z][a-z0-9_]{4,14}$');
create or replace function public.atlas_save_member_profile(
  p_first_name text, p_last_name text, p_username text,
  p_birth_date date, p_university text, p_study_year text
)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Sign in to create a profile.' using errcode='28000';
  end if;
  if p_username is distinct from lower(p_username) or
     p_username !~ '^[a-z][a-z0-9_]{4,14}$' then
    raise exception 'Choose a username of 5–15 lowercase letters, numbers or underscores, starting with a letter.'
      using errcode='22023';
  end if;
  if p_birth_date > current_date then
    raise exception 'Enter a valid date of birth.' using errcode='22023';
  end if;
  insert into public.atlas_member_handles(user_id,username,updated_at)
  values(v_user,p_username,now())
  on conflict (user_id) do update
  set username=excluded.username,updated_at=now();
  insert into public.atlas_member_profiles(user_id,first_name,last_name,birth_date,university,study_year,updated_at)
  values(v_user,btrim(p_first_name),btrim(p_last_name),p_birth_date,btrim(p_university),p_study_year,now())
  on conflict (user_id) do update
  set first_name=excluded.first_name,last_name=excluded.last_name,
      birth_date=excluded.birth_date,university=excluded.university,
      study_year=excluded.study_year,updated_at=now();
end;
$$;
