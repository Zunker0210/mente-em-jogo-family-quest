-- Correção 1: cadastro público nunca concede admin
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 80));
  insert into public.user_roles(user_id, role) values (new.id, 'responsavel');
  return new;
end $function$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Impede que o último administrador seja removido/rebaixado por engano
CREATE OR REPLACE FUNCTION public.protect_last_admin()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin' or new.user_id <> old.user_id)
     and not exists (select 1 from public.user_roles where role = 'admin' and id <> old.id) then
    raise exception 'Não é possível remover o último administrador.';
  end if;
  return coalesce(new, old);
end $function$;
REVOKE EXECUTE ON FUNCTION public.protect_last_admin() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS user_roles_protect_last_admin ON public.user_roles;
CREATE TRIGGER user_roles_protect_last_admin BEFORE UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_admin();

-- Correção 2: acesso exige nível e semana publicados + plano
CREATE OR REPLACE FUNCTION public.can_access_week(_week_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select case
    when public.has_role(auth.uid(),'admin') then exists (select 1 from public.weeks where id = _week_id)
    when auth.uid() is null then false
    else exists (
      select 1 from public.weeks w join public.levels l on l.id = w.level_id
      where w.id = _week_id and w.status = 'published' and l.status = 'published'
        and (l.number = 1 or public.has_premium(auth.uid())))
  end
$function$;

CREATE OR REPLACE FUNCTION public.level_summary()
 RETURNS TABLE(level_id uuid, published_count bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select l.id, count(a.id) filter (where a.status = 'published' and w.status = 'published' and l.status = 'published')
  from public.levels l
  left join public.weeks w on w.level_id = l.id
  left join public.activities a on a.week_id = w.id
  group by l.id
$function$;

-- Correção 3: salvamento atômico da atividade + habilidades
CREATE OR REPLACE FUNCTION public.admin_save_activity(
  p_id uuid, p_data jsonb, p_skill_ids uuid[], p_expected_updated_at timestamptz DEFAULT NULL)
 RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public'
AS $function$
declare
  v_id uuid;
  v_week uuid;
  v_pos smallint;
  v_slug text;
  v_title text;
  v_status public.content_status;
  v_current timestamptz;
  v_bad int;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'Permissão negada: apenas administradores podem salvar atividades.' using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Dados da atividade inválidos.' using errcode = '22023';
  end if;

  v_title := trim(coalesce(p_data->>'title',''));
  v_slug := trim(coalesce(p_data->>'slug',''));
  if v_title = '' then raise exception 'Informe o nome da atividade.' using errcode = '22023'; end if;
  if v_slug = '' or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Endereço (slug) inválido.' using errcode = '22023'; end if;
  begin
    v_week := (p_data->>'week_id')::uuid;
    v_pos := (p_data->>'position')::smallint;
    v_status := coalesce(p_data->>'status','draft')::public.content_status;
  exception when others then
    raise exception 'Semana, posição ou status inválidos.' using errcode = '22023';
  end;
  if v_week is null or not exists (select 1 from public.weeks where id = v_week) then
    raise exception 'Semana inexistente.' using errcode = '22023';
  end if;
  if v_pos is null or v_pos < 1 or v_pos > 10 then raise exception 'Posição deve estar entre 1 e 10.' using errcode = '22023'; end if;

  p_skill_ids := coalesce(p_skill_ids, '{}');
  select count(*) into v_bad from unnest(p_skill_ids) s(id) where not exists (select 1 from public.skills k where k.id = s.id);
  if v_bad > 0 then raise exception 'Habilidade inexistente.' using errcode = '22023'; end if;

  if exists (select 1 from public.activities where week_id = v_week and position = v_pos and id is distinct from p_id) then
    raise exception 'Já existe uma atividade nessa posição da semana.' using errcode = '23505';
  end if;
  if exists (select 1 from public.activities where slug = v_slug and id is distinct from p_id) then
    raise exception 'Já existe uma atividade com esse endereço (slug).' using errcode = '23505';
  end if;

  if p_id is null then
    insert into public.activities(week_id, position, title, slug, description, objectives, recommended_development_stage,
      duration_minutes, materials, preparation, instructions, text_example, pedagogical_notes, practical_tips,
      simplified_variant, extra_challenge, safety_notes, status, sort_order)
    values (v_week, v_pos, v_title, v_slug, coalesce(p_data->>'description',''), coalesce(p_data->>'objectives',''),
      coalesce(p_data->>'recommended_development_stage',''), nullif(p_data->>'duration_minutes','')::smallint,
      coalesce(array(select jsonb_array_elements_text(p_data->'materials')),'{}'), coalesce(p_data->>'preparation',''),
      coalesce(array(select jsonb_array_elements_text(p_data->'instructions')),'{}'), coalesce(p_data->>'text_example',''),
      coalesce(p_data->>'pedagogical_notes',''), coalesce(array(select jsonb_array_elements_text(p_data->'practical_tips')),'{}'),
      coalesce(p_data->>'simplified_variant',''), coalesce(p_data->>'extra_challenge',''), coalesce(p_data->>'safety_notes',''),
      v_status, v_pos)
    returning id into v_id;
  else
    select updated_at into v_current from public.activities where id = p_id for update;
    if not found then raise exception 'Atividade não encontrada.' using errcode = 'P0002'; end if;
    if p_expected_updated_at is not null and v_current > p_expected_updated_at then
      raise exception 'Esta atividade foi alterada por outra pessoa. Recarregue a página antes de salvar.' using errcode = '40001';
    end if;
    update public.activities set week_id = v_week, position = v_pos, title = v_title, slug = v_slug,
      description = coalesce(p_data->>'description',''), objectives = coalesce(p_data->>'objectives',''),
      recommended_development_stage = coalesce(p_data->>'recommended_development_stage',''),
      duration_minutes = nullif(p_data->>'duration_minutes','')::smallint,
      materials = coalesce(array(select jsonb_array_elements_text(p_data->'materials')),'{}'),
      preparation = coalesce(p_data->>'preparation',''),
      instructions = coalesce(array(select jsonb_array_elements_text(p_data->'instructions')),'{}'),
      text_example = coalesce(p_data->>'text_example',''), pedagogical_notes = coalesce(p_data->>'pedagogical_notes',''),
      practical_tips = coalesce(array(select jsonb_array_elements_text(p_data->'practical_tips')),'{}'),
      simplified_variant = coalesce(p_data->>'simplified_variant',''), extra_challenge = coalesce(p_data->>'extra_challenge',''),
      safety_notes = coalesce(p_data->>'safety_notes',''), status = v_status, sort_order = v_pos
    where id = p_id;
    v_id := p_id;
  end if;

  delete from public.activity_skills where activity_id = v_id and skill_id <> all(p_skill_ids);
  insert into public.activity_skills(activity_id, skill_id)
    select v_id, s from (select distinct unnest(p_skill_ids) s) x
    on conflict do nothing;
  return v_id;
end $function$;
REVOKE EXECUTE ON FUNCTION public.admin_save_activity(uuid, jsonb, uuid[], timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_activity(uuid, jsonb, uuid[], timestamptz) TO authenticated;