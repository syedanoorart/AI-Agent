-- SkillPilot AI — Additive Migration: Core Engineering Practical Labs & Learning Resource Discovery
-- Safe & idempotent: preserves all existing tables and data.
-- Strictly enforces per-student Row Level Security (RLS) via auth.uid() = user_id.

CREATE TABLE IF NOT EXISTS public.core_engineering_lab_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT 'mech',
  exercise_title TEXT NOT NULL,
  lab_category TEXT NOT NULL DEFAULT 'Structural & Mechanical Design',
  selected_materials_standards JSONB NOT NULL DEFAULT '[]'::jsonb,
  design_solution TEXT NOT NULL,
  calculations_or_measurements TEXT NOT NULL DEFAULT '',
  overall_score INTEGER NOT NULL DEFAULT 0,
  passed_bar BOOLEAN NOT NULL DEFAULT FALSE,
  detected_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  rubric_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_skills_earned JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluator_feedback TEXT NOT NULL DEFAULT '',
  submission_fingerprint TEXT NOT NULL,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, submission_fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_core_lab_student
  ON public.core_engineering_lab_submissions (student_id, evaluated_at DESC);

ALTER TABLE public.core_engineering_lab_submissions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'core_engineering_lab_submissions'
      AND policyname = 'Students manage own core lab submissions'
  ) THEN
    CREATE POLICY "Students manage own core lab submissions"
      ON public.core_engineering_lab_submissions
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.saved_learning_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  resource_key TEXT NOT NULL,
  title TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT '',
  resource_type TEXT NOT NULL DEFAULT 'Engineering Reference',
  url TEXT NOT NULL,
  target_skill TEXT NOT NULL DEFAULT '',
  engineering_branch TEXT NOT NULL DEFAULT 'cse',
  difficulty TEXT NOT NULL DEFAULT 'Intermediate',
  why_recommended TEXT NOT NULL DEFAULT '',
  source_mode TEXT NOT NULL DEFAULT 'curated_gemini',
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, resource_key)
);

CREATE INDEX IF NOT EXISTS idx_saved_resources_student
  ON public.saved_learning_resources (student_id, saved_at DESC);

ALTER TABLE public.saved_learning_resources ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'saved_learning_resources'
      AND policyname = 'Students manage own saved learning resources'
  ) THEN
    CREATE POLICY "Students manage own saved learning resources"
      ON public.saved_learning_resources
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
