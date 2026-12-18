-- 플로우보드 콘텐츠 파이프라인: 토큰으로 잠근 단일 RPC
-- 테이블(fb_config, fb_topics, fb_drafts, fb_events)은 RLS on + anon 권한 없음. 서버(Vercel)만 이 함수를 토큰과 함께 호출.
create or replace function public.fb_call(p_token text, p_op text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_ok boolean;
  v_id uuid;
  v_res jsonb;
  v_d jsonb;
begin
  select exists(select 1 from public.fb_config where key = 'api_token' and value = p_token) into v_ok;
  if p_token is null or not v_ok then raise exception 'unauthorized'; end if;

  if p_op = 'state' then
    select jsonb_build_object(
      'topics', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at desc) from (select * from public.fb_topics order by created_at desc limit 50) t), '[]'::jsonb),
      'drafts', coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at desc) from (select * from public.fb_drafts where status <> 'superseded' order by created_at desc limit 200) d), '[]'::jsonb),
      'events', coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at desc) from (select * from public.fb_events order by created_at desc limit 40) e), '[]'::jsonb),
      'rules', (select jsonb_object_agg(key, value) from public.fb_config where key <> 'api_token')
    ) into v_res;
    return v_res;

  elsif p_op = 'rules_save' then
    insert into public.fb_config(key, value, updated_at)
    select k, left(coalesce(p_payload->>k, ''), 2000), now()
    from unnest(array['brand_name','brand_tone','forbidden','audience']) k
    where p_payload ? k
    on conflict (key) do update set value = excluded.value, updated_at = now();
    return (select jsonb_object_agg(key, value) from public.fb_config where key <> 'api_token');

  elsif p_op = 'topic_add' then
    insert into public.fb_topics(title, notes, audience, channels)
    values (left(trim(p_payload->>'title'), 300), left(coalesce(p_payload->>'notes',''), 3000), left(coalesce(p_payload->>'audience',''), 300),
      coalesce((select array_agg(c) from jsonb_array_elements_text(p_payload->'channels') c where c in ('instagram','threads','blog','newsletter')), array['instagram','threads','blog']))
    returning to_jsonb(public.fb_topics.*) into v_res;
    return v_res;

  elsif p_op = 'topic_get' then
    select to_jsonb(t) into v_res from public.fb_topics t where id = (p_payload->>'id')::uuid;
    return v_res;

  elsif p_op = 'topic_update' then
    update public.fb_topics set
      status = coalesce(p_payload->>'status', status),
      plan = coalesce(p_payload->'plan', plan),
      error = p_payload->>'error'
    where id = (p_payload->>'id')::uuid
    returning to_jsonb(public.fb_topics.*) into v_res;
    return v_res;

  elsif p_op = 'topic_delete' then
    delete from public.fb_topics where id = (p_payload->>'id')::uuid;
    return '{}'::jsonb;

  elsif p_op = 'drafts_add' then
    for v_d in select * from jsonb_array_elements(p_payload->'drafts') loop
      insert into public.fb_drafts(topic_id, channel, title, body, hashtags, checks, source, version, parent_id)
      values ((v_d->>'topic_id')::uuid, v_d->>'channel', left(coalesce(v_d->>'title',''), 300), left(v_d->>'body', 20000),
        coalesce((select array_agg(left(h, 60)) from jsonb_array_elements_text(v_d->'hashtags') h), '{}'),
        coalesce(v_d->'checks', '[]'::jsonb), coalesce(v_d->>'source','ai'),
        coalesce((v_d->>'version')::int, 1), nullif(v_d->>'parent_id','')::uuid);
    end loop;
    return jsonb_build_object('count', jsonb_array_length(p_payload->'drafts'));

  elsif p_op = 'draft_get' then
    select to_jsonb(d) into v_res from public.fb_drafts d where id = (p_payload->>'id')::uuid;
    return v_res;

  elsif p_op = 'draft_review' then
    v_id := (p_payload->>'id')::uuid;
    update public.fb_drafts set
      status = coalesce(p_payload->>'status', status),
      feedback = coalesce(p_payload->>'feedback', feedback),
      title = coalesce(p_payload->>'title', title),
      body = coalesce(p_payload->>'body', body),
      hashtags = case when p_payload ? 'hashtags' then coalesce((select array_agg(left(h, 60)) from jsonb_array_elements_text(p_payload->'hashtags') h), '{}') else hashtags end,
      checks = coalesce(p_payload->'checks', checks),
      source = case when p_payload ? 'body' then 'manual' else source end,
      reviewed_at = case when p_payload->>'status' in ('approved','rejected') then now() else reviewed_at end
    where id = v_id
    returning to_jsonb(public.fb_drafts.*) into v_res;
    return v_res;

  elsif p_op = 'event_add' then
    insert into public.fb_events(agent, kind, message, ref_id)
    values (left(coalesce(p_payload->>'agent','system'), 60), coalesce(p_payload->>'kind','info'), left(coalesce(p_payload->>'message',''), 1000), nullif(p_payload->>'ref_id','')::uuid);
    return '{}'::jsonb;
  end if;

  raise exception 'unknown op';
end;
$$;

revoke all on function public.fb_call(text, text, jsonb) from public;
grant execute on function public.fb_call(text, text, jsonb) to anon, authenticated;
