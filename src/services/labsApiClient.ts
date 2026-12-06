import {
  AgentSessionState,
  LabAnalyticsReport,
  LabAssessmentResultItem,
  LabCatalogResponse,
  LabDetailResponse,
  LabDifficulty,
  LabEnrollmentItem,
  LabListResponse,
  LabProgressItem,
  LabRecordClient,
  LabStepItem,
  LabSubmissionItem,
  LabType,
} from '../types';
import {
  getActiveStudentSessionId,
  getActiveSupabaseAccessToken,
  getInMemoryOtpSessionToken,
} from './supabaseClient';

async function buildLabsAuthHeaders(studentId?: string): Promise<Record<string, string>> {
  const sid = studentId || getActiveStudentSessionId();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-student-id': sid,
    'X-Requested-With': 'SkillPilot',
  };

  const token = (await getActiveSupabaseAccessToken()) || getInMemoryOtpSessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function fetchLabsCatalog(forceRefresh = false): Promise<LabCatalogResponse> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs/catalog${forceRefresh ? '?refresh=1' : ''}`, {
    credentials: 'same-origin',
    headers,
  });
  return parseJsonOrThrow<LabCatalogResponse>(res);
}

export async function fetchLabsAnalytics(forceRefresh = false): Promise<LabAnalyticsReport> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs/analytics${forceRefresh ? '?refresh=1' : ''}`, {
    credentials: 'same-origin',
    headers,
  });
  return parseJsonOrThrow<LabAnalyticsReport>(res);
}

export interface FetchLabsQueryParams {
  tab?: 'recommended' | 'all' | 'in_progress' | 'completed' | 'recent';
  degreeId?: string;
  specializationId?: string;
  subjectId?: string;
  difficulty?: LabDifficulty | 'all';
  labType?: LabType | 'all';
  status?: 'all' | 'not_started' | 'in_progress' | 'submitted' | 'completed';
  search?: string;
  page?: number;
  pageSize?: number;
  forceRefresh?: boolean;
}

export async function fetchLabsList(params: FetchLabsQueryParams = {}): Promise<LabListResponse> {
  const query = new URLSearchParams();
  if (params.tab) query.set('tab', params.tab);
  if (params.degreeId) query.set('degreeId', params.degreeId);
  if (params.specializationId) query.set('specializationId', params.specializationId);
  if (params.subjectId) query.set('subjectId', params.subjectId);
  if (params.difficulty && params.difficulty !== 'all') query.set('difficulty', params.difficulty);
  if (params.labType && params.labType !== 'all') query.set('labType', params.labType);
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.page) query.set('page', String(params.page));
  if (params.pageSize) query.set('pageSize', String(params.pageSize));
  if (params.forceRefresh) query.set('refresh', '1');

  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs?${query.toString()}`, {
    credentials: 'same-origin',
    headers,
  });
  return parseJsonOrThrow<LabListResponse>(res);
}

export async function fetchLabDetail(labId: string): Promise<LabDetailResponse> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs/${encodeURIComponent(labId)}`, {
    credentials: 'same-origin',
    headers,
  });
  return parseJsonOrThrow<LabDetailResponse>(res);
}

export async function startLabEnrollment(labId: string): Promise<{
  enrollment: LabEnrollmentItem;
  progress: LabProgressItem;
}> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs/${encodeURIComponent(labId)}/start`, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify({}),
  });
  return parseJsonOrThrow(res);
}

export async function saveLabProgress(
  labId: string,
  payload: {
    completedSteps: number[];
    workspaceState?: Record<string, unknown>;
  }
): Promise<{
  progress: LabProgressItem;
  enrollment: LabEnrollmentItem;
}> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs/${encodeURIComponent(labId)}/progress`, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function askLabAssistant(
  labId: string,
  payload: {
    message: string;
    activeStepNumber?: number;
    workspaceDraft?: string;
    chatHistory?: Array<{ role: 'student' | 'assistant'; content: string }>;
  }
): Promise<{ reply: string; modelUsed: string }> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs/${encodeURIComponent(labId)}/assistant`, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function submitLabAssessment(
  labId: string,
  payload: {
    practicalResponse: string;
    mcqAnswers: Record<string, number>;
    shortAnswers: Record<string, string>;
    workspaceSnapshot?: Record<string, unknown>;
  }
): Promise<{
  duplicate: boolean;
  message?: string;
  submission: LabSubmissionItem;
  assessmentResult: LabAssessmentResultItem | null;
  enrollment: LabEnrollmentItem;
  progress: LabProgressItem;
  modelUsed?: string;
  session?: AgentSessionState;
}> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch(`/api/labs/${encodeURIComponent(labId)}/submit`, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function generateCustomLab(payload: {
  degreeId: string;
  specializationId: string;
  subjectId: string;
  difficulty: LabDifficulty;
  labType: LabType;
  topicFocus?: string;
}): Promise<{
  lab: LabRecordClient;
  steps: LabStepItem[];
  deduplicated: boolean;
  modelUsed: string;
}> {
  const headers = await buildLabsAuthHeaders();
  const res = await fetch('/api/labs/generate', {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}
