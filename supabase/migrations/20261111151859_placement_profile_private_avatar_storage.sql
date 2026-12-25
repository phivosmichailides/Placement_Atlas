insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('placement-profile-photos','placement-profile-photos',false,1048576,array['image/webp'])
on conflict (id) do nothing;
create policy "pa_avatar_owner_select" on storage.objects for select to authenticated using (
 bucket_id = 'placement-profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "pa_avatar_owner_insert" on storage.objects for insert to authenticated with check (
 bucket_id = 'placement-profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "pa_avatar_owner_update" on storage.objects for update to authenticated using (
 bucket_id = 'placement-profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
 bucket_id = 'placement-profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "pa_avatar_owner_delete" on storage.objects for delete to authenticated using (
 bucket_id = 'placement-profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
);