-- ============================================================================
-- SkillPilot AI-3 — Universal Degree-Wise Practical LABS Module Migration
--
-- Creates all 10 normalized relational tables with UUID primary keys,
-- foreign keys, indexes, constraints, and strict Row Level Security (RLS):
--   1. public.degrees
--   2. public.specializations
--   3. public.subjects
--   4. public.labs
--   5. public.lab_steps
--   6. public.lab_enrollments
--   7. public.lab_submissions
--   8. public.lab_progress
--   9. public.lab_assessments
--  10. public.lab_assessment_results
--
-- Safety Guarantees:
--   - Completely additive & idempotent (IF NOT EXISTS). Never modifies or drops
--     existing SkillPilot tables or student data.
--   - Strict auth.uid() ownership enforcement for all student lab records.
--   - Students can ONLY read published labs; publishing/deleting requires
--     verified administrator role (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin').
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper function to check verified administrator role from Supabase JWT app_metadata
CREATE OR REPLACE FUNCTION public.is_skillpilot_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() ->> 'role') = 'service_role',
    FALSE
  );
$$;

-- ============================================================================
-- A. DEGREES (Dynamic degree catalog across all academic categories)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.degrees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_degrees_category_active
  ON public.degrees (category, is_active);

-- ============================================================================
-- B. SPECIALIZATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.specializations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  degree_id UUID NOT NULL REFERENCES public.degrees(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_specializations_degree
  ON public.specializations (degree_id);

-- ============================================================================
-- C. SUBJECTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  specialization_id UUID NOT NULL REFERENCES public.specializations(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  semester TEXT NOT NULL DEFAULT 'Semester 1',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subjects_specialization
  ON public.subjects (specialization_id);

-- ============================================================================
-- D. LABS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.labs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  degree_id UUID NOT NULL REFERENCES public.degrees(id) ON DELETE RESTRICT,
  specialization_id UUID NOT NULL REFERENCES public.specializations(id) ON DELETE RESTRICT,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  lab_type TEXT NOT NULL CHECK (
    lab_type IN (
      'virtual_experiment',
      'interactive_simulation',
      'coding_lab',
      'business_case_study',
      'financial_accounting',
      'scientific_experiment',
      'design_studio',
      'research_lab',
      'healthcare_case_simulation',
      'legal_research',
      'agricultural_practical',
      'project_based_lab'
    )
  ),
  learning_objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
  instructions JSONB NOT NULL DEFAULT '[]'::jsonb,
  practical_task TEXT NOT NULL DEFAULT '',
  expected_outcome TEXT NOT NULL DEFAULT '',
  tools_required JSONB NOT NULL DEFAULT '[]'::jsonb,
  hints JSONB NOT NULL DEFAULT '[]'::jsonb,
  interactive_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  assessment_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  estimated_duration TEXT NOT NULL DEFAULT '45 mins',
  generated_by_ai BOOLEAN NOT NULL DEFAULT FALSE,
  publication_status TEXT NOT NULL DEFAULT 'published'
    CHECK (publication_status IN ('draft', 'pending_review', 'published', 'archived')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_labs_discovery
  ON public.labs (publication_status, degree_id, specialization_id, subject_id, difficulty, lab_type);

CREATE INDEX IF NOT EXISTS idx_labs_created_at
  ON public.labs (created_at DESC);

-- ============================================================================
-- E. LAB_STEPS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL CHECK (step_number >= 1),
  title TEXT NOT NULL,
  instructions TEXT NOT NULL,
  expected_outcome TEXT NOT NULL DEFAULT '',
  hint TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lab_id, step_number)
);

CREATE INDEX IF NOT EXISTS idx_lab_steps_lab
  ON public.lab_steps (lab_id, step_number ASC);

-- ============================================================================
-- F. LAB_ENROLLMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('not_started', 'in_progress', 'submitted', 'completed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE (student_id, lab_id)
);

CREATE INDEX IF NOT EXISTS idx_lab_enrollments_user
  ON public.lab_enrollments (user_id, status, last_accessed_at DESC);

CREATE INDEX IF NOT EXISTS idx_lab_enrollments_student
  ON public.lab_enrollments (student_id, last_accessed_at DESC);

-- ============================================================================
-- G. LAB_SUBMISSIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  submission_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  submission_fingerprint TEXT NOT NULL,
  score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  feedback TEXT NOT NULL DEFAULT '',
  rubric_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, lab_id, submission_fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_lab_submissions_user
  ON public.lab_submissions (user_id, lab_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_lab_submissions_student
  ON public.lab_submissions (student_id, lab_id, submitted_at DESC);

-- ============================================================================
-- H. LAB_PROGRESS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  completed_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_percentage INTEGER NOT NULL DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  workspace_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, lab_id)
);

CREATE INDEX IF NOT EXISTS idx_lab_progress_user
  ON public.lab_progress (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_lab_progress_student
  ON public.lab_progress (student_id, updated_at DESC);

-- ============================================================================
-- I. LAB_ASSESSMENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_id UUID UNIQUE NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluation_rubric JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_marks INTEGER NOT NULL DEFAULT 100 CHECK (total_marks > 0),
  passing_score INTEGER NOT NULL DEFAULT 60 CHECK (passing_score >= 1 AND passing_score <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- J. LAB_ASSESSMENT_RESULTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.lab_assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  lab_id UUID NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  objective_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  subjective_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  score NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  total_marks INTEGER NOT NULL DEFAULT 100,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  feedback TEXT NOT NULL DEFAULT '',
  question_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  areas_for_improvement JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lab_assessment_results_user
  ON public.lab_assessment_results (user_id, lab_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS idx_lab_assessment_results_student
  ON public.lab_assessment_results (student_id, lab_id, completed_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.degrees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.specializations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.labs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_assessment_results ENABLE ROW LEVEL SECURITY;

-- 1. Catalog tables: public/authenticated read; admin-only write
DROP POLICY IF EXISTS "Read active degrees" ON public.degrees;
CREATE POLICY "Read active degrees" ON public.degrees
  FOR SELECT USING (is_active = TRUE OR public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Admins manage degrees" ON public.degrees;
CREATE POLICY "Admins manage degrees" ON public.degrees
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Read specializations" ON public.specializations;
CREATE POLICY "Read specializations" ON public.specializations
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins manage specializations" ON public.specializations;
CREATE POLICY "Admins manage specializations" ON public.specializations
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Read subjects" ON public.subjects;
CREATE POLICY "Read subjects" ON public.subjects
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins manage subjects" ON public.subjects;
CREATE POLICY "Admins manage subjects" ON public.subjects
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

-- 2. Labs, Steps & Assessments: students read published only; admins manage all
DROP POLICY IF EXISTS "Students read published labs" ON public.labs;
CREATE POLICY "Students read published labs" ON public.labs
  FOR SELECT USING (publication_status = 'published' OR public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Admins manage labs" ON public.labs;
CREATE POLICY "Admins manage labs" ON public.labs
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students read steps of published labs" ON public.lab_steps;
CREATE POLICY "Students read steps of published labs" ON public.lab_steps
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.labs l
      WHERE l.id = lab_steps.lab_id
        AND (l.publication_status = 'published' OR public.is_skillpilot_admin())
    )
  );

DROP POLICY IF EXISTS "Admins manage lab steps" ON public.lab_steps;
CREATE POLICY "Admins manage lab steps" ON public.lab_steps
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students read assessments of published labs" ON public.lab_assessments;
CREATE POLICY "Students read assessments of published labs" ON public.lab_assessments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.labs l
      WHERE l.id = lab_assessments.lab_id
        AND (l.publication_status = 'published' OR public.is_skillpilot_admin())
    )
  );

DROP POLICY IF EXISTS "Admins manage lab assessments" ON public.lab_assessments;
CREATE POLICY "Admins manage lab assessments" ON public.lab_assessments
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

-- 3. Student Enrollments & Progress: strict auth.uid() = user_id read/insert/update
DROP POLICY IF EXISTS "Students read own lab enrollments" ON public.lab_enrollments;
CREATE POLICY "Students read own lab enrollments" ON public.lab_enrollments
  FOR SELECT USING (auth.uid() = user_id OR public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students create own lab enrollments" ON public.lab_enrollments;
CREATE POLICY "Students create own lab enrollments" ON public.lab_enrollments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students update own lab enrollments" ON public.lab_enrollments;
CREATE POLICY "Students update own lab enrollments" ON public.lab_enrollments
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students read own lab progress" ON public.lab_progress;
CREATE POLICY "Students read own lab progress" ON public.lab_progress
  FOR SELECT USING (auth.uid() = user_id OR public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students create own lab progress" ON public.lab_progress;
CREATE POLICY "Students create own lab progress" ON public.lab_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students update own lab progress" ON public.lab_progress;
CREATE POLICY "Students update own lab progress" ON public.lab_progress
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Student Submissions & Assessment Results: strict auth.uid() = user_id read/insert only (no student tampering/deletion)
DROP POLICY IF EXISTS "Students read own lab submissions" ON public.lab_submissions;
CREATE POLICY "Students read own lab submissions" ON public.lab_submissions
  FOR SELECT USING (auth.uid() = user_id OR public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students create own lab submissions" ON public.lab_submissions;
CREATE POLICY "Students create own lab submissions" ON public.lab_submissions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins manage lab submissions" ON public.lab_submissions;
CREATE POLICY "Admins manage lab submissions" ON public.lab_submissions
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students read own lab assessment results" ON public.lab_assessment_results;
CREATE POLICY "Students read own lab assessment results" ON public.lab_assessment_results
  FOR SELECT USING (auth.uid() = user_id OR public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students create own lab assessment results" ON public.lab_assessment_results;
CREATE POLICY "Students create own lab assessment results" ON public.lab_assessment_results
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins manage lab assessment results" ON public.lab_assessment_results;
CREATE POLICY "Admins manage lab assessment results" ON public.lab_assessment_results
  FOR ALL USING (public.is_skillpilot_admin())
  WITH CHECK (public.is_skillpilot_admin());

-- 5. Explicit PostgreSQL Schema & Table Privileges (prevents "permission denied for table degrees")
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON public.degrees, public.specializations, public.subjects, public.labs, public.lab_steps, public.lab_assessments TO anon, authenticated;
GRANT ALL ON public.degrees, public.specializations, public.subjects, public.labs, public.lab_steps, public.lab_assessments TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.lab_enrollments, public.lab_progress, public.lab_submissions, public.lab_assessment_results TO authenticated;
GRANT ALL ON public.lab_enrollments, public.lab_progress, public.lab_submissions, public.lab_assessment_results TO service_role;

NOTIFY pgrst, 'reload schema';

