-- 1. Contador do admin: só o Premium em vigor, pela mesma regra que libera o acesso -----
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'children', (select count(*) from public.children),
    'premium', (select count(*) from public.subscriptions s where public.has_premium(s.user_id)),
    'published', (select count(*) from public.activities where status='published'),
    'drafts', (select count(*) from public.activities where status in ('draft','review')),
    'sessions', (select count(*) from public.activity_sessions),
    'games', (select count(*) from public.game_configs where status='published')
  );
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated, service_role;

-- 2. Nome das brincadeiras que a própria família já registrou --------------------------
-- Devolve só id e título, mesmo fora do plano ou despublicada; o conteúdo segue bloqueado.
create or replace function public.my_session_activity_titles()
returns table(activity_id uuid, title text)
language sql stable security definer set search_path to 'public' as $$
  select a.id, a.title
  from public.activities a
  where (select public.has_accepted_current_terms())
    and a.id in (
      select s.activity_id
      from public.activity_sessions s
      join public.children c on c.id = s.child_id
      where c.owner_user_id = (select auth.uid()))
$$;
revoke execute on function public.my_session_activity_titles() from public, anon;
grant execute on function public.my_session_activity_titles() to authenticated, service_role;

-- 3. Um registro não troca de brincadeira nem de criança -------------------------------
-- Sem isto, alterar o registro pela API revelaria o nome de uma atividade bloqueada.
revoke update on public.activity_sessions from anon, authenticated;
grant update (mode, started_at, completed_at, completion_status, interest_observation, notes)
  on public.activity_sessions to authenticated;

-- 4. Verificações: a migração só é aplicada se todas passarem (nada é gravado) ---------
do $$
declare
  f text;
  r record;
  v_admin uuid;
  v_expected bigint;
  v_got bigint;
begin
  foreach f in array array['public.admin_stats()', 'public.my_session_activity_titles()'] loop
    if has_function_privilege('anon', f, 'execute') then raise exception 'anon can execute %', f; end if;
    if not has_function_privilege('authenticated', f, 'execute') then raise exception 'authenticated lost %', f; end if;
  end loop;
  if has_column_privilege('authenticated', 'public.activity_sessions', 'activity_id', 'update')
     or has_column_privilege('authenticated', 'public.activity_sessions', 'child_id', 'update') then
    raise exception 'a session can still change its activity or child';
  end if;
  if not has_column_privilege('authenticated', 'public.activity_sessions', 'notes', 'update') then
    raise exception 'authenticated lost update on session notes';
  end if;

  select user_id into v_admin from public.user_roles where role = 'admin' limit 1;
  if v_admin is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    select count(*) into v_expected from public.subscriptions
      where plan_code = 'premium' and status in ('active', 'trialing')
        and (current_period_end is null or current_period_end > now());
    v_got := (public.admin_stats()->>'premium')::bigint;
    if v_got <> v_expected then raise exception 'premium counter is %, expected %', v_got, v_expected; end if;
  end if;

  for r in select id from public.profiles order by id limit 50 loop
    perform set_config('request.jwt.claims', json_build_object('sub', r.id, 'role', 'authenticated')::text, true);
    select count(distinct s.activity_id) into v_expected
      from public.activity_sessions s join public.children c on c.id = s.child_id
      where c.owner_user_id = r.id and public.has_accepted_current_terms();
    select count(*) into v_got from public.my_session_activity_titles();
    if v_got <> v_expected then raise exception 'a family reads % activity names, expected %', v_got, v_expected; end if;
  end loop;

  perform set_config('request.jwt.claims', '', true);
end $$;