-- ============================================================================
-- SkillPilot AI - Complete Agentic Engineering Integration Migration
-- Preserves all existing tables and data. Idempotent & additive only.
-- Adds:
--   1. `semester` column on `student_profiles`
--   2. `circuit_submissions` table for Hardware & Simulation Workspace
--   3. `career_readiness_reports` table for Step 6 Career Readiness reports
--   4. Strict Row Level Security (RLS) so students only access their own records
-- ============================================================================

-- 1. Add semester field to student_profiles
ALTER TABLE IF EXISTS public.student_profiles
  ADD COLUMN IF NOT EXISTS semester TEXT DEFAULT '';

-- 2. Hardware & Circuit Workspace Submissions + Gemini Technical Evaluations
CREATE TABLE IF NOT EXISTS public.circuit_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT 'ece',
  exercise_title TEXT NOT NULL,
  circuit_category TEXT NOT NULL DEFAULT 'Circuit Analysis',
  selected_components JSONB NOT NULL DEFAULT '[]'::jsonb,
  netlist_or_design TEXT NOT NULL,
  simulation_results_text TEXT DEFAULT '',
  simulation_engine_used TEXT DEFAULT 'none_connected',
  overall_score INTEGER NOT NULL DEFAULT 0,
  passed_bar BOOLEAN NOT NULL DEFAULT FALSE,
  detected_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  rubric_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_skills_earned JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluator_feedback TEXT NOT NULL DEFAULT '',
  submission_fingerprint TEXT NOT NULL,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, submission_fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_circuit_submissions_student
  ON public.circuit_submissions (student_id, evaluated_at DESC);

-- 3. Step 6: Evidence-Based Career Readiness Reports
CREATE TABLE IF NOT EXISTS public.career_readiness_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT 'cse',
  semester TEXT DEFAULT '',
  overall_readiness_score INTEGER NOT NULL DEFAULT 0,
  readiness_band TEXT NOT NULL DEFAULT 'Developing',
  executive_summary TEXT NOT NULL DEFAULT '',
  target_role_matches JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_competencies JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_internships JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_projects JSONB NOT NULL DEFAULT '[]'::jsonb,
  reassessment_plan TEXT DEFAULT '',
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_readiness_student
  ON public.career_readiness_reports (student_id, generated_at DESC);

-- 4. Enable Row Level Security (RLS) on new tables
ALTER TABLE public.circuit_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_readiness_reports ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'circuit_submissions' AND policyname = 'circuit_submissions_own'
  ) THEN
    CREATE POLICY circuit_submissions_own ON public.circuit_submissions
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'career_readiness_reports' AND policyname = 'career_readiness_reports_own'
  ) THEN
    CREATE POLICY career_readiness_reports_own ON public.career_readiness_reports
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
