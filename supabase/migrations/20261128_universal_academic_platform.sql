-- ============================================================================
-- SkillPilot AI — Universal Academic & Career Intelligence Platform Migration
-- Non-destructive incremental extension for all 13 academic categories
-- (strictly excluding medical/clinical categories).
--
-- Safety Guarantees:
--   1. Uses ADD COLUMN IF NOT EXISTS — never drops or overwrites existing data.
--   2. Re-verifies strict Row Level Security (RLS) so authenticated users can
--      only access rows matching auth.uid().
--   3. Safe & idempotent to re-run across existing Supabase projects.
-- ============================================================================

-- 1. Extend public.student_profiles (used by unified backend persistence)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'student_profiles'
  ) THEN
    ALTER TABLE public.student_profiles
      ADD COLUMN IF NOT EXISTS academic_category TEXT NOT NULL DEFAULT 'engineering',
      ADD COLUMN IF NOT EXISTS discipline TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS specialisation TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS graduation_status TEXT NOT NULL DEFAULT 'Studying',
      ADD COLUMN IF NOT EXISTS existing_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS learning_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS learning_level_preference TEXT NOT NULL DEFAULT 'Intermediate',
      ADD COLUMN IF NOT EXISTS career_aspirations JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS profile_image_url TEXT NOT NULL DEFAULT '';
  END IF;
END $$;

-- 2. Extend public.profiles (strict RLS table matching student_id = auth.uid())
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    ALTER TABLE public.profiles
      ADD COLUMN IF NOT EXISTS academic_category TEXT NOT NULL DEFAULT 'engineering',
      ADD COLUMN IF NOT EXISTS discipline TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS specialisation TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS graduation_status TEXT NOT NULL DEFAULT 'Studying',
      ADD COLUMN IF NOT EXISTS existing_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS learning_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS learning_level_preference TEXT NOT NULL DEFAULT 'Intermediate',
      ADD COLUMN IF NOT EXISTS career_aspirations JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS profile_image_url TEXT NOT NULL DEFAULT '';
  END IF;
END $$;

-- 3. Re-verify RLS is enabled on student_profiles and profiles (least-privilege)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'student_profiles'
  ) THEN
    ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;
