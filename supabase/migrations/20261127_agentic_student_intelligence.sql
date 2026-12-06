-- SkillPilot AI — Incremental Migration: Persistent Agentic Student Intelligence
-- Conflict-checked against existing supabase/schema.sql:
--   - Reuses existing tables (student_profiles, resume_analyses, assessment_sessions,
--     market_research_snapshots, employer_intelligence_snapshots, skill_gap_reports,
--     project_recommendations, roadmap_milestones, agent_workflows).
--   - Uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / DROP POLICY IF EXISTS for idempotent execution.
--   - Enforces per-student data isolation via auth.uid() = user_id Row Level Security (RLS) on every table.
--   - Inserts ZERO fake student records or demo assessment results.

-- ============================================================================
-- 1. EXTEND EXISTING TABLES (NON-DESTRUCTIVE)
-- ============================================================================

alter table public.student_profiles
  add column if not exists engineering_branch text not null default 'cse',
  add column if not exists custom_branch_name text,
  add column if not exists custom_skill_categories jsonb not null default '[]'::jsonb,
  add column if not exists technical_interests jsonb not null default '[]'::jsonb,
  add column if not exists career_goals text not null default '',
  add column if not exists current_skill_level text not null default 'Intermediate',
  add column if not exists created_at timestamptz not null default now();

alter table public.resume_analyses
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.assessment_sessions
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists engineering_branch text not null default 'cse',
  add column if not exists difficulty_level text not null default 'Intermediate',
  add column if not exists questions_json jsonb not null default '[]'::jsonb,
  add column if not exists answers_json jsonb not null default '[]'::jsonb,
  add column if not exists dimension_scores jsonb not null default '{}'::jsonb,
  add column if not exists strengths jsonb not null default '[]'::jsonb,
  add column if not exists weaknesses jsonb not null default '[]'::jsonb,
  add column if not exists next_adaptation_suggestion text,
  add column if not exists attempt_fingerprint text;

create unique index if not exists idx_assessment_sessions_dedup
  on public.assessment_sessions (student_id, attempt_fingerprint)
  where attempt_fingerprint is not null;

alter table public.market_research_snapshots
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.employer_intelligence_snapshots
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.skill_gap_reports
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists engineering_branch text not null default 'cse';

alter table public.project_recommendations
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists engineering_branch text not null default 'cse',
  add column if not exists problem_statement text,
  add column if not exists components_tools_software jsonb not null default '[]'::jsonb,
  add column if not exists expected_outcome text,
  add column if not exists milestones_json jsonb not null default '[]'::jsonb,
  add column if not exists evaluation_criteria jsonb not null default '[]'::jsonb,
  add column if not exists project_fingerprint text;

create unique index if not exists idx_project_recommendations_dedup
  on public.project_recommendations (student_id, project_fingerprint)
  where project_fingerprint is not null;

alter table public.roadmap_milestones
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists engineering_branch text not null default 'cse',
  add column if not exists completed_task_ids jsonb not null default '[]'::jsonb;

alter table public.agent_workflows
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists engineering_branch text not null default 'cse';

-- ============================================================================
-- 2. NEW NORMALIZED TABLES FOR AGENTIC MEMORY, SKILLS, SUBMISSIONS & PROGRESS
-- ============================================================================

-- 2a. Four-Tier Epistemic Student Skill Profile
-- Distinguishes: verified | demonstrated | self_reported | developing
create table if not exists public.student_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  student_id text not null,
  skill_name text not null,
  category text not null default 'Core Engineering',
  engineering_branch text not null default 'cse',
  status text not null check (status in ('verified', 'demonstrated', 'self_reported', 'developing')),
  claimed_score integer not null default 0 check (claimed_score between 0 and 100),
  demonstrated_score integer not null default 0 check (demonstrated_score between 0 and 100),
  verified_score integer not null default 0 check (verified_score between 0 and 100),
  evidence_source text not null default '',
  last_evaluated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_student_skills_student_skill unique (student_id, skill_name)
);

-- 2b. Practical Project Submissions & AI Evaluations
create table if not exists public.project_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  student_id text not null,
  project_title text not null,
  engineering_branch text not null default 'cse',
  submission_summary text not null,
  artifact_url text,
  completed_milestones jsonb not null default '[]'::jsonb,
  overall_score integer not null check (overall_score between 0 and 100),
  rubric_scores jsonb not null default '[]'::jsonb,
  verified_skills_earned jsonb not null default '[]'::jsonb,
  strengths jsonb not null default '[]'::jsonb,
  improvement_areas jsonb not null default '[]'::jsonb,
  evaluator_feedback text not null,
  submission_fingerprint text,
  evaluated_at timestamptz not null default now()
);

create unique index if not exists idx_project_submissions_dedup
  on public.project_submissions (student_id, submission_fingerprint)
  where submission_fingerprint is not null;

-- 2c. Agent-Created Personalised Learning Tasks
create table if not exists public.learning_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  student_id text not null,
  task_key text not null,
  title text not null,
  description text not null default '',
  skill_focus text not null,
  engineering_branch text not null default 'cse',
  priority text not null default 'High' check (priority in ('Critical', 'High', 'Moderate')),
  estimated_hours text not null default '2-4 hrs',
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  created_by_agent boolean not null default true,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint uq_learning_tasks_student_key unique (student_id, task_key)
);

-- 2d. Previous AI Recommendations & Outcomes (Agent Memory Continuity)
create table if not exists public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  student_id text not null,
  recommendation_type text not null,
  title text not null,
  rationale text not null,
  target_skills jsonb not null default '[]'::jsonb,
  outcome text not null default 'pending' check (outcome in ('pending', 'approved', 'declined', 'completed')),
  outcome_notes text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

-- 2e. Longitudinal Autonomous Progress Monitoring Snapshots
create table if not exists public.progress_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  student_id text not null,
  trigger_event text not null,
  previous_assessment_score integer,
  current_assessment_score integer,
  score_delta integer,
  verified_skills_count integer not null default 0,
  demonstrated_skills_count integer not null default 0,
  self_reported_skills_count integer not null default 0,
  developing_skills_count integer not null default 0,
  completed_projects_count integer not null default 0,
  weak_area_improvements jsonb not null default '[]'::jsonb,
  remaining_gaps jsonb not null default '[]'::jsonb,
  recorded_at timestamptz not null default now()
);

-- 2f. Isolated Student Activity History
create table if not exists public.student_activity_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  student_id text not null,
  stage text not null,
  label text not null,
  detail text not null,
  status text not null,
  tool_name text,
  created_at timestamptz not null default now()
);

-- Helpful query indexes
create index if not exists idx_student_skills_student on public.student_skills (student_id);
create index if not exists idx_assessment_sessions_student on public.assessment_sessions (student_id, completed_at desc);
create index if not exists idx_project_submissions_student on public.project_submissions (student_id, evaluated_at desc);
create index if not exists idx_learning_tasks_student on public.learning_tasks (student_id, status);
create index if not exists idx_ai_recommendations_student on public.ai_recommendations (student_id, created_at desc);
create index if not exists idx_progress_snapshots_student on public.progress_snapshots (student_id, recorded_at desc);
create index if not exists idx_student_activity_student on public.student_activity_history (student_id, created_at desc);

-- ============================================================================
-- 3. STRICT ROW LEVEL SECURITY (RLS) ON ALL STUDENT TABLES
-- ============================================================================

alter table public.student_profiles enable row level security;
alter table public.resume_analyses enable row level security;
alter table public.assessment_sessions enable row level security;
alter table public.market_research_snapshots enable row level security;
alter table public.employer_intelligence_snapshots enable row level security;
alter table public.skill_gap_reports enable row level security;
alter table public.project_recommendations enable row level security;
alter table public.roadmap_milestones enable row level security;
alter table public.agent_workflows enable row level security;
alter table public.student_skills enable row level security;
alter table public.project_submissions enable row level security;
alter table public.learning_tasks enable row level security;
alter table public.ai_recommendations enable row level security;
alter table public.progress_snapshots enable row level security;
alter table public.student_activity_history enable row level security;

-- Helper pattern: authenticated users can ONLY read/write rows where auth.uid() matches their own user_id (or id on student_profiles)
drop policy if exists "Students access own profile" on public.student_profiles;
create policy "Students access own profile" on public.student_profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Students access own resume analyses" on public.resume_analyses;
create policy "Students access own resume analyses" on public.resume_analyses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own assessments" on public.assessment_sessions;
create policy "Students access own assessments" on public.assessment_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own market snapshots" on public.market_research_snapshots;
create policy "Students access own market snapshots" on public.market_research_snapshots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own employer snapshots" on public.employer_intelligence_snapshots;
create policy "Students access own employer snapshots" on public.employer_intelligence_snapshots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own skill gap reports" on public.skill_gap_reports;
create policy "Students access own skill gap reports" on public.skill_gap_reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own project recommendations" on public.project_recommendations;
create policy "Students access own project recommendations" on public.project_recommendations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own roadmap milestones" on public.roadmap_milestones;
create policy "Students access own roadmap milestones" on public.roadmap_milestones
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own agent workflows" on public.agent_workflows;
create policy "Students access own agent workflows" on public.agent_workflows
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own skills" on public.student_skills;
create policy "Students access own skills" on public.student_skills
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own project submissions" on public.project_submissions;
create policy "Students access own project submissions" on public.project_submissions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own learning tasks" on public.learning_tasks;
create policy "Students access own learning tasks" on public.learning_tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own ai recommendations" on public.ai_recommendations;
create policy "Students access own ai recommendations" on public.ai_recommendations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own progress snapshots" on public.progress_snapshots;
create policy "Students access own progress snapshots" on public.progress_snapshots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students access own activity history" on public.student_activity_history;
create policy "Students access own activity history" on public.student_activity_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
