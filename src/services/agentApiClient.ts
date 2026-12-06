import {
  AcademicCategoryId,
  AgentApprovalRequest,
  AgentSessionState,
  AssessmentDimensionScores,
  AssessmentQuestion,
  BackendHealthReport,
  CareerAspirations,
  CareerReadinessReport,
  CareerRoleId,
  CircuitComponentCatalogItem,
  CircuitEvaluationOutput,
  CircuitSubmissionRecord,
  CoreEngineeringLabEvaluation,
  CoreEngineeringLabExercise,
  CoreLabSubmissionRecord,
  CoreMaterialOrStandardItem,
  EngineeringBranchId,
  HardwareCircuitExercise,
  LearningResourceItem,
  LearningTaskRecord,
  N8nAiWorkflowAction,
  N8nAiWorkflowResult,
  N8nConnectivityTestResult,
  N8nDetailedStatusReport,
  N8nTriggerResult,
  N8nWorkflowType,
  NextActionPlan,
  PersistenceVerificationReport,
  ProgressSnapshot,
  ProjectSubmissionEvaluation,
  ProjectSubmissionRecord,
  RoadmapPhase,
  RoadmapProgressRecord,
  SimulationAdaptersSummary,
  SkillGapItem,
  SkillLevel,
  SupabaseTableParityReport,
} from '../types';
import {
  getActiveStudentSessionId,
  getActiveSupabaseAccessToken,
  getInMemoryOtpSessionToken,
} from './supabaseClient';

export interface WorkspaceSnapshotPayload {
  studentId?: string;
  roleId: CareerRoleId;
  roleTitle: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  existingSkills?: string[];
  learningInterests?: string[];
  careerAspirations?: CareerAspirations;
  engineeringBranch?: EngineeringBranchId;
  semester?: string;
  customBranchName?: string;
  customSkillCategories?: string[];
  technicalInterests?: string[];
  careerGoals?: string;
  currentSkillLevel?: SkillLevel;
  studentName: string;
  university: string;
  weeklyStudyHours: number;
  resumeFileName: string;
  resumeTextExcerpt: string;
  claimedSkills: Array<{ name: string; claimedConfidence: number; sourceSection?: string }>;
  demonstratedBySkill: Record<string, number>;
  marketBenchmarkSkills: Array<{ skill: string; demandFrequency: number; type?: string }>;
  completedRoadmapTasks: string[];
  activeProjectTitle: string;
}

function isTransientNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.name === 'AbortError') return false;
  return (
    err.name === 'TypeError' ||
    /failed to fetch|load failed|networkerror|network request failed|fetch failed|err_network/i.test(
      err.message
    )
  );
}

export function formatApiErrorMessage(
  err: unknown,
  fallback = 'Unable to reach the SkillPilot AI backend right now. Please retry.'
): string {
  if (err instanceof Error) {
    if (err.name === 'AbortError') {
      return 'The request took too long to respond on this connection. Tap Retry — completed progress is already saved.';
    }
    if (isTransientNetworkError(err)) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return 'Your device appears to be offline. Reconnect to Wi-Fi or mobile data and tap Retry.';
      }
      return 'Connection to the SkillPilot backend was interrupted (mobile network switch or server wake-up). Tap Retry to reconnect.';
    }
    const trimmed = err.message.trim();
    if (trimmed) return trimmed;
  }
  return fallback;
}

async function apiFetch<T>(
  path: string,
  options?: {
    method?: string;
    body?: unknown;
    studentId?: string;
    timeoutMs?: number;
    maxNetworkRetries?: number;
  }
): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const timeoutMs = options?.timeoutMs ?? 85_000;
  const maxNetworkRetries = options?.maxNetworkRetries ?? 1;

  for (let attempt = 0; attempt <= maxNetworkRetries; attempt++) {
    const token = (await getActiveSupabaseAccessToken()) ?? getInMemoryOtpSessionToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'SkillPilot',
      'X-Student-Id': options?.studentId ?? getActiveStudentSessionId(),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers,
        body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      // Retry transient 502/503/504 gateway wakes automatically on idempotent GETs
      if (
        !res.ok &&
        method === 'GET' &&
        (res.status === 502 || res.status === 503 || res.status === 504) &&
        attempt < maxNetworkRetries
      ) {
        await new Promise((resolve) => window.setTimeout(resolve, 800 * (attempt + 1)));
        continue;
      }

      const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
      if (!res.ok) {
        throw new Error(data.error || `Request failed with HTTP ${res.status}`);
      }
      return data;
    } catch (err) {
      if (isTransientNetworkError(err) && attempt < maxNetworkRetries) {
        await new Promise((resolve) => window.setTimeout(resolve, 900 * (attempt + 1)));
        continue;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(
          'The AI request timed out before completing. Please retry — completed steps are already saved.'
        );
      }
      if (isTransientNetworkError(err)) {
        throw new Error(formatApiErrorMessage(err));
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
  }

  throw new Error(formatApiErrorMessage(new TypeError('Failed to fetch')));
}

export function fetchBackendHealth(): Promise<BackendHealthReport> {
  return apiFetch<BackendHealthReport>('/api/agent/health');
}

export function fetchSupabaseDiagnostics(): Promise<SupabaseTableParityReport> {
  return apiFetch<SupabaseTableParityReport>('/api/agent/diagnostics/supabase');
}

export function verifySupabasePersistenceViaAgent(): Promise<PersistenceVerificationReport> {
  return apiFetch<PersistenceVerificationReport>('/api/agent/diagnostics/verify-persistence', {
    method: 'POST',
  });
}

export function saveRoadmapProgressViaAgent(
  payload: RoadmapProgressRecord
): Promise<{ roadmapProgress: RoadmapProgressRecord; session: AgentSessionState }> {
  return apiFetch('/api/agent/roadmap/progress', {
    method: 'POST',
    body: payload,
  });
}

export function fetchAgentSession(
  studentId?: string
): Promise<{ session: AgentSessionState; nextAction?: NextActionPlan }> {
  return apiFetch<{ session: AgentSessionState; nextAction?: NextActionPlan }>('/api/agent/state', {
    studentId,
  });
}

export interface PermanentProfileFetchResponse {
  profile: NonNullable<AgentSessionState['studentIntelligence']>['profile'] | null;
  profileStatus: 'completed' | 'incomplete' | 'new';
  source: 'supabase' | 'local_server_store';
  rlsEnforced: boolean;
  authenticated: boolean;
  studentId: string;
}

export function fetchPermanentStudentProfileViaAgent(
  studentId?: string
): Promise<PermanentProfileFetchResponse> {
  return apiFetch<PermanentProfileFetchResponse>('/api/agent/profile', {
    studentId,
  });
}

export function patchStudentProfileViaAgent(
  payload: Record<string, unknown>
): Promise<{
  profile: NonNullable<AgentSessionState['studentIntelligence']>['profile'];
  profileStatus: 'completed' | 'incomplete' | 'new';
  persistedToSupabase: boolean;
  rlsEnforced: boolean;
  session: AgentSessionState;
  nextAction?: NextActionPlan;
}> {
  return apiFetch('/api/agent/profile', {
    method: 'PATCH',
    body: payload,
  });
}

export function saveStudentProfileViaAgent(payload: {
  fullName: string;
  email: string;
  university: string;
  degree: string;
  graduationYear: string;
  semester?: string;
  country?: string;
  academicCategory?: import('../types').AcademicCategoryId;
  discipline?: string;
  specialisation?: string;
  academicYear?: string;
  graduationStatus?: import('../types').GraduationStatus;
  existingSkills?: string[];
  learningInterests?: string[];
  learningLevelPreference?: SkillLevel;
  careerAspirations?: import('../types').CareerAspirations;
  onboardingCompleted?: boolean;
  profileImageUrl?: string;
  bio?: string;
  gpa?: string;
  location?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  targetRoleId: CareerRoleId;
  targetCareerRole?: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  technicalInterests?: string[];
  careerGoals?: string;
  currentSkillLevel?: SkillLevel;
  weeklyStudyHours: number;
  openToRecruiters: boolean;
  explicitEdit?: boolean;
}): Promise<{
  profile?: NonNullable<AgentSessionState['studentIntelligence']>['profile'];
  profileStatus?: 'completed' | 'incomplete' | 'new';
  persistedToSupabase?: boolean;
  rlsEnforced?: boolean;
  session: AgentSessionState;
  nextAction?: NextActionPlan;
}> {
  return apiFetch('/api/agent/profile', {
    method: 'POST',
    body: payload,
  });
}

export function personalizeOnboardingViaAgent(payload: {
  fullName: string;
  email: string;
  university: string;
  degree: string;
  graduationYear: string;
  semester?: string;
  country?: string;
  academicCategory: import('../types').AcademicCategoryId;
  discipline: string;
  specialisation?: string;
  academicYear?: string;
  graduationStatus?: import('../types').GraduationStatus;
  existingSkills: string[];
  learningInterests: string[];
  learningLevelPreference: SkillLevel;
  careerAspirations: import('../types').CareerAspirations;
  onboardingCompleted?: boolean;
  profileImageUrl?: string;
  targetRoleId: CareerRoleId;
  targetCareerRole?: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  technicalInterests?: string[];
  careerGoals?: string;
  currentSkillLevel?: SkillLevel;
  weeklyStudyHours: number;
  openToRecruiters: boolean;
}): Promise<{
  profile: Record<string, unknown>;
  plan: import('../types').OnboardingPersonalisationPlan;
  session: AgentSessionState;
  nextAction?: NextActionPlan;
}> {
  return apiFetch('/api/agent/onboarding/personalize', {
    method: 'POST',
    body: payload,
  });
}

export function generateUniversalChallengeViaAgent(payload: {
  topicFocus?: string;
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
}): Promise<{
  challenge: import('../types').UniversalPracticalChallenge;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/challenges/generate', {
    method: 'POST',
    body: payload,
  });
}

export function evaluateUniversalChallengeViaAgent(payload: {
  challengeTitle: string;
  scenario: string;
  skillsTested: string[];
  evaluationChecklist: string[];
  studentSubmission: string;
}): Promise<{
  evaluation: import('../types').UniversalChallengeEvaluation;
  progress: ProgressSnapshot;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/challenges/evaluate', {
    method: 'POST',
    body: payload,
  });
}

export function resetAgentSession(
  studentId?: string
): Promise<{ session: AgentSessionState; nextAction?: NextActionPlan }> {
  return apiFetch<{ session: AgentSessionState; nextAction?: NextActionPlan }>('/api/agent/reset', {
    method: 'POST',
    studentId,
  });
}

export function sendCareerAgentMessage(
  message: string,
  snapshot: WorkspaceSnapshotPayload
): Promise<{
  reply: string;
  session: AgentSessionState;
  nextAction?: NextActionPlan;
  toolsInvoked: Array<{ name: string; status: string; summary: string }>;
  sources: Array<{ title: string; url?: string; note?: string }>;
}> {
  return apiFetch('/api/agent/chat', {
    method: 'POST',
    body: { message, snapshot },
    studentId: snapshot.studentId,
    timeoutMs: 90_000,
  });
}

export function runCareerWorkflow(
  snapshot: WorkspaceSnapshotPayload,
  forceRestart = false,
  options?: { maxStages?: number }
): Promise<{
  session: AgentSessionState;
  nextAction?: NextActionPlan;
  executedStages: string[];
  skippedStages: string[];
  failedStages?: string[];
  remainingStages?: string[];
  hasMoreStages?: boolean;
}> {
  const maxStages = options?.maxStages;
  return apiFetch('/api/agent/workflow/run', {
    method: 'POST',
    body: {
      snapshot,
      forceRestart,
      ...(typeof maxStages === 'number' ? { maxStages } : {}),
    },
    studentId: snapshot.studentId,
    timeoutMs: maxStages === 1 ? 65_000 : 125_000,
  });
}

export function submitApprovalDecision(
  approvalId: string,
  decision: 'approved' | 'declined',
  studentId?: string
): Promise<{
  session: AgentSessionState;
  nextAction?: NextActionPlan;
  decidedApproval: AgentApprovalRequest;
}> {
  return apiFetch(`/api/agent/approvals/${encodeURIComponent(approvalId)}`, {
    method: 'POST',
    body: { decision },
    studentId,
  });
}

export function analyzeResumeViaAgent(payload: {
  fileName: string;
  targetRoleTitle: string;
  resumeText?: string;
  pdfBase64?: string;
  mimeType?: string;
}): Promise<{
  analysis: NonNullable<AgentSessionState['memory']['resumeAnalysis']>;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/resume/analyze', {
    method: 'POST',
    body: payload,
  });
}

export function generateAdaptiveAssessmentViaAgent(payload: {
  roleTitle: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  currentSkillLevel?: SkillLevel;
  technicalInterests?: string[];
  careerGoals?: string;
  claimedSkills: string[];
  previousWeakSkills: string[];
  previousStrongSkills: string[];
}): Promise<{
  generated: {
    roleTitle: string;
    engineeringBranch?: string;
    targetDifficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
    adaptationRationale: string;
    questions: Array<Omit<AssessmentQuestion, 'roleIds'>>;
  };
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/assessment/generate', {
    method: 'POST',
    body: payload,
  });
}

export function evaluateAssessmentViaAgent(payload: {
  roleId?: CareerRoleId;
  roleTitle: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  claimedSkills: string[];
  submissions: Array<{
    questionId: string;
    skillTested: string;
    format: string;
    title: string;
    prompt: string;
    points: number;
    expectedAnswerOrTokens: string;
    studentResponse: string;
  }>;
}): Promise<{
  evaluation: {
    totalScore: number;
    maxScore: number;
    percentage: number;
    dimensionScores?: AssessmentDimensionScores;
    strengths?: string[];
    weaknesses?: string[];
    recommendedNextDifficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
    demonstratedSkills: Array<{ skill: string; score: number; evidenceSummary: string }>;
    untestedOrNeedsFurtherTesting: Array<{ skill: string; reason: string }>;
    questionFeedback: Array<{
      questionId: string;
      isCorrect: boolean;
      scoreAwarded: number;
      feedback: string;
    }>;
    nextAdaptationSuggestion: string;
  };
  progress?: ProgressSnapshot;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/assessment/evaluate', {
    method: 'POST',
    body: payload,
  });
}

export function queryMarketOlostepViaBackend(roleTitle: string): Promise<{
  result: NonNullable<AgentSessionState['memory']['marketResearch']>;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/market/research', {
    method: 'POST',
    body: { roleTitle },
  });
}

export function queryEmployersCrustdataViaBackend(
  roleTitle: string,
  studentGapSkills: string[]
): Promise<{
  result: NonNullable<AgentSessionState['memory']['employerResearch']>;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/employer/research', {
    method: 'POST',
    body: { roleTitle, studentGapSkills },
  });
}

export function runSkillGapReasoningViaAgent(payload: {
  roleTitle: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch?: EngineeringBranchId;
  claimedSkills: Array<{ name: string; claimedConfidence: number; sourceSection?: string }>;
  demonstratedBySkill: Record<string, number>;
  marketSkills: Array<{ skill: string; demandFrequency: number; type?: string }>;
  marketEvidenceLabel: string;
}): Promise<{
  report: {
    methodologyNote: string;
    assumptionsAndUncertainty: string[];
    items: SkillGapItem[];
  };
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/skill-gap/analyze', {
    method: 'POST',
    body: payload,
  });
}

export function recommendProjectViaAgent(payload: {
  roleTitle: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  currentSkillLevel?: SkillLevel;
  technicalInterests?: string[];
  careerGoals?: string;
  topGaps: Array<{
    skill: string;
    category: string;
    gapScore: number;
    claimedScore: number;
    demonstratedScore: number;
    marketDemandScore: number;
  }>;
  provenSkills: string[];
}): Promise<{
  recommendation: NonNullable<AgentSessionState['memory']['recommendedProject']>;
  approval: AgentApprovalRequest;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/project/recommend', {
    method: 'POST',
    body: payload,
  });
}

export function syncProjectMilestoneViaAgent(payload: {
  milestoneId: string;
  completed: boolean;
  projectTitle?: string;
}): Promise<{ milestones: Record<string, boolean>; session: AgentSessionState }> {
  return apiFetch('/api/agent/project/milestones', {
    method: 'POST',
    body: payload,
  });
}

export function evaluateProjectSubmissionViaAgent(payload: {
  projectTitle: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  targetSkills: string[];
  evaluationCriteria: Array<{ criterion: string; weight: string; benchmark: string }>;
  completedMilestones: string[];
  submissionSummary: string;
  artifactUrl?: string;
}): Promise<{
  submission: ProjectSubmissionRecord;
  evaluation: ProjectSubmissionEvaluation;
  progress?: ProgressSnapshot;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/project/evaluate', {
    method: 'POST',
    body: payload,
  });
}

export function updateLearningTaskStatusViaAgent(
  taskId: string,
  status: 'pending' | 'in_progress' | 'completed'
): Promise<{ tasks: LearningTaskRecord[]; session: AgentSessionState }> {
  return apiFetch(`/api/agent/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    body: { status },
  });
}

export function adaptRoadmapViaAgent(payload: {
  roleTitle: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  currentSkillLevel?: SkillLevel;
  careerGoals?: string;
  weeklyStudyHours: number;
  topGaps: Array<{ skill: string; category: string; gapScore: number }>;
  recommendedProjectTitle: string;
  completedTaskTitles: string[];
  adaptationReason?: string;
}): Promise<{
  roadmap: NonNullable<AgentSessionState['memory']['adaptiveRoadmap']>;
  approval: AgentApprovalRequest;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/roadmap/adapt', {
    method: 'POST',
    body: payload,
    timeoutMs: 85_000,
  });
}

export function fetchHardwareWorkspaceStatus(): Promise<{
  simulation: SimulationAdaptersSummary;
  components: CircuitComponentCatalogItem[];
}> {
  return apiFetch('/api/agent/hardware/status');
}

export function generateHardwareExerciseViaAgent(payload: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  discipline?: string;
  specialisation?: string;
  targetCareerRole?: string;
  topicFocus?: string;
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
}): Promise<{
  exercise: HardwareCircuitExercise;
  simulation: SimulationAdaptersSummary;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/hardware/exercise', {
    method: 'POST',
    body: payload,
  });
}

export function evaluateCircuitDesignViaAgent(payload: {
  exerciseTitle: string;
  circuitCategory: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  selectedComponents: string[];
  netlistOrDesign: string;
  simulationResultsText?: string;
  diagramImageBase64?: string;
  diagramMimeType?: 'image/png' | 'image/jpeg' | 'image/webp';
  skillsTested?: string[];
}): Promise<{
  submission: CircuitSubmissionRecord;
  evaluation: CircuitEvaluationOutput;
  progress?: ProgressSnapshot;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/hardware/evaluate', {
    method: 'POST',
    body: payload,
  });
}

export function generateCareerReadinessReportViaAgent(payload?: {
  roleTitle?: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch?: EngineeringBranchId;
}): Promise<{
  report: CareerReadinessReport;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/career-readiness/generate', {
    method: 'POST',
    body: payload ?? {},
  });
}

export function triggerN8nWorkflowViaAgent(payload: {
  eventType:
    | 'assessment_completed'
    | 'project_verified'
    | 'career_readiness_generated'
    | 'study_reminder';
  summary: string;
  metrics?: Record<string, unknown>;
}): Promise<{
  result: {
    status: 'delivered' | 'unconfigured' | 'blocked_invalid_url' | 'error';
    message: string;
    eventType: string;
    triggeredAt: string;
    httpStatus?: number;
  };
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/n8n/trigger', {
    method: 'POST',
    body: payload,
  });
}

export function fetchCoreLabCatalog(): Promise<{
  materialsAndStandards: CoreMaterialOrStandardItem[];
  supportedBranches: Array<{ id: EngineeringBranchId; name: string; shortName: string }>;
}> {
  return apiFetch('/api/agent/core-lab/catalog');
}

export function generateCoreLabExerciseViaAgent(payload: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  discipline?: string;
  specialisation?: string;
  academicCategory?: string;
  targetCareerRole?: string;
  topicFocus?: string;
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
}): Promise<{
  exercise: CoreEngineeringLabExercise;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/core-lab/exercise', {
    method: 'POST',
    body: payload,
  });
}

export function evaluateCoreLabViaAgent(payload: {
  exerciseTitle: string;
  labCategory: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  selectedMaterialsOrStandards: string[];
  designSolution: string;
  calculationsOrMeasurements?: string;
  diagramImageBase64?: string;
  diagramMimeType?: 'image/png' | 'image/jpeg' | 'image/webp';
  skillsTested?: string[];
}): Promise<{
  submission: CoreLabSubmissionRecord;
  evaluation: CoreEngineeringLabEvaluation;
  progress?: ProgressSnapshot;
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/core-lab/evaluate', {
    method: 'POST',
    body: payload,
  });
}

export function discoverLearningResourcesViaAgent(payload: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  targetSkills?: string[];
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
  careerGoals?: string;
}): Promise<{
  discovery: {
    summary: string;
    olostepStatus: 'live' | 'unconfigured' | 'error';
    olostepMessage: string;
    retrievedAt: string;
    resources: LearningResourceItem[];
  };
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/resources/discover', {
    method: 'POST',
    body: payload,
  });
}

export function toggleResourceBookmarkViaAgent(
  resource: LearningResourceItem
): Promise<{
  saved: boolean;
  savedResources: LearningResourceItem[];
  session: AgentSessionState;
}> {
  return apiFetch('/api/agent/resources/bookmark', {
    method: 'POST',
    body: resource,
  });
}

// ── Dedicated /api/roadmap/* endpoints (FastAPI-proxied or modular provider + strict evidence verification) ──

export function adaptRoadmapViaFastApiBackend(payload: {
  currentPhases?: RoadmapPhase[];
  targetCareerRole?: string;
  userNotes?: string;
  bypassCache?: boolean;
}): Promise<{
  roadmap: NonNullable<AgentSessionState['memory']['adaptiveRoadmap']>;
  phases: RoadmapPhase[];
  adaptationSummary: string;
  whyChangesWereMade: string[];
  backendEngine: 'fastapi' | 'node_modular_provider';
  providerUsed: string;
  cached: boolean;
  session: AgentSessionState;
}> {
  return apiFetch('/api/roadmap/adapt', {
    method: 'POST',
    body: payload,
  });
}

export function updateRoadmapTaskStatusViaApi(payload: {
  taskId: string;
  status: 'not_started' | 'in_progress';
  phases?: RoadmapPhase[];
}): Promise<{
  phases: RoadmapPhase[];
  completedTaskIds: string[];
  session: AgentSessionState;
}> {
  return apiFetch('/api/roadmap/task/status', {
    method: 'POST',
    body: payload,
  });
}

export function submitRoadmapTaskEvidenceViaApi(payload: {
  taskId: string;
  submissionText: string;
  artifactUrl?: string;
  phases?: RoadmapPhase[];
}): Promise<{
  taskId: string;
  status: 'not_started' | 'in_progress' | 'submitted' | 'verified';
  verified: boolean;
  evidence: {
    submissionText: string;
    artifactUrl?: string;
    submittedAt: string;
    verifiedAt?: string;
    aiScore?: number;
    aiVerdict?: 'verified' | 'needs_revision' | 'pending_review';
    aiFeedback?: string;
    missingElements?: string[];
    evaluatorMode?: 'ai_verified' | 'pending_review';
  };
  phases: RoadmapPhase[];
  completedTaskIds: string[];
  session: AgentSessionState;
}> {
  return apiFetch('/api/roadmap/task/verify', {
    method: 'POST',
    body: payload,
  });
}

// ── Dedicated /api/n8n/* Workflow Automation Endpoints ──

export function fetchN8nDetailedStatus(): Promise<N8nDetailedStatusReport> {
  return apiFetch('/api/n8n/status');
}

export function testN8nConnectionViaApi(): Promise<N8nConnectivityTestResult> {
  return apiFetch('/api/n8n/test', {
    method: 'POST',
  });
}

export function triggerN8nWorkflowViaApi(payload: {
  workflowType: N8nWorkflowType;
  eventType?: string;
  summary?: string;
  payload?: Record<string, unknown>;
  dedupKey?: string;
  force?: boolean;
}): Promise<{
  result: N8nTriggerResult;
  statusReport: N8nDetailedStatusReport;
  session: AgentSessionState;
}> {
  return apiFetch('/api/n8n/trigger', {
    method: 'POST',
    body: payload,
  });
}

/**
 * Invokes the server-side production n8n AI workflow (POST /api/n8n/ai-workflow).
 * Never exposes N8N_WEBHOOK_URL or secrets to the browser.
 * Preserves structured validation/timeout/upstream error responses so the UI can show actionable messages.
 */
export async function invokeN8nAiWorkflowViaApi(payload: {
  action: N8nAiWorkflowAction;
  prompt?: string;
  focusTopic?: string;
  profileContext?: {
    fullName?: string;
    email?: string;
    academicCategory?: AcademicCategoryId;
    degree?: string;
    branch?: string;
    discipline?: string;
    specialisation?: string;
    academicYear?: string;
    semester?: string;
    college?: string;
    skills?: string[];
    interests?: string[];
    targetRole?: string;
    learningLevel?: SkillLevel;
    careerGoals?: string;
    weeklyStudyHours?: number;
  };
}): Promise<{
  result: N8nAiWorkflowResult;
  statusReport?: N8nDetailedStatusReport;
  session?: AgentSessionState;
}> {
  const token = (await getActiveSupabaseAccessToken()) ?? getInMemoryOtpSessionToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'SkillPilot',
    'X-Student-Id': getActiveStudentSessionId(),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 65_000);

  try {
    const res = await fetch('/api/n8n/ai-workflow', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      result?: N8nAiWorkflowResult;
      statusReport?: N8nDetailedStatusReport;
      session?: AgentSessionState;
      error?: string;
    };

    if (data.result) {
      return {
        result: data.result,
        statusReport: data.statusReport,
        session: data.session,
      };
    }

    throw new Error(data.error || `n8n AI workflow request failed with HTTP ${res.status}.`);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'The n8n AI workflow timed out before responding. Please check that your n8n workflow is active and retry.'
      );
    }
    throw new Error(formatApiErrorMessage(err, 'Unable to reach the n8n workflow service right now.'));
  } finally {
    window.clearTimeout(timer);
  }
}


