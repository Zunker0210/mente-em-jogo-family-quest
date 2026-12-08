-- 1. Aceite: Termos + Privacidade ------------------------------------------------
create or replace function public.current_privacy_version()
returns text language sql stable security definer set search_path to 'public' as $$
  select value_json->>'version' from public.site_settings where key = 'privacy'
$$;

create or replace function public.has_accepted_current_terms()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.user_terms_acceptance u
    where u.user_id = (select auth.uid())
      and u.terms_version = (select value_json->>'version' from public.site_settings where key = 'terms')
      and u.privacy_version is not distinct from (select value_json->>'version' from public.site_settings where key = 'privacy'))
$$;

-- history is kept: a new Privacy version adds a row instead of editing the old one
alter table public.user_terms_acceptance drop constraint if exists user_terms_acceptance_user_id_terms_version_key;
create unique index if not exists user_terms_acceptance_user_versions_key
  on public.user_terms_acceptance (user_id, terms_version, (coalesce(privacy_version, '')));

drop function if exists public.accept_current_terms();
drop function if exists public.accept_current_terms(text);
create function public.accept_current_terms(p_version text, p_privacy_version text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_terms text; v_priv text; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select value_json->>'version' into v_terms from public.site_settings where key = 'terms';
  select value_json->>'version' into v_priv from public.site_settings where key = 'privacy';
  if v_terms is null or v_terms = '' then raise exception 'terms version not set' using errcode = '22023'; end if;
  if p_version is distinct from v_terms then raise exception 'terms version changed' using errcode = 'PT409'; end if;
  if p_privacy_version is not null and p_privacy_version is distinct from v_priv then
    raise exception 'privacy version changed' using errcode = 'PT409';
  end if;
  insert into public.user_terms_acceptance(user_id, terms_version, privacy_version)
    values (v_uid, v_terms, v_priv) on conflict do nothing;
  return jsonb_build_object('terms_version', v_terms, 'privacy_version', v_priv);
end $$;

revoke execute on function public.accept_current_terms(text, text) from public, anon;
grant execute on function public.accept_current_terms(text, text) to authenticated, service_role;
revoke execute on function public.current_privacy_version() from public, anon;
grant execute on function public.current_privacy_version() to authenticated, service_role;
revoke execute on function public.has_accepted_current_terms() from public, anon;
grant execute on function public.has_accepted_current_terms() to authenticated, service_role;

-- 2. Políticas de leitura ----------------------------------------------------------
alter policy "admins manage activities" on public.activities
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
alter policy "published accessible activities" on public.activities
  using (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or (status = 'published'::public.content_status
        and (select public.has_accepted_current_terms())
        and public.can_access_week(week_id)));

alter policy "admins media" on public.activity_media
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
alter policy "media read" on public.activity_media
  using (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or ((select public.has_accepted_current_terms())
        and exists (select 1 from public.activities a
                    where a.id = activity_media.activity_id
                      and a.status = 'published'::public.content_status
                      and public.can_access_week(a.week_id))));

alter policy "admins activity skills" on public.activity_skills
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
alter policy "activity skills read" on public.activity_skills
  using (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or ((select public.has_accepted_current_terms())
        and exists (select 1 from public.activities a
                    where a.id = activity_skills.activity_id
                      and a.status = 'published'::public.content_status
                      and public.can_access_week(a.week_id))));

drop policy if exists "activity media read allowed" on storage.objects;
create policy "activity media read allowed" on storage.objects for select to authenticated
using (
  bucket_id = 'activity-media'
  and (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    or ((select public.has_accepted_current_terms())
        and exists (
          select 1 from public.activity_media m
          join public.activities a on a.id = m.activity_id
          where m.storage_path = storage.objects.name
            and a.status = 'published'::public.content_status
            and public.can_access_week(a.week_id)))));

-- 3. Funções internas: sem execução por visitantes ----------------------------------
do $$
begin
  if exists (select 1 from pg_policies where roles && array['public','anon']::name[]
             and concat(qual, ' ', with_check) ~ '(has_role|has_premium|is_child_owner|max_children_for|can_access_week|level_summary)\(') then
    raise exception 'a policy that applies to anon still calls an internal function';
  end if;
end $$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.has_premium(uuid) from public, anon;
grant execute on function public.has_premium(uuid) to authenticated, service_role;
revoke execute on function public.is_child_owner(uuid) from public, anon;
grant execute on function public.is_child_owner(uuid) to authenticated, service_role;
revoke execute on function public.max_children_for(uuid) from public, anon;
grant execute on function public.max_children_for(uuid) to authenticated, service_role;
revoke execute on function public.can_access_week(uuid) from public, anon;
grant execute on function public.can_access_week(uuid) to authenticated, service_role;
revoke execute on function public.level_summary() from public, anon;
grant execute on function public.level_summary() to authenticated, service_role;

-- 4. Verificações: a migração só é aplicada se todas passarem (nada é gravado) ------
do $$
declare
  f text;
  u_noaccept constant uuid := '17d70e02-95d4-45d2-8546-5d436abe2130';
  u_free constant uuid := '1a061332-12c8-4df6-a662-7120f7102258';
  u_admin constant uuid := 'ffd3bda4-5da9-42c5-8ebb-8add71c54172';
  t_acts bigint; t_media bigint; t_skills bigint; t_objs bigint;
  n1_acts bigint; n1_media bigint; n1_objs bigint; n2_id uuid;
  c bigint;
begin
  foreach f in array array['public.has_role(uuid, public.app_role)','public.has_premium(uuid)','public.is_child_owner(uuid)',
    'public.max_children_for(uuid)','public.can_access_week(uuid)','public.level_summary()'] loop
    if has_function_privilege('anon', f, 'execute') then raise exception 'anon can still execute %', f; end if;
    if not has_function_privilege('authenticated', f, 'execute') then raise exception 'authenticated lost %', f; end if;
  end loop;

  -- the account checks need this project's three known accounts in the expected state
  if (select count(*) from auth.users where id in (u_noaccept, u_free, u_admin)) <> 3
     or exists (select 1 from public.user_terms_acceptance where user_id = u_noaccept)
     or public.has_premium(u_free) or not public.has_role(u_admin, 'admin') then
    return;
  end if;

  select count(*) into t_acts from public.activities;
  select count(*) into t_media from public.activity_media;
  select count(*) into t_skills from public.activity_skills;
  select count(*) into t_objs from storage.objects where bucket_id = 'activity-media';
  select count(*) into n1_acts from public.activities a join public.weeks w on w.id = a.week_id join public.levels l on l.id = w.level_id
    where a.status = 'published' and w.status = 'published' and l.status = 'published' and l.number = 1;
  select count(*) into n1_media from public.activity_media m join public.activities a on a.id = m.activity_id
    join public.weeks w on w.id = a.week_id join public.levels l on l.id = w.level_id
    where a.status = 'published' and w.status = 'published' and l.status = 'published' and l.number = 1;
  select count(*) into n1_objs from storage.objects o where o.bucket_id = 'activity-media' and exists (
    select 1 from public.activity_media m join public.activities a on a.id = m.activity_id
    join public.weeks w on w.id = a.week_id join public.levels l on l.id = w.level_id
    where m.storage_path = o.name and a.status = 'published' and w.status = 'published' and l.status = 'published' and l.number = 1);
  select a.id into n2_id from public.activities a join public.weeks w on w.id = a.week_id join public.levels l on l.id = w.level_id
    where a.status = 'published' and w.status = 'published' and l.status = 'published' and l.number = 2 limit 1;
  if n1_acts = 0 or n2_id is null then raise exception 'test setup: missing published level 1 or 2 content'; end if;

  set local role authenticated;

  -- responsável sem aceite vigente
  perform set_config('request.jwt.claims', json_build_object('sub', u_noaccept, 'role', 'authenticated')::text, true);
  select count(*) into c from public.activities;      if c <> 0 then reset role; raise exception 'no-acceptance user reads % activities', c; end if;
  select count(*) into c from public.activity_media;  if c <> 0 then reset role; raise exception 'no-acceptance user reads % media', c; end if;
  select count(*) into c from public.activity_skills; if c <> 0 then reset role; raise exception 'no-acceptance user reads % activity skills', c; end if;
  select count(*) into c from storage.objects where bucket_id = 'activity-media';
                                                      if c <> 0 then reset role; raise exception 'no-acceptance user reads % files', c; end if;

  -- responsável gratuito com aceite
  perform set_config('request.jwt.claims', json_build_object('sub', u_free, 'role', 'authenticated')::text, true);
  select count(*) into c from public.activities;      if c <> n1_acts then reset role; raise exception 'free user reads % activities, expected %', c, n1_acts; end if;
  select count(*) into c from public.activities where id = n2_id;
                                                      if c <> 0 then reset role; raise exception 'free user reads a level 2 activity'; end if;
  select count(*) into c from public.activity_media;  if c <> n1_media then reset role; raise exception 'free user reads % media, expected %', c, n1_media; end if;
  select count(*) into c from public.activity_media where activity_id = n2_id;
                                                      if c <> 0 then reset role; raise exception 'free user reads level 2 media'; end if;
  select count(*) into c from storage.objects where bucket_id = 'activity-media';
                                                      if c <> n1_objs then reset role; raise exception 'free user reads % files, expected %', c, n1_objs; end if;

  -- administrador
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  select count(*) into c from public.activities;      if c <> t_acts then reset role; raise exception 'admin reads % activities, expected %', c, t_acts; end if;
  select count(*) into c from public.activity_media;  if c <> t_media then reset role; raise exception 'admin reads % media, expected %', c, t_media; end if;
  select count(*) into c from public.activity_skills; if c <> t_skills then reset role; raise exception 'admin reads % activity skills, expected %', c, t_skills; end if;
  select count(*) into c from storage.objects where bucket_id = 'activity-media';
                                                      if c <> t_objs then reset role; raise exception 'admin reads % files, expected %', c, t_objs; end if;

  perform set_config('request.jwt.claims', '', true);
  reset role;
end $$;