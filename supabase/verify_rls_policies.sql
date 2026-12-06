-- ============================================================================
-- SkillPilot AI — Non-Destructive RLS Cross-Student Isolation Verification
--
-- Run this script in the Supabase SQL Editor AFTER applying:
--   supabase/migrations/20261127_rls_profiles_assessments_roadmap_progress.sql
--
-- Everything runs inside a single transaction ending with ROLLBACK so no test
-- users or rows remain in your database. Any policy failure raises an error.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  student_a UUID := '11111111-1111-4111-8111-111111111111';
  student_b UUID := '22222222-2222-4222-8222-222222222222';
  row_count INTEGER;
  blocked_write BOOLEAN;
BEGIN
  -- Seed two temporary auth.users rows for FK integrity (rolled back at end)
  INSERT INTO auth.users (id, aud, role, email)
  VALUES
    (student_a, 'authenticated', 'authenticated', 'student_a_rls_test@example.invalid'),
    (student_b, 'authenticated', 'authenticated', 'student_b_rls_test@example.invalid')
  ON CONFLICT (id) DO NOTHING;

  -- 1. Impersonate Student A as `authenticated`
  PERFORM set_config('request.jwt.claims', json_build_object('sub', student_a::text, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- Student A can write their own rows across all three tables
  INSERT INTO public.profiles (student_id, full_name, engineering_branch)
  VALUES (student_a, 'Student A', 'ece');

  INSERT INTO public.assessments (student_id, role_id, engineering_branch, total_score, max_score, percentage, attempt_fingerprint)
  VALUES (student_a, 'fullstack', 'ece', 84, 100, 84, 'rls-test-attempt-a');

  INSERT INTO public.roadmap_progress (student_id, engineering_branch, completed_task_ids)
  VALUES (student_a, 'ece', '["p1-t1"]'::jsonb);

  -- Student A can read their own rows
  SELECT COUNT(*) INTO row_count FROM public.profiles WHERE student_id = student_a;
  IF row_count <> 1 THEN RAISE EXCEPTION 'Expected Student A to read own profile'; END IF;

  -- Student A CANNOT insert a row belonging to Student B
  blocked_write := FALSE;
  BEGIN
    INSERT INTO public.profiles (student_id, full_name) VALUES (student_b, 'Spoofed B');
  EXCEPTION WHEN insufficient_privilege THEN
    blocked_write := TRUE;
  END;
  IF NOT blocked_write THEN RAISE EXCEPTION 'RLS FAILURE: Student A inserted profile for Student B'; END IF;

  -- 2. Switch to Student B as `authenticated`
  PERFORM set_config('request.jwt.claims', json_build_object('sub', student_b::text, 'role', 'authenticated')::text, true);

  -- Student B must see ZERO rows belonging to Student A across all 3 tables
  SELECT COUNT(*) INTO row_count FROM public.profiles WHERE student_id = student_a;
  IF row_count <> 0 THEN RAISE EXCEPTION 'RLS FAILURE: Student B read Student A profile'; END IF;

  SELECT COUNT(*) INTO row_count FROM public.assessments WHERE student_id = student_a;
  IF row_count <> 0 THEN RAISE EXCEPTION 'RLS FAILURE: Student B read Student A assessments'; END IF;

  SELECT COUNT(*) INTO row_count FROM public.roadmap_progress WHERE student_id = student_a;
  IF row_count <> 0 THEN RAISE EXCEPTION 'RLS FAILURE: Student B read Student A roadmap_progress'; END IF;

  -- Student B CANNOT update Student A's roadmap_progress (0 rows affected)
  UPDATE public.roadmap_progress
    SET completed_task_ids = '["tampered"]'::jsonb
    WHERE student_id = student_a;
  GET DIAGNOSTICS row_count = ROW_COUNT;
  IF row_count <> 0 THEN RAISE EXCEPTION 'RLS FAILURE: Student B updated Student A roadmap_progress'; END IF;

  -- Student B CANNOT delete Student A's assessments (0 rows affected)
  DELETE FROM public.assessments WHERE student_id = student_a;
  GET DIAGNOSTICS row_count = ROW_COUNT;
  IF row_count <> 0 THEN RAISE EXCEPTION 'RLS FAILURE: Student B deleted Student A assessment'; END IF;

  -- Student B CANNOT insert an assessment claiming Student A's student_id
  blocked_write := FALSE;
  BEGIN
    INSERT INTO public.assessments (student_id, attempt_fingerprint)
    VALUES (student_a, 'spoofed-by-b');
  EXCEPTION WHEN insufficient_privilege THEN
    blocked_write := TRUE;
  END;
  IF NOT blocked_write THEN RAISE EXCEPTION 'RLS FAILURE: Student B inserted assessment for Student A'; END IF;

  -- 3. Switch to `anon` and verify anonymous reads are rejected
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '{}', true);
  EXECUTE 'SET LOCAL ROLE anon';

  blocked_write := FALSE;
  BEGIN
    PERFORM 1 FROM public.profiles LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN
    blocked_write := TRUE;
  END;
  IF NOT blocked_write THEN RAISE EXCEPTION 'RLS FAILURE: anon role was able to query public.profiles'; END IF;

  RAISE NOTICE 'SUCCESS: All RLS isolation checks passed for profiles, assessments, and roadmap_progress.';
END;
$$;

ROLLBACK;
