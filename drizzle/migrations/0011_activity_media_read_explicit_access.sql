drop policy if exists "activity media read allowed" on storage.objects;

create policy "activity media read allowed"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'activity-media'
  and (
    public.has_role((select auth.uid()), 'admin')
    or exists (
      select 1
      from public.activity_media m
      join public.activities a on a.id = m.activity_id
      where m.storage_path = storage.objects.name
        and a.status = 'published'
        and public.can_access_week(a.week_id)
    )
  )
);