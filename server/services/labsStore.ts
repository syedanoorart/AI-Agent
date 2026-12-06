import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createAuthenticatedSupabaseClient,
  getSupabaseAdminClient,
  isSupabaseConfigured,
  type ResolvedStudentIdentity,
} from './supabaseStore.ts';
import { buildLabSeedBundle, deterministicUuid } from '../data/labsCatalogSeed.ts';
import type {
  DegreeRecord,
  LabAssessmentRecord,
  LabAssessmentResultRecord,
  LabDifficulty,
  LabEnrollmentRecord,
  LabEnrollmentStatus,
  LabProgressRecord,
  LabPublicationStatus,
  LabRecord,
  LabStepRecord,
  LabSubmissionRecord,
  LabType,
  SpecializationRecord,
  SubjectRecord,
} from '../lib/labsSchemas.ts';
import type { StudentProfileRecord } from '../lib/schemas.ts';
import { resolveEffectiveSkillLevel } from '../lib/learningLevel.ts';

const FALLBACK_DIR = path.resolve(process.cwd(), '.skillpilot_data', 'labs');
const FALLBACK_CATALOG_FILE = path.join(FALLBACK_DIR, 'catalog_store.json');
const FALLBACK_STUDENT_FILE = (studentId: string) =>
  path.join(FALLBACK_DIR, `student_${studentId.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);

interface LocalCatalogStore {
  degrees: DegreeRecord[];
  specializations: SpecializationRecord[];
  subjects: SubjectRecord[];
  labs: LabRecord[];
  steps: LabStepRecord[];
  assessments: LabAssessmentRecord[];
}

interface LocalStudentLabStore {
  enrollments: LabEnrollmentRecord[];
  progress: LabProgressRecord[];
  submissions: LabSubmissionRecord[];
  assessmentResults: LabAssessmentResultRecord[];
}

let cachedSupabaseTablesStatus: { ready: boolean; checkedAt: number; error?: string } | null = null;
let supabaseSeedAttempted = false;

function ensureFallbackDir(): void {
  fs.mkdirSync(FALLBACK_DIR, { recursive: true });
}

function readLocalCatalogStore(): LocalCatalogStore {
  ensureFallbackDir();
  const seed = buildLabSeedBundle();
  if (!fs.existsSync(FALLBACK_CATALOG_FILE)) {
    fs.writeFileSync(FALLBACK_CATALOG_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(FALLBACK_CATALOG_FILE, 'utf8')) as Partial<LocalCatalogStore>;
    // Ensure seed entries exist alongside any AI-generated labs
    const mergeById = <T extends { id: string }>(base: T[], extra?: T[]): T[] => {
      const map = new Map<string, T>();
      for (const item of base) map.set(item.id, item);
      for (const item of extra ?? []) map.set(item.id, item);
      return Array.from(map.values());
    };
    return {
      degrees: mergeById(seed.degrees, parsed.degrees),
      specializations: mergeById(seed.specializations, parsed.specializations),
      subjects: mergeById(seed.subjects, parsed.subjects),
      labs: mergeById(seed.labs, parsed.labs),
      steps: mergeById(seed.steps, parsed.steps),
      assessments: mergeById(seed.assessments, parsed.assessments),
    };
  } catch {
    return seed;
  }
}

function writeLocalCatalogStore(store: LocalCatalogStore): void {
  ensureFallbackDir();
  fs.writeFileSync(FALLBACK_CATALOG_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function readLocalStudentStore(studentId: string): LocalStudentLabStore {
  ensureFallbackDir();
  const filePath = FALLBACK_STUDENT_FILE(studentId);
  if (!fs.existsSync(filePath)) {
    return { enrollments: [], progress: [], submissions: [], assessmentResults: [] };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<LocalStudentLabStore>;
    return {
      enrollments: Array.isArray(parsed.enrollments) ? parsed.enrollments : [],
      progress: Array.isArray(parsed.progress) ? parsed.progress : [],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      assessmentResults: Array.isArray(parsed.assessmentResults) ? parsed.assessmentResults : [],
    };
  } catch {
    return { enrollments: [], progress: [], submissions: [], assessmentResults: [] };
  }
}

function writeLocalStudentStore(studentId: string, store: LocalStudentLabStore): void {
  ensureFallbackDir();
  fs.writeFileSync(FALLBACK_STUDENT_FILE(studentId), JSON.stringify(store, null, 2), 'utf8');
}

function getScopedClient(identity?: ResolvedStudentIdentity): {
  client: SupabaseClient | null;
  rlsEnforced: boolean;
} {
  if (identity?.accessToken) {
    const rlsClient = createAuthenticatedSupabaseClient(identity.accessToken);
    if (rlsClient) return { client: rlsClient, rlsEnforced: true };
  }
  return { client: getSupabaseAdminClient(), rlsEnforced: false };
}

/**
 * Checks whether the 10 normalized Labs tables exist in the configured Supabase project.
 * Caches result for 45 seconds so repeated API calls stay fast, unless forceRefresh is true.
 */
export async function checkSupabaseLabsReady(
  forceRefresh = false,
  identity?: ResolvedStudentIdentity
): Promise<{
  supabaseConfigured: boolean;
  tablesReady: boolean;
  storageMode: 'supabase' | 'server_fallback';
  migrationPath: string;
  error?: string;
}> {
  const migrationPath = 'supabase/migrations/20261204_universal_labs_module.sql';
  const configured = isSupabaseConfigured();
  if (!configured) {
    return {
      supabaseConfigured: false,
      tablesReady: false,
      storageMode: 'server_fallback',
      migrationPath,
      error: 'Supabase credentials are not configured on the server.',
    };
  }

  if (
    !forceRefresh &&
    cachedSupabaseTablesStatus &&
    Date.now() - cachedSupabaseTablesStatus.checkedAt < 45_000
  ) {
    return {
      supabaseConfigured: true,
      tablesReady: cachedSupabaseTablesStatus.ready,
      storageMode: cachedSupabaseTablesStatus.ready ? 'supabase' : 'server_fallback',
      migrationPath:
        cachedSupabaseTablesStatus.error && /permission denied/i.test(cachedSupabaseTablesStatus.error)
          ? 'supabase/migrations/20261204_permanent_profiles_and_grants.sql'
          : migrationPath,
      error: cachedSupabaseTablesStatus.error,
    };
  }

  const admin = getSupabaseAdminClient();
  const scoped = identity?.accessToken ? createAuthenticatedSupabaseClient(identity.accessToken) : null;
  const probeClient = admin || scoped;

  if (!probeClient) {
    cachedSupabaseTablesStatus = {
      ready: false,
      checkedAt: Date.now(),
      error: 'Supabase client unavailable.',
    };
    return {
      supabaseConfigured: true,
      tablesReady: false,
      storageMode: 'server_fallback',
      migrationPath,
      error: cachedSupabaseTablesStatus.error,
    };
  }

  try {
    const [degRes, labRes, progRes] = await Promise.all([
      probeClient.from('degrees').select('id').limit(1),
      probeClient.from('labs').select('id').limit(1),
      probeClient.from('lab_progress').select('id').limit(1),
    ]);
    const err = degRes.error || labRes.error || progRes.error;
    if (err) {
      const isPermDenied = /permission denied|insufficient_privilege|42501/i.test(err.message);
      const helpfulError = isPermDenied
        ? `${err.message} — Run supabase/migrations/20261204_permanent_profiles_and_grants.sql in Supabase SQL Editor (and verify SUPABASE_SERVICE_ROLE_KEY is your Service Role / Secret key).`
        : err.message;
      cachedSupabaseTablesStatus = {
        ready: false,
        checkedAt: Date.now(),
        error: helpfulError,
      };
      return {
        supabaseConfigured: true,
        tablesReady: false,
        storageMode: 'server_fallback',
        migrationPath: isPermDenied
          ? 'supabase/migrations/20261204_permanent_profiles_and_grants.sql'
          : migrationPath,
        error: helpfulError,
      };
    }

    cachedSupabaseTablesStatus = { ready: true, checkedAt: Date.now() };
    if (admin) {
      await ensureSupabaseCatalogSeeded(admin);
    }
    return {
      supabaseConfigured: true,
      tablesReady: true,
      storageMode: 'supabase',
      migrationPath,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to probe Supabase labs schema.';
    cachedSupabaseTablesStatus = { ready: false, checkedAt: Date.now(), error: msg };
    return {
      supabaseConfigured: true,
      tablesReady: false,
      storageMode: 'server_fallback',
      migrationPath,
      error: msg,
    };
  }
}

async function ensureSupabaseCatalogSeeded(admin: SupabaseClient): Promise<void> {
  if (supabaseSeedAttempted) return;
  supabaseSeedAttempted = true;
  try {
    const { count } = await admin.from('degrees').select('id', { count: 'exact', head: true });
    if ((count ?? 0) > 0) return;

    const seed = buildLabSeedBundle();
    await admin.from('degrees').upsert(
      seed.degrees.map((d) => ({
        id: d.id,
        slug: d.slug,
        name: d.name,
        category: d.category,
        description: d.description,
        is_active: d.isActive,
      })),
      { onConflict: 'slug' }
    );

    await admin.from('specializations').upsert(
      seed.specializations.map((sp) => ({
        id: sp.id,
        degree_id: sp.degreeId,
        slug: sp.slug,
        name: sp.name,
        description: sp.description,
      })),
      { onConflict: 'slug' }
    );

    await admin.from('subjects').upsert(
      seed.subjects.map((sub) => ({
        id: sub.id,
        specialization_id: sub.specializationId,
        slug: sub.slug,
        name: sub.name,
        semester: sub.semester,
        description: sub.description,
      })),
      { onConflict: 'slug' }
    );

    await admin.from('labs').upsert(
      seed.labs.map((l) => ({
        id: l.id,
        slug: l.slug,
        title: l.title,
        description: l.description,
        degree_id: l.degreeId,
        specialization_id: l.specializationId,
        subject_id: l.subjectId,
        difficulty: l.difficulty,
        lab_type: l.labType,
        learning_objectives: l.learningObjectives,
        instructions: l.instructions,
        practical_task: l.practicalTask,
        expected_outcome: l.expectedOutcome,
        tools_required: l.toolsRequired,
        hints: l.hints,
        interactive_config: l.interactiveConfig,
        assessment_config: l.assessmentConfig,
        estimated_duration: l.estimatedDuration,
        generated_by_ai: l.generatedByAi,
        publication_status: l.publicationStatus,
      })),
      { onConflict: 'slug' }
    );

    await admin.from('lab_steps').upsert(
      seed.steps.map((s) => ({
        id: s.id,
        lab_id: s.labId,
        step_number: s.stepNumber,
        title: s.title,
        instructions: s.instructions,
        expected_outcome: s.expectedOutcome,
        hint: s.hint,
      })),
      { onConflict: 'lab_id,step_number' }
    );

    await admin.from('lab_assessments').upsert(
      seed.assessments.map((a) => ({
        id: a.id,
        lab_id: a.labId,
        questions: a.questions,
        evaluation_rubric: a.evaluationRubric,
        total_marks: a.totalMarks,
        passing_score: a.passingScore,
      })),
      { onConflict: 'lab_id' }
    );
  } catch (err) {
    console.warn('[labsStore] Auto-seed into Supabase skipped:', err instanceof Error ? err.message : err);
    supabaseSeedAttempted = false;
  }
}

function mapLabRow(row: Record<string, unknown>): LabRecord {
  return {
    id: String(row.id),
    slug: String(row.slug ?? ''),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    degreeId: String(row.degree_id ?? ''),
    specializationId: String(row.specialization_id ?? ''),
    subjectId: String(row.subject_id ?? ''),
    difficulty: (row.difficulty as LabDifficulty) || 'Beginner',
    labType: (row.lab_type as LabType) || 'project_based_lab',
    learningObjectives: Array.isArray(row.learning_objectives) ? (row.learning_objectives as string[]) : [],
    instructions: Array.isArray(row.instructions) ? (row.instructions as string[]) : [],
    practicalTask: String(row.practical_task ?? ''),
    expectedOutcome: String(row.expected_outcome ?? ''),
    toolsRequired: Array.isArray(row.tools_required) ? (row.tools_required as string[]) : [],
    hints: Array.isArray(row.hints) ? (row.hints as string[]) : [],
    interactiveConfig: (row.interactive_config as LabRecord['interactiveConfig']) || { mode: 'worksheet' },
    assessmentConfig: (row.assessment_config as LabRecord['assessmentConfig']) || {
      passingScore: 60,
      totalMarks: 100,
      hasObjectiveQuestions: true,
      hasPracticalRubric: true,
    },
    estimatedDuration: String(row.estimated_duration ?? '45 mins'),
    generatedByAi: Boolean(row.generated_by_ai),
    publicationStatus: (row.publication_status as LabPublicationStatus) || 'published',
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function loadLabsCatalog(
  identity?: ResolvedStudentIdentity,
  forceRefresh = false
): Promise<{
  degrees: DegreeRecord[];
  specializations: SpecializationRecord[];
  subjects: SubjectRecord[];
  labs: LabRecord[];
  storageStatus: Awaited<ReturnType<typeof checkSupabaseLabsReady>>;
}> {
  const storageStatus = await checkSupabaseLabsReady(forceRefresh, identity);
  if (storageStatus.tablesReady) {
    const { client } = getScopedClient(identity);
    if (client) {
      const [degRes, specRes, subRes, labRes] = await Promise.all([
        client.from('degrees').select('*').eq('is_active', true).order('category').order('name'),
        client.from('specializations').select('*').order('name'),
        client.from('subjects').select('*').order('semester').order('name'),
        client.from('labs').select('*').eq('publication_status', 'published').order('created_at', { ascending: false }),
      ]);
      if (!degRes.error && !specRes.error && !subRes.error && !labRes.error) {
        return {
          degrees: (degRes.data ?? []).map((r) => ({
            id: String(r.id),
            slug: String(r.slug),
            name: String(r.name),
            category: String(r.category),
            description: String(r.description ?? ''),
            isActive: Boolean(r.is_active),
          })),
          specializations: (specRes.data ?? []).map((r) => ({
            id: String(r.id),
            degreeId: String(r.degree_id),
            slug: String(r.slug),
            name: String(r.name),
            description: String(r.description ?? ''),
          })),
          subjects: (subRes.data ?? []).map((r) => ({
            id: String(r.id),
            specializationId: String(r.specialization_id),
            slug: String(r.slug),
            name: String(r.name),
            semester: String(r.semester ?? 'Semester 1'),
            description: String(r.description ?? ''),
          })),
          labs: (labRes.data ?? []).map((r) => mapLabRow(r as Record<string, unknown>)),
          storageStatus,
        };
      }
    }
  }

  const local = readLocalCatalogStore();
  return {
    degrees: local.degrees.filter((d) => d.isActive),
    specializations: local.specializations,
    subjects: local.subjects,
    labs: local.labs.filter((l) => l.publicationStatus === 'published'),
    storageStatus,
  };
}

export async function loadStudentLabRecords(identity: ResolvedStudentIdentity): Promise<LocalStudentLabStore> {
  const storageStatus = await checkSupabaseLabsReady();
  if (storageStatus.tablesReady) {
    const { client } = getScopedClient(identity);
    if (client) {
      const filterCol = identity.userId ? 'user_id' : 'student_id';
      const filterVal = identity.userId ?? identity.studentId;
      const [enrRes, progRes, subRes, asmtRes] = await Promise.all([
        client.from('lab_enrollments').select('*').eq(filterCol, filterVal).order('last_accessed_at', { ascending: false }),
        client.from('lab_progress').select('*').eq(filterCol, filterVal).order('updated_at', { ascending: false }),
        client.from('lab_submissions').select('*').eq(filterCol, filterVal).order('submitted_at', { ascending: false }),
        client.from('lab_assessment_results').select('*').eq(filterCol, filterVal).order('completed_at', { ascending: false }),
      ]);
      if (!enrRes.error && !progRes.error && !subRes.error && !asmtRes.error) {
        return {
          enrollments: (enrRes.data ?? []).map((r) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            studentId: String(r.student_id),
            labId: String(r.lab_id),
            status: r.status as LabEnrollmentStatus,
            startedAt: String(r.started_at),
            lastAccessedAt: String(r.last_accessed_at),
            completedAt: r.completed_at ? String(r.completed_at) : null,
          })),
          progress: (progRes.data ?? []).map((r) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            studentId: String(r.student_id),
            labId: String(r.lab_id),
            completedSteps: Array.isArray(r.completed_steps) ? (r.completed_steps as number[]) : [],
            progressPercentage: Number(r.progress_percentage ?? 0),
            workspaceState: (r.workspace_state as Record<string, unknown>) ?? {},
            updatedAt: String(r.updated_at),
          })),
          submissions: (subRes.data ?? []).map((r) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            studentId: String(r.student_id),
            labId: String(r.lab_id),
            submissionContent: (r.submission_content as LabSubmissionRecord['submissionContent']) ?? {
              practicalResponse: '',
            },
            submissionFingerprint: String(r.submission_fingerprint ?? ''),
            score: Number(r.score ?? 0),
            passed: Boolean(r.passed),
            feedback: String(r.feedback ?? ''),
            rubricBreakdown: Array.isArray(r.rubric_breakdown) ? r.rubric_breakdown : [],
            submittedAt: String(r.submitted_at),
          })),
          assessmentResults: (asmtRes.data ?? []).map((r) => ({
            id: String(r.id),
            userId: r.user_id ? String(r.user_id) : null,
            studentId: String(r.student_id),
            labId: String(r.lab_id),
            answers: (r.answers as LabAssessmentResultRecord['answers']) ?? {
              mcqAnswers: {},
              shortAnswers: {},
              practicalResponse: '',
            },
            objectiveScore: Number(r.objective_score ?? 0),
            subjectiveScore: Number(r.subjective_score ?? 0),
            score: Number(r.score ?? 0),
            totalMarks: Number(r.total_marks ?? 100),
            passed: Boolean(r.passed),
            feedback: String(r.feedback ?? ''),
            questionBreakdown: Array.isArray(r.question_breakdown) ? r.question_breakdown : [],
            areasForImprovement: Array.isArray(r.areas_for_improvement) ? r.areas_for_improvement : [],
            completedAt: String(r.completed_at),
          })),
        };
      }
    }
  }

  return readLocalStudentStore(identity.studentId);
}

export async function loadLabDetailById(
  labId: string,
  identity: ResolvedStudentIdentity
): Promise<{
  lab: LabRecord;
  steps: LabStepRecord[];
  assessment: LabAssessmentRecord | null;
  degree: DegreeRecord | null;
  specialization: SpecializationRecord | null;
  subject: SubjectRecord | null;
  enrollment: LabEnrollmentRecord | null;
  progress: LabProgressRecord | null;
  submissions: LabSubmissionRecord[];
  assessmentResults: LabAssessmentResultRecord[];
} | null> {
  const catalog = await loadLabsCatalog(identity);
  const lab = catalog.labs.find((l) => l.id === labId || l.slug === labId);
  if (!lab) return null;

  let steps: LabStepRecord[] = [];
  let assessment: LabAssessmentRecord | null = null;

  if (catalog.storageStatus.tablesReady) {
    const { client } = getScopedClient(identity);
    if (client) {
      const [stRes, asRes] = await Promise.all([
        client.from('lab_steps').select('*').eq('lab_id', lab.id).order('step_number', { ascending: true }),
        client.from('lab_assessments').select('*').eq('lab_id', lab.id).maybeSingle(),
      ]);
      if (!stRes.error && stRes.data) {
        steps = stRes.data.map((r) => ({
          id: String(r.id),
          labId: String(r.lab_id),
          stepNumber: Number(r.step_number),
          title: String(r.title),
          instructions: String(r.instructions),
          expectedOutcome: String(r.expected_outcome ?? ''),
          hint: String(r.hint ?? ''),
        }));
      }
      if (!asRes.error && asRes.data) {
        assessment = {
          id: String(asRes.data.id),
          labId: String(asRes.data.lab_id),
          questions: Array.isArray(asRes.data.questions) ? asRes.data.questions : [],
          evaluationRubric: Array.isArray(asRes.data.evaluation_rubric) ? asRes.data.evaluation_rubric : [],
          totalMarks: Number(asRes.data.total_marks ?? 100),
          passingScore: Number(asRes.data.passing_score ?? 60),
        };
      }
    }
  } else {
    const local = readLocalCatalogStore();
    steps = local.steps
      .filter((s) => s.labId === lab.id)
      .sort((a, b) => a.stepNumber - b.stepNumber);
    assessment = local.assessments.find((a) => a.labId === lab.id) ?? null;
  }

  const studentRecords = await loadStudentLabRecords(identity);
  return {
    lab,
    steps,
    assessment,
    degree: catalog.degrees.find((d) => d.id === lab.degreeId) ?? null,
    specialization: catalog.specializations.find((s) => s.id === lab.specializationId) ?? null,
    subject: catalog.subjects.find((s) => s.id === lab.subjectId) ?? null,
    enrollment: studentRecords.enrollments.find((e) => e.labId === lab.id) ?? null,
    progress: studentRecords.progress.find((p) => p.labId === lab.id) ?? null,
    submissions: studentRecords.submissions.filter((s) => s.labId === lab.id),
    assessmentResults: studentRecords.assessmentResults.filter((r) => r.labId === lab.id),
  };
}

/**
 * Starts or resumes a lab enrollment without falsely marking it completed.
 */
export async function startOrTouchLabEnrollment(
  labId: string,
  identity: ResolvedStudentIdentity
): Promise<{ enrollment: LabEnrollmentRecord; progress: LabProgressRecord }> {
  const nowIso = new Date().toISOString();
  const storageStatus = await checkSupabaseLabsReady();
  const studentRecords = await loadStudentLabRecords(identity);
  const existingEnrollment = studentRecords.enrollments.find((e) => e.labId === labId);
  const existingProgress = studentRecords.progress.find((p) => p.labId === labId);

  const enrollment: LabEnrollmentRecord = existingEnrollment
    ? { ...existingEnrollment, lastAccessedAt: nowIso }
    : {
        id: crypto.randomUUID(),
        userId: identity.userId ?? null,
        studentId: identity.studentId,
        labId,
        status: 'in_progress',
        startedAt: nowIso,
        lastAccessedAt: nowIso,
        completedAt: null,
      };

  const progress: LabProgressRecord = existingProgress ?? {
    id: crypto.randomUUID(),
    userId: identity.userId ?? null,
    studentId: identity.studentId,
    labId,
    completedSteps: [],
    progressPercentage: 0,
    workspaceState: {},
    updatedAt: nowIso,
  };

  if (storageStatus.tablesReady) {
    const { client } = getScopedClient(identity);
    if (client) {
      await client.from('lab_enrollments').upsert(
        {
          id: enrollment.id,
          user_id: identity.userId ?? null,
          student_id: identity.studentId,
          lab_id: labId,
          status: enrollment.status,
          started_at: enrollment.startedAt,
          last_accessed_at: nowIso,
          completed_at: enrollment.completedAt ?? null,
        },
        { onConflict: 'student_id,lab_id' }
      );
      await client.from('lab_progress').upsert(
        {
          id: progress.id,
          user_id: identity.userId ?? null,
          student_id: identity.studentId,
          lab_id: labId,
          completed_steps: progress.completedSteps,
          progress_percentage: progress.progressPercentage,
          workspace_state: progress.workspaceState,
          updated_at: nowIso,
        },
        { onConflict: 'student_id,lab_id' }
      );
      return { enrollment, progress };
    }
  }

  const nextStore: LocalStudentLabStore = {
    ...studentRecords,
    enrollments: [enrollment, ...studentRecords.enrollments.filter((e) => e.labId !== labId)],
    progress: [progress, ...studentRecords.progress.filter((p) => p.labId !== labId)],
  };
  writeLocalStudentStore(identity.studentId, nextStore);
  return { enrollment, progress };
}

/**
 * Updates step completion and workspace draft. Caps progress at 90% until assessment is passed
 * so opening or ticking steps alone NEVER marks a lab as completed.
 */
export async function saveStudentLabProgress(params: {
  labId: string;
  totalSteps: number;
  completedSteps: number[];
  workspaceState?: Record<string, unknown>;
  identity: ResolvedStudentIdentity;
}): Promise<{ progress: LabProgressRecord; enrollment: LabEnrollmentRecord }> {
  const nowIso = new Date().toISOString();
  const uniqueSteps = Array.from(
    new Set(params.completedSteps.filter((n) => Number.isInteger(n) && n >= 1 && n <= Math.max(params.totalSteps, 1)))
  ).sort((a, b) => a - b);

  const studentRecords = await loadStudentLabRecords(params.identity);
  const existingEnrollment = studentRecords.enrollments.find((e) => e.labId === params.labId);
  const existingProgress = studentRecords.progress.find((p) => p.labId === params.labId);
  const alreadyCompleted = existingEnrollment?.status === 'completed';

  const stepRatio = params.totalSteps > 0 ? uniqueSteps.length / params.totalSteps : 0;
  // Cap at 90% until student actually passes the practical assessment
  const progressPercentage = alreadyCompleted
    ? 100
    : Math.min(90, Math.round(stepRatio * 90));

  const enrollment: LabEnrollmentRecord = existingEnrollment
    ? { ...existingEnrollment, lastAccessedAt: nowIso }
    : {
        id: crypto.randomUUID(),
        userId: params.identity.userId ?? null,
        studentId: params.identity.studentId,
        labId: params.labId,
        status: 'in_progress',
        startedAt: nowIso,
        lastAccessedAt: nowIso,
        completedAt: null,
      };

  const progress: LabProgressRecord = {
    id: existingProgress?.id ?? crypto.randomUUID(),
    userId: params.identity.userId ?? null,
    studentId: params.identity.studentId,
    labId: params.labId,
    completedSteps: uniqueSteps,
    progressPercentage,
    workspaceState: params.workspaceState ?? existingProgress?.workspaceState ?? {},
    updatedAt: nowIso,
  };

  const storageStatus = await checkSupabaseLabsReady();
  if (storageStatus.tablesReady) {
    const { client } = getScopedClient(params.identity);
    if (client) {
      await Promise.all([
        client.from('lab_enrollments').upsert(
          {
            id: enrollment.id,
            user_id: params.identity.userId ?? null,
            student_id: params.identity.studentId,
            lab_id: params.labId,
            status: enrollment.status,
            started_at: enrollment.startedAt,
            last_accessed_at: nowIso,
            completed_at: enrollment.completedAt ?? null,
          },
          { onConflict: 'student_id,lab_id' }
        ),
        client.from('lab_progress').upsert(
          {
            id: progress.id,
            user_id: params.identity.userId ?? null,
            student_id: params.identity.studentId,
            lab_id: params.labId,
            completed_steps: progress.completedSteps,
            progress_percentage: progress.progressPercentage,
            workspace_state: progress.workspaceState,
            updated_at: nowIso,
          },
          { onConflict: 'student_id,lab_id' }
        ),
      ]);
      return { progress, enrollment };
    }
  }

  writeLocalStudentStore(params.identity.studentId, {
    ...studentRecords,
    enrollments: [enrollment, ...studentRecords.enrollments.filter((e) => e.labId !== params.labId)],
    progress: [progress, ...studentRecords.progress.filter((p) => p.labId !== params.labId)],
  });
  return { progress, enrollment };
}

export function computeLabSubmissionFingerprint(payload: {
  labId: string;
  practicalResponse: string;
  mcqAnswers: Record<string, number>;
  shortAnswers: Record<string, string>;
}): string {
  const normalized = JSON.stringify({
    labId: payload.labId,
    practical: payload.practicalResponse.trim().toLowerCase(),
    mcq: Object.entries(payload.mcqAnswers).sort(([a], [b]) => a.localeCompare(b)),
    short: Object.entries(payload.shortAnswers)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, v.trim().toLowerCase()]),
  });
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex').slice(0, 32);
}

/**
 * Persists a graded lab submission + assessment result and updates enrollment & progress.
 * Marks status = 'completed' and progress = 100% ONLY when `passed === true`.
 */
export async function persistGradedLabSubmission(params: {
  identity: ResolvedStudentIdentity;
  labId: string;
  totalSteps: number;
  submission: LabSubmissionRecord;
  assessmentResult: LabAssessmentResultRecord;
}): Promise<{
  enrollment: LabEnrollmentRecord;
  progress: LabProgressRecord;
  duplicate: boolean;
}> {
  const nowIso = new Date().toISOString();
  const studentRecords = await loadStudentLabRecords(params.identity);

  const duplicateSubmission = studentRecords.submissions.find(
    (s) => s.labId === params.labId && s.submissionFingerprint === params.submission.submissionFingerprint
  );
  if (duplicateSubmission) {
    const existingEnrollment = studentRecords.enrollments.find((e) => e.labId === params.labId)!;
    const existingProgress = studentRecords.progress.find((p) => p.labId === params.labId)!;
    return {
      enrollment: existingEnrollment,
      progress: existingProgress,
      duplicate: true,
    };
  }

  const existingEnrollment = studentRecords.enrollments.find((e) => e.labId === params.labId);
  const existingProgress = studentRecords.progress.find((p) => p.labId === params.labId);
  const isNowCompleted = params.submission.passed || existingEnrollment?.status === 'completed';

  const enrollment: LabEnrollmentRecord = {
    id: existingEnrollment?.id ?? crypto.randomUUID(),
    userId: params.identity.userId ?? null,
    studentId: params.identity.studentId,
    labId: params.labId,
    status: isNowCompleted ? 'completed' : 'submitted',
    startedAt: existingEnrollment?.startedAt ?? nowIso,
    lastAccessedAt: nowIso,
    completedAt: isNowCompleted ? existingEnrollment?.completedAt ?? nowIso : null,
  };

  const allStepNumbers = Array.from({ length: Math.max(params.totalSteps, 1) }, (_, i) => i + 1);
  const progress: LabProgressRecord = {
    id: existingProgress?.id ?? crypto.randomUUID(),
    userId: params.identity.userId ?? null,
    studentId: params.identity.studentId,
    labId: params.labId,
    completedSteps: isNowCompleted ? allStepNumbers : existingProgress?.completedSteps ?? [],
    progressPercentage: isNowCompleted ? 100 : Math.max(existingProgress?.progressPercentage ?? 50, 75),
    workspaceState:
      params.submission.submissionContent.workspaceSnapshot ?? existingProgress?.workspaceState ?? {},
    updatedAt: nowIso,
  };

  const storageStatus = await checkSupabaseLabsReady();
  if (storageStatus.tablesReady) {
    const { client } = getScopedClient(params.identity);
    if (client) {
      await Promise.all([
        client.from('lab_submissions').insert({
          id: params.submission.id,
          user_id: params.identity.userId ?? null,
          student_id: params.identity.studentId,
          lab_id: params.labId,
          submission_content: params.submission.submissionContent,
          submission_fingerprint: params.submission.submissionFingerprint,
          score: params.submission.score,
          passed: params.submission.passed,
          feedback: params.submission.feedback,
          rubric_breakdown: params.submission.rubricBreakdown,
          submitted_at: params.submission.submittedAt,
        }),
        client.from('lab_assessment_results').insert({
          id: params.assessmentResult.id,
          user_id: params.identity.userId ?? null,
          student_id: params.identity.studentId,
          lab_id: params.labId,
          answers: params.assessmentResult.answers,
          objective_score: params.assessmentResult.objectiveScore,
          subjective_score: params.assessmentResult.subjectiveScore,
          score: params.assessmentResult.score,
          total_marks: params.assessmentResult.totalMarks,
          passed: params.assessmentResult.passed,
          feedback: params.assessmentResult.feedback,
          question_breakdown: params.assessmentResult.questionBreakdown,
          areas_for_improvement: params.assessmentResult.areasForImprovement,
          completed_at: params.assessmentResult.completedAt,
        }),
        client.from('lab_enrollments').upsert(
          {
            id: enrollment.id,
            user_id: params.identity.userId ?? null,
            student_id: params.identity.studentId,
            lab_id: params.labId,
            status: enrollment.status,
            started_at: enrollment.startedAt,
            last_accessed_at: nowIso,
            completed_at: enrollment.completedAt ?? null,
          },
          { onConflict: 'student_id,lab_id' }
        ),
        client.from('lab_progress').upsert(
          {
            id: progress.id,
            user_id: params.identity.userId ?? null,
            student_id: params.identity.studentId,
            lab_id: params.labId,
            completed_steps: progress.completedSteps,
            progress_percentage: progress.progressPercentage,
            workspace_state: progress.workspaceState,
            updated_at: nowIso,
          },
          { onConflict: 'student_id,lab_id' }
        ),
      ]);
      return { enrollment, progress, duplicate: false };
    }
  }

  writeLocalStudentStore(params.identity.studentId, {
    enrollments: [enrollment, ...studentRecords.enrollments.filter((e) => e.labId !== params.labId)],
    progress: [progress, ...studentRecords.progress.filter((p) => p.labId !== params.labId)],
    submissions: [params.submission, ...studentRecords.submissions],
    assessmentResults: [params.assessmentResult, ...studentRecords.assessmentResults],
  });

  return { enrollment, progress, duplicate: false };
}

/**
 * Saves an AI-generated structured lab into Supabase (or server fallback) with duplicate prevention.
 */
export async function saveGeneratedLabRecord(params: {
  lab: LabRecord;
  steps: LabStepRecord[];
  assessment: LabAssessmentRecord;
}): Promise<{ savedLab: LabRecord; deduplicated: boolean }> {
  const storageStatus = await checkSupabaseLabsReady();
  const normalizedTitle = params.lab.title.trim().toLowerCase();

  if (storageStatus.tablesReady) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      const { data: existing } = await admin
        .from('labs')
        .select('*')
        .eq('specialization_id', params.lab.specializationId)
        .eq('subject_id', params.lab.subjectId)
        .eq('difficulty', params.lab.difficulty);

      const dup = (existing ?? []).find(
        (row) => String(row.title ?? '').trim().toLowerCase() === normalizedTitle
      );
      if (dup) {
        return { savedLab: mapLabRow(dup as Record<string, unknown>), deduplicated: true };
      }

      const { error: labErr } = await admin.from('labs').insert({
        id: params.lab.id,
        slug: params.lab.slug,
        title: params.lab.title,
        description: params.lab.description,
        degree_id: params.lab.degreeId,
        specialization_id: params.lab.specializationId,
        subject_id: params.lab.subjectId,
        difficulty: params.lab.difficulty,
        lab_type: params.lab.labType,
        learning_objectives: params.lab.learningObjectives,
        instructions: params.lab.instructions,
        practical_task: params.lab.practicalTask,
        expected_outcome: params.lab.expectedOutcome,
        tools_required: params.lab.toolsRequired,
        hints: params.lab.hints,
        interactive_config: params.lab.interactiveConfig,
        assessment_config: params.lab.assessmentConfig,
        estimated_duration: params.lab.estimatedDuration,
        generated_by_ai: true,
        publication_status: params.lab.publicationStatus,
        created_by: params.lab.createdBy ?? null,
      });
      if (labErr) throw new Error(`Failed to store generated lab in Supabase: ${labErr.message}`);

      await Promise.all([
        admin.from('lab_steps').insert(
          params.steps.map((s) => ({
            id: s.id,
            lab_id: params.lab.id,
            step_number: s.stepNumber,
            title: s.title,
            instructions: s.instructions,
            expected_outcome: s.expectedOutcome,
            hint: s.hint,
          }))
        ),
        admin.from('lab_assessments').insert({
          id: params.assessment.id,
          lab_id: params.lab.id,
          questions: params.assessment.questions,
          evaluation_rubric: params.assessment.evaluationRubric,
          total_marks: params.assessment.totalMarks,
          passing_score: params.assessment.passingScore,
        }),
      ]);
      return { savedLab: params.lab, deduplicated: false };
    }
  }

  const local = readLocalCatalogStore();
  const dup = local.labs.find(
    (l) =>
      l.specializationId === params.lab.specializationId &&
      l.subjectId === params.lab.subjectId &&
      l.difficulty === params.lab.difficulty &&
      l.title.trim().toLowerCase() === normalizedTitle
  );
  if (dup) {
    return { savedLab: dup, deduplicated: true };
  }

  local.labs.unshift(params.lab);
  local.steps.push(...params.steps);
  local.assessments.push(params.assessment);
  writeLocalCatalogStore(local);
  return { savedLab: params.lab, deduplicated: false };
}

export async function updateLabPublicationStatus(params: {
  labId: string;
  status: LabPublicationStatus;
}): Promise<LabRecord | null> {
  const storageStatus = await checkSupabaseLabsReady();
  if (storageStatus.tablesReady) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      const { data, error } = await admin
        .from('labs')
        .update({ publication_status: params.status, updated_at: new Date().toISOString() })
        .eq('id', params.labId)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data ? mapLabRow(data as Record<string, unknown>) : null;
    }
  }

  const local = readLocalCatalogStore();
  const idx = local.labs.findIndex((l) => l.id === params.labId);
  if (idx < 0) return null;
  local.labs[idx] = {
    ...local.labs[idx],
    publicationStatus: params.status,
    updatedAt: new Date().toISOString(),
  };
  writeLocalCatalogStore(local);
  return local.labs[idx];
}

/**
 * Matches a student's real persisted academic profile to the dynamic database catalog
 * so each degree programme (B.Com, LLB, B.Tech ECE, BBA, B.Sc Chemistry, Agriculture, etc.)
 * receives tailored recommendations automatically without hardcoding Full Stack Engineer.
 */
export function matchStudentProfileToCatalog(params: {
  profile: Partial<StudentProfileRecord> | null | undefined;
  degrees: DegreeRecord[];
  specializations: SpecializationRecord[];
}): {
  matchedDegreeId: string | null;
  matchedSpecializationId: string | null;
  detectedDegreeLabel: string;
  detectedSpecializationLabel: string;
  detectedYearOrSemester: string;
  detectedLearningLevel: LabDifficulty;
  detectedTargetCareer: string;
} {
  const p = params.profile ?? undefined;
  const effectiveLevel = resolveEffectiveSkillLevel(p);

  const rawCategory = (p?.academicCategory ?? '').toLowerCase();
  const rawDegree = (p?.degree ?? '').toLowerCase();
  const rawDiscipline = [p?.discipline, p?.specialisation, p?.customBranchName]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const rawBranch = (p?.engineeringBranch ?? '').toLowerCase();
  const rawCareer = (
    p?.targetCareerRole ||
    p?.careerAspirations?.desiredJobRoles?.[0] ||
    p?.careerAspirations?.preferredCareerField ||
    ''
  ).trim();
  const combinedHaystack = `${rawCategory} ${rawDegree} ${rawDiscipline} ${rawBranch} ${rawCareer.toLowerCase()}`;

  // Score each degree dynamically based on category & degree tokens
  const categoryKeywordMap: Record<string, string[]> = {
    Engineering: ['engineering', 'b.tech', 'btech', 'b.e', 'be ', 'm.tech', 'mtech', 'cse', 'ece', 'eee', 'mech', 'civil', 'vlsi', 'robotics'],
    'Computer Applications & IT': ['bca', 'mca', 'computer_it', 'computer applications', 'cybersecurity', 'cloud computing', 'web development'],
    Commerce: ['b.com', 'bcom', 'm.com', 'mcom', 'commerce', 'accounting', 'taxation', 'auditing', 'banking', 'finance', 'chartered'],
    Management: ['bba', 'mba', 'management', 'business', 'marketing', 'human resource', 'operations', 'entrepreneurship'],
    Science: ['b.sc', 'bsc', 'm.sc', 'msc', 'science', 'physics', 'chemistry', 'mathematics', 'statistics'],
    'Arts & Humanities': ['b.a', 'ba ', 'm.a', 'ma ', 'arts', 'humanities', 'psychology', 'sociology', 'history', 'political', 'economics', 'english', 'philosophy'],
    'Design & Media': ['b.des', 'bdes', 'design', 'ui/ux', 'ux', 'graphic', 'fashion', 'animation', 'journalism', 'media', 'film', 'photography'],
    Law: ['llb', 'llm', 'law', 'legal', 'advocate', 'attorney', 'constitutional', 'contract'],
    'Agriculture & Environment': ['agriculture', 'horticulture', 'soil', 'food technology', 'environmental', 'agronomy'],
    Education: ['b.ed', 'bed', 'm.ed', 'med', 'education', 'teaching', 'pedagogy', 'instructional'],
    'Diploma & Vocational': ['diploma', 'polytechnic', 'vocational', 'logistics', 'warehouse', 'operations', 'e-commerce'],
  };

  let matchedDegree: DegreeRecord | null = null;
  let bestDegreeScore = 0;

  for (const deg of params.degrees) {
    let score = 0;
    const keywords = categoryKeywordMap[deg.category] ?? [deg.category.toLowerCase()];
    for (const kw of keywords) {
      if (combinedHaystack.includes(kw)) score += 3;
    }
    if (rawCategory && deg.category.toLowerCase().includes(rawCategory.replace(/_/g, ' '))) {
      score += 5;
    }
    if (score > bestDegreeScore) {
      bestDegreeScore = score;
      matchedDegree = deg;
    }
  }

  // Score specializations inside matched degree (or globally if strong match)
  const branchSlugHints: Record<string, string> = {
    cse: 'eng-cse',
    ise: 'eng-ise',
    ece: 'eng-ece',
    eee: 'eng-eee',
    mech: 'eng-mech',
    civil: 'eng-civil',
    chem: 'eng-chem',
    biotech: 'eng-biotech',
    mechatronics: 'eng-robotics',
    aero: 'eng-other',
    inst: 'eng-ece',
  };

  let matchedSpec: SpecializationRecord | null = null;
  let bestSpecScore = 0;

  for (const sp of params.specializations) {
    let score = 0;
    if (matchedDegree && sp.degreeId === matchedDegree.id) score += 2;
    if (rawBranch && branchSlugHints[rawBranch] === sp.slug) score += 8;

    const specTokens = sp.name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !['and', 'the', 'for'].includes(t));
    for (const token of specTokens) {
      if (rawDiscipline.includes(token)) score += 5;
      else if (combinedHaystack.includes(token)) score += 2;
    }

    if (score > bestSpecScore) {
      bestSpecScore = score;
      matchedSpec = sp;
    }
  }

  if (matchedSpec && !matchedDegree) {
    matchedDegree = params.degrees.find((d) => d.id === matchedSpec!.degreeId) ?? null;
  }

  return {
    matchedDegreeId: matchedDegree?.id ?? null,
    matchedSpecializationId: bestSpecScore >= 3 ? matchedSpec?.id ?? null : null,
    detectedDegreeLabel: p?.degree?.trim() || matchedDegree?.name || 'All Degree Programmes',
    detectedSpecializationLabel:
      p?.specialisation?.trim() ||
      p?.discipline?.trim() ||
      matchedSpec?.name ||
      'General Track',
    detectedYearOrSemester:
      p?.semester?.trim() || p?.academicYear?.trim() || p?.graduationYear?.trim() || 'Active Term',
    detectedLearningLevel: effectiveLevel,
    detectedTargetCareer:
      rawCareer || p?.discipline?.trim() || matchedSpec?.name || 'Not Set — Update Profile',
  };
}

export function buildGeneratedLabSlug(title: string, specializationSlug: string): string {
  const base = `${specializationSlug}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 68);
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

export { deterministicUuid };
