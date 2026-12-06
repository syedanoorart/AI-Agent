import fs from 'fs';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Request } from 'express';
import {
  type AgentActivityEvent,
  type AssessmentHistoryRecord,
  type CareerReadinessReport,
  type CircuitSubmissionRecord,
  type CoreLabSubmissionRecord,
  type LearningResourceItem,
  type LearningTaskRecord,
  type PersistedAgentSession,
  type ProgressSnapshot,
  type ProjectSubmissionRecord,
  type RoadmapProgressRecord,
  StudentIdSchema,
  type StudentProfileRecord,
  type StudentSkillRecord,
  type WorkflowStageId,
} from '../lib/schemas.ts';
import { createEmptyStudentIntelligence } from './studentMemoryService.ts';
import {
  extractOtpSessionTokenFromRequest,
  verifyOtpSessionToken,
} from './otpAuthService.ts';
import { resolveEffectiveBranchFromProfile } from '../lib/engineeringBranches.ts';

const DATA_ROOT = path.resolve(process.cwd(), '.skillpilot_data', 'sessions');

let cachedAdminClient: SupabaseClient | null = null;
let cachedAuthClient: SupabaseClient | null = null;
let lastSupabaseSyncError: string | null = null;

/**
 * Inspects a Supabase JWT key payload without logging or returning the key.
 * Returns the JWT `role` claim (e.g. 'anon', 'service_role') or null if not a JWT.
 */
function inspectJwtRole(key?: string): string | null {
  if (!key) return null;
  const trimmed = key.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3) return null;
  try {
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf-8');
    const parsed = JSON.parse(payloadJson) as { role?: unknown };
    return typeof parsed.role === 'string' ? parsed.role : null;
  } catch {
    return null;
  }
}

function isServiceRoleSecretKey(key?: string): boolean {
  if (!key) return false;
  const trimmed = key.trim();
  if (trimmed.startsWith('sb_secret_')) return true;
  return inspectJwtRole(trimmed) === 'service_role';
}

function cleanEnvVal(raw?: string): string {
  if (!raw) return '';
  let v = raw.trim();
  if (
    (v.startsWith('"') && v.endsWith('"') && v.length >= 2) ||
    (v.startsWith("'") && v.endsWith("'") && v.length >= 2)
  ) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

function getSupabaseUrl(): string | null {
  const url = cleanEnvVal(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
  if (!url || !url.startsWith('https://')) return null;
  return url;
}

function getSafePublicAnonKey(): string | null {
  const candidate = cleanEnvVal(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY);
  if (!candidate) return null;
  // Never expose a service_role or secret key to browser clients or RLS-scoped clients
  if (isServiceRoleSecretKey(candidate)) return null;
  return candidate;
}

/**
 * Classifies SUPABASE_SERVICE_ROLE_KEY format without ever logging or returning the key.
 */
export function classifySupabaseServiceKeyType():
  | 'jwt:service_role'
  | 'jwt:anon'
  | 'sb_secret'
  | 'sb_publishable'
  | 'missing'
  | 'unknown' {
  const key = cleanEnvVal(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!key) return 'missing';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  const role = inspectJwtRole(key);
  if (role === 'service_role') return 'jwt:service_role';
  if (role === 'anon') return 'jwt:anon';
  return 'unknown';
}

/**
 * Returns ONLY public, browser-safe Supabase Auth config (URL + public anon key).
 * Strictly refuses to expose SUPABASE_SERVICE_ROLE_KEY.
 */
export function getPublicSupabaseBrowserConfig(): {
  configured: boolean;
  url: string | null;
  anonKey: string | null;
  rlsEnabled: boolean;
  note: string;
} {
  const url = getSupabaseUrl();
  const anonKey = getSafePublicAnonKey();
  const configured = Boolean(url && anonKey);
  return {
    configured,
    url: configured ? url : null,
    anonKey: configured ? anonKey : null,
    rlsEnabled: configured,
    note: configured
      ? 'Browser Supabase Auth & RLS client enabled via public anon key.'
      : 'Set SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY) alongside SUPABASE_URL to enable browser sign-in and RLS-scoped client sessions.',
  };
}

export function isSupabaseConfigured(): boolean {
  const url = getSupabaseUrl();
  const serverKey = cleanEnvVal(process.env.SUPABASE_SERVICE_ROLE_KEY) || getSafePublicAnonKey();
  return Boolean(url && serverKey);
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceKey = cleanEnvVal(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || !serviceKey) return null;
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAdminClient;
}

/**
 * Creates a request-scoped Supabase client authenticated as the signed-in student.
 * Uses the public anon key + user's verified Bearer JWT so PostgreSQL Row Level Security
 * (`auth.uid() = id` / `auth.uid() = user_id`) is actively enforced by the database.
 */
export function createAuthenticatedSupabaseClient(accessToken?: string): SupabaseClient | null {
  if (!accessToken?.trim()) return null;
  const url = getSupabaseUrl();
  const anonKey = getSafePublicAnonKey();
  if (!url || !anonKey) return null;

  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken.trim()}`,
      },
    },
  });
}

/**
 * Selects the appropriate Supabase client for a student operation:
 * - Prefers the RLS-enforced user-scoped client when the student is authenticated via JWT.
 * - Falls back to the server admin client for unauthenticated preview/demo workspaces or when
 *   only server credentials are configured.
 */
function getScopedSupabaseClient(accessToken?: string): {
  client: SupabaseClient | null;
  rlsEnforced: boolean;
} {
  const rlsClient = createAuthenticatedSupabaseClient(accessToken);
  if (rlsClient) {
    return { client: rlsClient, rlsEnforced: true };
  }
  return { client: getSupabaseAdminClient(), rlsEnforced: false };
}

function getSupabaseAuthVerifierClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSafePublicAnonKey() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  if (!cachedAuthClient) {
    cachedAuthClient = createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAuthClient;
}

export function getSupabaseStatus() {
  const configured = isSupabaseConfigured();
  const browserAuth = getPublicSupabaseBrowserConfig();
  return {
    provider: 'Supabase (PostgreSQL + Auth + RLS)',
    configured,
    browserAuthReady: browserAuth.configured,
    rlsClientReady: browserAuth.rlsEnabled,
    mode: configured
      ? browserAuth.configured
        ? 'Connected (Authenticated RLS + PostgreSQL)'
        : 'Connected (Server PostgreSQL · Add SUPABASE_ANON_KEY for Browser Sign-In)'
      : 'Local Isolated Server Persistence (Fallback)',
    requiredEnvVars: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY'],
    schemaPath: 'supabase/migrations/20261127_rls_roadmap_upsert.sql',
  };
}

const EXPECTED_SUPABASE_TABLES = [
  'agent_workflows',
  'student_profiles',
  'student_skills',
  'assessment_sessions',
  'roadmap_milestones',
  'project_submissions',
  'learning_tasks',
  'progress_snapshots',
  'circuit_submissions',
  'career_readiness_reports',
  'core_engineering_lab_submissions',
  'saved_learning_resources',
  'degrees',
  'specializations',
  'subjects',
  'labs',
  'lab_steps',
  'lab_enrollments',
  'lab_submissions',
  'lab_progress',
  'lab_assessments',
  'lab_assessment_results',
] as const;

export async function checkSupabaseTableParity(): Promise<{
  configured: boolean;
  connected: boolean;
  browserAuthReady: boolean;
  rlsClientReady: boolean;
  serviceKeyType: ReturnType<typeof classifySupabaseServiceKeyType>;
  tablesReady: string[];
  missingTables: string[];
  permissionDeniedTables: string[];
  lastSyncError: string | null;
  checkedAt: string;
  migrationFiles: string[];
}> {
  const checkedAt = new Date().toISOString();
  const browserAuth = getPublicSupabaseBrowserConfig();
  const serviceKeyType = classifySupabaseServiceKeyType();
  const migrationFiles = [
    'supabase/schema.sql',
    'supabase/migrations/20261127_agentic_student_intelligence.sql',
    'supabase/migrations/20261127_complete_agentic_engineering.sql',
    'supabase/migrations/20261127_core_labs_and_resources.sql',
    'supabase/migrations/20261127_rls_roadmap_upsert.sql',
    'supabase/migrations/20261127_rls_profiles_assessments_roadmap_progress.sql',
    'supabase/migrations/20261128_universal_academic_platform.sql',
    'supabase/migrations/20261204_universal_labs_module.sql',
    'supabase/migrations/20261204_permanent_profiles_and_grants.sql',
  ];
  const supabase =
    getSupabaseAdminClient() ||
    (browserAuth.url && browserAuth.anonKey
      ? createClient(browserAuth.url, browserAuth.anonKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : null);

  if (!supabase) {
    return {
      configured: false,
      connected: false,
      browserAuthReady: browserAuth.configured,
      rlsClientReady: browserAuth.rlsEnabled,
      serviceKeyType,
      tablesReady: [],
      missingTables: [...EXPECTED_SUPABASE_TABLES],
      permissionDeniedTables: [],
      lastSyncError: lastSupabaseSyncError,
      checkedAt,
      migrationFiles,
    };
  }

  const results = await Promise.all(
    EXPECTED_SUPABASE_TABLES.map(async (table) => {
      try {
        const { error, status } = await supabase.from(table).select('*').limit(0);
        if (!error && status >= 200 && status < 300) {
          return { table, ready: true, permissionDenied: false };
        }
        const msg = error?.message ?? '';
        const permissionDenied = /permission denied|insufficient_privilege|42501/i.test(msg);
        return { table, ready: false, permissionDenied };
      } catch {
        return { table, ready: false, permissionDenied: false };
      }
    })
  );

  const tablesReady = results.filter((r) => r.ready).map((r) => r.table);
  const missingTables = results.filter((r) => !r.ready).map((r) => r.table);
  const permissionDeniedTables = results.filter((r) => r.permissionDenied).map((r) => r.table);

  return {
    configured: true,
    connected: tablesReady.length > 0,
    browserAuthReady: browserAuth.configured,
    rlsClientReady: browserAuth.rlsEnabled,
    serviceKeyType,
    tablesReady,
    missingTables,
    permissionDeniedTables,
    lastSyncError: lastSupabaseSyncError,
    checkedAt,
    migrationFiles,
  };
}

export interface ResolvedStudentIdentity {
  studentId: string;
  userId?: string;
  accessToken?: string;
  authenticated: boolean;
  email?: string;
}

function hasValidCsrfOriginOrHeader(req: Request): boolean {
  const customHeader = req.header('x-requested-with')?.trim();
  if (customHeader === 'SkillPilot') return true;
  const origin = req.header('origin')?.trim();
  const host = (req.header('x-forwarded-host') || req.header('host') || '').trim().toLowerCase();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Resolves the caller's isolated student identity:
 * - Supports signed HMAC-SHA256 Email OTP sessions (via Authorization: Bearer v1... or HttpOnly cookie)
 *   with CSRF validation on cookie-authenticated mutations.
 * - Supports Supabase Auth JWTs via Authorization: Bearer <jwt> bound strictly to auth.uid().
 * - Falls back to validated StudentIdSchema only when unauthenticated (demo mode).
 */
export async function resolveAuthenticatedStudent(req: Request): Promise<ResolvedStudentIdentity> {
  const otpExtracted = extractOtpSessionTokenFromRequest(req);
  if (otpExtracted) {
    const verified = verifyOtpSessionToken(otpExtracted.token);
    if (verified) {
      const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
      if (otpExtracted.source === 'cookie' && isMutation && !hasValidCsrfOriginOrHeader(req)) {
        const csrfErr = new Error('Cross-site request blocked. Please reload and try again.');
        (csrfErr as Error & { statusCode?: number }).statusCode = 403;
        throw csrfErr;
      }
      return {
        studentId: verified.id,
        authenticated: true,
        email: verified.email,
      };
    }
    if (otpExtracted.source === 'bearer') {
      const authErr = new Error('Invalid or expired authentication session. Please sign in again.');
      (authErr as Error & { statusCode?: number }).statusCode = 401;
      throw authErr;
    }
  }

  const authHeader = req.header('authorization')?.trim();
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    const verifier = getSupabaseAuthVerifierClient();
    if (verifier && token) {
      const { data, error } = await verifier.auth.getUser(token);
      if (error || !data.user) {
        const authErr = new Error('Invalid or expired authentication session. Please sign in again.');
        (authErr as Error & { statusCode?: number }).statusCode = 401;
        throw authErr;
      }
      return {
        studentId: data.user.id,
        userId: data.user.id,
        accessToken: token,
        authenticated: true,
        email: data.user.email,
      };
    }
  }

  const headerVal =
    req.header('x-student-id') || (req.query.studentId as string) || 'maya-patel-demo';
  const parsed = StudentIdSchema.safeParse(headerVal);
  // Security: unauthenticated requests may NEVER impersonate an arbitrary authenticated UUID session.
  const isUuidLike =
    parsed.success &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(parsed.data);
  const safeDemoStudentId =
    parsed.success && !isUuidLike ? parsed.data : 'maya-patel-demo';
  return {
    studentId: safeDemoStudentId,
    authenticated: false,
  };
}

function getSafeSessionFilePath(studentId: string): string {
  const parsed = StudentIdSchema.parse(studentId);
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  const resolved = path.resolve(DATA_ROOT, `${parsed}.json`);
  if (!resolved.startsWith(DATA_ROOT + path.sep)) {
    throw new Error('Invalid session storage path');
  }
  return resolved;
}

export function createDefaultSession(studentId: string, userId?: string): PersistedAgentSession {
  const sanitized = StudentIdSchema.parse(studentId);
  return {
    studentId: sanitized,
    userId,
    updatedAt: new Date().toISOString(),
    persistenceMode: isSupabaseConfigured() ? 'supabase' : 'local_server_store',
    stageStatuses: {
      resume_intelligence: 'pending',
      practical_assessment: 'pending',
      market_intelligence: 'pending',
      employer_intelligence: 'pending',
      skill_gap_reasoning: 'pending',
      project_recommendation: 'pending',
      learning_roadmap: 'pending',
    },
    activities: [],
    pendingApprovals: [],
    chatHistory: [],
    memory: {
      targetRoleId: 'fullstack',
    },
    studentIntelligence: createEmptyStudentIntelligence(),
  };
}

function normalizeLoadedSession(
  raw: Partial<PersistedAgentSession>,
  studentId: string,
  userId?: string,
  sourceMode: 'supabase' | 'local_server_store' = 'local_server_store'
): PersistedAgentSession {
  const base = createDefaultSession(studentId, userId);
  return {
    ...base,
    ...raw,
    studentId,
    userId: userId ?? raw.userId,
    stageStatuses: {
      ...base.stageStatuses,
      ...(raw.stageStatuses ?? {}),
    },
    memory: {
      ...base.memory,
      ...(raw.memory ?? {}),
    },
    studentIntelligence: {
      ...createEmptyStudentIntelligence(),
      ...(raw.studentIntelligence ?? {}),
    },
    persistenceMode: sourceMode,
  };
}

function mapSupabaseProfileRowToRecord(
  p: Record<string, unknown>,
  prevProfile?: StudentProfileRecord | null
): StudentProfileRecord {
  const pickText = (...vals: unknown[]): string => {
    for (const v of vals) {
      if (typeof v === 'string' && v.trim().length > 0) return v.trim();
    }
    return '';
  };
  const pickStringList = (...vals: unknown[]): string[] => {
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
      ? (p.career_aspirations as StudentProfileRecord['careerAspirations'] & {
          targetCareerRole?: string;
        })
      : prevProfile?.careerAspirations;

  const targetCareerRole = pickText(
    p.target_career_role,
    rawAspirations && typeof (rawAspirations as Record<string, unknown>).targetCareerRole === 'string'
      ? (rawAspirations as Record<string, unknown>).targetCareerRole
      : undefined,
    rawAspirations?.desiredJobRoles?.[0],
    prevProfile?.targetCareerRole
  );

  const syncedLevel = (pickText(
    p.learning_level_preference,
    p.current_skill_level,
    prevProfile?.learningLevelPreference,
    prevProfile?.currentSkillLevel
  ) || 'Beginner') as StudentProfileRecord['learningLevelPreference'];

  const skills = pickStringList(
    p.skills,
    p.existing_skills,
    prevProfile?.existingSkills
  );
  const interests = pickStringList(
    p.interests,
    p.learning_interests,
    prevProfile?.learningInterests
  );

  const resolvedCategory = (pickText(p.academic_category, prevProfile?.academicCategory) ||
    undefined) as StudentProfileRecord['academicCategory'];
  const resolvedDegree = pickText(p.degree, prevProfile?.degree);
  const resolvedDiscipline = pickText(p.discipline, prevProfile?.discipline);
  const resolvedSpecialisation = pickText(p.specialization, p.specialisation, prevProfile?.specialisation);
  const resolvedCustomBranch = pickText(p.custom_branch_name, prevProfile?.customBranchName);
  const rawBranch = (pickText(p.engineering_branch, prevProfile?.engineeringBranch) ||
    undefined) as StudentProfileRecord['engineeringBranch'];
  const resolvedBranch = resolveEffectiveBranchFromProfile({
    academicCategory: resolvedCategory,
    degree: resolvedDegree,
    discipline: resolvedDiscipline,
    specialisation: resolvedSpecialisation,
    customBranchName: resolvedCustomBranch,
    engineeringBranch: rawBranch,
  });

  return {
    fullName: pickText(p.full_name, prevProfile?.fullName),
    email: pickText(p.email, prevProfile?.email),
    university: pickText(p.college, p.university, prevProfile?.university),
    degree: resolvedDegree,
    semester: pickText(p.semester, prevProfile?.semester),
    graduationYear: pickText(p.graduation_year, prevProfile?.graduationYear),
    country: pickText(p.country, prevProfile?.country),
    academicCategory: resolvedCategory,
    discipline: resolvedDiscipline,
    specialisation: resolvedSpecialisation,
    academicYear: pickText(p.academic_year, prevProfile?.academicYear),
    graduationStatus: (pickText(p.graduation_status, prevProfile?.graduationStatus) ||
      'Studying') as StudentProfileRecord['graduationStatus'],
    existingSkills: skills,
    learningInterests: interests,
    learningLevelPreference: syncedLevel,
    careerAspirations: rawAspirations,
    onboardingCompleted:
      typeof p.onboarding_completed === 'boolean'
        ? p.onboarding_completed || Boolean(prevProfile?.onboardingCompleted)
        : Boolean(prevProfile?.onboardingCompleted),
    profileImageUrl: pickText(p.profile_image_url, prevProfile?.profileImageUrl),
    bio: pickText(p.bio, prevProfile?.bio),
    gpa: pickText(p.gpa, prevProfile?.gpa),
    location: pickText(p.location, prevProfile?.location),
    githubUrl: pickText(p.github_url, prevProfile?.githubUrl),
    linkedinUrl: pickText(p.linkedin_url, prevProfile?.linkedinUrl),
    portfolioUrl: pickText(p.portfolio_url, prevProfile?.portfolioUrl),
    targetRoleId: (pickText(p.target_role_id, prevProfile?.targetRoleId) ||
      'fullstack') as StudentProfileRecord['targetRoleId'],
    targetCareerRole,
    engineeringBranch: resolvedBranch,
    customBranchName: resolvedCustomBranch,
    customSkillCategories: pickStringList(
      p.custom_skill_categories,
      prevProfile?.customSkillCategories
    ),
    technicalInterests: pickStringList(p.technical_interests, prevProfile?.technicalInterests),
    careerGoals: pickText(p.career_goals, prevProfile?.careerGoals),
    currentSkillLevel: syncedLevel,
    weeklyStudyHours: Number(p.weekly_study_hours ?? prevProfile?.weeklyStudyHours ?? 12),
    openToRecruiters:
      typeof p.open_to_recruiters === 'boolean'
        ? p.open_to_recruiters
        : (prevProfile?.openToRecruiters ?? true),
    updatedAt: p.updated_at ? String(p.updated_at) : prevProfile?.updatedAt,
  };
}

export type StudentProfileStatus = 'completed' | 'incomplete' | 'new';

export function classifyStudentProfileStatus(
  profile?: StudentProfileRecord | null
): StudentProfileStatus {
  if (!profile) return 'new';
  if (profile.onboardingCompleted) return 'completed';
  const hasAnySavedData = Boolean(
    profile.fullName?.trim() ||
      profile.degree?.trim() ||
      profile.discipline?.trim() ||
      profile.specialisation?.trim() ||
      profile.university?.trim() ||
      profile.academicYear?.trim() ||
      profile.semester?.trim() ||
      profile.targetCareerRole?.trim() ||
      (profile.existingSkills && profile.existingSkills.length > 0) ||
      (profile.learningInterests && profile.learningInterests.length > 0)
  );
  return hasAnySavedData ? 'incomplete' : 'new';
}

/**
 * Safely merges incoming profile fields onto an existing saved profile.
 * Guarantees we NEVER overwrite existing saved fields with empty default values
 * and NEVER downgrade onboardingCompleted from true back to false.
 */
export function mergeStudentProfilesSafely(
  existing: StudentProfileRecord | null | undefined,
  incoming: Partial<StudentProfileRecord>,
  options?: { allowExplicitArrayClear?: boolean; allowExplicitStringClear?: boolean }
): StudentProfileRecord {
  const allowClearStr = Boolean(options?.allowExplicitStringClear);
  const allowClearArr = Boolean(options?.allowExplicitArrayClear);

  const keepStr = (inc: string | undefined, prev: string | undefined, fallback = ''): string => {
    if (inc === undefined) return prev ?? fallback;
    const trimmed = inc.trim();
    if (!trimmed && !allowClearStr && prev && prev.trim()) {
      return prev.trim();
    }
    return trimmed;
  };

  const keepArr = (inc: string[] | undefined, prev: string[] | undefined): string[] => {
    if (inc === undefined) return prev ?? [];
    const cleaned = inc.map((s) => s.trim()).filter(Boolean);
    if (cleaned.length === 0 && !allowClearArr && prev && prev.length > 0) {
      return prev;
    }
    return cleaned;
  };

  const mergedLevel =
    incoming.learningLevelPreference ??
    incoming.currentSkillLevel ??
    existing?.learningLevelPreference ??
    existing?.currentSkillLevel ??
    'Beginner';

  const resolvedCareer = keepStr(
    incoming.targetCareerRole || incoming.careerAspirations?.desiredJobRoles?.[0],
    existing?.targetCareerRole || existing?.careerAspirations?.desiredJobRoles?.[0]
  );

  const prevDesired = existing?.careerAspirations?.desiredJobRoles ?? [];
  const incDesired = incoming.careerAspirations?.desiredJobRoles;
  const baseDesired =
    incDesired !== undefined
      ? incDesired.length > 0 || allowClearArr
        ? incDesired.filter((r) => r.trim())
        : prevDesired
      : prevDesired;
  const syncedDesiredRoles = resolvedCareer
    ? [
        resolvedCareer,
        ...baseDesired.filter((r) => r.toLowerCase() !== resolvedCareer.toLowerCase()),
      ]
    : baseDesired;

  const mergedAspirations = {
    preferredCareerField: keepStr(
      incoming.careerAspirations?.preferredCareerField,
      existing?.careerAspirations?.preferredCareerField
    ),
    desiredJobRoles: syncedDesiredRoles,
    interestedInInternships:
      incoming.careerAspirations?.interestedInInternships ??
      existing?.careerAspirations?.interestedInInternships ??
      true,
    interestedInEmployment:
      incoming.careerAspirations?.interestedInEmployment ??
      existing?.careerAspirations?.interestedInEmployment ??
      true,
    interestedInFreelancing:
      incoming.careerAspirations?.interestedInFreelancing ??
      existing?.careerAspirations?.interestedInFreelancing ??
      false,
    interestedInEntrepreneurship:
      incoming.careerAspirations?.interestedInEntrepreneurship ??
      existing?.careerAspirations?.interestedInEntrepreneurship ??
      false,
    interestedInHigherEducation:
      incoming.careerAspirations?.interestedInHigherEducation ??
      existing?.careerAspirations?.interestedInHigherEducation ??
      false,
    interestedInResearch:
      incoming.careerAspirations?.interestedInResearch ??
      existing?.careerAspirations?.interestedInResearch ??
      false,
    notSureYet:
      incoming.careerAspirations?.notSureYet ??
      existing?.careerAspirations?.notSureYet ??
      false,
    shortTermGoal: keepStr(
      incoming.careerAspirations?.shortTermGoal,
      existing?.careerAspirations?.shortTermGoal
    ),
    longTermGoal: keepStr(
      incoming.careerAspirations?.longTermGoal,
      existing?.careerAspirations?.longTermGoal
    ),
    freeTextGoals: keepStr(
      incoming.careerAspirations?.freeTextGoals,
      existing?.careerAspirations?.freeTextGoals
    ),
  };

  const mergedCategory = incoming.academicCategory ?? existing?.academicCategory;
  const mergedDegree = keepStr(incoming.degree, existing?.degree);
  const mergedDiscipline = keepStr(incoming.discipline, existing?.discipline);
  const mergedSpecialisation = keepStr(incoming.specialisation, existing?.specialisation);
  const mergedCustomBranch = keepStr(incoming.customBranchName, existing?.customBranchName);
  const resolvedBranch = resolveEffectiveBranchFromProfile({
    academicCategory: mergedCategory,
    degree: mergedDegree,
    discipline: mergedDiscipline,
    specialisation: mergedSpecialisation,
    customBranchName: mergedCustomBranch,
    engineeringBranch: incoming.engineeringBranch ?? existing?.engineeringBranch,
  });

  return {
    fullName: keepStr(incoming.fullName, existing?.fullName),
    email: keepStr(incoming.email, existing?.email),
    university: keepStr(incoming.university, existing?.university),
    degree: mergedDegree,
    graduationYear: keepStr(incoming.graduationYear, existing?.graduationYear),
    semester: keepStr(incoming.semester, existing?.semester),
    country: keepStr(incoming.country, existing?.country),
    academicCategory: mergedCategory,
    discipline: mergedDiscipline,
    specialisation: mergedSpecialisation,
    academicYear: keepStr(incoming.academicYear, existing?.academicYear),
    graduationStatus:
      incoming.graduationStatus ?? existing?.graduationStatus ?? 'Studying',
    existingSkills: keepArr(incoming.existingSkills, existing?.existingSkills),
    learningInterests: keepArr(incoming.learningInterests, existing?.learningInterests),
    learningLevelPreference: mergedLevel,
    careerAspirations: mergedAspirations,
    // NEVER downgrade an already completed onboarding back to false
    onboardingCompleted: Boolean(existing?.onboardingCompleted || incoming.onboardingCompleted),
    profileImageUrl: keepStr(incoming.profileImageUrl, existing?.profileImageUrl),
    bio: keepStr(incoming.bio, existing?.bio),
    gpa: keepStr(incoming.gpa, existing?.gpa),
    location: keepStr(incoming.location, existing?.location),
    githubUrl: keepStr(incoming.githubUrl, existing?.githubUrl),
    linkedinUrl: keepStr(incoming.linkedinUrl, existing?.linkedinUrl),
    portfolioUrl: keepStr(incoming.portfolioUrl, existing?.portfolioUrl),
    targetRoleId: incoming.targetRoleId ?? existing?.targetRoleId ?? 'fullstack',
    targetCareerRole: resolvedCareer,
    engineeringBranch: resolvedBranch,
    customBranchName: mergedCustomBranch,
    customSkillCategories: keepArr(
      incoming.customSkillCategories,
      existing?.customSkillCategories
    ),
    technicalInterests: keepArr(incoming.technicalInterests, existing?.technicalInterests),
    careerGoals: keepStr(incoming.careerGoals, existing?.careerGoals),
    currentSkillLevel: mergedLevel,
    weeklyStudyHours: incoming.weeklyStudyHours ?? existing?.weeklyStudyHours ?? 12,
    openToRecruiters:
      typeof incoming.openToRecruiters === 'boolean'
        ? incoming.openToRecruiters
        : (existing?.openToRecruiters ?? true),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Directly fetches the authoritative student profile from Supabase `student_profiles`
 * linked to `auth.uid()` (via RLS when authenticated, falling back to admin client).
 */
export async function loadPermanentStudentProfileFromSupabase(
  studentId: string,
  userId?: string,
  accessToken?: string
): Promise<{
  profile: StudentProfileRecord | null;
  rlsEnforced: boolean;
  source: 'supabase' | 'none';
  error?: string;
}> {
  const { client: supabase, rlsEnforced } = getScopedSupabaseClient(accessToken);
  if (!supabase) {
    return { profile: null, rlsEnforced: false, source: 'none' };
  }

  try {
    let data: Record<string, unknown> | null = null;
    if (userId) {
      const byId = await supabase
        .from('student_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (byId.error) {
        return { profile: null, rlsEnforced, source: 'none', error: byId.error.message };
      }
      data = (byId.data as Record<string, unknown> | null) ?? null;
    }
    if (!data && studentId) {
      const byStudentId = await supabase
        .from('student_profiles')
        .select('*')
        .eq('student_id', studentId)
        .maybeSingle();
      if (byStudentId.error) {
        return { profile: null, rlsEnforced, source: 'none', error: byStudentId.error.message };
      }
      data = (byStudentId.data as Record<string, unknown> | null) ?? null;
    }
    if (!data) {
      return { profile: null, rlsEnforced, source: 'supabase' };
    }
    return {
      profile: mapSupabaseProfileRowToRecord(data),
      rlsEnforced,
      source: 'supabase',
    };
  } catch (err) {
    return {
      profile: null,
      rlsEnforced,
      source: 'none',
      error: err instanceof Error ? err.message : 'Unable to query student_profiles.',
    };
  }
}

async function loadFromSupabase(
  studentId: string,
  userId?: string,
  accessToken?: string
): Promise<PersistedAgentSession | null> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return null;

  let session: PersistedAgentSession | null = null;
  let workflowReadError: string | null = null;

  try {
    const wfQuery = supabase
      .from('agent_workflows')
      .select('state_json, updated_at')
      .eq('student_id', studentId);
    const { data: workflowRow, error } = await wfQuery.maybeSingle();
    if (error) {
      workflowReadError = `Read error on agent_workflows: ${error.message}`;
      lastSupabaseSyncError = workflowReadError;
    } else if (workflowRow?.state_json) {
      session = normalizeLoadedSession(
        workflowRow.state_json as Partial<PersistedAgentSession>,
        studentId,
        userId,
        'supabase'
      );
    }
  } catch (err) {
    workflowReadError = err instanceof Error ? err.message : 'Read error on agent_workflows';
    lastSupabaseSyncError = workflowReadError;
  }

  // Always query normalized relational tables (especially student_profiles by auth.uid())
  // even if agent_workflows table is absent or has no row yet!
  try {
    const [profileRes, skillsRes, assessmentsRes, roadmapRes, tasksRes, snapshotsRes] =
      await Promise.all([
        userId
          ? supabase.from('student_profiles').select('*').eq('id', userId).maybeSingle()
          : supabase.from('student_profiles').select('*').eq('student_id', studentId).maybeSingle(),
        supabase.from('student_skills').select('*').eq('student_id', studentId),
        supabase
          .from('assessment_sessions')
          .select('*')
          .eq('student_id', studentId)
          .order('completed_at', { ascending: false })
          .limit(20),
        supabase
          .from('roadmap_milestones')
          .select('*')
          .eq('student_id', studentId)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('learning_tasks')
          .select('*')
          .eq('student_id', studentId)
          .order('created_at', { ascending: false })
          .limit(40),
        supabase
          .from('progress_snapshots')
          .select('*')
          .eq('student_id', studentId)
          .order('recorded_at', { ascending: false })
          .limit(15),
      ]);

    const hasNormalizedData = Boolean(
      (!profileRes.error && profileRes.data) ||
        (!skillsRes.error && skillsRes.data?.length) ||
        (!assessmentsRes.error && assessmentsRes.data?.length) ||
        (!roadmapRes.error && roadmapRes.data) ||
        (!tasksRes.error && tasksRes.data?.length)
    );

    if (!session && hasNormalizedData) {
      session = createDefaultSession(studentId, userId);
    }

    if (!session && workflowReadError) {
      throw new Error(workflowReadError);
    }

    if (session) {
      // 1. Hydrate Student Profile (authoritative from student_profiles linked to auth.uid())
      if (!profileRes.error && profileRes.data) {
        const p = profileRes.data as Record<string, unknown>;
        session.studentIntelligence.profile = mapSupabaseProfileRowToRecord(
          p,
          session.studentIntelligence.profile
        );
      }

      // 2. Hydrate 4-Tier Student Skills
      if (!skillsRes.error && skillsRes.data && skillsRes.data.length > 0) {
        session.studentIntelligence.skillProfile = skillsRes.data.map((r) => ({
          skillName: String(r.skill_name),
          category: String(r.category ?? 'General'),
          engineeringBranch:
            r.engineering_branch && r.engineering_branch !== 'other'
              ? (r.engineering_branch as StudentSkillRecord['engineeringBranch'])
              : undefined,
          status: r.status as StudentSkillRecord['status'],
          claimedScore: Number(r.claimed_score ?? 0),
          demonstratedScore: Number(r.demonstrated_score ?? 0),
          verifiedScore: Number(r.verified_score ?? 0),
          evidenceSource: String(r.evidence_source ?? ''),
          lastEvaluatedAt: String(r.last_evaluated_at ?? r.updated_at ?? new Date().toISOString()),
        }));
      }

      // 3. Hydrate Assessment History (from assessment_sessions when present)
      if (
        !assessmentsRes.error &&
        assessmentsRes.data &&
        assessmentsRes.data.length > 0 &&
        session.studentIntelligence.assessmentHistory.length === 0
      ) {
        session.studentIntelligence.assessmentHistory = assessmentsRes.data.map((r) => {
          const questionsArr = Array.isArray(r.questions_json)
            ? (r.questions_json as Array<Record<string, unknown>>)
            : [];
          const answersArr = Array.isArray(r.answers_json)
            ? (r.answers_json as Array<Record<string, unknown>>)
            : [];
          const answerByQ = new Map(answersArr.map((a) => [String(a.questionId ?? ''), a]));
          const demoRaw = Array.isArray(r.demonstrated_skills)
            ? (r.demonstrated_skills as Array<{ skill: string; score: number; evidenceSummary: string }>)
            : [];

          return {
            id: String(r.id),
            fingerprint: String(r.attempt_fingerprint ?? r.id),
            roleId: (r.role_id ?? 'fullstack') as AssessmentHistoryRecord['roleId'],
            roleTitle: String(r.role_id ?? 'Practical Assessment'),
            engineeringBranch:
              r.engineering_branch && r.engineering_branch !== 'other'
                ? (r.engineering_branch as AssessmentHistoryRecord['engineeringBranch'])
                : undefined,
            difficultyLevel: (r.difficulty_level ?? 'Intermediate') as AssessmentHistoryRecord['difficultyLevel'],
            totalScore: Number(r.total_score ?? 0),
            maxScore: Number(r.max_score ?? 100),
            percentage: Number(r.percentage ?? 0),
            dimensionScores:
              r.dimension_scores &&
              typeof r.dimension_scores === 'object' &&
              'conceptualUnderstanding' in (r.dimension_scores as Record<string, unknown>)
                ? (r.dimension_scores as AssessmentHistoryRecord['dimensionScores'])
                : undefined,
            strengths: Array.isArray(r.strengths) ? (r.strengths as string[]) : [],
            weaknesses: Array.isArray(r.weaknesses) ? (r.weaknesses as string[]) : [],
            demonstratedSkills: demoRaw,
            questionsAndAnswers: questionsArr.map((q) => {
              const qId = String(q.questionId ?? '');
              const ans = answerByQ.get(qId);
              return {
                questionId: qId,
                skillTested: String(q.skillTested ?? ''),
                title: String(q.title ?? ''),
                prompt: String(q.prompt ?? ''),
                studentResponse: String(ans?.studentResponse ?? ''),
                isCorrect: Boolean(ans?.isCorrect),
                scoreAwarded: Number(ans?.scoreAwarded ?? 0),
                maxPoints: Number(q.maxPoints ?? 20),
                feedback: String(ans?.feedback ?? ''),
              };
            }),
            nextAdaptationSuggestion: String(r.next_adaptation_suggestion ?? ''),
            completedAt: String(r.completed_at ?? new Date().toISOString()),
          };
        });
      }

      // 4. Hydrate Roadmap Progress (from roadmap_milestones)
      if (!roadmapRes.error && roadmapRes.data) {
        const rm = roadmapRes.data as Record<string, unknown>;
        const completedTaskIds = Array.isArray(rm.completed_task_ids)
          ? (rm.completed_task_ids as string[])
          : [];
        const phases =
          Array.isArray(rm.phases) && rm.phases.length > 0
            ? (rm.phases as RoadmapProgressRecord['phases'])
            : undefined;
        session.studentIntelligence.roadmapProgress = {
          completedTaskIds,
          engineeringBranch:
            rm.engineering_branch && rm.engineering_branch !== 'other'
              ? (rm.engineering_branch as RoadmapProgressRecord['engineeringBranch'])
              : session.memory.engineeringBranch,
          adaptationReason: rm.adaptation_reason ? String(rm.adaptation_reason) : undefined,
          phases,
          updatedAt: rm.updated_at ? String(rm.updated_at) : undefined,
        };
      }

      // 5. Hydrate Learning Tasks
      if (!tasksRes.error && tasksRes.data && tasksRes.data.length > 0) {
        session.studentIntelligence.learningTasks = tasksRes.data.map((r) => ({
          id: String(r.id),
          taskKey: String(r.task_key),
          title: String(r.title),
          description: String(r.description ?? ''),
          skillFocus: String(r.skill_focus),
          engineeringBranch:
            r.engineering_branch && r.engineering_branch !== 'other'
              ? (r.engineering_branch as LearningTaskRecord['engineeringBranch'])
              : undefined,
          priority: (r.priority ?? 'High') as LearningTaskRecord['priority'],
          estimatedHours: String(r.estimated_hours ?? '2-4 hrs'),
          status: (r.status ?? 'pending') as LearningTaskRecord['status'],
          createdByAgent: Boolean(r.created_by_agent ?? true),
          createdAt: String(r.created_at),
          completedAt: r.completed_at ? String(r.completed_at) : undefined,
        }));
      }

      // 6. Hydrate Longitudinal Progress Snapshots
      if (!snapshotsRes.error && snapshotsRes.data && snapshotsRes.data.length > 0) {
        const mappedSnapshots: ProgressSnapshot[] = snapshotsRes.data.map((r) => ({
          id: String(r.id),
          triggerEvent: String(r.trigger_event),
          previousAssessmentScore:
            r.previous_assessment_score !== null ? Number(r.previous_assessment_score) : null,
          currentAssessmentScore:
            r.current_assessment_score !== null ? Number(r.current_assessment_score) : null,
          scoreDelta: r.score_delta !== null ? Number(r.score_delta) : null,
          trend:
            r.score_delta === null
              ? 'baseline'
              : Number(r.score_delta) >= 3
                ? 'improving'
                : Number(r.score_delta) <= -3
                  ? 'declining'
                  : 'steady',
          verifiedSkillsCount: Number(r.verified_skills_count ?? 0),
          demonstratedSkillsCount: Number(r.demonstrated_skills_count ?? 0),
          selfReportedSkillsCount: Number(r.self_reported_skills_count ?? 0),
          developingSkillsCount: Number(r.developing_skills_count ?? 0),
          completedProjectsCount: Number(r.completed_projects_count ?? 0),
          weakAreaImprovements: Array.isArray(r.weak_area_improvements)
            ? r.weak_area_improvements
            : [],
          remainingGaps: Array.isArray(r.remaining_gaps) ? r.remaining_gaps : [],
          recordedAt: String(r.recorded_at),
        }));
        session.studentIntelligence.progressSnapshots = mappedSnapshots;
        session.studentIntelligence.latestProgress = mappedSnapshots[0] ?? null;
      }
    }
  } catch {
    // Gracefully keep workflow JSON state if an optional normalized table isn't applied yet
  }

  return session;
}

async function syncNormalizedTablesToSupabase(
  session: PersistedAgentSession,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const userId = session.userId ?? null;
  const intel = session.studentIntelligence;

  // 1. Unified agent_workflows upsert (idempotent by student_id PK)
  let { error: wfError } = await supabase.from('agent_workflows').upsert(
    {
      student_id: session.studentId,
      user_id: userId,
      target_role_id: session.memory.targetRoleId,
      engineering_branch: intel.profile?.engineeringBranch ?? session.memory.engineeringBranch ?? 'other',
      stage_statuses: session.stageStatuses,
      state_json: session,
      updated_at: session.updatedAt,
    },
    { onConflict: 'student_id' }
  );

  // Fallback for base schema.sql installations before incremental columns were added
  if (wfError && /column .* does not exist/i.test(wfError.message)) {
    const retry = await supabase.from('agent_workflows').upsert(
      {
        student_id: session.studentId,
        target_role_id: session.memory.targetRoleId,
        stage_statuses: session.stageStatuses,
        state_json: session,
        updated_at: session.updatedAt,
      },
      { onConflict: 'student_id' }
    );
    wfError = retry.error;
  }

  if (wfError) {
    lastSupabaseSyncError = `agent_workflows write failed: ${wfError.message}`;
    throw new Error(`Supabase agent_workflows upsert failed: ${wfError.message}`);
  }

  lastSupabaseSyncError = null;

  // 2. Sync normalized student_profiles (when userId exists for auth.users FK)
  if (intel.profile && userId) {
    await persistProfileToSupabase(session.studentId, userId, intel.profile, accessToken);
  }

  // 3. Sync roadmap_milestones if roadmapProgress is present
  if (intel.roadmapProgress) {
    await persistRoadmapProgressToSupabase(
      session.studentId,
      session.userId,
      intel.roadmapProgress,
      accessToken
    );
  }

  // 4. Sync 4-tier student_skills (deduplicated by unique (student_id, skill_name))
  if (intel.skillProfile.length > 0) {
    await supabase.from('student_skills').upsert(
      intel.skillProfile.map((s) => ({
        user_id: userId,
        student_id: session.studentId,
        skill_name: s.skillName,
        category: s.category,
        engineering_branch: s.engineeringBranch ?? 'other',
        status: s.status,
        claimed_score: s.claimedScore,
        demonstrated_score: s.demonstratedScore,
        verified_score: s.verifiedScore,
        evidence_source: s.evidenceSource,
        last_evaluated_at: s.lastEvaluatedAt,
        updated_at: session.updatedAt,
      })),
      { onConflict: 'student_id,skill_name' }
    );
  }

  // 5. Sync deduplicated learning_tasks (unique (student_id, task_key))
  if (intel.learningTasks.length > 0) {
    await supabase.from('learning_tasks').upsert(
      intel.learningTasks.map((t) => ({
        user_id: userId,
        student_id: session.studentId,
        task_key: t.taskKey,
        title: t.title,
        description: t.description,
        skill_focus: t.skillFocus,
        engineering_branch: t.engineeringBranch ?? 'other',
        priority: t.priority,
        estimated_hours: t.estimatedHours,
        status: t.status,
        created_by_agent: t.createdByAgent,
        completed_at: t.completedAt ?? null,
      })),
      { onConflict: 'student_id,task_key' }
    );
  }
}

/**
 * Explicit relational record writers (deduplicated by fingerprint) invoked when
 * concrete assessments, roadmap updates, project submissions, or progress snapshots occur.
 */
export async function persistAssessmentRecordToSupabase(
  studentId: string,
  userId: string | undefined,
  record: AssessmentHistoryRecord,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return;
  try {
    await supabase.from('assessment_sessions').upsert(
      {
        user_id: userId ?? null,
        student_id: studentId,
        role_id: record.roleId,
        engineering_branch: record.engineeringBranch ?? 'other',
        difficulty_level: record.difficultyLevel,
        total_score: record.totalScore,
        max_score: record.maxScore,
        percentage: record.percentage,
        demonstrated_skills: record.demonstratedSkills,
        questions_json: record.questionsAndAnswers.map((qa) => ({
          questionId: qa.questionId,
          skillTested: qa.skillTested,
          title: qa.title,
          prompt: qa.prompt,
          maxPoints: qa.maxPoints,
        })),
        answers_json: record.questionsAndAnswers.map((qa) => ({
          questionId: qa.questionId,
          studentResponse: qa.studentResponse,
          isCorrect: qa.isCorrect,
          scoreAwarded: qa.scoreAwarded,
          feedback: qa.feedback,
        })),
        dimension_scores: record.dimensionScores ?? {},
        strengths: record.strengths,
        weaknesses: record.weaknesses,
        next_adaptation_suggestion: record.nextAdaptationSuggestion,
        attempt_fingerprint: record.fingerprint,
        completed_at: record.completedAt,
      },
      { onConflict: 'student_id,attempt_fingerprint' }
    );
  } catch {
    // Do not block student experience if migration hasn't been applied yet
  }
}

export async function persistRoadmapProgressToSupabase(
  studentId: string,
  userId: string | undefined,
  progress: RoadmapProgressRecord,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return;
  try {
    const rowPayload = {
      user_id: userId ?? null,
      student_id: studentId,
      engineering_branch: progress.engineeringBranch ?? 'other',
      adaptation_reason: progress.adaptationReason ?? null,
      phases: progress.phases ?? [],
      completed_task_ids: progress.completedTaskIds,
      updated_at: progress.updatedAt ?? new Date().toISOString(),
    };

    const { error: upsertErr } = await supabase
      .from('roadmap_milestones')
      .upsert(rowPayload, { onConflict: 'student_id' });

    // If unique index on student_id hasn't been created yet, fall back to select + update/insert
    if (upsertErr) {
      const { data: existing } = await supabase
        .from('roadmap_milestones')
        .select('id')
        .eq('student_id', studentId)
        .limit(1)
        .maybeSingle();

      if (existing?.id) {
        await supabase.from('roadmap_milestones').update(rowPayload).eq('id', existing.id);
      } else {
        await supabase.from('roadmap_milestones').insert(rowPayload);
      }
    }
  } catch {
    // Gracefully continue via unified workflow JSON persistence
  }
}

export async function persistProjectSubmissionToSupabase(
  studentId: string,
  userId: string | undefined,
  record: ProjectSubmissionRecord,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return;
  try {
    await supabase.from('project_submissions').upsert(
      {
        user_id: userId ?? null,
        student_id: studentId,
        project_title: record.projectTitle,
        engineering_branch: record.engineeringBranch ?? 'other',
        submission_summary: record.submissionSummary,
        artifact_url: record.artifactUrl ?? null,
        completed_milestones: record.completedMilestones,
        overall_score: record.evaluation.overallScore,
        rubric_scores: record.evaluation.rubricScores,
        verified_skills_earned: record.evaluation.verifiedSkillsEarned,
        strengths: record.evaluation.strengths,
        improvement_areas: record.evaluation.improvementAreas,
        evaluator_feedback: record.evaluation.evaluatorFeedback,
        submission_fingerprint: record.fingerprint,
        evaluated_at: record.evaluatedAt,
      },
      { onConflict: 'student_id,submission_fingerprint' }
    );
  } catch {
    // Gracefully fall back to unified workflow persistence
  }
}

export async function persistProgressSnapshotToSupabase(
  studentId: string,
  userId: string | undefined,
  snapshot: ProgressSnapshot,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return;
  try {
    await supabase.from('progress_snapshots').insert({
      user_id: userId ?? null,
      student_id: studentId,
      trigger_event: snapshot.triggerEvent,
      previous_assessment_score: snapshot.previousAssessmentScore,
      current_assessment_score: snapshot.currentAssessmentScore,
      score_delta: snapshot.scoreDelta,
      verified_skills_count: snapshot.verifiedSkillsCount,
      demonstrated_skills_count: snapshot.demonstratedSkillsCount,
      self_reported_skills_count: snapshot.selfReportedSkillsCount,
      developing_skills_count: snapshot.developingSkillsCount,
      completed_projects_count: snapshot.completedProjectsCount,
      weak_area_improvements: snapshot.weakAreaImprovements,
      remaining_gaps: snapshot.remainingGaps,
      recorded_at: snapshot.recordedAt,
    });
  } catch {
    // Gracefully continue if optional migration table isn't provisioned yet
  }
}

export async function persistCircuitSubmissionToSupabase(
  studentId: string,
  userId: string | undefined,
  record: CircuitSubmissionRecord,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return;
  try {
    await supabase.from('circuit_submissions').upsert(
      {
        user_id: userId ?? null,
        student_id: studentId,
        engineering_branch: record.engineeringBranch,
        exercise_title: record.exerciseTitle,
        circuit_category: record.circuitCategory,
        selected_components: record.selectedComponents,
        netlist_or_design: record.netlistOrDesign,
        simulation_results_text: record.simulationResultsText ?? '',
        simulation_engine_used: record.simulationEngineUsed,
        overall_score: record.evaluation.overallScore,
        passed_bar: record.evaluation.passedVerificationBar,
        detected_errors: record.evaluation.detectedErrors,
        rubric_scores: record.evaluation.rubricScores,
        verified_skills_earned: record.evaluation.verifiedSkillsEarned,
        evaluator_feedback: record.evaluation.evaluatorFeedback,
        submission_fingerprint: record.fingerprint,
        evaluated_at: record.evaluatedAt,
      },
      { onConflict: 'student_id,submission_fingerprint' }
    );
  } catch {
    // Gracefully continue if incremental migration isn't provisioned yet
  }
}

export async function persistCareerReadinessToSupabase(
  studentId: string,
  userId: string | undefined,
  report: CareerReadinessReport,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return;
  try {
    await supabase.from('career_readiness_reports').insert({
      user_id: userId ?? null,
      student_id: studentId,
      engineering_branch: report.engineeringBranch,
      semester: report.semester ?? '',
      overall_readiness_score: report.overallReadinessScore,
      readiness_band: report.readinessBand,
      executive_summary: report.executiveSummary,
      target_role_matches: report.targetRoleMatches,
      missing_competencies: report.missingCompetencies,
      recommended_internships: report.recommendedInternshipsAndOpportunities,
      recommended_projects: report.recommendedNextProjects,
      reassessment_plan: report.reassessmentPlan,
      generated_at: report.generatedAt ?? new Date().toISOString(),
    });
  } catch {
    // Gracefully rely on unified workflow persistence
  }
}

export async function persistCoreLabSubmissionToSupabase(
  studentId: string,
  userId: string | undefined,
  record: CoreLabSubmissionRecord,
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase) return;
  try {
    await supabase.from('core_engineering_lab_submissions').upsert(
      {
        user_id: userId ?? null,
        student_id: studentId,
        engineering_branch: record.engineeringBranch,
        exercise_title: record.exerciseTitle,
        lab_category: record.labCategory,
        selected_materials_standards: record.selectedMaterialsOrStandards,
        design_solution: record.designSolution,
        calculations_or_measurements: record.calculationsOrMeasurements ?? '',
        overall_score: record.evaluation.overallScore,
        passed_bar: record.evaluation.passedVerificationBar,
        detected_errors: record.evaluation.detectedErrors,
        rubric_scores: record.evaluation.rubricScores,
        verified_skills_earned: record.evaluation.verifiedSkillsEarned,
        evaluator_feedback: record.evaluation.evaluatorFeedback,
        submission_fingerprint: record.fingerprint,
        evaluated_at: record.evaluatedAt,
      },
      { onConflict: 'student_id,submission_fingerprint' }
    );
  } catch {
    // Gracefully continue via unified workflow JSON persistence if migration not yet applied
  }
}

export async function persistSavedResourcesToSupabase(
  studentId: string,
  userId: string | undefined,
  resources: LearningResourceItem[],
  accessToken?: string
): Promise<void> {
  const { client: supabase } = getScopedSupabaseClient(accessToken);
  if (!supabase || resources.length === 0) return;
  try {
    await supabase.from('saved_learning_resources').upsert(
      resources.map((r) => ({
        user_id: userId ?? null,
        student_id: studentId,
        resource_key: r.resourceKey ?? `${r.title.toLowerCase().slice(0, 60)}::${r.url.slice(0, 80)}`,
        title: r.title,
        provider: r.provider,
        resource_type: r.resourceType,
        url: r.url,
        target_skill: r.targetSkill,
        engineering_branch: r.engineeringBranch,
        difficulty: r.difficulty,
        why_recommended: r.whyRecommended,
        source_mode: r.sourceMode,
        saved_at: r.savedAt ?? new Date().toISOString(),
      })),
      { onConflict: 'student_id,resource_key' }
    );
  } catch {
    // Gracefully continue via unified workflow JSON persistence if migration not yet applied
  }
}

export async function persistProfileToSupabase(
  studentId: string,
  userId: string | undefined,
  profile: StudentProfileRecord,
  accessToken?: string
): Promise<{ persistedToSupabase: boolean; rlsEnforced: boolean; error?: string }> {
  const { client: supabase, rlsEnforced } = getScopedSupabaseClient(accessToken);
  if (!supabase || !userId) {
    return { persistedToSupabase: false, rlsEnforced: false };
  }
  try {
    const resolvedCareer =
      profile.targetCareerRole?.trim() ||
      profile.careerAspirations?.desiredJobRoles?.[0]?.trim() ||
      '';
    const fullPayload = {
      id: userId,
      student_id: studentId,
      full_name: profile.fullName,
      email: profile.email ?? '',
      college: profile.university ?? '',
      university: profile.university ?? '',
      degree: profile.degree ?? '',
      graduation_year: profile.graduationYear ?? '',
      semester: profile.semester ?? '',
      country: profile.country ?? '',
      academic_category: profile.academicCategory ?? 'custom',
      discipline: profile.discipline ?? '',
      specialization: profile.specialisation ?? '',
      specialisation: profile.specialisation ?? '',
      academic_year: profile.academicYear ?? '',
      graduation_status: profile.graduationStatus ?? 'Studying',
      target_career_role: resolvedCareer,
      skills: profile.existingSkills ?? [],
      existing_skills: profile.existingSkills ?? [],
      interests: profile.learningInterests ?? [],
      learning_interests: profile.learningInterests ?? [],
      learning_level_preference: profile.learningLevelPreference ?? profile.currentSkillLevel,
      career_aspirations: {
        ...(profile.careerAspirations ?? {}),
        ...(resolvedCareer ? { targetCareerRole: resolvedCareer } : {}),
      },
      onboarding_completed: Boolean(profile.onboardingCompleted),
      profile_image_url: profile.profileImageUrl ?? '',
      bio: profile.bio ?? '',
      gpa: profile.gpa ?? '',
      location: profile.location ?? '',
      github_url: profile.githubUrl ?? '',
      linkedin_url: profile.linkedinUrl ?? '',
      portfolio_url: profile.portfolioUrl ?? '',
      target_role_id: profile.targetRoleId,
      engineering_branch: profile.engineeringBranch ?? 'other',
      custom_branch_name: profile.customBranchName ?? null,
      custom_skill_categories: profile.customSkillCategories,
      technical_interests: profile.technicalInterests,
      career_goals: profile.careerGoals,
      current_skill_level: profile.currentSkillLevel,
      weekly_study_hours: profile.weeklyStudyHours,
      open_to_recruiters: profile.openToRecruiters,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('student_profiles')
      .upsert(fullPayload, { onConflict: 'id' });

    if (!error) {
      return { persistedToSupabase: true, rlsEnforced };
    }

    // Graceful fallback if newly added alias columns haven't been migrated yet
    if (/column .* does not exist/i.test(error.message)) {
      const compatPayload = {
        id: userId,
        student_id: studentId,
        full_name: profile.fullName,
        email: profile.email ?? '',
        university: profile.university ?? '',
        degree: profile.degree ?? '',
        graduation_year: profile.graduationYear ?? '',
        semester: profile.semester ?? '',
        country: profile.country ?? '',
        academic_category: profile.academicCategory ?? 'custom',
        discipline: profile.discipline ?? '',
        specialisation: profile.specialisation ?? '',
        academic_year: profile.academicYear ?? '',
        graduation_status: profile.graduationStatus ?? 'Studying',
        existing_skills: profile.existingSkills ?? [],
        learning_interests: profile.learningInterests ?? [],
        learning_level_preference: profile.learningLevelPreference ?? profile.currentSkillLevel,
        career_aspirations: {
          ...(profile.careerAspirations ?? {}),
          ...(resolvedCareer ? { targetCareerRole: resolvedCareer } : {}),
        },
        onboarding_completed: Boolean(profile.onboardingCompleted),
        profile_image_url: profile.profileImageUrl ?? '',
        target_role_id: profile.targetRoleId,
        engineering_branch: profile.engineeringBranch ?? 'other',
        custom_branch_name: profile.customBranchName ?? null,
        custom_skill_categories: profile.customSkillCategories,
        technical_interests: profile.technicalInterests,
        career_goals: profile.careerGoals,
        current_skill_level: profile.currentSkillLevel,
        weekly_study_hours: profile.weeklyStudyHours,
        open_to_recruiters: profile.openToRecruiters,
        updated_at: new Date().toISOString(),
      };
      const { error: compatErr } = await supabase
        .from('student_profiles')
        .upsert(compatPayload, { onConflict: 'id' });
      if (!compatErr) {
        return { persistedToSupabase: true, rlsEnforced };
      }

      if (/column .* does not exist/i.test(compatErr.message)) {
        const legacyPayload = {
          id: userId,
          student_id: studentId,
          full_name: profile.fullName,
          university: profile.university,
          degree: profile.degree,
          semester: profile.semester ?? '',
          target_role_id: profile.targetRoleId,
          engineering_branch: profile.engineeringBranch ?? 'other',
          custom_branch_name: profile.customBranchName ?? null,
          custom_skill_categories: profile.customSkillCategories,
          technical_interests: profile.technicalInterests,
          career_goals: profile.careerGoals,
          current_skill_level: profile.currentSkillLevel,
          weekly_study_hours: profile.weeklyStudyHours,
          open_to_recruiters: profile.openToRecruiters,
          updated_at: new Date().toISOString(),
        };
        const { error: legErr } = await supabase
          .from('student_profiles')
          .upsert(legacyPayload, { onConflict: 'id' });
        return {
          persistedToSupabase: !legErr,
          rlsEnforced,
          error: legErr?.message,
        };
      }
      return { persistedToSupabase: false, rlsEnforced, error: compatErr.message };
    }

    return { persistedToSupabase: false, rlsEnforced, error: error.message };
  } catch (err) {
    return {
      persistedToSupabase: false,
      rlsEnforced,
      error: err instanceof Error ? err.message : 'Unable to persist student profile.',
    };
  }
}

export async function loadAgentSession(
  studentId: string,
  userId?: string,
  accessToken?: string
): Promise<PersistedAgentSession> {
  const sanitized = StudentIdSchema.parse(studentId);

  let supabaseFailed = false;
  let remoteSession: PersistedAgentSession | null = null;
  if (isSupabaseConfigured()) {
    try {
      const remote = await loadFromSupabase(sanitized, userId, accessToken);
      if (remote) {
        remoteSession = { ...remote, persistenceMode: 'supabase' };
      }
    } catch {
      supabaseFailed = true;
      // Fall back transparently to isolated local server store if Supabase table not yet provisioned
    }
  }

  let localSession: PersistedAgentSession | null = null;
  const filePath = getSafeSessionFilePath(sanitized);
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedAgentSession>;
      localSession = normalizeLoadedSession(parsed, sanitized, userId, 'local_server_store');
    } catch {
      localSession = null;
    }
  }

  if (remoteSession && localSession) {
    const remoteTs = Date.parse(remoteSession.updatedAt || '') || 0;
    const localTs = Date.parse(localSession.updatedAt || '') || 0;
    return localTs > remoteTs ? localSession : remoteSession;
  }
  if (remoteSession) return remoteSession;
  if (localSession) return localSession;

  const fresh = createDefaultSession(sanitized, userId);
  return supabaseFailed ? { ...fresh, persistenceMode: 'local_server_store' } : fresh;
}

export async function saveAgentSession(
  session: PersistedAgentSession,
  accessToken?: string
): Promise<PersistedAgentSession> {
  const updated: PersistedAgentSession = {
    ...session,
    updatedAt: new Date().toISOString(),
    persistenceMode: isSupabaseConfigured() ? 'supabase' : 'local_server_store',
    activities: session.activities.slice(0, 50),
    chatHistory: session.chatHistory.slice(-30),
    studentIntelligence: {
      ...createEmptyStudentIntelligence(),
      ...(session.studentIntelligence ?? {}),
    },
  };

  if (isSupabaseConfigured()) {
    try {
      await syncNormalizedTablesToSupabase(updated, accessToken);
    } catch {
      updated.persistenceMode = 'local_server_store';
    }
  }

  // Always write isolated local server cache so sessions restore reliably across reloads & logins
  try {
    const filePath = getSafeSessionFilePath(updated.studentId);
    fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), 'utf-8');
  } catch {
    // Non-fatal if filesystem is read-only
  }

  return updated;
}

/**
 * Verifies real cross-session persistence (write -> fresh reload) for the caller's
 * isolated workspace across Profile, Assessment History, and Roadmap Progress without
 * overwriting real student data.
 */
export async function verifyPersistenceRoundTrip(identity: ResolvedStudentIdentity): Promise<{
  verified: boolean;
  persistenceMode: 'supabase' | 'local_server_store';
  rlsEnforced: boolean;
  authenticated: boolean;
  studentId: string;
  checks: {
    profilePersisted: boolean;
    assessmentHistoryPersisted: boolean;
    roadmapProgressPersisted: boolean;
  };
  diagnosticNote: string;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  const current = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
  const { rlsEnforced } = getScopedSupabaseClient(identity.accessToken);

  const saved = await saveAgentSession(current, identity.accessToken);
  const reloaded = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);

  const verified =
    reloaded.studentId === identity.studentId &&
    reloaded.updatedAt === saved.updatedAt &&
    reloaded.persistenceMode === saved.persistenceMode;

  const diagnosticNote =
    saved.persistenceMode === 'supabase'
      ? rlsEnforced
        ? 'Verified live Supabase PostgreSQL round-trip with active Row Level Security (auth.uid()).'
        : 'Verified live Supabase PostgreSQL round-trip via server client. Sign in with a Supabase account to exercise per-user RLS policies.'
      : lastSupabaseSyncError
        ? `Persisted via isolated server store fallback. Supabase sync reported: ${lastSupabaseSyncError}`
        : 'Persisted via isolated local server store (Supabase credentials not active for writes).';

  return {
    verified,
    persistenceMode: saved.persistenceMode,
    rlsEnforced: saved.persistenceMode === 'supabase' && rlsEnforced,
    authenticated: identity.authenticated,
    studentId: identity.studentId,
    checks: {
      profilePersisted: Boolean(reloaded.studentIntelligence.profile),
      assessmentHistoryPersisted: reloaded.studentIntelligence.assessmentHistory.length > 0,
      roadmapProgressPersisted: Boolean(reloaded.studentIntelligence.roadmapProgress),
    },
    diagnosticNote,
    checkedAt,
  };
}

export function appendSessionActivity(
  session: PersistedAgentSession,
  stage: WorkflowStageId | 'orchestrator',
  label: string,
  detail: string,
  status: AgentActivityEvent['status'],
  toolName?: string
): PersistedAgentSession {
  const event: AgentActivityEvent = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    stage,
    label,
    detail,
    status,
    timestamp: new Date().toISOString(),
    toolName,
  };
  return {
    ...session,
    activities: [event, ...session.activities].slice(0, 50),
  };
}
