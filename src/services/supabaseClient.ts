import { createClient, type AuthChangeEvent, SupabaseClient } from '@supabase/supabase-js';
import type { RoadmapProgressRecord, StudentProfile } from '../types';

/**
 * Supabase Client Adapter (Frontend — RLS-Enabled Authenticated Workflow)
 *
 * Uses ONLY the public anon key (never service-role keys), resolving either from
 * build-time VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY or securely from
 * GET /api/agent/auth/config (which only exposes public anon credentials).
 *
 * Enables authenticated Supabase Auth sessions with automatic token refresh,
 * direct RLS-protected reads/writes for student profiles, assessments, and roadmap
 * progress, and forwarding Bearer JWTs to backend agent routes.
 */

const STORAGE_PREFIX = 'skillpilot_ai_v1_';

let browserSupabaseClient: SupabaseClient | null = null;
let runtimeAuthConfig: { configured: boolean; url: string | null; anonKey: string | null } | null =
  null;
let initPromise: Promise<SupabaseClient | null> | null = null;

function getSafeAuthRedirectUrl(): string {
  try {
    const parsed = new URL(window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Fallback below
  }
  return 'http://localhost:3000';
}

function createBrowserClientInstance(url: string, anonKey: string): SupabaseClient {
  return createClient(url.trim(), anonKey.trim(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'skillpilot_supabase_auth',
      flowType: 'pkce',
    },
  });
}

let callbackHandled = false;

export async function consumeSupabaseAuthCallbackFromUrl(): Promise<{ error: string | null }> {
  if (callbackHandled || typeof window === 'undefined') {
    return { error: null };
  }

  const client = await initializeSupabaseBrowserClient();
  if (!client) return { error: null };

  try {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
    const errorDesc =
      url.searchParams.get('error_description') || hashParams.get('error_description');
    const code = url.searchParams.get('code');
    const hasHashToken = hashParams.has('access_token') || hashParams.has('refresh_token');

    if (errorDesc) {
      callbackHandled = true;
      window.history.replaceState({}, document.title, url.pathname);
      return { error: errorDesc };
    }

    if (code) {
      callbackHandled = true;
      const { error } = await client.auth.exchangeCodeForSession(code);
      window.history.replaceState({}, document.title, url.pathname);
      return { error: error ? error.message : null };
    }

    if (hasHashToken) {
      callbackHandled = true;
      await client.auth.getSession();
      window.history.replaceState({}, document.title, url.pathname);
    }
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Unable to complete email verification callback.',
    };
  }

  return { error: null };
}

export function getBrowserSupabaseClient(): SupabaseClient | null {
  if (browserSupabaseClient) return browserSupabaseClient;

  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) {
    browserSupabaseClient = createBrowserClientInstance(envUrl, envKey);
    runtimeAuthConfig = { configured: true, url: envUrl, anonKey: envKey };
    return browserSupabaseClient;
  }

  if (runtimeAuthConfig?.configured && runtimeAuthConfig.url && runtimeAuthConfig.anonKey) {
    browserSupabaseClient = createBrowserClientInstance(
      runtimeAuthConfig.url,
      runtimeAuthConfig.anonKey
    );
    return browserSupabaseClient;
  }

  return null;
}

/**
 * Initializes the browser Supabase client asynchronously.
 * Falls back to fetching public browser config from /api/agent/auth/config when
 * VITE_* build vars are unset but server SUPABASE_URL + SUPABASE_ANON_KEY are configured.
 */
export async function initializeSupabaseBrowserClient(): Promise<SupabaseClient | null> {
  const existing = getBrowserSupabaseClient();
  if (existing) return existing;

  if (!initPromise) {
    initPromise = (async () => {
      try {
        const res = await fetch('/api/agent/auth/config');
        if (!res.ok) return null;
        const cfg = (await res.json()) as {
          configured?: boolean;
          url?: string | null;
          anonKey?: string | null;
        };
        if (cfg.configured && cfg.url && cfg.anonKey) {
          runtimeAuthConfig = {
            configured: true,
            url: cfg.url,
            anonKey: cfg.anonKey,
          };
          browserSupabaseClient = createBrowserClientInstance(cfg.url, cfg.anonKey);
          return browserSupabaseClient;
        }
        runtimeAuthConfig = { configured: false, url: null, anonKey: null };
        return null;
      } catch {
        return null;
      }
    })();
  }

  return initPromise;
}

export async function getActiveSupabaseAccessToken(): Promise<string | null> {
  const client = (await initializeSupabaseBrowserClient()) ?? getBrowserSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export interface SupabaseConfigStatus {
  provider: 'Supabase';
  configured: boolean;
  mode: 'Local Prototype Storage' | 'Connected';
  tablesPrepared: string[];
  envVarsRequired: string[];
}

export function getSupabaseIntegrationStatus(): SupabaseConfigStatus {
  const configured = Boolean(getBrowserSupabaseClient() || runtimeAuthConfig?.configured);

  return {
    provider: 'Supabase',
    configured,
    mode: configured ? 'Connected' : 'Local Prototype Storage',
    tablesPrepared: [
      'student_profiles',
      'student_skills',
      'resume_analyses',
      'assessment_sessions',
      'skill_gap_reports',
      'project_recommendations',
      'project_submissions',
      'learning_tasks',
      'roadmap_milestones',
      'ai_recommendations',
      'progress_snapshots',
      'student_activity_history',
      'agent_workflows',
    ],
    envVarsRequired: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
  };
}

export interface ActiveSupabaseUser {
  id: string;
  email: string;
}

const LEGACY_OTP_SESSION_TOKEN_KEY = `${STORAGE_PREFIX}otp_session_token`;
let inMemoryOtpSessionToken: string | null = null;

function clearLegacyLocalStorageOtpToken(): void {
  try {
    window.localStorage.removeItem(LEGACY_OTP_SESSION_TOKEN_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function getInMemoryOtpSessionToken(): string | null {
  return inMemoryOtpSessionToken;
}

async function verifyStoredOtpSession(): Promise<ActiveSupabaseUser | null> {
  clearLegacyLocalStorageOtpToken();
  try {
    const headers: Record<string, string> = {};
    if (inMemoryOtpSessionToken) {
      headers.Authorization = `Bearer ${inMemoryOtpSessionToken}`;
    }
    const res = await fetch('/api/auth/otp/session', {
      credentials: 'same-origin',
      headers,
    });
    if (!res.ok) {
      inMemoryOtpSessionToken = null;
      return null;
    }
    const data = (await res.json()) as {
      authenticated?: boolean;
      user?: { id?: string; email?: string };
    };
    if (data.authenticated && data.user?.id && data.user?.email) {
      return { id: data.user.id, email: data.user.email };
    }
    inMemoryOtpSessionToken = null;
    return null;
  } catch {
    return null;
  }
}

export async function getCurrentSupabaseUser(): Promise<ActiveSupabaseUser | null> {
  const client = await initializeSupabaseBrowserClient();
  if (client) {
    try {
      await consumeSupabaseAuthCallbackFromUrl();
      const { data } = await client.auth.getUser();
      if (data.user) {
        return {
          id: data.user.id,
          email: data.user.email ?? 'Signed-in Student',
        };
      }
    } catch {
      // Fall through to backend-verified OTP session check
    }
  }
  return verifyStoredOtpSession();
}

export function subscribeToSupabaseAuth(
  onChange: (user: ActiveSupabaseUser | null, event: AuthChangeEvent) => void
): () => void {
  const client = getBrowserSupabaseClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      onChange(
        {
          id: session.user.id,
          email: session.user.email ?? 'Signed-in Student',
        },
        event
      );
    } else if (event === 'SIGNED_OUT') {
      // Only clear on an explicit Supabase sign-out event; NEVER wipe an active Email OTP session on INITIAL_SESSION
      onChange(null, event);
    }
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function signInWithSupabaseEmail(
  email: string,
  password: string
): Promise<{ user: ActiveSupabaseUser | null; error: string | null }> {
  const client = await initializeSupabaseBrowserClient();
  if (!client) {
    return {
      user: null,
      error:
        'Browser Supabase Auth requires SUPABASE_URL and SUPABASE_ANON_KEY (or VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). You can continue using instant demo mode.',
    };
  }
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { user: null, error: error?.message ?? 'Sign-in failed.' };
  }
  return {
    user: { id: data.user.id, email: data.user.email ?? email },
    error: null,
  };
}

export async function signUpWithSupabaseEmail(
  email: string,
  password: string,
  fullName?: string
): Promise<{ user: ActiveSupabaseUser | null; needsConfirmation: boolean; error: string | null }> {
  const client = await initializeSupabaseBrowserClient();
  if (!client) {
    return {
      user: null,
      needsConfirmation: false,
      error:
        'Browser Supabase Auth requires SUPABASE_URL and SUPABASE_ANON_KEY (or VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Instant demo mode is already active.',
    };
  }
  const metadata: Record<string, string> = {};
  if (fullName?.trim()) metadata.full_name = fullName.trim();

  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: getSafeAuthRedirectUrl(),
      data: Object.keys(metadata).length > 0 ? metadata : undefined,
    },
  });
  if (error) {
    return { user: null, needsConfirmation: false, error: error.message };
  }
  return {
    user: data.user ? { id: data.user.id, email: data.user.email ?? email } : null,
    needsConfirmation: !data.session,
    error: null,
  };
}

export interface OtpProviderStatus {
  supabaseAuthReady: boolean;
  email: {
    configured: boolean;
    provider: 'Brevo' | null;
    requiredEnvVars: string[];
    notes: string;
  };
  otpExpiryMinutes: number;
  resendCooldownSeconds: number;
}

export async function fetchOtpProviderStatus(): Promise<OtpProviderStatus | null> {
  try {
    const res = await fetch('/api/auth/otp/status');
    if (!res.ok) return null;
    return (await res.json()) as OtpProviderStatus;
  } catch {
    return null;
  }
}

export async function requestEmailOtp(email: string): Promise<{
  ok: boolean;
  maskedDestination?: string;
  provider?: string;
  expiresInSeconds?: number;
  resendCooldownSeconds?: number;
  error?: string;
  code?: string;
  retryAfterSeconds?: number;
  missingEnvVars?: string[];
  helpUrl?: string;
}> {
  try {
    const res = await fetch('/api/auth/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim() }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      sent?: boolean;
      maskedDestination?: string;
      provider?: string;
      expiresInSeconds?: number;
      resendCooldownSeconds?: number;
      error?: string;
      code?: string;
      retryAfterSeconds?: number;
      missingEnvVars?: string[];
      helpUrl?: string;
    };
    if (!res.ok || !data.sent) {
      return {
        ok: false,
        error: data.error || 'Unable to send OTP verification code.',
        code: data.code,
        retryAfterSeconds: data.retryAfterSeconds,
        missingEnvVars: data.missingEnvVars,
        helpUrl: data.helpUrl,
      };
    }
    return {
      ok: true,
      maskedDestination: data.maskedDestination,
      provider: data.provider,
      expiresInSeconds: data.expiresInSeconds,
      resendCooldownSeconds: data.resendCooldownSeconds,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    };
  }
}

export async function verifyEmailOtp(
  email: string,
  code: string
): Promise<{
  user: ActiveSupabaseUser | null;
  isNewUser: boolean;
  error: string | null;
  code?: string;
  attemptsRemaining?: number;
  retryAfterSeconds?: number;
}> {
  try {
    const res = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SkillPilot',
      },
      body: JSON.stringify({
        email: email.trim(),
        code: code.trim(),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      verified?: boolean;
      authMode?: 'supabase' | 'otp_session';
      isNewUser?: boolean;
      user?: { id: string; email: string };
      session?: { access_token: string; refresh_token: string };
      otpSessionToken?: string;
      error?: string;
      code?: string;
      attemptsRemaining?: number;
      retryAfterSeconds?: number;
    };

    if (!res.ok || !data.verified || !data.user?.id) {
      return {
        user: null,
        isNewUser: false,
        error: data.error || 'Invalid or expired OTP code.',
        code: data.code,
        attemptsRemaining: data.attemptsRemaining,
        retryAfterSeconds: data.retryAfterSeconds,
      };
    }

    if (data.authMode === 'otp_session' && data.otpSessionToken) {
      inMemoryOtpSessionToken = data.otpSessionToken;
      clearLegacyLocalStorageOtpToken();
      return {
        user: {
          id: data.user.id,
          email: data.user.email || email.trim(),
        },
        isNewUser: Boolean(data.isNewUser),
        error: null,
      };
    }

    const client = await initializeSupabaseBrowserClient();
    if (!client || !data.session?.access_token || !data.session?.refresh_token) {
      return {
        user: null,
        isNewUser: false,
        error: 'Unable to initialize your authenticated session. Please try again.',
      };
    }

    const { data: sessionData, error: sessionErr } = await client.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });

    if (sessionErr || !sessionData.user) {
      return {
        user: null,
        isNewUser: false,
        error: sessionErr?.message || 'OTP verified, but failed to initialize your browser session.',
      };
    }

    inMemoryOtpSessionToken = null;
    clearLegacyLocalStorageOtpToken();
    return {
      user: {
        id: sessionData.user.id,
        email: sessionData.user.email ?? data.user.email ?? email,
      },
      isNewUser: Boolean(data.isNewUser),
      error: null,
    };
  } catch {
    return {
      user: null,
      isNewUser: false,
      error: 'Network error while verifying OTP. Please try again.',
    };
  }
}

export async function resendSupabaseConfirmationEmail(
  email: string
): Promise<{ error: string | null }> {
  const client = await initializeSupabaseBrowserClient();
  if (!client) {
    return {
      error:
        'Resending verification emails requires Supabase browser auth (SUPABASE_URL + SUPABASE_ANON_KEY).',
    };
  }
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo: getSafeAuthRedirectUrl(),
    },
  });
  return { error: error ? error.message : null };
}

export async function signOutSupabase(): Promise<void> {
  inMemoryOtpSessionToken = null;
  clearLegacyLocalStorageOtpToken();
  try {
    await fetch('/api/auth/otp/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'SkillPilot' },
    });
  } catch {
    // Ignore logout network errors
  }
  const client = getBrowserSupabaseClient();
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Ignore sign-out errors
  }
}

export async function requestSupabasePasswordReset(
  email: string
): Promise<{ error: string | null }> {
  const client = await initializeSupabaseBrowserClient();
  if (!client) {
    return {
      error:
        'Password reset emails require Supabase browser auth (SUPABASE_URL + SUPABASE_ANON_KEY).',
    };
  }
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: getSafeAuthRedirectUrl(),
  });
  return { error: error ? error.message : null };
}

export async function signInWithSupabaseGoogle(): Promise<{ error: string | null }> {
  const client = await initializeSupabaseBrowserClient();
  if (!client) {
    return {
      error:
        'Google Sign-In requires Supabase browser auth with the Google provider configured.',
    };
  }
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getSafeAuthRedirectUrl(),
    },
  });
  return { error: error ? error.message : null };
}

const DEMO_GATE_STORAGE_KEY = 'skillpilot_demo_mode_entered_v1';

export function isDemoModeSessionActive(): boolean {
  try {
    return sessionStorage.getItem(DEMO_GATE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDemoModeSessionActive(active: boolean): void {
  try {
    if (active) {
      sessionStorage.setItem(DEMO_GATE_STORAGE_KEY, 'true');
    } else {
      sessionStorage.removeItem(DEMO_GATE_STORAGE_KEY);
    }
  } catch {
    // Ignore iframe storage restrictions
  }
}

/**
 * Direct RLS-Authenticated Record Reader (runs strictly under auth.uid() policies).
 * Reads the signed-in student's own profile, assessment count, and roadmap progress.
 */
export async function fetchAuthenticatedStudentRecordsViaRls(): Promise<{
  rlsVerified: boolean;
  hasProfile: boolean;
  assessmentCount: number;
  roadmapCompletedTasks: number;
} | null> {
  const client = await initializeSupabaseBrowserClient();
  if (!client) return null;
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) return null;

  const uid = userData.user.id;
  const [profileRes, assessmentsRes, roadmapRes] = await Promise.all([
    client.from('student_profiles').select('id').eq('id', uid).maybeSingle(),
    client.from('assessment_sessions').select('id', { count: 'exact', head: true }).eq('user_id', uid),
    client
      .from('roadmap_milestones')
      .select('completed_task_ids')
      .eq('user_id', uid)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const completedIds = Array.isArray(roadmapRes.data?.completed_task_ids)
    ? (roadmapRes.data.completed_task_ids as string[])
    : [];

  return {
    rlsVerified: !profileRes.error && !assessmentsRes.error && !roadmapRes.error,
    hasProfile: Boolean(profileRes.data),
    assessmentCount: assessmentsRes.count ?? 0,
    roadmapCompletedTasks: completedIds.length,
  };
}

/**
 * Directly reads the authenticated student's permanent profile from Supabase
 * `public.student_profiles` using auth.uid() RLS (never reconstructs from localStorage).
 */
export async function fetchStudentProfileDirectlyViaRls(): Promise<{
  found: boolean;
  rlsVerified: boolean;
  profile: Partial<StudentProfile> | null;
  error?: string;
}> {
  const client = (await initializeSupabaseBrowserClient()) ?? getBrowserSupabaseClient();
  if (!client) return { found: false, rlsVerified: false, profile: null };
  try {
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) return { found: false, rlsVerified: false, profile: null };

    const uid = userData.user.id;
    const { data, error } = await client
      .from('student_profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      return { found: false, rlsVerified: false, profile: null, error: error.message };
    }
    if (!data) {
      return { found: false, rlsVerified: true, profile: null };
    }

    const p = data as Record<string, unknown>;
    const pickStr = (...vals: unknown[]): string => {
      for (const v of vals) {
        if (typeof v === 'string' && v.trim()) return v.trim();
      }
      return '';
    };
    const pickArr = (...vals: unknown[]): string[] => {
      for (const v of vals) {
        if (Array.isArray(v) && v.length > 0) {
          return v.map((item) => String(item).trim()).filter(Boolean);
        }
      }
      return [];
    };

    const rawAspirations =
      p.career_aspirations &&
      typeof p.career_aspirations === 'object' &&
      Object.keys(p.career_aspirations as Record<string, unknown>).length > 0
        ? (p.career_aspirations as StudentProfile['careerAspirations'] & {
            targetCareerRole?: string;
          })
        : undefined;

    const targetCareerRole = pickStr(
      p.target_career_role,
      rawAspirations?.targetCareerRole,
      rawAspirations?.desiredJobRoles?.[0]
    );
    const syncedLevel = (pickStr(
      p.learning_level_preference,
      p.current_skill_level
    ) || 'Beginner') as StudentProfile['learningLevelPreference'];

    return {
      found: true,
      rlsVerified: true,
      profile: {
        fullName: pickStr(p.full_name),
        email: pickStr(p.email, userData.user.email),
        university: pickStr(p.college, p.university),
        degree: pickStr(p.degree),
        graduationYear: pickStr(p.graduation_year),
        semester: pickStr(p.semester),
        country: pickStr(p.country),
        academicCategory: (pickStr(p.academic_category) ||
          undefined) as StudentProfile['academicCategory'],
        discipline: pickStr(p.discipline),
        specialisation: pickStr(p.specialization, p.specialisation),
        academicYear: pickStr(p.academic_year),
        graduationStatus: (pickStr(p.graduation_status) ||
          'Studying') as StudentProfile['graduationStatus'],
        existingSkills: pickArr(p.skills, p.existing_skills),
        learningInterests: pickArr(p.interests, p.learning_interests),
        learningLevelPreference: syncedLevel,
        currentSkillLevel: syncedLevel,
        careerAspirations: rawAspirations,
        targetCareerRole: targetCareerRole || undefined,
        targetRoleId: (pickStr(p.target_role_id) || 'fullstack') as StudentProfile['targetRoleId'],
        engineeringBranch: (pickStr(p.engineering_branch) ||
          undefined) as StudentProfile['engineeringBranch'],
        customBranchName: pickStr(p.custom_branch_name),
        customSkillCategories: pickArr(p.custom_skill_categories),
        technicalInterests: pickArr(p.technical_interests),
        careerGoals: pickStr(p.career_goals),
        profileImageUrl: pickStr(p.profile_image_url),
        avatarUrl: pickStr(p.profile_image_url),
        bio: pickStr(p.bio),
        gpa: pickStr(p.gpa),
        location: pickStr(p.location),
        githubUrl: pickStr(p.github_url),
        linkedinUrl: pickStr(p.linkedin_url),
        portfolioUrl: pickStr(p.portfolio_url),
        openToRecruiters: typeof p.open_to_recruiters === 'boolean' ? p.open_to_recruiters : true,
        onboardingCompleted: Boolean(p.onboarding_completed),
      },
    };
  } catch (err) {
    return {
      found: false,
      rlsVerified: false,
      profile: null,
      error: err instanceof Error ? err.message : 'Unable to read profile from Supabase.',
    };
  }
}

/**
 * Directly upserts the authenticated student's profile into `public.student_profiles`
 * linked strictly to `auth.uid()`. Never creates a duplicate profile and never downgrades
 * onboarding_completed from true to false.
 */
export async function upsertStudentProfileDirectlyViaRls(
  profile: Partial<StudentProfile>
): Promise<{ ok: boolean; error?: string }> {
  const client = (await initializeSupabaseBrowserClient()) ?? getBrowserSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase browser client not configured.' };
  try {
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) return { ok: false, error: 'No active authenticated Supabase session.' };

    const uid = userData.user.id;
    const resolvedCareer =
      profile.targetCareerRole?.trim() ||
      profile.careerAspirations?.desiredJobRoles?.[0]?.trim() ||
      '';
    const payload: Record<string, unknown> = {
      id: uid,
      student_id: uid,
      updated_at: new Date().toISOString(),
    };
    if (profile.fullName?.trim()) payload.full_name = profile.fullName.trim();
    if (profile.email?.trim() || userData.user.email) {
      payload.email = (profile.email || userData.user.email || '').trim();
    }
    if (profile.university !== undefined && profile.university.trim()) {
      payload.college = profile.university.trim();
      payload.university = profile.university.trim();
    }
    if (profile.degree !== undefined && profile.degree.trim()) payload.degree = profile.degree.trim();
    if (profile.specialisation !== undefined && profile.specialisation.trim()) {
      payload.specialization = profile.specialisation.trim();
      payload.specialisation = profile.specialisation.trim();
    }
    if (profile.discipline !== undefined && profile.discipline.trim()) {
      payload.discipline = profile.discipline.trim();
    }
    if (profile.academicCategory) payload.academic_category = profile.academicCategory;
    if (profile.academicYear !== undefined && profile.academicYear.trim()) {
      payload.academic_year = profile.academicYear.trim();
    }
    if (profile.semester !== undefined && profile.semester.trim()) {
      payload.semester = profile.semester.trim();
    }
    if (profile.graduationYear !== undefined && profile.graduationYear.trim()) {
      payload.graduation_year = profile.graduationYear.trim();
    }
    if (profile.country !== undefined && profile.country.trim()) {
      payload.country = profile.country.trim();
    }
    if (profile.graduationStatus) payload.graduation_status = profile.graduationStatus;
    if (resolvedCareer) payload.target_career_role = resolvedCareer;
    if (profile.existingSkills && profile.existingSkills.length > 0) {
      payload.skills = profile.existingSkills;
      payload.existing_skills = profile.existingSkills;
    }
    if (profile.learningInterests && profile.learningInterests.length > 0) {
      payload.interests = profile.learningInterests;
      payload.learning_interests = profile.learningInterests;
    }
    if (profile.learningLevelPreference || profile.currentSkillLevel) {
      const lvl = profile.learningLevelPreference || profile.currentSkillLevel;
      payload.learning_level_preference = lvl;
      payload.current_skill_level = lvl;
    }
    if (profile.careerAspirations) {
      payload.career_aspirations = {
        ...profile.careerAspirations,
        ...(resolvedCareer ? { targetCareerRole: resolvedCareer } : {}),
      };
    }
    if (profile.targetRoleId) payload.target_role_id = profile.targetRoleId;
    if (profile.engineeringBranch) payload.engineering_branch = profile.engineeringBranch;
    if (profile.careerGoals !== undefined && profile.careerGoals.trim()) {
      payload.career_goals = profile.careerGoals.trim();
    }
    if (profile.onboardingCompleted === true) {
      payload.onboarding_completed = true;
    }

    const { error } = await client.from('student_profiles').upsert(payload, { onConflict: 'id' });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to upsert profile directly.',
    };
  }
}

/**
 * Optional direct RLS sync for roadmap progress when signed in on the browser client.
 */
export async function syncRoadmapProgressDirectlyViaRls(
  progress: RoadmapProgressRecord
): Promise<boolean> {
  const client = getBrowserSupabaseClient();
  if (!client) return false;
  try {
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) return false;
    const uid = userData.user.id;
    const { error } = await client.from('roadmap_milestones').upsert(
      {
        user_id: uid,
        student_id: uid,
        engineering_branch: progress.engineeringBranch ?? null,
        adaptation_reason: progress.adaptationReason ?? null,
        phases: progress.phases ?? [],
        completed_task_ids: progress.completedTaskIds,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id' }
    );
    return !error;
  } catch {
    return false;
  }
}

const ACTIVE_STUDENT_KEY = `${STORAGE_PREFIX}active_student_id`;
export const DEFAULT_DEMO_STUDENT_ID = 'maya-patel-demo';

export function getActiveStudentSessionId(): string {
  try {
    const stored = window.localStorage.getItem(ACTIVE_STUDENT_KEY)?.trim();
    if (stored && /^[a-zA-Z0-9_-]{4,64}$/.test(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_DEMO_STUDENT_ID;
}

export function setActiveStudentSessionId(studentId: string): string {
  const cleaned = studentId.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48);
  const valid = cleaned.length >= 4 ? cleaned : DEFAULT_DEMO_STUDENT_ID;
  try {
    window.localStorage.setItem(ACTIVE_STUDENT_KEY, valid);
  } catch {
    // Ignore storage write errors
  }
  return valid;
}

export function loadPersistedStateForStudent<T>(
  studentId: string,
  key: string,
  fallback: T
): T {
  try {
    const scope = studentId.trim() || DEFAULT_DEMO_STUDENT_ID;
    const scopedRaw = window.localStorage.getItem(`${STORAGE_PREFIX}${scope}_${key}`);
    if (scopedRaw) return JSON.parse(scopedRaw) as T;
    if (scope === DEFAULT_DEMO_STUDENT_ID) {
      const legacyRaw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (legacyRaw) return JSON.parse(legacyRaw) as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function savePersistedStateForStudent<T>(studentId: string, key: string, value: T): void {
  try {
    const scope = studentId.trim() || DEFAULT_DEMO_STUDENT_ID;
    window.localStorage.setItem(`${STORAGE_PREFIX}${scope}_${key}`, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota errors in restricted sandboxes
  }
}

export function loadPersistedState<T>(key: string, fallback: T): T {
  return loadPersistedStateForStudent(getActiveStudentSessionId(), key, fallback);
}

export function savePersistedState<T>(key: string, value: T): void {
  savePersistedStateForStudent(getActiveStudentSessionId(), key, value);
}

export function clearAllPersistedState(): void {
  try {
    const scopePrefix = `${STORAGE_PREFIX}${getActiveStudentSessionId()}_`;
    Object.keys(window.localStorage)
      .filter(
        (k) =>
          (k.startsWith(scopePrefix) ||
            (k.startsWith(STORAGE_PREFIX) &&
              k !== ACTIVE_STUDENT_KEY &&
              !k.includes('_student_'))) &&
          k !== ACTIVE_STUDENT_KEY
      )
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}
