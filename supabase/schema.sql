-- SkillPilot AI — Supabase PostgreSQL Schema with Row-Level Security (RLS)
-- Apply in Supabase SQL Editor when provisioning production persistence.

create table if not exists public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  student_id text unique not null,
  full_name text not null,
  university text,
  degree text,
  target_role_id text not null default 'fullstack',
  weekly_study_hours integer not null default 12,
  open_to_recruiters boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.resume_analyses (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  file_name text not null,
  claimed_technical_skills jsonb not null default '[]'::jsonb,
  claimed_soft_skills jsonb not null default '[]'::jsonb,
  missing_evidence jsonb not null default '[]'::jsonb,
  recommended_assessment_focus jsonb not null default '[]'::jsonb,
  extraction_summary text,
  analyzed_at timestamptz not null default now()
);

create table if not exists public.assessment_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  role_id text not null,
  total_score integer not null,
  max_score integer not null,
  percentage integer not null,
  demonstrated_skills jsonb not null default '{}'::jsonb,
  untested_skills jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now()
);

create table if not exists public.market_research_snapshots (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  role_title text not null,
  provider text not null default 'olostep',
  status text not null,
  source_links jsonb not null default '[]'::jsonb,
  extracted_skills jsonb not null default '[]'::jsonb,
  retrieved_at timestamptz not null default now()
);

create table if not exists public.employer_intelligence_snapshots (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  role_title text not null,
  provider text not null default 'crustdata',
  status text not null,
  companies jsonb not null default '[]'::jsonb,
  retrieved_at timestamptz not null default now()
);

create table if not exists public.skill_gap_reports (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  role_id text not null,
  market_source_label text not null,
  assumptions jsonb not null default '[]'::jsonb,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.project_recommendations (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  target_gap_skill text not null,
  title text not null,
  specification jsonb not null,
  status text not null default 'awaiting_approval',
  updated_at timestamptz not null default now()
);

create table if not exists public.roadmap_milestones (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  adaptation_reason text,
  phases jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Unified Workflow State table synced automatically by server/services/supabaseStore.ts
create table if not exists public.agent_workflows (
  student_id text primary key,
  target_role_id text not null default 'fullstack',
  stage_statuses jsonb not null default '{}'::jsonb,
  state_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;
alter table public.resume_analyses enable row level security;
alter table public.assessment_sessions enable row level security;
alter table public.market_research_snapshots enable row level security;
alter table public.employer_intelligence_snapshots enable row level security;
alter table public.skill_gap_reports enable row level security;
alter table public.project_recommendations enable row level security;
alter table public.roadmap_milestones enable row level security;
alter table public.agent_workflows enable row level security;

create policy "Students access own profile" on public.student_profiles
  for all using (auth.uid() = id);
