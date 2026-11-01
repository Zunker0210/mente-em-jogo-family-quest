-- Mídias por passo
alter table public.activity_media add column if not exists step_index smallint;
alter table public.activity_media add column if not exists created_at timestamptz not null default now();
alter table public.activity_media add constraint activity_media_step_index_chk check (step_index is null or step_index >= 0);

-- Ao reduzir o número de passos, imagens de passos inexistentes voltam para a galeria geral
create or replace function public.reconcile_media_steps()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(array_length(new.instructions,1),0) < coalesce(array_length(old.instructions,1),0) then
    update public.activity_media set step_index = null
     where activity_id = new.id and step_index is not null
       and step_index >= coalesce(array_length(new.instructions,1),0);
  end if;
  return new;
end $$;
revoke execute on function public.reconcile_media_steps() from public, anon, authenticated;
drop trigger if exists trg_reconcile_media_steps on public.activities;
create trigger trg_reconcile_media_steps after update of instructions on public.activities
  for each row execute function public.reconcile_media_steps();

-- Storage: bucket privado activity-media
create policy "activity media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'activity-media' and public.has_role(auth.uid(),'admin'));
create policy "activity media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'activity-media' and public.has_role(auth.uid(),'admin'))
  with check (bucket_id = 'activity-media' and public.has_role(auth.uid(),'admin'));
create policy "activity media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'activity-media' and public.has_role(auth.uid(),'admin'));
-- Leitura (e geração de URL temporária) só se a atividade for visível ao usuário (RLS de activities: publicação hierárquica + plano)
create policy "activity media read allowed" on storage.objects for select to authenticated
  using (bucket_id = 'activity-media' and (
    public.has_role(auth.uid(),'admin') or exists (
      select 1 from public.activity_media m join public.activities a on a.id = m.activity_id
      where m.storage_path = storage.objects.name)));

-- Aceite dos Termos
create table public.user_terms_acceptance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  terms_version text not null,
  privacy_version text,
  accepted_at timestamptz not null default now(),
  unique (user_id, terms_version)
);
grant select on public.user_terms_acceptance to authenticated;
grant all on public.user_terms_acceptance to service_role;
alter table public.user_terms_acceptance enable row level security;
create policy "own acceptance read" on public.user_terms_acceptance for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
-- Sem políticas de INSERT/UPDATE/DELETE: registro só via função abaixo (versão e data definidas pelo servidor)

create or replace function public.accept_current_terms()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_terms text; v_priv text; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select value_json->>'version' into v_terms from public.site_settings where key = 'terms';
  select value_json->>'version' into v_priv from public.site_settings where key = 'privacy';
  if v_terms is null or v_terms = '' then raise exception 'terms version not set' using errcode = '22023'; end if;
  insert into public.user_terms_acceptance(user_id, terms_version, privacy_version)
    values (v_uid, v_terms, v_priv) on conflict (user_id, terms_version) do nothing;
  return jsonb_build_object('terms_version', v_terms, 'privacy_version', v_priv);
end $$;
revoke execute on function public.accept_current_terms() from public, anon;
grant execute on function public.accept_current_terms() to authenticated;

create or replace function public.has_accepted_current_terms()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_terms_acceptance u
    where u.user_id = auth.uid()
      and u.terms_version = (select value_json->>'version' from public.site_settings where key='terms'))
$$;
revoke execute on function public.has_accepted_current_terms() from public, anon;
grant execute on function public.has_accepted_current_terms() to authenticated;