
-- Uniform lowercase handles regardless of input casing or API client.
-- Latin letters (including commonly used accented Latin blocks), digits, underscore.
create or replace function public.atlas_normalize_member_username()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.username := lower(normalize(btrim(new.username), NFC));
  return new;
end;
$function$;

drop trigger if exists atlas_member_handles_normalize_username on public.atlas_member_handles;
create trigger atlas_member_handles_normalize_username
before insert or update of username on public.atlas_member_handles
for each row execute function public.atlas_normalize_member_username();

alter table public.atlas_member_handles
drop constraint if exists atlas_username_format;

alter table public.atlas_member_handles
add constraint atlas_username_format
check (
  username = lower(normalize(btrim(username), NFC))
  and username ~ '^[a-zà-öø-ÿā-ɏḁ-ỿ][a-zà-öø-ÿā-ɏḁ-ỿ0-9_]{4,14}$'
);

-- Defend against mixed-case duplicates even outside the normal write path.
create unique index if not exists atlas_member_handles_username_ci_unique
on public.atlas_member_handles (lower(username));

create or replace function public.atlas_save_member_profile(
  p_first_name text,
  p_last_name text,
  p_username text,
  p_birth_date date,
  p_university text,
  p_study_year text
)
returns void
language plpgsql
set search_path = ''
as $function$
declare
  v_user uuid := (select auth.uid());
  v_username text := lower(normalize(btrim(p_username), NFC));
begin
  if v_user is null then
    raise exception 'Sign in to create a profile.' using errcode='28000';
  end if;
  if v_username !~ '^[a-zà-öø-ÿā-ɏḁ-ỿ][a-zà-öø-ÿā-ɏḁ-ỿ0-9_]{4,14}$' then
    raise exception 'Choose a username of 5–15 Latin letters, numbers or underscores, starting with a letter.'
      using errcode='22023';
  end if;
  if p_birth_date > current_date then
    raise exception 'Enter a valid date of birth.' using errcode='22023';
  end if;
  insert into public.atlas_member_handles(user_id,username,updated_at)
  values(v_user,v_username,now())
  on conflict (user_id) do update
  set username=excluded.username,updated_at=now();
  insert into public.atlas_member_profiles(user_id,first_name,last_name,birth_date,university,study_year,updated_at)
  values(v_user,btrim(p_first_name),btrim(p_last_name),p_birth_date,btrim(p_university),p_study_year,now())
  on conflict (user_id) do update
  set first_name=excluded.first_name,last_name=excluded.last_name,
      birth_date=excluded.birth_date,university=excluded.university,
      study_year=excluded.study_year,updated_at=now();
end;
$function$;
