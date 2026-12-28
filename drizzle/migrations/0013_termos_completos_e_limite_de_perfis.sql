-- 1. Termos e Política sempre completos ---------------------------------------------
-- Sem versão ninguém consegue aceitar os Termos, e o app fica bloqueado para todos.
alter table public.site_settings
  add constraint site_settings_legal_docs_complete check (
    key not in ('terms', 'privacy')
    or (
      coalesce(value_json->>'title' ~ '\S', false)
      and coalesce(value_json->>'body' ~ '\S', false)
      and coalesce(value_json->>'version' ~ '\S', false)
    )
  );

-- 2. Limite de perfis infantis também em cadastros simultâneos ------------------------
create or replace function public.enforce_children_limit()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  -- Um cadastro por vez para o mesmo responsável: o segundo espera e conta o primeiro.
  perform 1 from public.profiles where id = new.owner_user_id for no key update;
  if (select count(*) from public.children where owner_user_id = new.owner_user_id) >= public.max_children_for(new.owner_user_id) then
    raise exception 'Limite de perfis infantis do seu plano atingido.';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_children_limit() from public, anon, authenticated;