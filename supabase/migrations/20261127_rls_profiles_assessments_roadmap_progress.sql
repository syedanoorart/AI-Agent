-- ============================================================================
-- SkillPilot AI — Strict Row Level Security (RLS) Policies
-- Tables: public.profiles, public.assessments, public.roadmap_progress
--
-- Security Model:
--   1. Every row is owned by an authenticated Supabase user via `student_id`
--      referencing `auth.users(id) ON DELETE CASCADE`.
--   2. All privileges are revoked from `PUBLIC` and `anon`; only the
--      `authenticated` role is granted table-level CRUD access.
--   3. Granular SELECT, INSERT, UPDATE, and DELETE policies enforce
--      `(SELECT auth.uid()) = student_id` in both USING and WITH CHECK clauses,
--      preventing cross-student reads, writes, deletes, or ownership spoofing.
--   4. Safe & idempotent: can be re-run without dropping existing student data.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Student Tables (idempotent creation)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  student_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  university TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT '',
  graduation_year TEXT NOT NULL DEFAULT '',
  engineering_branch TEXT NOT NULL DEFAULT 'cse',
  target_role_id TEXT NOT NULL DEFAULT 'fullstack',
  technical_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  career_goals TEXT NOT NULL DEFAULT '',
  current_skill_level TEXT NOT NULL DEFAULT 'Intermediate',
  weekly_study_hours INTEGER NOT NULL DEFAULT 12 CHECK (weekly_study_hours BETWEEN 1 AND 60),
  open_to_recruiters BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL DEFAULT 'fullstack',
  engineering_branch TEXT NOT NULL DEFAULT 'cse',
  difficulty_level TEXT NOT NULL DEFAULT 'Intermediate',
  total_score NUMERIC(5, 2) NOT NULL DEFAULT 0,
  max_score NUMERIC(5, 2) NOT NULL DEFAULT 100,
  percentage NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (percentage BETWEEN 0 AND 100),
  questions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  demonstrated_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  dimension_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  weaknesses JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_adaptation_suggestion TEXT,
  attempt_fingerprint TEXT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, attempt_fingerprint)
);

CREATE TABLE IF NOT EXISTS public.roadmap_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  engineering_branch TEXT NOT NULL DEFAULT 'cse',
  completed_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  phases JSONB NOT NULL DEFAULT '[]'::jsonb,
  adaptation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes to ensure RLS predicates `(SELECT auth.uid()) = student_id` use index scans
CREATE INDEX IF NOT EXISTS idx_assessments_student_completed
  ON public.assessments (student_id, completed_at DESC);

-- ----------------------------------------------------------------------------
-- 2. Timestamp Maintenance Trigger (locked search_path)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.skillpilot_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.skillpilot_set_updated_at();

DROP TRIGGER IF EXISTS trg_roadmap_progress_updated_at ON public.roadmap_progress;
CREATE TRIGGER trg_roadmap_progress_updated_at
  BEFORE UPDATE ON public.roadmap_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.skillpilot_set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Least-Privilege Role Grants (Block Anonymous & Public Access)
-- ----------------------------------------------------------------------------

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.assessments FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.roadmap_progress FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.assessments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.roadmap_progress TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Enable Row Level Security
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_progress ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 5. Granular Per-User RLS Policies: public.profiles
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = student_id)
  WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "profiles_delete_own" ON public.profiles;
CREATE POLICY "profiles_delete_own"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = student_id);

-- ----------------------------------------------------------------------------
-- 6. Granular Per-User RLS Policies: public.assessments
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "assessments_select_own" ON public.assessments;
CREATE POLICY "assessments_select_own"
  ON public.assessments
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "assessments_insert_own" ON public.assessments;
CREATE POLICY "assessments_insert_own"
  ON public.assessments
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "assessments_update_own" ON public.assessments;
CREATE POLICY "assessments_update_own"
  ON public.assessments
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = student_id)
  WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "assessments_delete_own" ON public.assessments;
CREATE POLICY "assessments_delete_own"
  ON public.assessments
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = student_id);

-- ----------------------------------------------------------------------------
-- 7. Granular Per-User RLS Policies: public.roadmap_progress
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "roadmap_progress_select_own" ON public.roadmap_progress;
CREATE POLICY "roadmap_progress_select_own"
  ON public.roadmap_progress
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "roadmap_progress_insert_own" ON public.roadmap_progress;
CREATE POLICY "roadmap_progress_insert_own"
  ON public.roadmap_progress
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "roadmap_progress_update_own" ON public.roadmap_progress;
CREATE POLICY "roadmap_progress_update_own"
  ON public.roadmap_progress
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = student_id)
  WITH CHECK ((SELECT auth.uid()) = student_id);

DROP POLICY IF EXISTS "roadmap_progress_delete_own" ON public.roadmap_progress;
CREATE POLICY "roadmap_progress_delete_own"
  ON public.roadmap_progress
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = student_id);
