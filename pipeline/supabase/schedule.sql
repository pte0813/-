-- 3단계 발행 일정 (Supabase "test" 프로젝트에 적용됨). fb_call2 함수 본문은 마이그레이션 flowboard_publish_schedule 참고.
create table public.fb_schedule (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null unique references public.fb_drafts(id) on delete cascade,
  channel text not null check (channel in ('instagram','threads','blog','newsletter')),
  scheduled_at timestamptz not null,
  title text not null default '', final_text text not null,
  checks jsonb not null default '[]'::jsonb,
  status text not null default 'scheduled' check (status in ('scheduled','held','published','failed','canceled')),
  mode text not null default 'manual' check (mode in ('manual','auto')),
  post_url text, error text, published_at timestamptz,
  created_at timestamptz not null default now());
create index fb_schedule_time_idx on public.fb_schedule(status, scheduled_at);
alter table public.fb_schedule enable row level security;
revoke all on public.fb_schedule from anon, authenticated;
