-- NOT APPLIED. Lets a signed-in person delete their own account from the phone app.
-- Apply only after the owner approves, and only once the live tables are confirmed to delete with auth.users.
create or replace function public.atlas_delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  delete from auth.users where id = me;   -- rows that reference the account go with it
end;
$$;
revoke all on function public.atlas_delete_my_account() from public, anon;
grant execute on function public.atlas_delete_my_account() to authenticated;
