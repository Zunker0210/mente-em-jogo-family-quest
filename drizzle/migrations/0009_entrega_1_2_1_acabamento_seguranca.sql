-- Mídias: legenda, capa, vídeo
alter table public.activity_media add column if not exists caption text not null default '';
alter table public.activity_media add column if not exists is_cover boolean not null default false;
alter table public.activity_media add column if not exists video_provider text;
alter table public.activity_media add column if not exists video_id text;
alter table public.activity_media add constraint activity_media_caption_len check (char_length(caption) <= 300);
alter table public.activity_media add constraint activity_media_kind_chk check (
  (media_type = 'image' and storage_path is not null and video_provider is null and video_id is null)
  or (media_type = 'video' and storage_path is null and external_url is null and is_cover = false and (
       (video_provider = 'youtube' and video_id ~ '^[A-Za-z0-9_-]{11}$')
    or (video_provider = 'vimeo' and video_id ~ '^[0-9]{6,12}$')))
);
create unique index if not exists activity_media_one_cover on public.activity_media(activity_id) where is_cover;

create or replace function public.admin_set_media_cover(p_media_id uuid, p_is_cover boolean)
returns void language plpgsql security invoker set search_path = public as $$
declare v_act uuid; v_type text;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  select activity_id, media_type into v_act, v_type from public.activity_media where id = p_media_id for update;
  if v_act is null then raise exception 'media not found' using errcode = 'P0002'; end if;
  if p_is_cover and v_type <> 'image' then raise exception 'only images can be cover' using errcode = '22023'; end if;
  update public.activity_media set is_cover = false where activity_id = v_act and is_cover and id <> p_media_id;
  update public.activity_media set is_cover = p_is_cover where id = p_media_id;
end $$;
revoke execute on function public.admin_set_media_cover(uuid, boolean) from public, anon;
grant execute on function public.admin_set_media_cover(uuid, boolean) to authenticated;

create or replace function public.admin_reorder_media(p_activity_id uuid, p_ids uuid[])
returns void language plpgsql security invoker set search_path = public as $$
declare v_count int;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden' using errcode = '42501'; end if;
  select count(*) into v_count from public.activity_media where activity_id = p_activity_id;
  if v_count <> coalesce(array_length(p_ids,1),0)
     or v_count <> (select count(distinct x) from unnest(p_ids) x)
     or exists (select 1 from unnest(p_ids) x where not exists (select 1 from public.activity_media m where m.id = x and m.activity_id = p_activity_id))
  then raise exception 'invalid media list' using errcode = '22023'; end if;
  update public.activity_media m set sort_order = o.ord
    from unnest(p_ids) with ordinality as o(id, ord) where m.id = o.id;
end $$;
revoke execute on function public.admin_reorder_media(uuid, uuid[]) from public, anon;
grant execute on function public.admin_reorder_media(uuid, uuid[]) to authenticated;

-- Storage: apenas JPG/PNG/WebP em pasta de atividade existente
drop policy if exists "activity media admin insert" on storage.objects;
create policy "activity media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'activity-media' and public.has_role(auth.uid(),'admin')
    and lower(storage.extension(name)) in ('jpg','jpeg','png','webp')
    and (storage.foldername(name))[1] in (select id::text from public.activities));
drop policy if exists "activity media admin update" on storage.objects;
create policy "activity media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'activity-media' and public.has_role(auth.uid(),'admin'))
  with check (bucket_id = 'activity-media' and public.has_role(auth.uid(),'admin')
    and lower(storage.extension(name)) in ('jpg','jpeg','png','webp'));

-- Termos: aceite explícito vinculado à versão apresentada
create or replace function public.current_terms_version()
returns text language sql stable security definer set search_path = public as $$
  select value_json->>'version' from public.site_settings where key = 'terms'
$$;
revoke execute on function public.current_terms_version() from public;
grant execute on function public.current_terms_version() to anon, authenticated;

create or replace function public.accept_current_terms(p_version text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_terms text; v_priv text; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select value_json->>'version' into v_terms from public.site_settings where key = 'terms';
  select value_json->>'version' into v_priv from public.site_settings where key = 'privacy';
  if v_terms is null or v_terms = '' then raise exception 'terms version not set' using errcode = '22023'; end if;
  if p_version is distinct from v_terms then raise exception 'terms version changed' using errcode = 'PT409'; end if;
  insert into public.user_terms_acceptance(user_id, terms_version, privacy_version)
    values (v_uid, v_terms, v_priv) on conflict (user_id, terms_version) do nothing;
  return jsonb_build_object('terms_version', v_terms, 'privacy_version', v_priv);
end $$;
revoke execute on function public.accept_current_terms(text) from public, anon;
grant execute on function public.accept_current_terms(text) to authenticated;
-- Versão antiga (sem versão informada) não deve mais ser usada pelo app
revoke execute on function public.accept_current_terms() from authenticated;