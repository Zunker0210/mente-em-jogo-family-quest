
-- ENUMS
create type public.app_role as enum ('admin','responsavel');
create type public.content_status as enum ('draft','review','published','archived');
create type public.completion_status as enum ('autonomia','com_ajuda','explorando','sem_interesse');

-- PROFILES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- ROLES
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "admins manage roles" on public.user_roles for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create policy "own profile select" on public.profiles for select to authenticated using (id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- PLANS & SUBSCRIPTIONS
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  monthly_price numeric(10,2),
  annual_price numeric(10,2),
  max_children smallint not null default 1,
  features_json jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select on public.plans to anon, authenticated;
grant insert, update, delete on public.plans to authenticated;
grant all on public.plans to service_role;
alter table public.plans enable row level security;
create policy "plans public read" on public.plans for select to anon, authenticated using (true);
create policy "admins manage plans" on public.plans for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  plan_code text not null references public.plans(code),
  provider text,
  provider_customer_id text,
  provider_subscription_id text,
  status text not null default 'active' check (status in ('active','trialing','past_due','canceled','expired')),
  current_period_end timestamptz,
  granted_by_admin uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;
alter table public.subscriptions enable row level security;
create policy "own subscription read" on public.subscriptions for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "admins manage subscriptions" on public.subscriptions for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create or replace function public.has_premium(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = _user_id and s.plan_code = 'premium'
      and s.status in ('active','trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  )
$$;

create or replace function public.max_children_for(_user_id uuid)
returns smallint language sql stable security definer set search_path = public as $$
  select coalesce(
    (select p.max_children from public.plans p where p.code = case when public.has_premium(_user_id) then 'premium' else 'free' end),
    1)::smallint
$$;

-- CONTENT STRUCTURE
create table public.levels (
  id uuid primary key default gen_random_uuid(),
  number smallint not null unique check (number between 1 and 50),
  title text not null,
  description text not null default '',
  objectives text not null default '',
  sort_order smallint not null default 0,
  status public.content_status not null default 'draft',
  updated_at timestamptz not null default now()
);
create table public.weeks (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.levels(id) on delete cascade,
  week_number smallint not null unique,
  title text not null,
  objectives text not null default '',
  sort_order smallint not null default 0,
  status public.content_status not null default 'draft',
  updated_at timestamptz not null default now()
);
create index on public.weeks(level_id);
create table public.skills (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text not null default ''
);
grant select on public.levels, public.weeks, public.skills to anon, authenticated;
grant insert, update, delete on public.levels, public.weeks, public.skills to authenticated;
grant all on public.levels, public.weeks, public.skills to service_role;
alter table public.levels enable row level security;
alter table public.weeks enable row level security;
alter table public.skills enable row level security;
create policy "levels read" on public.levels for select to anon, authenticated using (true);
create policy "weeks read" on public.weeks for select to anon, authenticated using (true);
create policy "skills read" on public.skills for select to anon, authenticated using (true);
create policy "admins levels" on public.levels for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "admins weeks" on public.weeks for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "admins skills" on public.skills for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create or replace function public.can_access_week(_week_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.weeks w join public.levels l on l.id = w.level_id
    where w.id = _week_id and (l.number = 1 or public.has_premium(auth.uid()) or public.has_role(auth.uid(),'admin'))
  )
$$;

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references public.weeks(id) on delete cascade,
  position smallint not null check (position between 1 and 10),
  title text not null,
  slug text not null unique,
  description text not null default '',
  objectives text not null default '',
  recommended_development_stage text not null default '',
  duration_minutes smallint check (duration_minutes between 1 and 120),
  materials text[] not null default '{}',
  preparation text not null default '',
  instructions text[] not null default '{}',
  text_example text not null default '',
  pedagogical_notes text not null default '',
  practical_tips text[] not null default '{}',
  simplified_variant text not null default '',
  extra_challenge text not null default '',
  safety_notes text not null default '',
  has_physical_mode boolean not null default true,
  has_digital_mode boolean not null default false,
  is_premium boolean not null default false,
  status public.content_status not null default 'draft',
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (week_id, position)
);
create index on public.activities(week_id);
create index on public.activities(status);
grant select on public.activities to authenticated;
grant insert, update, delete on public.activities to authenticated;
grant all on public.activities to service_role;
alter table public.activities enable row level security;
create policy "published accessible activities" on public.activities for select to authenticated
  using ((status = 'published' and public.can_access_week(week_id)) or public.has_role(auth.uid(),'admin'));
create policy "admins manage activities" on public.activities for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- publishing validation
create or replace function public.validate_activity_publish()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if new.status = 'published' then
    if char_length(trim(new.description)) < 10 or char_length(trim(new.objectives)) < 5
       or coalesce(array_length(new.materials,1),0) = 0
       or coalesce(array_length(new.instructions,1),0) = 0 then
      raise exception 'Atividade incompleta: descrição, objetivo, materiais e passo a passo são obrigatórios para publicar.';
    end if;
  end if;
  return new;
end $$;
create trigger activities_validate before insert or update on public.activities for each row execute function public.validate_activity_publish();

create table public.activity_skills (
  activity_id uuid not null references public.activities(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  primary key (activity_id, skill_id)
);
grant select, insert, delete on public.activity_skills to authenticated;
grant all on public.activity_skills to service_role;
alter table public.activity_skills enable row level security;
create policy "activity skills read" on public.activity_skills for select to authenticated using (true);
create policy "admins activity skills" on public.activity_skills for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.activity_media (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  media_type text not null check (media_type in ('image','video','file')),
  storage_path text,
  external_url text,
  alt_text text not null default '',
  rights_note text not null default '',
  sort_order smallint not null default 0
);
grant select, insert, update, delete on public.activity_media to authenticated;
grant all on public.activity_media to service_role;
alter table public.activity_media enable row level security;
create policy "media read" on public.activity_media for select to authenticated using (exists (select 1 from public.activities a where a.id = activity_id));
create policy "admins media" on public.activity_media for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- GAMES (structure for the next delivery)
create table public.game_engines (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text not null default '',
  enabled boolean not null default false
);
create table public.game_configs (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  engine_id uuid not null references public.game_engines(id),
  config_json jsonb not null default '{}'::jsonb,
  config_version int not null default 1,
  status public.content_status not null default 'draft',
  updated_at timestamptz not null default now()
);
grant select on public.game_engines, public.game_configs to authenticated;
grant insert, update, delete on public.game_engines, public.game_configs to authenticated;
grant all on public.game_engines, public.game_configs to service_role;
alter table public.game_engines enable row level security;
alter table public.game_configs enable row level security;
create policy "engines read" on public.game_engines for select to authenticated using (true);
create policy "admins engines" on public.game_engines for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "configs read" on public.game_configs for select to authenticated using ((status='published' and exists (select 1 from public.activities a where a.id = activity_id)) or public.has_role(auth.uid(),'admin'));
create policy "admins configs" on public.game_configs for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- CHILDREN
create table public.children (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references public.profiles(id) on delete cascade,
  nickname text not null check (char_length(trim(nickname)) between 1 and 40),
  birth_month smallint check (birth_month between 1 and 12),
  birth_year smallint check (birth_year between 2000 and 2100),
  avatar_key text not null default 'raposa',
  interests text[] not null default '{}',
  preferences text[] not null default '{}',
  current_level_number smallint not null default 1,
  start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.children(owner_user_id);
grant select, insert, update, delete on public.children to authenticated;
grant all on public.children to service_role;
alter table public.children enable row level security;
create policy "family children select" on public.children for select to authenticated using (owner_user_id = auth.uid());
create policy "family children insert" on public.children for insert to authenticated with check (owner_user_id = auth.uid());
create policy "family children update" on public.children for update to authenticated using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
create policy "family children delete" on public.children for delete to authenticated using (owner_user_id = auth.uid());

create or replace function public.enforce_children_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.children where owner_user_id = new.owner_user_id) >= public.max_children_for(new.owner_user_id) then
    raise exception 'Limite de perfis infantis do seu plano atingido.';
  end if;
  return new;
end $$;
create trigger children_limit before insert on public.children for each row execute function public.enforce_children_limit();

create or replace function public.is_child_owner(_child_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.children where id = _child_id and owner_user_id = auth.uid())
$$;

-- SESSIONS & FAVORITES
create table public.activity_sessions (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  activity_id uuid not null references public.activities(id) on delete cascade,
  mode text not null default 'fisico' check (mode in ('fisico','digital')),
  started_at timestamptz,
  completed_at timestamptz not null default now(),
  completion_status public.completion_status not null,
  interest_observation text check (interest_observation in ('muito','algum','pouco')),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create index on public.activity_sessions(child_id, completed_at desc);
grant select, insert, update, delete on public.activity_sessions to authenticated;
grant all on public.activity_sessions to service_role;
alter table public.activity_sessions enable row level security;
create policy "family sessions select" on public.activity_sessions for select to authenticated using (public.is_child_owner(child_id));
create policy "family sessions insert" on public.activity_sessions for insert to authenticated with check (public.is_child_owner(child_id) and exists (select 1 from public.activities a where a.id = activity_id));
create policy "family sessions update" on public.activity_sessions for update to authenticated using (public.is_child_owner(child_id)) with check (public.is_child_owner(child_id));
create policy "family sessions delete" on public.activity_sessions for delete to authenticated using (public.is_child_owner(child_id));

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  activity_id uuid not null references public.activities(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (child_id, activity_id)
);
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "family favorites select" on public.favorites for select to authenticated using (public.is_child_owner(child_id));
create policy "family favorites insert" on public.favorites for insert to authenticated with check (public.is_child_owner(child_id) and exists (select 1 from public.activities a where a.id = activity_id));
create policy "family favorites delete" on public.favorites for delete to authenticated using (public.is_child_owner(child_id));

-- AUDIT & SETTINGS
create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.admin_audit_logs to authenticated;
grant all on public.admin_audit_logs to service_role;
alter table public.admin_audit_logs enable row level security;
create policy "admins read audit" on public.admin_audit_logs for select to authenticated using (public.has_role(auth.uid(),'admin'));

create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  insert into public.admin_audit_logs(actor_user_id, action, entity_type, entity_id, details)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(new.id, old.id),
    case when tg_op = 'DELETE' then '{}'::jsonb else jsonb_build_object('status', to_jsonb(new) -> 'status') end);
  return coalesce(new, old);
end $$;
create trigger audit_activities after insert or update or delete on public.activities for each row execute function public.audit_admin_change();
create trigger audit_levels after insert or update or delete on public.levels for each row execute function public.audit_admin_change();
create trigger audit_weeks after insert or update or delete on public.weeks for each row execute function public.audit_admin_change();
create trigger audit_subscriptions after insert or update or delete on public.subscriptions for each row execute function public.audit_admin_change();

create table public.site_settings (
  key text primary key,
  value_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "settings read" on public.site_settings for select to anon, authenticated using (true);
create policy "admins settings" on public.site_settings for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- LEVEL SUMMARY (counts published content without exposing premium content)
create or replace function public.level_summary()
returns table(level_id uuid, published_count bigint)
language sql stable security definer set search_path = public as $$
  select l.id, count(a.id) filter (where a.status = 'published')
  from public.levels l
  left join public.weeks w on w.level_id = l.id
  left join public.activities a on a.week_id = w.id
  group by l.id
$$;
grant execute on function public.level_summary() to anon, authenticated;

-- ADMIN STATS
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'children', (select count(*) from public.children),
    'premium', (select count(*) from public.subscriptions where plan_code='premium' and status in ('active','trialing')),
    'published', (select count(*) from public.activities where status='published'),
    'drafts', (select count(*) from public.activities where status in ('draft','review')),
    'sessions', (select count(*) from public.activity_sessions),
    'games', (select count(*) from public.game_configs where status='published')
  );
end $$;
grant execute on function public.admin_stats() to authenticated;

-- NEW USER
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 80));
  insert into public.user_roles(user_id, role) values (new.id, 'responsavel');
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.audit_admin_change() from public, anon, authenticated;
revoke execute on function public.enforce_children_limit() from public, anon, authenticated;
