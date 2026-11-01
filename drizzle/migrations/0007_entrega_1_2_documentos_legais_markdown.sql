create or replace function public._legal_to_md(b text) returns text language sql immutable set search_path = public as $f$
  select regexp_replace(
         regexp_replace(
         regexp_replace(
         regexp_replace(
         regexp_replace(
           regexp_replace(b, '^[^\n]*— MENTE EM JOGO\n+', ''),
         '^(Última atualização:)', '**\1**', 'n'),
         '^([0-9]+\.[0-9]+ — )', '### \1', 'gn'),
         '^([A-ZÀ-Ý][A-ZÀ-Ý ]{3,})$', '### \1', 'gn'),
         '^([0-9]+ — )', E'---\n\n## \\1', 'gn'),
         '^---\n\n(## 1 — )', '\1', 'n')
$f$;

-- Cópia de segurança do texto original (somente admins leem/escrevem pelas políticas existentes? leitura pública: conteúdo já público)
insert into public.site_settings(key, value_json)
  select key || '_backup_texto_original', value_json from public.site_settings where key in ('terms','privacy')
  on conflict (key) do nothing;

-- Backfill: formato Markdown + versão vigente (data de atualização dos documentos)
update public.site_settings
   set value_json = jsonb_build_object(
         'title', value_json->>'title',
         'body', public._legal_to_md(value_json->>'body'),
         'format', 'markdown',
         'version', '2026-10-30'),
       updated_at = now()
 where key in ('terms','privacy') and coalesce(value_json->>'format','') <> 'markdown';

drop function public._legal_to_md(text);