-- 플로우보드 콘텐츠 파이프라인 테이블 (Supabase "test" 프로젝트에 적용됨, 다른 서비스와 같이 쓰므로 fb_ 접두사)
create extension if not exists pgcrypto with schema extensions;
create table public.fb_config (key text primary key, value text not null, updated_at timestamptz not null default now());
create table public.fb_topics (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 300),
  notes text not null default '', audience text not null default '',
  channels text[] not null default array['instagram','threads','blog'],
  plan jsonb,
  status text not null default 'new' check (status in ('new','drafting','queued','failed')),
  error text, created_at timestamptz not null default now());
create table public.fb_drafts (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.fb_topics(id) on delete cascade,
  channel text not null check (channel in ('instagram','threads','blog','newsletter')),
  title text not null default '', body text not null,
  hashtags text[] not null default '{}', checks jsonb not null default '[]'::jsonb,
  source text not null default 'ai' check (source in ('ai','template','manual')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','revising','superseded')),
  feedback text, version int not null default 1,
  parent_id uuid references public.fb_drafts(id) on delete set null,
  created_at timestamptz not null default now(), reviewed_at timestamptz);
create index fb_drafts_topic_idx on public.fb_drafts(topic_id);
create index fb_drafts_status_idx on public.fb_drafts(status, created_at desc);
create index fb_drafts_parent_idx on public.fb_drafts(parent_id);
create table public.fb_events (
  id bigint generated always as identity primary key,
  agent text not null, kind text not null default 'info' check (kind in ('info','ok','warn','error')),
  message text not null, ref_id uuid, created_at timestamptz not null default now());
create index fb_events_created_idx on public.fb_events(created_at desc);
alter table public.fb_config enable row level security;
alter table public.fb_topics enable row level security;
alter table public.fb_drafts enable row level security;
alter table public.fb_events enable row level security;
revoke all on public.fb_config, public.fb_topics, public.fb_drafts, public.fb_events from anon, authenticated;
-- api_token은 무작위로 생성해 넣고, 같은 값을 Vercel의 FB_DB_TOKEN 환경변수에 둔다.
insert into public.fb_config(key, value) values
  ('api_token', encode(extensions.gen_random_bytes(24), 'hex')),
  ('brand_name', '플로우보드'),
  ('brand_tone', '친근하지만 신뢰감 있는 해요체. 과장 없이 구체적인 사례와 숫자 중심.'),
  ('forbidden', '최고,1위,무조건,100%,보장,완벽,대박'),
  ('audience', '1인 기업·소상공인 대표');
