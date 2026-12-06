-- ============================================================================
-- SkillPilot AI — Complete Consolidated Supabase PostgreSQL Setup Script
-- ============================================================================
-- Copy and paste this entire script into your Supabase SQL Editor and click Run.
--
-- What this single script sets up (100% idempotent & non-destructive):
--   1. Extensions & helper functions (pgcrypto, updated_at trigger, column sync, admin check)
--   2. Permanent Student Profiles & Core Agentic Tables (student_profiles, agent_workflows,
--      student_skills, resume_analyses, assessment_sessions, market_research_snapshots,
--      employer_intelligence_snapshots, skill_gap_reports, project_recommendations,
--      project_submissions, roadmap_milestones, learning_tasks, ai_recommendations,
--      progress_snapshots, student_activity_history)
--   3. Hardware, Core Engineering & Career Readiness Tables (circuit_submissions,
--      core_engineering_lab_submissions, career_readiness_reports, saved_learning_resources)
--   4. Strict RLS Compatibility Tables (profiles, assessments, roadmap_progress)
--   5. Universal Degree-Wise Practical Labs Module (10 normalized tables)
--   6. Strict Row Level Security (RLS) policies + least-privilege PostgreSQL grants
--   7. Automatic PostgREST schema cache reload (`NOTIFY pgrst, 'reload schema'`)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. SHARED HELPER FUNCTIONS
-- ============================================================================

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
-- 2. STUDENT PROFILES & UNIFIED WORKFLOW STATE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.student_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  specialisation TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT '',
  college TEXT NOT NULL DEFAULT '',
  university TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  academic_category TEXT NOT NULL DEFAULT '',
  discipline TEXT NOT NULL DEFAULT '',
  graduation_year TEXT NOT NULL DEFAULT '',
  graduation_status TEXT NOT NULL DEFAULT 'Studying',
  target_career_role TEXT NOT NULL DEFAULT '',
  target_role_id TEXT NOT NULL DEFAULT '',
  engineering_branch TEXT NOT NULL DEFAULT '',
  custom_branch_name TEXT,
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  existing_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_skill_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  technical_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_level_preference TEXT NOT NULL DEFAULT 'Beginner',
  current_skill_level TEXT NOT NULL DEFAULT 'Beginner',
  career_aspirations JSONB NOT NULL DEFAULT '{}'::jsonb,
  career_goals TEXT NOT NULL DEFAULT '',
  profile_image_url TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  gpa TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  github_url TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  portfolio_url TEXT NOT NULL DEFAULT '',
  weekly_study_hours INTEGER NOT NULL DEFAULT 12,
  open_to_recruiters BOOLEAN NOT NULL DEFAULT TRUE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Non-destructive column upgrades for pre-existing installations
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS student_id TEXT;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS degree TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS specialization TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS specialisation TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS semester TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS college TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS university TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS academic_category TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS discipline TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS graduation_year TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS graduation_status TEXT NOT NULL DEFAULT 'Studying';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS target_career_role TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS target_role_id TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS custom_branch_name TEXT;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS skills JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS existing_skills JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS interests JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS learning_interests JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS custom_skill_categories JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS technical_interests JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS learning_level_preference TEXT NOT NULL DEFAULT 'Beginner';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS current_skill_level TEXT NOT NULL DEFAULT 'Beginner';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS career_aspirations JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS career_goals TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS profile_image_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS gpa TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS github_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS linkedin_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS portfolio_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS weekly_study_hours INTEGER NOT NULL DEFAULT 12;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS open_to_recruiters BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_profiles_student_id_unique
  ON public.student_profiles (student_id)
  WHERE student_id IS NOT NULL;

-- Sync alias columns automatically on every insert/update
CREATE OR REPLACE FUNCTION public.sync_student_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := NOW();
  IF NEW.student_id IS NULL OR btrim(NEW.student_id) = '' THEN
    NEW.student_id := NEW.id::text;
  END IF;

  IF COALESCE(btrim(NEW.specialization), '') = '' AND COALESCE(btrim(NEW.specialisation), '') <> '' THEN
    NEW.specialization := NEW.specialisation;
  ELSIF COALESCE(btrim(NEW.specialisation), '') = '' AND COALESCE(btrim(NEW.specialization), '') <> '' THEN
    NEW.specialisation := NEW.specialization;
  END IF;

  IF COALESCE(btrim(NEW.college), '') = '' AND COALESCE(btrim(NEW.university), '') <> '' THEN
    NEW.college := NEW.university;
  ELSIF COALESCE(btrim(NEW.university), '') = '' AND COALESCE(btrim(NEW.college), '') <> '' THEN
    NEW.university := NEW.college;
  END IF;

  IF (NEW.skills IS NULL OR NEW.skills = '[]'::jsonb) AND NEW.existing_skills IS NOT NULL AND NEW.existing_skills <> '[]'::jsonb THEN
    NEW.skills := NEW.existing_skills;
  ELSIF (NEW.existing_skills IS NULL OR NEW.existing_skills = '[]'::jsonb) AND NEW.skills IS NOT NULL AND NEW.skills <> '[]'::jsonb THEN
    NEW.existing_skills := NEW.skills;
  END IF;

  IF (NEW.interests IS NULL OR NEW.interests = '[]'::jsonb) AND NEW.learning_interests IS NOT NULL AND NEW.learning_interests <> '[]'::jsonb THEN
    NEW.interests := NEW.learning_interests;
  ELSIF (NEW.learning_interests IS NULL OR NEW.learning_interests = '[]'::jsonb) AND NEW.interests IS NOT NULL AND NEW.interests <> '[]'::jsonb THEN
    NEW.learning_interests := NEW.interests;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.onboarding_completed = TRUE THEN
    NEW.onboarding_completed := TRUE;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_student_profile_columns ON public.student_profiles;
CREATE TRIGGER trg_sync_student_profile_columns
  BEFORE INSERT OR UPDATE ON public.student_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_student_profile_columns();

CREATE TABLE IF NOT EXISTS public.agent_workflows (
  student_id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  target_role_id TEXT NOT NULL DEFAULT '',
  engineering_branch TEXT NOT NULL DEFAULT '',
  stage_statuses JSONB NOT NULL DEFAULT '{}'::jsonb,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS target_role_id TEXT NOT NULL DEFAULT '';
ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT '';
ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS stage_statuses JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS state_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- ============================================================================
-- 3. CORE AGENTIC INTELLIGENCE TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.resume_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  claimed_technical_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_soft_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_assessment_focus JSONB NOT NULL DEFAULT '[]'::jsonb,
  extraction_summary TEXT,
  analyzed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.resume_analyses ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.assessment_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
  difficulty_level TEXT NOT NULL DEFAULT 'Intermediate',
  total_score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  percentage INTEGER NOT NULL,
  demonstrated_skills JSONB NOT NULL DEFAULT '{}'::jsonb,
  untested_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  questions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  dimension_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  weaknesses JSONB NOT NULL DEFAULT '[]'::jsonb,
  next_adaptation_suggestion TEXT,
  attempt_fingerprint TEXT,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT '';
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS difficulty_level TEXT NOT NULL DEFAULT 'Intermediate';
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS questions_json JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS answers_json JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS dimension_scores JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS strengths JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS weaknesses JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS next_adaptation_suggestion TEXT;
ALTER TABLE public.assessment_sessions ADD COLUMN IF NOT EXISTS attempt_fingerprint TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_assessment_sessions_dedup
  ON public.assessment_sessions (student_id, attempt_fingerprint)
  WHERE attempt_fingerprint IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_assessment_sessions_student
  ON public.assessment_sessions (student_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS public.market_research_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  role_title TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'olostep',
  status TEXT NOT NULL,
  source_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  extracted_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.market_research_snapshots ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.employer_intelligence_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  role_title TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'olostep',
  status TEXT NOT NULL,
  companies JSONB NOT NULL DEFAULT '[]'::jsonb,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.employer_intelligence_snapshots ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.skill_gap_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
  market_source_label TEXT NOT NULL,
  assumptions JSONB NOT NULL DEFAULT '[]'::jsonb,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.skill_gap_reports ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.skill_gap_reports ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.project_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  target_gap_skill TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  specification JSONB NOT NULL DEFAULT '{}'::jsonb,
  problem_statement TEXT,
  components_tools_software JSONB NOT NULL DEFAULT '[]'::jsonb,
  expected_outcome TEXT,
  milestones_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluation_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  project_fingerprint TEXT,
  status TEXT NOT NULL DEFAULT 'awaiting_approval',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT '';
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS problem_statement TEXT;
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS components_tools_software JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS expected_outcome TEXT;
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS milestones_json JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS evaluation_criteria JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.project_recommendations ADD COLUMN IF NOT EXISTS project_fingerprint TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_project_recommendations_dedup
  ON public.project_recommendations (student_id, project_fingerprint)
  WHERE project_fingerprint IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.roadmap_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
  adaptation_reason TEXT,
  completed_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  phases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.roadmap_milestones ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.roadmap_milestones ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT '';
ALTER TABLE public.roadmap_milestones ADD COLUMN IF NOT EXISTS completed_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.roadmap_milestones ADD COLUMN IF NOT EXISTS adaptation_reason TEXT;
ALTER TABLE public.roadmap_milestones ADD COLUMN IF NOT EXISTS phases JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.roadmap_milestones ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_roadmap_milestones_student_unique
  ON public.roadmap_milestones (student_id);

CREATE TABLE IF NOT EXISTS public.student_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Core Skills',
  engineering_branch TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('verified', 'demonstrated', 'self_reported', 'developing')),
  claimed_score INTEGER NOT NULL DEFAULT 0 CHECK (claimed_score BETWEEN 0 AND 100),
  demonstrated_score INTEGER NOT NULL DEFAULT 0 CHECK (demonstrated_score BETWEEN 0 AND 100),
  verified_score INTEGER NOT NULL DEFAULT 0 CHECK (verified_score BETWEEN 0 AND 100),
  evidence_source TEXT NOT NULL DEFAULT '',
  last_evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_skills_student_skill UNIQUE (student_id, skill_name)
);
CREATE INDEX IF NOT EXISTS idx_student_skills_student ON public.student_skills (student_id);

CREATE TABLE IF NOT EXISTS public.project_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  project_title TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
  submission_summary TEXT NOT NULL,
  artifact_url TEXT,
  completed_milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
  overall_score INTEGER NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  rubric_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_skills_earned JSONB NOT NULL DEFAULT '[]'::jsonb,
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  improvement_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluator_feedback TEXT NOT NULL,
  submission_fingerprint TEXT,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_project_submissions_dedup
  ON public.project_submissions (student_id, submission_fingerprint)
  WHERE submission_fingerprint IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_project_submissions_student
  ON public.project_submissions (student_id, evaluated_at DESC);

CREATE TABLE IF NOT EXISTS public.learning_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  task_key TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  skill_focus TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'High' CHECK (priority IN ('Critical', 'High', 'Moderate')),
  estimated_hours TEXT NOT NULL DEFAULT '2-4 hrs',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  created_by_agent BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT uq_learning_tasks_student_key UNIQUE (student_id, task_key)
);
CREATE INDEX IF NOT EXISTS idx_learning_tasks_student ON public.learning_tasks (student_id, status);

CREATE TABLE IF NOT EXISTS public.ai_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  recommendation_type TEXT NOT NULL,
  title TEXT NOT NULL,
  rationale TEXT NOT NULL,
  target_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  outcome TEXT NOT NULL DEFAULT 'pending' CHECK (outcome IN ('pending', 'approved', 'declined', 'completed')),
  outcome_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_ai_recommendations_student
  ON public.ai_recommendations (student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.progress_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  trigger_event TEXT NOT NULL,
  previous_assessment_score INTEGER,
  current_assessment_score INTEGER,
  score_delta INTEGER,
  verified_skills_count INTEGER NOT NULL DEFAULT 0,
  demonstrated_skills_count INTEGER NOT NULL DEFAULT 0,
  self_reported_skills_count INTEGER NOT NULL DEFAULT 0,
  developing_skills_count INTEGER NOT NULL DEFAULT 0,
  completed_projects_count INTEGER NOT NULL DEFAULT 0,
  weak_area_improvements JSONB NOT NULL DEFAULT '[]'::jsonb,
  remaining_gaps JSONB NOT NULL DEFAULT '[]'::jsonb,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_progress_snapshots_student
  ON public.progress_snapshots (student_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS public.student_activity_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  label TEXT NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL,
  tool_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_student_activity_student
  ON public.student_activity_history (student_id, created_at DESC);

-- ============================================================================
-- 4. HARDWARE LABS, CORE LABS, RESOURCES & CAREER READINESS
-- ============================================================================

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

CREATE TABLE IF NOT EXISTS public.core_engineering_lab_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
  exercise_title TEXT NOT NULL,
  lab_category TEXT NOT NULL DEFAULT 'Applied Engineering',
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

CREATE TABLE IF NOT EXISTS public.career_readiness_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  engineering_branch TEXT NOT NULL DEFAULT '',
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

CREATE TABLE IF NOT EXISTS public.saved_learning_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  resource_key TEXT NOT NULL,
  title TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT '',
  resource_type TEXT NOT NULL DEFAULT 'Reference',
  url TEXT NOT NULL,
  target_skill TEXT NOT NULL DEFAULT '',
  engineering_branch TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT 'Intermediate',
  why_recommended TEXT NOT NULL DEFAULT '',
  source_mode TEXT NOT NULL DEFAULT 'curated_gemini',
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, resource_key)
);
CREATE INDEX IF NOT EXISTS idx_saved_resources_student
  ON public.saved_learning_resources (student_id, saved_at DESC);

-- ============================================================================
-- 5. STRICT RLS COMPATIBILITY TABLES (profiles, assessments, roadmap_progress)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  student_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  university TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT '',
  semester TEXT NOT NULL DEFAULT '',
  graduation_year TEXT NOT NULL DEFAULT '',
  academic_category TEXT NOT NULL DEFAULT '',
  discipline TEXT NOT NULL DEFAULT '',
  specialisation TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  academic_year TEXT NOT NULL DEFAULT '',
  graduation_status TEXT NOT NULL DEFAULT 'Studying',
  engineering_branch TEXT NOT NULL DEFAULT '',
  target_role_id TEXT NOT NULL DEFAULT '',
  existing_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  technical_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_level_preference TEXT NOT NULL DEFAULT 'Beginner',
  career_aspirations JSONB NOT NULL DEFAULT '{}'::jsonb,
  career_goals TEXT NOT NULL DEFAULT '',
  current_skill_level TEXT NOT NULL DEFAULT 'Beginner',
  weekly_study_hours INTEGER NOT NULL DEFAULT 12 CHECK (weekly_study_hours BETWEEN 1 AND 60),
  open_to_recruiters BOOLEAN NOT NULL DEFAULT TRUE,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  profile_image_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL DEFAULT '',
  engineering_branch TEXT NOT NULL DEFAULT '',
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
CREATE INDEX IF NOT EXISTS idx_assessments_student_completed
  ON public.assessments (student_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS public.roadmap_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  engineering_branch TEXT NOT NULL DEFAULT '',
  completed_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  phases JSONB NOT NULL DEFAULT '[]'::jsonb,
  adaptation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- ============================================================================
-- 6. UNIVERSAL DEGREE-WISE PRACTICAL LABS MODULE (10 TABLES)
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
CREATE INDEX IF NOT EXISTS idx_degrees_category_active ON public.degrees (category, is_active);

CREATE TABLE IF NOT EXISTS public.specializations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  degree_id UUID NOT NULL REFERENCES public.degrees(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_specializations_degree ON public.specializations (degree_id);

CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  specialization_id UUID NOT NULL REFERENCES public.specializations(id) ON DELETE CASCADE,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  semester TEXT NOT NULL DEFAULT 'Semester 1',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_subjects_specialization ON public.subjects (specialization_id);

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
CREATE INDEX IF NOT EXISTS idx_labs_created_at ON public.labs (created_at DESC);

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
CREATE INDEX IF NOT EXISTS idx_lab_steps_lab ON public.lab_steps (lab_id, step_number ASC);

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
CREATE INDEX IF NOT EXISTS idx_lab_progress_user ON public.lab_progress (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_progress_student ON public.lab_progress (student_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.lab_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_id UUID UNIQUE NOT NULL REFERENCES public.labs(id) ON DELETE CASCADE,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluation_rubric JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_marks INTEGER NOT NULL DEFAULT 100 CHECK (total_marks > 0),
  passing_score INTEGER NOT NULL DEFAULT 60 CHECK (passing_score >= 1 AND passing_score <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
-- 7. ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ============================================================================

ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_research_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employer_intelligence_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_gap_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_activity_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circuit_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_engineering_lab_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_readiness_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_learning_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_progress ENABLE ROW LEVEL SECURITY;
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

-- Student profiles (auth.uid() = id)
DROP POLICY IF EXISTS "Students access own profile" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_select_own" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_insert_own" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_update_own" ON public.student_profiles;
CREATE POLICY "student_profiles_select_own" ON public.student_profiles FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY "student_profiles_insert_own" ON public.student_profiles FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY "student_profiles_update_own" ON public.student_profiles FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);

-- Agent workflows (auth.uid() = user_id OR auth.uid()::text = student_id)
DROP POLICY IF EXISTS "Students access own agent workflows" ON public.agent_workflows;
DROP POLICY IF EXISTS "agent_workflows_select_own" ON public.agent_workflows;
DROP POLICY IF EXISTS "agent_workflows_insert_own" ON public.agent_workflows;
DROP POLICY IF EXISTS "agent_workflows_update_own" ON public.agent_workflows;
CREATE POLICY "agent_workflows_select_own" ON public.agent_workflows FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR (SELECT auth.uid())::text = student_id);
CREATE POLICY "agent_workflows_insert_own" ON public.agent_workflows FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT auth.uid())::text = student_id);
CREATE POLICY "agent_workflows_update_own" ON public.agent_workflows FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id OR (SELECT auth.uid())::text = student_id) WITH CHECK ((SELECT auth.uid()) = user_id OR (SELECT auth.uid())::text = student_id);

-- Per-user student tables (auth.uid() = user_id)
DO $$
DECLARE
  user_owned_tables TEXT[] := ARRAY[
    'resume_analyses',
    'assessment_sessions',
    'market_research_snapshots',
    'employer_intelligence_snapshots',
    'skill_gap_reports',
    'project_recommendations',
    'roadmap_milestones',
    'student_skills',
    'project_submissions',
    'learning_tasks',
    'ai_recommendations',
    'progress_snapshots',
    'student_activity_history',
    'circuit_submissions',
    'core_engineering_lab_submissions',
    'career_readiness_reports',
    'saved_learning_resources'
  ];
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY user_owned_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_owner_all', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id)',
      tbl || '_owner_all',
      tbl
    );
  END LOOP;
END $$;

-- Strict RLS compatibility tables (auth.uid() = student_id)
DO $$
DECLARE
  strict_tables TEXT[] := ARRAY['profiles', 'assessments', 'roadmap_progress'];
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY strict_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_select_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_insert_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_update_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', tbl || '_delete_own', tbl);

    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = student_id)', tbl || '_select_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = student_id)', tbl || '_insert_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = student_id) WITH CHECK ((SELECT auth.uid()) = student_id)', tbl || '_update_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = student_id)', tbl || '_delete_own', tbl);
  END LOOP;
END $$;

-- Universal Labs catalog policies (published read for students, full access for admins)
DROP POLICY IF EXISTS "Read active degrees" ON public.degrees;
CREATE POLICY "Read active degrees" ON public.degrees FOR SELECT USING (is_active = TRUE OR public.is_skillpilot_admin());
DROP POLICY IF EXISTS "Admins manage degrees" ON public.degrees;
CREATE POLICY "Admins manage degrees" ON public.degrees FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Read specializations" ON public.specializations;
CREATE POLICY "Read specializations" ON public.specializations FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Admins manage specializations" ON public.specializations;
CREATE POLICY "Admins manage specializations" ON public.specializations FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Read subjects" ON public.subjects;
CREATE POLICY "Read subjects" ON public.subjects FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Admins manage subjects" ON public.subjects;
CREATE POLICY "Admins manage subjects" ON public.subjects FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students read published labs" ON public.labs;
CREATE POLICY "Students read published labs" ON public.labs FOR SELECT USING (publication_status = 'published' OR public.is_skillpilot_admin());
DROP POLICY IF EXISTS "Admins manage labs" ON public.labs;
CREATE POLICY "Admins manage labs" ON public.labs FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students read steps of published labs" ON public.lab_steps;
CREATE POLICY "Students read steps of published labs" ON public.lab_steps FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.labs l WHERE l.id = lab_steps.lab_id AND (l.publication_status = 'published' OR public.is_skillpilot_admin()))
);
DROP POLICY IF EXISTS "Admins manage lab steps" ON public.lab_steps;
CREATE POLICY "Admins manage lab steps" ON public.lab_steps FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students read assessments of published labs" ON public.lab_assessments;
CREATE POLICY "Students read assessments of published labs" ON public.lab_assessments FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.labs l WHERE l.id = lab_assessments.lab_id AND (l.publication_status = 'published' OR public.is_skillpilot_admin()))
);
DROP POLICY IF EXISTS "Admins manage lab assessments" ON public.lab_assessments;
CREATE POLICY "Admins manage lab assessments" ON public.lab_assessments FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

-- Universal Labs student records (strict auth.uid() = user_id)
DROP POLICY IF EXISTS "Students read own lab enrollments" ON public.lab_enrollments;
CREATE POLICY "Students read own lab enrollments" ON public.lab_enrollments FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR public.is_skillpilot_admin());
DROP POLICY IF EXISTS "Students create own lab enrollments" ON public.lab_enrollments;
CREATE POLICY "Students create own lab enrollments" ON public.lab_enrollments FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Students update own lab enrollments" ON public.lab_enrollments;
CREATE POLICY "Students update own lab enrollments" ON public.lab_enrollments FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Students read own lab progress" ON public.lab_progress;
CREATE POLICY "Students read own lab progress" ON public.lab_progress FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR public.is_skillpilot_admin());
DROP POLICY IF EXISTS "Students create own lab progress" ON public.lab_progress;
CREATE POLICY "Students create own lab progress" ON public.lab_progress FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Students update own lab progress" ON public.lab_progress;
CREATE POLICY "Students update own lab progress" ON public.lab_progress FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Students read own lab submissions" ON public.lab_submissions;
CREATE POLICY "Students read own lab submissions" ON public.lab_submissions FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR public.is_skillpilot_admin());
DROP POLICY IF EXISTS "Students create own lab submissions" ON public.lab_submissions;
CREATE POLICY "Students create own lab submissions" ON public.lab_submissions FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Admins manage lab submissions" ON public.lab_submissions;
CREATE POLICY "Admins manage lab submissions" ON public.lab_submissions FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

DROP POLICY IF EXISTS "Students read own lab assessment results" ON public.lab_assessment_results;
CREATE POLICY "Students read own lab assessment results" ON public.lab_assessment_results FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR public.is_skillpilot_admin());
DROP POLICY IF EXISTS "Students create own lab assessment results" ON public.lab_assessment_results;
CREATE POLICY "Students create own lab assessment results" ON public.lab_assessment_results FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Admins manage lab assessment results" ON public.lab_assessment_results;
CREATE POLICY "Admins manage lab assessment results" ON public.lab_assessment_results FOR ALL USING (public.is_skillpilot_admin()) WITH CHECK (public.is_skillpilot_admin());

-- ============================================================================
-- 8. LEAST-PRIVILEGE SCHEMA & TABLE GRANTS
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

DO $$
DECLARE
  private_tables TEXT[] := ARRAY[
    'student_profiles',
    'agent_workflows',
    'resume_analyses',
    'assessment_sessions',
    'market_research_snapshots',
    'employer_intelligence_snapshots',
    'skill_gap_reports',
    'project_recommendations',
    'roadmap_milestones',
    'student_skills',
    'project_submissions',
    'learning_tasks',
    'ai_recommendations',
    'progress_snapshots',
    'student_activity_history',
    'circuit_submissions',
    'core_engineering_lab_submissions',
    'career_readiness_reports',
    'saved_learning_resources',
    'profiles',
    'assessments',
    'roadmap_progress',
    'lab_enrollments',
    'lab_progress',
    'lab_submissions',
    'lab_assessment_results'
  ];
  catalog_tables TEXT[] := ARRAY[
    'degrees',
    'specializations',
    'subjects',
    'labs',
    'lab_steps',
    'lab_assessments'
  ];
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY private_tables LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', tbl);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);
  END LOOP;

  FOREACH tbl IN ARRAY catalog_tables LOOP
    EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon, authenticated', tbl);
    EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);
  END LOOP;
END $$;

-- Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
