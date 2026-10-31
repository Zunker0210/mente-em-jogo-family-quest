-- Conflito concorrente usa código próprio (40001 faz a API repetir a transação indefinidamente)
CREATE OR REPLACE FUNCTION public.admin_save_activity(p_id uuid, p_data jsonb, p_skill_ids uuid[], p_expected_updated_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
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
      raise exception 'Esta atividade foi alterada por outra pessoa. Recarregue a página antes de salvar.' using errcode = 'PT409';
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
end $function$
;