-- SkillPilot AI — Additive Migration: Complete RLS Profile & Roadmap Persistence
-- Safe & idempotent: preserves all existing tables and data.
-- Ensures full cross-session persistence for student profiles, assessment histories,
-- and roadmap progress under strict PostgreSQL Row Level Security (auth.uid()).

ALTER TABLE IF EXISTS public.student_profiles
  ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS graduation_year TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS semester TEXT DEFAULT '';

ALTER TABLE IF EXISTS public.roadmap_milestones
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT 'cse',
  ADD COLUMN IF NOT EXISTS completed_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS adaptation_reason TEXT,
  ADD COLUMN IF NOT EXISTS phases JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Ensure unique student_id on roadmap_milestones for atomic upserts
CREATE UNIQUE INDEX IF NOT EXISTS idx_roadmap_milestones_student_unique
  ON public.roadmap_milestones (student_id);

-- Ensure RLS is enabled on core persistence tables
ALTER TABLE IF EXISTS public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.assessment_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.roadmap_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.agent_workflows ENABLE ROW LEVEL SECURITY;

-- Re-verify strict per-student ownership policies
DROP POLICY IF EXISTS "Students access own profile" ON public.student_profiles;
CREATE POLICY "Students access own profile" ON public.student_profiles
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Students access own assessments" ON public.assessment_sessions;
CREATE POLICY "Students access own assessments" ON public.assessment_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students access own roadmap milestones" ON public.roadmap_milestones;
CREATE POLICY "Students access own roadmap milestones" ON public.roadmap_milestones
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students access own agent workflows" ON public.agent_workflows;
CREATE POLICY "Students access own agent workflows" ON public.agent_workflows
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
