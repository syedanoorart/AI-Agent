-- =============================================================================
-- SkillPilot AI-3: Permanent Student Profile Restoration, RLS & Table Grants
-- Idempotent migration: adapts existing public.student_profiles (no duplicates),
-- enforces auth.uid() = id RLS, ensures agent_workflows exists, and grants
-- schema/table privileges for both student_profiles and all 10 Labs tables.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Ensure public.student_profiles exists and is permanently linked to auth.users(id)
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
  academic_category TEXT NOT NULL DEFAULT 'engineering',
  discipline TEXT NOT NULL DEFAULT '',
  graduation_year TEXT NOT NULL DEFAULT '',
  graduation_status TEXT NOT NULL DEFAULT 'Studying',
  target_career_role TEXT NOT NULL DEFAULT '',
  target_role_id TEXT NOT NULL DEFAULT 'fullstack',
  engineering_branch TEXT NOT NULL DEFAULT 'cse',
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

-- Adapt any pre-existing student_profiles table without dropping or duplicating columns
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
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS academic_category TEXT NOT NULL DEFAULT 'engineering';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS discipline TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS graduation_year TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS graduation_status TEXT NOT NULL DEFAULT 'Studying';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS target_career_role TEXT NOT NULL DEFAULT '';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS target_role_id TEXT NOT NULL DEFAULT 'fullstack';
ALTER TABLE public.student_profiles ADD COLUMN IF NOT EXISTS engineering_branch TEXT NOT NULL DEFAULT 'cse';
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

-- Backfill alias columns cleanly for any existing rows
UPDATE public.student_profiles
SET
  specialization = CASE WHEN COALESCE(specialization, '') = '' THEN COALESCE(specialisation, '') ELSE specialization END,
  specialisation = CASE WHEN COALESCE(specialisation, '') = '' THEN COALESCE(specialization, '') ELSE specialisation END,
  college = CASE WHEN COALESCE(college, '') = '' THEN COALESCE(university, '') ELSE college END,
  university = CASE WHEN COALESCE(university, '') = '' THEN COALESCE(college, '') ELSE university END,
  skills = CASE WHEN skills = '[]'::jsonb AND existing_skills <> '[]'::jsonb THEN existing_skills ELSE skills END,
  existing_skills = CASE WHEN existing_skills = '[]'::jsonb AND skills <> '[]'::jsonb THEN skills ELSE existing_skills END,
  interests = CASE WHEN interests = '[]'::jsonb AND learning_interests <> '[]'::jsonb THEN learning_interests ELSE interests END,
  learning_interests = CASE WHEN learning_interests = '[]'::jsonb AND interests <> '[]'::jsonb THEN interests ELSE learning_interests END,
  student_id = COALESCE(student_id, id::text)
WHERE TRUE;

-- Keep alias columns and updated_at synchronized automatically on every insert/update
CREATE OR REPLACE FUNCTION public.sync_student_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  IF NEW.student_id IS NULL OR btrim(NEW.student_id) = '' THEN
    NEW.student_id := NEW.id::text;
  END IF;

  -- Sync specialization <-> specialisation
  IF COALESCE(btrim(NEW.specialization), '') = '' AND COALESCE(btrim(NEW.specialisation), '') <> '' THEN
    NEW.specialization := NEW.specialisation;
  ELSIF COALESCE(btrim(NEW.specialisation), '') = '' AND COALESCE(btrim(NEW.specialization), '') <> '' THEN
    NEW.specialisation := NEW.specialization;
  END IF;

  -- Sync college <-> university
  IF COALESCE(btrim(NEW.college), '') = '' AND COALESCE(btrim(NEW.university), '') <> '' THEN
    NEW.college := NEW.university;
  ELSIF COALESCE(btrim(NEW.university), '') = '' AND COALESCE(btrim(NEW.college), '') <> '' THEN
    NEW.university := NEW.college;
  END IF;

  -- Sync skills <-> existing_skills
  IF (NEW.skills IS NULL OR NEW.skills = '[]'::jsonb) AND NEW.existing_skills IS NOT NULL AND NEW.existing_skills <> '[]'::jsonb THEN
    NEW.skills := NEW.existing_skills;
  ELSIF (NEW.existing_skills IS NULL OR NEW.existing_skills = '[]'::jsonb) AND NEW.skills IS NOT NULL AND NEW.skills <> '[]'::jsonb THEN
    NEW.existing_skills := NEW.skills;
  END IF;

  -- Sync interests <-> learning_interests
  IF (NEW.interests IS NULL OR NEW.interests = '[]'::jsonb) AND NEW.learning_interests IS NOT NULL AND NEW.learning_interests <> '[]'::jsonb THEN
    NEW.interests := NEW.learning_interests;
  ELSIF (NEW.learning_interests IS NULL OR NEW.learning_interests = '[]'::jsonb) AND NEW.interests IS NOT NULL AND NEW.interests <> '[]'::jsonb THEN
    NEW.learning_interests := NEW.interests;
  END IF;

  -- Never downgrade a completed onboarding flag back to false accidentally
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

-- Strict Row Level Security on student_profiles: users can ONLY read/insert/update their own row
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_profiles_select_own" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_insert_own" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_update_own" ON public.student_profiles;
DROP POLICY IF EXISTS "student_profiles_delete_own" ON public.student_profiles;
DROP POLICY IF EXISTS "Students can view own profile" ON public.student_profiles;
DROP POLICY IF EXISTS "Students can insert own profile" ON public.student_profiles;
DROP POLICY IF EXISTS "Students can update own profile" ON public.student_profiles;

CREATE POLICY "student_profiles_select_own"
  ON public.student_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "student_profiles_insert_own"
  ON public.student_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "student_profiles_update_own"
  ON public.student_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. Ensure agent_workflows table exists with RLS so unified workflow state persists cleanly
CREATE TABLE IF NOT EXISTS public.agent_workflows (
  student_id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS state_json JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.agent_workflows ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.agent_workflows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agent_workflows_select_own" ON public.agent_workflows;
DROP POLICY IF EXISTS "agent_workflows_insert_own" ON public.agent_workflows;
DROP POLICY IF EXISTS "agent_workflows_update_own" ON public.agent_workflows;

CREATE POLICY "agent_workflows_select_own"
  ON public.agent_workflows FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR auth.uid()::text = student_id);

CREATE POLICY "agent_workflows_insert_own"
  ON public.agent_workflows FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id OR auth.uid()::text = student_id);

CREATE POLICY "agent_workflows_update_own"
  ON public.agent_workflows FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR auth.uid()::text = student_id)
  WITH CHECK (auth.uid() = user_id OR auth.uid()::text = student_id);

-- 3. Explicit PostgreSQL Schema & Table Privileges (fixes "permission denied for table degrees")
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE ON public.student_profiles TO authenticated;
GRANT ALL ON public.student_profiles TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.agent_workflows TO authenticated;
GRANT ALL ON public.agent_workflows TO service_role;

-- Grant explicit permissions on all 10 Universal Labs tables if they exist
DO $$
DECLARE
  catalog_tables TEXT[] := ARRAY['degrees', 'specializations', 'subjects', 'labs', 'lab_steps', 'lab_assessments'];
  student_tables TEXT[] := ARRAY['lab_enrollments', 'lab_progress', 'lab_submissions', 'lab_assessment_results'];
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY catalog_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', tbl);
      EXECUTE format('GRANT ALL ON public.%I TO service_role', tbl);
    END IF;
  END LOOP;

  FOREACH tbl IN ARRAY student_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', tbl);
      EXECUTE format('GRANT ALL ON public.%I TO service_role', tbl);
    END IF;
  END LOOP;
END $$;

-- Reload PostgREST schema cache so new columns, policies, and grants take effect immediately
NOTIFY pgrst, 'reload schema';
