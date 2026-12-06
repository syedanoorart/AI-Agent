import crypto from 'crypto';
import type { Request } from 'express';
import { resolveEffectiveSkillLevel } from '../lib/learningLevel.ts';
import type { SkillLevel, StudentProfileRecord } from '../lib/schemas.ts';

/**
 * Server-Side n8n Workflow Orchestration, Deduplication & REST API Client
 *
 * Security & Reliability Guarantees:
 * - Reads all n8n URLs, API keys, and webhook secrets strictly from server process.env.
 * - Never fabricates webhook delivery when URLs are unconfigured.
 * - Enforces strict URL validation (http/https only; blocks loopback, private RFC1918,
 *   link-local metadata, and internal hostnames).
 * - Signs outbound webhooks with HMAC-SHA256 (X-SkillPilot-Signature) and shared secret
 *   header when N8N_WEBHOOK_SECRET is configured.
 * - Verifies inbound n8n callbacks with crypto.timingSafeEqual.
 * - Deduplicates identical triggers within a cooldown window and prevents concurrent
 *   double-executions for the same student + workflow + payload fingerprint.
 */

export type N8nWorkflowType =
  | 'ai_companion'
  | 'market_trends'
  | 'practical_assessment'
  | 'adaptive_test'
  | 'student_notification';

export type LegacyN8nEventType =
  | 'assessment_completed'
  | 'project_verified'
  | 'career_readiness_generated'
  | 'study_reminder';

export type N8nExecutionStatus =
  | 'delivered'
  | 'deduplicated'
  | 'unconfigured'
  | 'blocked_invalid_url'
  | 'error'
  | 'callback_received';

export interface N8nStudentContext {
  studentId: string;
  fullName?: string;
  academicCategory?: string;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch: string;
  learningLevel: SkillLevel;
  targetCareerRole: string;
}

export interface N8nTriggerResult {
  executionId: string;
  workflowType: N8nWorkflowType;
  eventType: string;
  status: N8nExecutionStatus;
  message: string;
  triggeredAt: string;
  httpStatus?: number;
  latencyMs?: number;
  deduplicated?: boolean;
  responseData?: Record<string, unknown>;
}

export interface N8nExecutionRecord {
  executionId: string;
  workflowType: N8nWorkflowType;
  eventType: string;
  triggerSource: 'automatic' | 'manual_test' | 'callback';
  studentId: string;
  targetCareerRole: string;
  learningLevel: SkillLevel;
  engineeringBranch: string;
  status: N8nExecutionStatus;
  httpStatus?: number;
  latencyMs?: number;
  summary: string;
  message: string;
  triggeredAt: string;
}

export interface N8nWorkflowDefinition {
  workflowType: N8nWorkflowType;
  label: string;
  description: string;
  envVarName: string;
  autoTriggerEvents: string[];
}

export const N8N_WORKFLOW_DEFINITIONS: N8nWorkflowDefinition[] = [
  {
    workflowType: 'ai_companion',
    label: 'AI Companion Automation',
    description: 'Triggers automated follow-ups, study nudges, and context-aware companion workflows on student queries.',
    envVarName: 'N8N_WEBHOOK_AI_COMPANION_URL',
    autoTriggerEvents: ['AI Companion Chat', 'Mentor Chat'],
  },
  {
    workflowType: 'market_trends',
    label: 'Market Trends Sync',
    description: 'Fetches and updates live hiring demand and industry skills matching the student’s actual target career role.',
    envVarName: 'N8N_WEBHOOK_MARKET_TRENDS_URL',
    autoTriggerEvents: ['Target Career Updated', 'Market Research Run'],
  },
  {
    workflowType: 'practical_assessment',
    label: 'Practical Skills Assessment',
    description: 'Orchestrates practical assessment scoring, hardware/core lab evaluations, and personalized feedback summaries.',
    envVarName: 'N8N_WEBHOOK_ASSESSMENT_URL',
    autoTriggerEvents: ['Assessment Evaluated', 'Hardware Lab Evaluated', 'Core Lab Evaluated'],
  },
  {
    workflowType: 'adaptive_test',
    label: 'Adaptive AI Tests',
    description: 'Syncs adaptive test generation and challenge calibration based on verified learning level and career path.',
    envVarName: 'N8N_WEBHOOK_ADAPTIVE_TEST_URL',
    autoTriggerEvents: ['Adaptive Test Generated', 'Adaptive Challenge Generated'],
  },
  {
    workflowType: 'student_notification',
    label: 'Student Notifications',
    description: 'Sends automated alerts when assessments, project reviews, adaptive roadmaps, or readiness reports are ready.',
    envVarName: 'N8N_WEBHOOK_NOTIFICATIONS_URL',
    autoTriggerEvents: ['Project Recommended/Evaluated', 'Career Readiness Ready', 'Roadmap Adapted'],
  },
];

const WORKFLOW_ENV_MAP: Record<N8nWorkflowType, string> = {
  ai_companion: 'N8N_WEBHOOK_AI_COMPANION_URL',
  market_trends: 'N8N_WEBHOOK_MARKET_TRENDS_URL',
  practical_assessment: 'N8N_WEBHOOK_ASSESSMENT_URL',
  adaptive_test: 'N8N_WEBHOOK_ADAPTIVE_TEST_URL',
  student_notification: 'N8N_WEBHOOK_NOTIFICATIONS_URL',
};

const MAX_EXECUTION_HISTORY = 50;
const DEFAULT_DEDUP_WINDOW_MS = 45_000;
const MAX_DEDUP_CACHE_ENTRIES = 500;

interface WorkflowMetricsCounter {
  totalTriggered: number;
  delivered: number;
  deduplicated: number;
  unconfigured: number;
  failed: number;
  callbacksReceived: number;
  lastStatus?: N8nExecutionStatus;
  lastTriggeredAt?: string;
  lastLatencyMs?: number;
}

const executionHistory: N8nExecutionRecord[] = [];
const dedupTimestamps = new Map<string, { timestamp: number; executionId: string }>();
const inFlightKeys = new Set<string>();
const seenCallbackEventIds = new Map<string, number>();

const workflowMetrics: Record<N8nWorkflowType, WorkflowMetricsCounter> = {
  ai_companion: { totalTriggered: 0, delivered: 0, deduplicated: 0, unconfigured: 0, failed: 0, callbacksReceived: 0 },
  market_trends: { totalTriggered: 0, delivered: 0, deduplicated: 0, unconfigured: 0, failed: 0, callbacksReceived: 0 },
  practical_assessment: { totalTriggered: 0, delivered: 0, deduplicated: 0, unconfigured: 0, failed: 0, callbacksReceived: 0 },
  adaptive_test: { totalTriggered: 0, delivered: 0, deduplicated: 0, unconfigured: 0, failed: 0, callbacksReceived: 0 },
  student_notification: { totalTriggered: 0, delivered: 0, deduplicated: 0, unconfigured: 0, failed: 0, callbacksReceived: 0 },
};

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.localhost')
  ) {
    return true;
  }
  if (/^10\./.test(lower)) return true;
  if (/^127\./.test(lower)) return true;
  if (/^192\.168\./.test(lower)) return true;
  if (/^169\.254\./.test(lower)) return true;
  if (/^fc00:|^fd[0-9a-f]{2}:|^fe80:/i.test(lower)) return true;
  const match172 = lower.match(/^172\.(\d+)\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

function isPlaceholderValue(rawValue: string): boolean {
  const lower = rawValue.trim().toLowerCase();
  if (!lower) return true;
  if (
    lower === 'disabled' ||
    lower === 'none' ||
    lower === 'false' ||
    lower === 'null' ||
    lower === 'undefined' ||
    lower === 'optional' ||
    lower === 'n/a' ||
    lower.startsWith('my_') ||
    lower.startsWith('your_') ||
    lower.startsWith('todo') ||
    lower.includes('your_n8n') ||
    lower.includes('your-n8n') ||
    lower.includes('n8n_webhook') ||
    lower.includes('placeholder') ||
    lower.includes('example.com') ||
    lower.includes('changeme') ||
    lower.includes('change_me') ||
    lower.includes('<')
  ) {
    return true;
  }
  return false;
}

export function validateN8nWebhookUrl(rawUrl: string | undefined): {
  valid: boolean;
  isPlaceholder?: boolean;
  url?: string;
  maskedHost?: string;
  reason?: string;
} {
  const cleaned = (rawUrl ?? '').trim().replace(/^['"]|['"]$/g, '').trim();
  if (!cleaned || isPlaceholderValue(cleaned) || !cleaned.includes('://')) {
    return {
      valid: false,
      isPlaceholder: true,
      reason: 'n8n webhook URL is not configured.',
    };
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, reason: 'n8n URL must use http:// or https://.' };
    }
    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return {
        valid: false,
        reason: 'n8n URL cannot target loopback, private network, or link-local addresses.',
      };
    }
    return {
      valid: true,
      url: parsed.toString(),
      maskedHost: `${parsed.protocol}//${parsed.host}`,
    };
  } catch {
    return { valid: false, reason: 'n8n URL is not a valid URL.' };
  }
}

export function resolveWebhookForWorkflow(workflowType: N8nWorkflowType): {
  valid: boolean;
  isPlaceholder?: boolean;
  url?: string;
  maskedHost?: string;
  routingMode: 'dedicated_webhook' | 'unified_router_webhook' | 'unconfigured';
  envVarUsed?: string;
  reason?: string;
} {
  // Primary: unified production webhook URL routes all 5 workflows + 5 AI actions
  const unifiedRaw = process.env.N8N_WEBHOOK_URL?.trim();
  const unifiedCheck = validateN8nWebhookUrl(unifiedRaw);
  if (unifiedCheck.valid && unifiedCheck.url) {
    return {
      valid: true,
      url: unifiedCheck.url,
      maskedHost: unifiedCheck.maskedHost,
      routingMode: 'unified_router_webhook',
      envVarUsed: 'N8N_WEBHOOK_URL',
    };
  }

  // Secondary fallback: workflow-specific override if unified N8N_WEBHOOK_URL is unset
  const dedicatedEnvVar = WORKFLOW_ENV_MAP[workflowType];
  const dedicatedRaw = process.env[dedicatedEnvVar]?.trim();
  if (dedicatedRaw && !isPlaceholderValue(dedicatedRaw)) {
    const check = validateN8nWebhookUrl(dedicatedRaw);
    if (check.valid && check.url) {
      return {
        valid: true,
        url: check.url,
        maskedHost: check.maskedHost,
        routingMode: 'dedicated_webhook',
        envVarUsed: dedicatedEnvVar,
      };
    }
    return {
      valid: false,
      isPlaceholder: check.isPlaceholder,
      routingMode: 'unconfigured',
      envVarUsed: dedicatedEnvVar,
      reason: `${dedicatedEnvVar}: ${check.reason}`,
    };
  }

  // Tertiary unified fallback: reuse published N8N_WEBHOOK_AI_COMPANION_URL if N8N_WEBHOOK_URL is unset
  const companionUnifiedRaw = process.env.N8N_WEBHOOK_AI_COMPANION_URL?.trim();
  const companionUnifiedCheck = validateN8nWebhookUrl(companionUnifiedRaw);
  if (companionUnifiedCheck.valid && companionUnifiedCheck.url) {
    return {
      valid: true,
      url: companionUnifiedCheck.url,
      maskedHost: companionUnifiedCheck.maskedHost,
      routingMode: 'unified_router_webhook',
      envVarUsed: 'N8N_WEBHOOK_AI_COMPANION_URL',
    };
  }

  return {
    valid: false,
    isPlaceholder: unifiedCheck.isPlaceholder,
    routingMode: 'unconfigured',
    reason: unifiedCheck.reason,
  };
}

export function resolveN8nRestApiConfig(): {
  configured: boolean;
  baseUrl?: string;
  maskedHost?: string;
  hasApiKey: boolean;
  reason?: string;
} {
  const rawBase = process.env.N8N_API_BASE_URL?.trim();
  const rawKey = process.env.N8N_API_KEY?.trim();
  const hasApiKey = Boolean(rawKey && !isPlaceholderValue(rawKey));

  if (!rawBase || isPlaceholderValue(rawBase)) {
    return { configured: false, hasApiKey, reason: 'N8N_API_BASE_URL is not configured.' };
  }

  const check = validateN8nWebhookUrl(rawBase);
  if (!check.valid || !check.url) {
    return { configured: false, hasApiKey, reason: check.reason };
  }

  const normalizedBase = check.url.replace(/\/+$/, '');
  return {
    configured: hasApiKey,
    baseUrl: normalizedBase,
    maskedHost: check.maskedHost,
    hasApiKey,
    reason: hasApiKey ? undefined : 'N8N_API_KEY is not configured.',
  };
}

export function getConfiguredWebhookSecret(): string | null {
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (!secret || isPlaceholderValue(secret)) return null;
  return secret;
}

export function computeHmacSignature(payloadBody: string, secret: string): string {
  const digest = crypto.createHmac('sha256', secret).update(payloadBody, 'utf8').digest('hex');
  return `sha256=${digest}`;
}

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies inbound n8n webhook callback authentication using constant-time comparison.
 * Accepts either:
 *  - X-SkillPilot-Webhook-Secret matching N8N_WEBHOOK_SECRET, OR
 *  - X-SkillPilot-Signature matching sha256=<hmac(rawBody, N8N_WEBHOOK_SECRET)>
 */
export function verifyN8nCallbackAuth(
  req: Request,
  serializedBody: string
): { ok: boolean; statusCode: number; error?: string } {
  const expectedSecret = getConfiguredWebhookSecret();
  if (!expectedSecret) {
    return {
      ok: false,
      statusCode: 503,
      error:
        'Inbound n8n callback endpoint is locked until N8N_WEBHOOK_SECRET is configured on the server.',
    };
  }

  const headerSecret = req.header('x-skillpilot-webhook-secret')?.trim();
  if (headerSecret && timingSafeCompare(headerSecret, expectedSecret)) {
    return { ok: true, statusCode: 200 };
  }

  const headerSig = req.header('x-skillpilot-signature')?.trim();
  if (headerSig) {
    const expectedSig = computeHmacSignature(serializedBody, expectedSecret);
    if (timingSafeCompare(headerSig, expectedSig)) {
      return { ok: true, statusCode: 200 };
    }
  }

  return {
    ok: false,
    statusCode: 401,
    error: 'Invalid or missing n8n webhook authentication header.',
  };
}

export function isDuplicateCallbackEvent(eventId: string): boolean {
  const now = Date.now();
  // Prune old entries (> 30 min)
  if (seenCallbackEventIds.size > MAX_DEDUP_CACHE_ENTRIES) {
    for (const [key, ts] of seenCallbackEventIds.entries()) {
      if (now - ts > 30 * 60_000) seenCallbackEventIds.delete(key);
    }
  }
  const existing = seenCallbackEventIds.get(eventId);
  if (existing && now - existing < 30 * 60_000) {
    return true;
  }
  seenCallbackEventIds.set(eventId, now);
  return false;
}

/**
 * Canonical student context builder for n8n payloads.
 * ALWAYS uses the student's actual profile, learning level, and selected target career role.
 * NEVER defaults to "Full-Stack Engineer".
 */
export function buildN8nStudentContext(params: {
  studentId: string;
  profile?: Partial<StudentProfileRecord> | null;
  fallbackBranch?: string;
  explicitTargetCareerRole?: string;
  explicitLearningLevel?: SkillLevel | string | null;
}): N8nStudentContext {
  const p = params.profile ?? undefined;
  const engineeringBranch =
    p?.engineeringBranch?.trim() || params.fallbackBranch?.trim() || 'general';
  const learningLevel = resolveEffectiveSkillLevel(p, params.explicitLearningLevel);

  const resolvedTargetCareer =
    params.explicitTargetCareerRole?.trim() ||
    p?.targetCareerRole?.trim() ||
    p?.careerAspirations?.desiredJobRoles?.[0]?.trim() ||
    p?.careerAspirations?.preferredCareerField?.trim() ||
    p?.specialisation?.trim() ||
    p?.discipline?.trim() ||
    (engineeringBranch !== 'general' ? `${engineeringBranch.toUpperCase()} Career Track` : 'Unselected Career Track');

  return {
    studentId: params.studentId,
    fullName: p?.fullName?.trim() || undefined,
    academicCategory: p?.academicCategory?.trim() || undefined,
    degree: p?.degree?.trim() || undefined,
    discipline: p?.discipline?.trim() || undefined,
    specialisation: p?.specialisation?.trim() || undefined,
    engineeringBranch,
    learningLevel,
    targetCareerRole: resolvedTargetCareer,
  };
}

function recordExecution(entry: N8nExecutionRecord): void {
  executionHistory.unshift(entry);
  if (executionHistory.length > MAX_EXECUTION_HISTORY) {
    executionHistory.length = MAX_EXECUTION_HISTORY;
  }

  const counter = workflowMetrics[entry.workflowType];
  if (entry.triggerSource === 'callback') {
    counter.callbacksReceived += 1;
    counter.lastStatus = entry.status;
    counter.lastTriggeredAt = entry.triggeredAt;
    return;
  }

  counter.totalTriggered += 1;
  counter.lastStatus = entry.status;
  counter.lastTriggeredAt = entry.triggeredAt;
  if (typeof entry.latencyMs === 'number') {
    counter.lastLatencyMs = entry.latencyMs;
  }

  if (entry.status === 'delivered') counter.delivered += 1;
  else if (entry.status === 'deduplicated') counter.deduplicated += 1;
  else if (entry.status === 'unconfigured') counter.unconfigured += 1;
  else if (entry.status === 'error' || entry.status === 'blocked_invalid_url') counter.failed += 1;
}

export function recordN8nCallbackExecution(params: {
  executionId: string;
  workflowType: N8nWorkflowType;
  eventType: string;
  studentContext: N8nStudentContext;
  summary: string;
}): void {
  recordExecution({
    executionId: params.executionId,
    workflowType: params.workflowType,
    eventType: params.eventType,
    triggerSource: 'callback',
    studentId: params.studentContext.studentId,
    targetCareerRole: params.studentContext.targetCareerRole,
    learningLevel: params.studentContext.learningLevel,
    engineeringBranch: params.studentContext.engineeringBranch,
    status: 'callback_received',
    summary: params.summary.slice(0, 240),
    message: 'Inbound n8n workflow callback verified and applied.',
    triggeredAt: new Date().toISOString(),
  });
}

function buildDedupFingerprint(params: {
  studentId: string;
  workflowType: N8nWorkflowType;
  eventType: string;
  dedupKey?: string;
  summary: string;
}): string {
  const raw = [
    params.studentId.trim().toLowerCase(),
    params.workflowType,
    params.eventType.trim().toLowerCase(),
    (params.dedupKey || params.summary).trim().toLowerCase().slice(0, 180),
  ].join('|');
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 24);
}

function pruneDedupCache(now: number): void {
  if (dedupTimestamps.size <= MAX_DEDUP_CACHE_ENTRIES) return;
  for (const [k, v] of dedupTimestamps.entries()) {
    if (now - v.timestamp > 5 * 60_000) {
      dedupTimestamps.delete(k);
    }
  }
}

export async function triggerN8nWorkflow(params: {
  workflowType: N8nWorkflowType;
  eventType: string;
  studentContext: N8nStudentContext;
  summary: string;
  payload?: Record<string, unknown>;
  triggerSource?: 'automatic' | 'manual_test';
  dedupKey?: string;
  dedupWindowMs?: number;
  force?: boolean;
}): Promise<N8nTriggerResult> {
  const triggeredAt = new Date().toISOString();
  const triggerSource = params.triggerSource ?? 'automatic';
  const executionId = `n8n_${crypto.randomBytes(8).toString('hex')}`;
  const dedupWindowMs = params.dedupWindowMs ?? DEFAULT_DEDUP_WINDOW_MS;
  const fingerprint = buildDedupFingerprint({
    studentId: params.studentContext.studentId,
    workflowType: params.workflowType,
    eventType: params.eventType,
    dedupKey: params.dedupKey,
    summary: params.summary,
  });

  const now = Date.now();
  pruneDedupCache(now);

  // Deduplication check (prevents duplicate rapid-fire or concurrent executions)
  if (!params.force) {
    const previous = dedupTimestamps.get(fingerprint);
    if (inFlightKeys.has(fingerprint) || (previous && now - previous.timestamp < dedupWindowMs)) {
      const result: N8nTriggerResult = {
        executionId: previous?.executionId ?? executionId,
        workflowType: params.workflowType,
        eventType: params.eventType,
        status: 'deduplicated',
        deduplicated: true,
        triggeredAt,
        message: `Duplicate "${params.workflowType}" workflow trigger skipped within ${Math.round(dedupWindowMs / 1000)}s cooldown window.`,
      };
      recordExecution({
        executionId: result.executionId,
        workflowType: params.workflowType,
        eventType: params.eventType,
        triggerSource,
        studentId: params.studentContext.studentId,
        targetCareerRole: params.studentContext.targetCareerRole,
        learningLevel: params.studentContext.learningLevel,
        engineeringBranch: params.studentContext.engineeringBranch,
        status: 'deduplicated',
        summary: params.summary.slice(0, 220),
        message: result.message,
        triggeredAt,
      });
      return result;
    }
  }

  // Record dedup timestamp immediately to guard against rapid retries
  dedupTimestamps.set(fingerprint, { timestamp: now, executionId });

  const resolvedWebhook = resolveWebhookForWorkflow(params.workflowType);
  if (!resolvedWebhook.valid || !resolvedWebhook.url) {
    const status: N8nExecutionStatus =
      resolvedWebhook.isPlaceholder ? 'unconfigured' : 'blocked_invalid_url';
    const message = resolvedWebhook.isPlaceholder
      ? `n8n webhook not configured yet (${WORKFLOW_ENV_MAP[params.workflowType]} or N8N_WEBHOOK_URL). Event recorded in SkillPilot AI monitor.`
      : `n8n webhook blocked: ${resolvedWebhook.reason || 'invalid URL'}.`;

    const result: N8nTriggerResult = {
      executionId,
      workflowType: params.workflowType,
      eventType: params.eventType,
      status,
      triggeredAt,
      message,
    };
    recordExecution({
      executionId,
      workflowType: params.workflowType,
      eventType: params.eventType,
      triggerSource,
      studentId: params.studentContext.studentId,
      targetCareerRole: params.studentContext.targetCareerRole,
      learningLevel: params.studentContext.learningLevel,
      engineeringBranch: params.studentContext.engineeringBranch,
      status,
      summary: params.summary.slice(0, 220),
      message,
      triggeredAt,
    });
    return result;
  }

  inFlightKeys.add(fingerprint);
  const startedAt = Date.now();

  try {
    const appUrl = process.env.APP_URL?.trim();
    const callbackUrl =
      appUrl && /^https?:\/\//i.test(appUrl) && !isPlaceholderValue(appUrl)
        ? `${appUrl.replace(/\/+$/, '')}/api/n8n/callback`
        : undefined;

    const requestBody = JSON.stringify({
      source: 'skillpilot-ai',
      version: '2.0',
      executionId,
      workflowType: params.workflowType,
      eventType: params.eventType,
      triggerSource,
      triggeredAt,
      callbackUrl,
      student: params.studentContext,
      summary: params.summary,
      payload: params.payload ?? {},
    });

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'SkillPilot-AI-Backend/2.0',
      'X-SkillPilot-Execution-Id': executionId,
      'X-SkillPilot-Workflow': params.workflowType,
      'X-SkillPilot-Timestamp': triggeredAt,
    };

    const secret = getConfiguredWebhookSecret();
    if (secret) {
      headers['X-SkillPilot-Webhook-Secret'] = secret;
      headers['X-SkillPilot-Signature'] = computeHmacSignature(requestBody, secret);
    }

    const res = await fetch(resolvedWebhook.url, {
      method: 'POST',
      headers,
      body: requestBody,
      signal: AbortSignal.timeout(10_000),
    });

    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      const message = `n8n webhook (${params.workflowType}) returned HTTP ${res.status}. Verify workflow is active and credentials match.`;
      recordExecution({
        executionId,
        workflowType: params.workflowType,
        eventType: params.eventType,
        triggerSource,
        studentId: params.studentContext.studentId,
        targetCareerRole: params.studentContext.targetCareerRole,
        learningLevel: params.studentContext.learningLevel,
        engineeringBranch: params.studentContext.engineeringBranch,
        status: 'error',
        httpStatus: res.status,
        latencyMs,
        summary: params.summary.slice(0, 220),
        message,
        triggeredAt,
      });
      return {
        executionId,
        workflowType: params.workflowType,
        eventType: params.eventType,
        status: 'error',
        httpStatus: res.status,
        latencyMs,
        triggeredAt,
        message,
      };
    }

    let responseData: Record<string, unknown> | undefined;
    try {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const parsed = (await res.json()) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          responseData = parsed as Record<string, unknown>;
        }
      }
    } catch {
      // Non-JSON or empty n8n 200 responses are valid
    }

    const message = `n8n "${params.workflowType}" workflow delivered (HTTP ${res.status} in ${latencyMs}ms).`;
    recordExecution({
      executionId,
      workflowType: params.workflowType,
      eventType: params.eventType,
      triggerSource,
      studentId: params.studentContext.studentId,
      targetCareerRole: params.studentContext.targetCareerRole,
      learningLevel: params.studentContext.learningLevel,
      engineeringBranch: params.studentContext.engineeringBranch,
      status: 'delivered',
      httpStatus: res.status,
      latencyMs,
      summary: params.summary.slice(0, 220),
      message,
      triggeredAt,
    });

    return {
      executionId,
      workflowType: params.workflowType,
      eventType: params.eventType,
      status: 'delivered',
      httpStatus: res.status,
      latencyMs,
      triggeredAt,
      message,
      responseData,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const errMsg = err instanceof Error ? err.message : 'Network error';
    const message = `Unable to reach n8n webhook for "${params.workflowType}": ${errMsg}.`;
    recordExecution({
      executionId,
      workflowType: params.workflowType,
      eventType: params.eventType,
      triggerSource,
      studentId: params.studentContext.studentId,
      targetCareerRole: params.studentContext.targetCareerRole,
      learningLevel: params.studentContext.learningLevel,
      engineeringBranch: params.studentContext.engineeringBranch,
      status: 'error',
      latencyMs,
      summary: params.summary.slice(0, 220),
      message,
      triggeredAt,
    });
    return {
      executionId,
      workflowType: params.workflowType,
      eventType: params.eventType,
      status: 'error',
      latencyMs,
      triggeredAt,
      message,
    };
  } finally {
    inFlightKeys.delete(fingerprint);
  }
}

/**
 * Non-blocking background workflow dispatcher for automatic triggers inside existing routes.
 * Never throws and never delays primary student AI responses.
 */
export function dispatchN8nWorkflowBackground(params: {
  workflowType: N8nWorkflowType;
  eventType: string;
  studentContext: N8nStudentContext;
  summary: string;
  payload?: Record<string, unknown>;
  dedupKey?: string;
  dedupWindowMs?: number;
}): void {
  void triggerN8nWorkflow({
    ...params,
    triggerSource: 'automatic',
  }).catch((err) => {
    console.warn(
      `[n8nClient] Background workflow "${params.workflowType}" failed gracefully:`,
      err instanceof Error ? err.message : err
    );
  });
}

/**
 * Backward-compatible wrapper for legacy eventType callers.
 */
export async function triggerN8nWorkflowEvent(params: {
  eventType: LegacyN8nEventType;
  studentId: string;
  engineeringBranch: string;
  targetCareerRole?: string;
  learningLevel?: SkillLevel;
  summary: string;
  metrics?: Record<string, unknown>;
  force?: boolean;
}): Promise<N8nTriggerResult> {
  const workflowMap: Record<LegacyN8nEventType, N8nWorkflowType> = {
    assessment_completed: 'practical_assessment',
    project_verified: 'student_notification',
    career_readiness_generated: 'student_notification',
    study_reminder: 'student_notification',
  };

  return triggerN8nWorkflow({
    workflowType: workflowMap[params.eventType],
    eventType: params.eventType,
    studentContext: buildN8nStudentContext({
      studentId: params.studentId,
      fallbackBranch: params.engineeringBranch,
      explicitTargetCareerRole: params.targetCareerRole,
      explicitLearningLevel: params.learningLevel,
    }),
    summary: params.summary,
    payload: params.metrics ?? {},
    triggerSource: params.force ? 'manual_test' : 'automatic',
    force: params.force,
  });
}

export async function testN8nConnectivity(): Promise<{
  ok: boolean;
  overallStatus: 'connected' | 'partial' | 'unconfigured' | 'error';
  checkedAt: string;
  webhookTest: {
    configured: boolean;
    reachable: boolean;
    httpStatus?: number;
    latencyMs?: number;
    maskedHost?: string;
    message: string;
  };
  restApiTest: {
    configured: boolean;
    reachable: boolean;
    httpStatus?: number;
    latencyMs?: number;
    workflowCount?: number;
    maskedHost?: string;
    message: string;
  };
  missingEnvVars: string[];
}> {
  const checkedAt = new Date().toISOString();
  const missingEnvVars: string[] = [];

  // 1. Test Webhook Connectivity (check unified webhook first, else first configured dedicated webhook)
  let webhookCheck = resolveWebhookForWorkflow('student_notification');
  if (!webhookCheck.valid) {
    for (const def of N8N_WORKFLOW_DEFINITIONS) {
      const candidate = resolveWebhookForWorkflow(def.workflowType);
      if (candidate.valid) {
        webhookCheck = candidate;
        break;
      }
    }
  }

  let webhookTest: {
    configured: boolean;
    reachable: boolean;
    httpStatus?: number;
    latencyMs?: number;
    maskedHost?: string;
    message: string;
  };

  if (!webhookCheck.valid || !webhookCheck.url) {
    missingEnvVars.push('N8N_WEBHOOK_URL');
    webhookTest = {
      configured: false,
      reachable: false,
      message:
        'No n8n webhook URL configured. Set N8N_WEBHOOK_URL (unified router) or per-workflow webhook URLs in server environment variables.',
    };
  } else {
    const start = Date.now();
    try {
      const pingBody = JSON.stringify({
        source: 'skillpilot-ai',
        workflowType: 'health_ping',
        eventType: 'connectivity_test',
        test: true,
        triggeredAt: checkedAt,
      });
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'SkillPilot-AI-Backend/2.0',
        'X-SkillPilot-Workflow': 'health_ping',
        'X-SkillPilot-Timestamp': checkedAt,
      };
      const secret = getConfiguredWebhookSecret();
      if (secret) {
        headers['X-SkillPilot-Webhook-Secret'] = secret;
        headers['X-SkillPilot-Signature'] = computeHmacSignature(pingBody, secret);
      }

      const res = await fetch(webhookCheck.url, {
        method: 'POST',
        headers,
        body: pingBody,
        signal: AbortSignal.timeout(8_000),
      });
      const latencyMs = Date.now() - start;
      webhookTest = {
        configured: true,
        reachable: res.ok,
        httpStatus: res.status,
        latencyMs,
        maskedHost: webhookCheck.maskedHost,
        message: res.ok
          ? `Webhook reachable at ${webhookCheck.maskedHost} (HTTP ${res.status} in ${latencyMs}ms).`
          : `Webhook endpoint responded with HTTP ${res.status}. Ensure the n8n workflow is active.`,
      };
    } catch (err) {
      webhookTest = {
        configured: true,
        reachable: false,
        latencyMs: Date.now() - start,
        maskedHost: webhookCheck.maskedHost,
        message: `Webhook connection failed: ${err instanceof Error ? err.message : 'Network error'}.`,
      };
    }
  }

  if (!getConfiguredWebhookSecret()) {
    missingEnvVars.push('N8N_WEBHOOK_SECRET');
  }

  // 2. Test Optional n8n REST API
  const restConfig = resolveN8nRestApiConfig();
  let restApiTest: {
    configured: boolean;
    reachable: boolean;
    httpStatus?: number;
    latencyMs?: number;
    workflowCount?: number;
    maskedHost?: string;
    message: string;
  };

  if (!restConfig.configured || !restConfig.baseUrl) {
    restApiTest = {
      configured: false,
      reachable: false,
      message:
        'Optional n8n REST API not configured (set N8N_API_BASE_URL and N8N_API_KEY to verify active workflows via REST).',
    };
  } else {
    const start = Date.now();
    try {
      const apiKey = process.env.N8N_API_KEY?.trim() || '';
      const res = await fetch(`${restConfig.baseUrl}/api/v1/workflows?limit=5`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-N8N-API-KEY': apiKey,
        },
        signal: AbortSignal.timeout(8_000),
      });
      const latencyMs = Date.now() - start;
      if (res.ok) {
        let workflowCount: number | undefined;
        try {
          const data = (await res.json()) as { data?: unknown[] };
          if (Array.isArray(data?.data)) workflowCount = data.data.length;
        } catch {
          // ignore parse error
        }
        restApiTest = {
          configured: true,
          reachable: true,
          httpStatus: res.status,
          latencyMs,
          workflowCount,
          maskedHost: restConfig.maskedHost,
          message: `n8n REST API connected (${latencyMs}ms)${typeof workflowCount === 'number' ? ` — ${workflowCount} workflow(s) visible` : ''}.`,
        };
      } else {
        restApiTest = {
          configured: true,
          reachable: false,
          httpStatus: res.status,
          latencyMs,
          maskedHost: restConfig.maskedHost,
          message: `n8n REST API returned HTTP ${res.status}. Check N8N_API_KEY permissions.`,
        };
      }
    } catch (err) {
      restApiTest = {
        configured: true,
        reachable: false,
        latencyMs: Date.now() - start,
        maskedHost: restConfig.maskedHost,
        message: `n8n REST API unreachable: ${err instanceof Error ? err.message : 'Network error'}.`,
      };
    }
  }

  const anyConfigured = webhookTest.configured || restApiTest.configured;
  const overallStatus = !anyConfigured
    ? 'unconfigured'
    : webhookTest.reachable && (!restApiTest.configured || restApiTest.reachable)
      ? 'connected'
      : webhookTest.reachable || restApiTest.reachable
        ? 'partial'
        : 'error';

  return {
    ok: overallStatus === 'connected' || overallStatus === 'partial',
    overallStatus,
    checkedAt,
    webhookTest,
    restApiTest,
    missingEnvVars,
  };
}

export function getN8nServerStatus() {
  const unifiedCheck = validateN8nWebhookUrl(process.env.N8N_WEBHOOK_URL?.trim());
  const configuredCount = N8N_WORKFLOW_DEFINITIONS.filter(
    (def) => resolveWebhookForWorkflow(def.workflowType).valid
  ).length;
  const anyConfigured = configuredCount > 0;
  const restConfig = resolveN8nRestApiConfig();
  const hasSecret = Boolean(getConfiguredWebhookSecret());

  return {
    provider: 'n8n Workflow Automation',
    configured: anyConfigured,
    configuredWorkflowCount: configuredCount,
    totalWorkflows: N8N_WORKFLOW_DEFINITIONS.length,
    webhookSecretConfigured: hasSecret,
    restApiConfigured: restConfig.configured,
    mode: anyConfigured
      ? `Active (${configuredCount}/${N8N_WORKFLOW_DEFINITIONS.length} Automated Workflows Ready)`
      : unifiedCheck.isPlaceholder || !process.env.N8N_WEBHOOK_URL?.trim()
        ? 'Standby — Set N8N_WEBHOOK_URL to Enable Live Automation'
        : 'Standby — Check N8N_WEBHOOK_URL Format',
    validationReason:
      !anyConfigured && !unifiedCheck.isPlaceholder && process.env.N8N_WEBHOOK_URL?.trim()
        ? unifiedCheck.reason
        : undefined,
    requiredEnvVars: ['N8N_WEBHOOK_URL', 'N8N_WEBHOOK_SECRET'],
    optionalEnvVars: [
      'N8N_API_BASE_URL',
      'N8N_API_KEY',
      'N8N_WEBHOOK_AI_COMPANION_URL',
      'N8N_WEBHOOK_MARKET_TRENDS_URL',
      'N8N_WEBHOOK_ASSESSMENT_URL',
      'N8N_WEBHOOK_ADAPTIVE_TEST_URL',
      'N8N_WEBHOOK_NOTIFICATIONS_URL',
    ],
  };
}

export function getN8nDetailedStatus() {
  const base = getN8nServerStatus();
  const restConfig = resolveN8nRestApiConfig();
  const unifiedCheck = validateN8nWebhookUrl(process.env.N8N_WEBHOOK_URL?.trim());

  const workflows = N8N_WORKFLOW_DEFINITIONS.map((def) => {
    const route = resolveWebhookForWorkflow(def.workflowType);
    const stats = workflowMetrics[def.workflowType];
    return {
      workflowType: def.workflowType,
      label: def.label,
      description: def.description,
      envVarName: def.envVarName,
      autoTriggerEvents: def.autoTriggerEvents,
      configured: route.valid,
      routingMode: route.routingMode,
      maskedTargetHost: route.maskedHost,
      validationReason: !route.valid && !route.isPlaceholder ? route.reason : undefined,
      metrics: { ...stats },
    };
  });

  const totals = workflows.reduce(
    (acc, w) => {
      acc.totalTriggered += w.metrics.totalTriggered;
      acc.delivered += w.metrics.delivered;
      acc.deduplicated += w.metrics.deduplicated;
      acc.unconfigured += w.metrics.unconfigured;
      acc.failed += w.metrics.failed;
      acc.callbacksReceived += w.metrics.callbacksReceived;
      return acc;
    },
    {
      totalTriggered: 0,
      delivered: 0,
      deduplicated: 0,
      unconfigured: 0,
      failed: 0,
      callbacksReceived: 0,
    }
  );

  return {
    ...base,
    unifiedWebhookHost: unifiedCheck.valid ? unifiedCheck.maskedHost : undefined,
    restApiHost: restConfig.configured ? restConfig.maskedHost : undefined,
    inboundCallbackPath: '/api/n8n/callback',
    dedupWindowSeconds: Math.round(DEFAULT_DEDUP_WINDOW_MS / 1000),
    totals,
    workflows,
    recentExecutions: executionHistory.slice(0, 20),
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// Synchronous n8n AI Workflow Bridge (N8N_WEBHOOK_URL)
// Supports: career_guidance | companion_assessment | skill_gap | learning_roadmap | internship_guidance
// ──────────────────────────────────────────────────────────────────────────────

export type N8nAiWorkflowAction =
  | 'career_guidance'
  | 'companion_assessment'
  | 'skill_gap'
  | 'learning_roadmap'
  | 'internship_guidance';

export interface N8nAiWorkflowStudentProfile {
  studentId: string;
  fullName?: string;
  email?: string;
  academicCategory?: string;
  degree?: string;
  branch?: string;
  discipline?: string;
  specialisation?: string;
  academicYear?: string;
  semester?: string;
  college?: string;
  skills: string[];
  interests: string[];
  targetRole?: string;
  learningLevel: SkillLevel;
  careerGoals?: string;
  weeklyStudyHours?: number;
  profileSource: 'supabase' | 'session';
}

export interface N8nAiWorkflowSection {
  title: string;
  items: string[];
}

export interface N8nAiWorkflowResult {
  ok: boolean;
  status: 'success' | 'validation_error' | 'unconfigured' | 'timeout' | 'error';
  action: N8nAiWorkflowAction;
  executionId: string;
  retrievedAt: string;
  httpStatus?: number;
  latencyMs?: number;
  webhookSource?: 'N8N_WEBHOOK_URL' | 'N8N_WEBHOOK_AI_COMPANION_URL';
  headline: string;
  summary: string;
  sections: N8nAiWorkflowSection[];
  errorMessage?: string;
  missingFields?: string[];
  studentSnapshot: {
    fullName?: string;
    degree?: string;
    branch?: string;
    targetRole?: string;
    skillCount: number;
    interestCount: number;
    profileSource: 'supabase' | 'session';
  };
}

const ACTION_TO_WORKFLOW_TYPE: Record<N8nAiWorkflowAction, N8nWorkflowType> = {
  career_guidance: 'ai_companion',
  companion_assessment: 'practical_assessment',
  skill_gap: 'practical_assessment',
  learning_roadmap: 'adaptive_test',
  internship_guidance: 'market_trends',
};

const ACTION_DISPLAY_LABELS: Record<N8nAiWorkflowAction, string> = {
  career_guidance: 'Career Guidance',
  companion_assessment: 'Companion Assessment',
  skill_gap: 'Skill Gap Analysis',
  learning_roadmap: 'Learning Roadmap',
  internship_guidance: 'Internship Guidance',
};

const DEFAULT_ACTION_PROMPTS: Record<N8nAiWorkflowAction, string> = {
  career_guidance:
    'Provide personalized career guidance, recommended roles, core strengths to build, and immediate next steps based on my academic profile.',
  companion_assessment:
    'Generate targeted practical skill-check questions, evaluation focus areas, and self-assessment guidance aligned to my degree, branch, and target career role.',
  skill_gap:
    'Analyze my current skills against my target career role, identify critical technical and soft skill gaps, and prioritize what to bridge first.',
  learning_roadmap:
    'Create a structured, phased learning roadmap with milestones, hands-on projects, and weekly study recommendations tailored to my background.',
  internship_guidance:
    'Recommend internship preparation strategies, target company types, portfolio project ideas, and application tips tailored to my degree and target role.',
};

const N8N_AI_WORKFLOW_TIMEOUT_MS = 60_000;

export function resolveProductionAiWorkflowWebhook(): {
  valid: boolean;
  url?: string;
  maskedHost?: string;
  source?: 'N8N_WEBHOOK_URL' | 'N8N_WEBHOOK_AI_COMPANION_URL';
  reason?: string;
} {
  const primary = validateN8nWebhookUrl(process.env.N8N_WEBHOOK_URL);
  if (primary.valid && primary.url) {
    return {
      valid: true,
      url: primary.url,
      maskedHost: primary.maskedHost,
      source: 'N8N_WEBHOOK_URL',
    };
  }

  const companionFallback = validateN8nWebhookUrl(process.env.N8N_WEBHOOK_AI_COMPANION_URL);
  if (companionFallback.valid && companionFallback.url) {
    return {
      valid: true,
      url: companionFallback.url,
      maskedHost: companionFallback.maskedHost,
      source: 'N8N_WEBHOOK_AI_COMPANION_URL',
    };
  }

  return {
    valid: false,
    reason:
      primary.reason ||
      'N8N_WEBHOOK_URL is not configured on the server. Add your active n8n Production Webhook URL in Settings > Secrets.',
  };
}

function humanizeFieldKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function stringifyStructuredEntry(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) => stringifyStructuredEntry(item))
      .filter(Boolean)
      .join(' · ');
  }
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const preferredOrder = [
      'title',
      'name',
      'role',
      'skill',
      'phase',
      'step',
      'question',
      'topic',
      'company',
      'summary',
      'description',
      'reason',
      'details',
      'action',
      'timeline',
      'duration',
      'priority',
      'level',
    ];
    const parts: string[] = [];
    const used = new Set<string>();
    for (const k of preferredOrder) {
      if (k in obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
        const str = stringifyStructuredEntry(obj[k]);
        if (str) {
          parts.push(parts.length === 0 ? str : `${humanizeFieldKey(k)}: ${str}`);
          used.add(k);
        }
      }
    }
    for (const [k, v] of Object.entries(obj)) {
      if (used.has(k) || v === undefined || v === null || v === '') continue;
      const str = stringifyStructuredEntry(v);
      if (str) parts.push(`${humanizeFieldKey(k)}: ${str}`);
    }
    return parts.join(' — ');
  }
  return '';
}

function tryParseJsonString(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned.startsWith('{') && !cleaned.startsWith('[')) return null;
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function normalizeAndValidateN8nResponsePayload(
  rawBody: unknown,
  action: N8nAiWorkflowAction
): {
  valid: boolean;
  isValidationError?: boolean;
  errorMessage?: string;
  missingFields?: string[];
  headline: string;
  summary: string;
  sections: N8nAiWorkflowSection[];
} {
  let payload: unknown = rawBody;

  // Unwrap single-item array commonly returned by n8n Respond to Webhook nodes
  if (Array.isArray(payload) && payload.length > 0) {
    payload = payload.length === 1 ? payload[0] : { items: payload };
  }

  // Unwrap JSON strings if n8n returned stringified JSON
  if (typeof payload === 'string') {
    const parsed = tryParseJsonString(payload);
    if (parsed !== null) {
      payload = Array.isArray(parsed) && parsed.length === 1 ? parsed[0] : parsed;
    } else {
      const text = payload.trim();
      if (!text || /^<!doctype html|<html/i.test(text)) {
        return {
          valid: false,
          errorMessage: 'n8n returned an unexpected empty or HTML response instead of AI output.',
          headline: ACTION_DISPLAY_LABELS[action],
          summary: '',
          sections: [],
        };
      }
      return {
        valid: true,
        headline: `${ACTION_DISPLAY_LABELS[action]} · n8n AI Mentor`,
        summary: text.slice(0, 3500),
        sections: [],
      };
    }
  }

  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      errorMessage: 'n8n returned an invalid response structure (expected JSON object or text).',
      headline: ACTION_DISPLAY_LABELS[action],
      summary: '',
      sections: [],
    };
  }

  let obj: Record<string, unknown> = { ...(payload as Record<string, unknown>) };
  const unwrappedWrapperKeys = new Set<string>();

  // Unwrap common n8n wrapper keys (`output`, `data`, `result`, `response`, `guidance`) without duplicating them as sections
  for (const wrapperKey of ['output', 'data', 'result', 'response', 'career_guidance', 'guidance']) {
    const inner = obj[wrapperKey];
    if (typeof inner === 'string') {
      const parsedInner = tryParseJsonString(inner);
      if (parsedInner && typeof parsedInner === 'object' && !Array.isArray(parsedInner)) {
        obj = { ...obj, ...(parsedInner as Record<string, unknown>) };
        unwrappedWrapperKeys.add(wrapperKey);
      }
    } else if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      if (Object.keys(obj).length <= 6) {
        obj = { ...obj, ...(inner as Record<string, unknown>) };
        unwrappedWrapperKeys.add(wrapperKey);
      }
    }
  }

  // Detect explicit error or profile validation failure payloads from n8n
  const explicitFailure =
    obj.ok === false ||
    obj.success === false ||
    obj.valid === false ||
    obj.status === 'error' ||
    obj.status === 'invalid' ||
    obj.status === 'validation_error' ||
    (typeof obj.error === 'string' && obj.error.trim().length > 0 && !obj.summary && !obj.profile_summary && !obj.guidance && !obj.output);

  if (explicitFailure) {
    const errMsg =
      (typeof obj.error === 'string' && obj.error.trim()) ||
      (typeof obj.message === 'string' && obj.message.trim()) ||
      (typeof obj.reason === 'string' && obj.reason.trim()) ||
      'The n8n workflow reported a validation or execution error.';
    const missingFields = Array.isArray(obj.missingFields)
      ? obj.missingFields.map((f) => String(f)).filter(Boolean)
      : Array.isArray(obj.missing_fields)
        ? obj.missing_fields.map((f) => String(f)).filter(Boolean)
        : undefined;
    const isValidation =
      obj.valid === false ||
      obj.status === 'validation_error' ||
      obj.status === 'invalid' ||
      Boolean(missingFields?.length) ||
      /valid|missing|profile|required/i.test(errMsg);

    return {
      valid: false,
      isValidationError: isValidation,
      errorMessage: errMsg,
      missingFields,
      headline: ACTION_DISPLAY_LABELS[action],
      summary: '',
      sections: [],
    };
  }

  // Extract headline & primary summary
  const headlineCandidates = ['headline', 'title', 'career_path', 'target_role', 'focus'];
  let headline = `${ACTION_DISPLAY_LABELS[action]} · n8n AI Mentor`;
  for (const k of headlineCandidates) {
    if (typeof obj[k] === 'string' && obj[k].trim().length >= 3) {
      headline = obj[k].trim().slice(0, 160);
      break;
    }
  }

  const summaryCandidates = [
    'summary',
    'profile_summary',
    'profileSummary',
    'executive_summary',
    'executiveSummary',
    'overview',
    'career_summary',
    'careerSummary',
    'advice',
    'guidance',
    'message',
    'reply',
    'answer',
    'output',
    'text',
    'analysis',
    'rationale',
  ];
  let summary = '';
  const consumedKeys = new Set<string>([
    'ok',
    'success',
    'valid',
    'status',
    'action',
    'source',
    'executionId',
    'execution_id',
    'timestamp',
    'retrievedAt',
    'generated_at',
    'generatedAt',
    'created_at',
    'createdAt',
    'updated_at',
    'updatedAt',
    'model',
    'provider',
    'version',
    'student',
    'profile',
    'student_profile',
    'studentProfile',
    ...unwrappedWrapperKeys,
    ...headlineCandidates,
  ]);

  for (const k of summaryCandidates) {
    if (unwrappedWrapperKeys.has(k)) continue;
    const val = obj[k];
    if (typeof val === 'string' && val.trim().length > 0 && !tryParseJsonString(val)) {
      summary = val.trim().slice(0, 2500);
      consumedKeys.add(k);
      break;
    }
  }

  // Extract structured sections from remaining arrays/objects/strings
  const rawSections: Array<N8nAiWorkflowSection & { rawKey: string }> = [];
  for (const [key, value] of Object.entries(obj)) {
    if (consumedKeys.has(key) || value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      const items = value
        .map((entry) => stringifyStructuredEntry(entry))
        .filter((s) => s.length > 0)
        .slice(0, 12);
      if (items.length > 0) {
        rawSections.push({ rawKey: key.toLowerCase(), title: humanizeFieldKey(key), items });
      }
    } else if (typeof value === 'string' && value.trim().length > 0) {
      const trimmed = value.trim();
      // Skip bare ISO timestamps that may appear under custom metadata keys
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) continue;
      if (!summary) {
        summary = trimmed.slice(0, 2500);
      } else {
        rawSections.push({ rawKey: key.toLowerCase(), title: humanizeFieldKey(key), items: [trimmed.slice(0, 800)] });
      }
    } else if (typeof value === 'object') {
      const entries = Object.entries(value as Record<string, unknown>)
        .map(([subK, subV]) => {
          const text = stringifyStructuredEntry(subV);
          return text ? `${humanizeFieldKey(subK)}: ${text}` : '';
        })
        .filter(Boolean)
        .slice(0, 10);
      if (entries.length > 0) {
        rawSections.push({ rawKey: key.toLowerCase(), title: humanizeFieldKey(key), items: entries });
      }
    }
  }

  // Prioritize sections most relevant to the requested SkillPilot action
  const actionSectionPriority: Record<N8nAiWorkflowAction, string[]> = {
    career_guidance: ['career', 'recommendation', 'role', 'preparation', 'skill', 'roadmap', 'project', 'internship'],
    companion_assessment: ['assessment', 'question', 'skill_gap', 'skill', 'preparation', 'project', 'roadmap'],
    skill_gap: ['skill_gap', 'gap', 'skill', 'roadmap', 'project', 'preparation', 'career'],
    learning_roadmap: ['roadmap', 'milestone', 'phase', 'project', 'skill_gap', 'preparation', 'career'],
    internship_guidance: ['internship', 'preparation', 'project', 'career', 'skill_gap', 'roadmap'],
  };
  const priorityTokens = actionSectionPriority[action] ?? [];
  const scoreSection = (rawKey: string): number => {
    const idx = priorityTokens.findIndex((tok) => rawKey.includes(tok));
    return idx === -1 ? 99 : idx;
  };
  const sections: N8nAiWorkflowSection[] = rawSections
    .sort((a, b) => scoreSection(a.rawKey) - scoreSection(b.rawKey))
    .map(({ title, items }) => ({ title, items }));

  if (!summary && sections.length === 0) {
    return {
      valid: false,
      errorMessage:
        'n8n returned an empty JSON response without AI guidance content. Check the "Respond Career Guidance" node output mapping.',
      headline,
      summary: '',
      sections: [],
    };
  }

  if (!summary && sections.length > 0) {
    summary = `Structured ${ACTION_DISPLAY_LABELS[action].toLowerCase()} response received from your n8n AI workflow (${sections.length} section${sections.length === 1 ? '' : 's'}).`;
  }

  return {
    valid: true,
    headline,
    summary,
    sections: sections.slice(0, 8),
  };
}

/**
 * Executes the student's production n8n AI workflow synchronously via server-side POST
 * using N8N_WEBHOOK_URL (with fallback to N8N_WEBHOOK_AI_COMPANION_URL if unset).
 * Sends the authoritative authenticated Supabase student profile and validates the AI response.
 */
export async function invokeN8nAiWorkflow(params: {
  action: N8nAiWorkflowAction;
  profile: N8nAiWorkflowStudentProfile;
  prompt?: string;
  focusTopic?: string;
  extraContext?: Record<string, unknown>;
}): Promise<N8nAiWorkflowResult> {
  const retrievedAt = new Date().toISOString();
  const executionId = `n8n_ai_${crypto.randomBytes(8).toString('hex')}`;
  const workflowType = ACTION_TO_WORKFLOW_TYPE[params.action];
  const p = params.profile;

  const studentSnapshot = {
    fullName: p.fullName,
    degree: p.degree,
    branch: p.branch || p.discipline || p.specialisation,
    targetRole: p.targetRole,
    skillCount: p.skills.length,
    interestCount: p.interests.length,
    profileSource: p.profileSource,
  };

  const webhook = resolveProductionAiWorkflowWebhook();
  if (!webhook.valid || !webhook.url) {
    const errorMessage =
      webhook.reason ||
      'N8N_WEBHOOK_URL is not configured in server secrets. Add your production n8n webhook URL in Settings > Secrets.';
    recordExecution({
      executionId,
      workflowType,
      eventType: params.action,
      triggerSource: 'manual_test',
      studentId: p.studentId,
      targetCareerRole: p.targetRole || p.discipline || 'Unselected Career Track',
      learningLevel: p.learningLevel,
      engineeringBranch: p.branch || 'general',
      status: 'unconfigured',
      summary: `n8n AI workflow (${params.action}) not configured.`,
      message: errorMessage,
      triggeredAt: retrievedAt,
    });
    return {
      ok: false,
      status: 'unconfigured',
      action: params.action,
      executionId,
      retrievedAt,
      headline: ACTION_DISPLAY_LABELS[params.action],
      summary: '',
      sections: [],
      errorMessage,
      studentSnapshot,
    };
  }

  const effectivePrompt =
    params.prompt?.trim() ||
    (params.focusTopic?.trim()
      ? `${DEFAULT_ACTION_PROMPTS[params.action]} Focus specifically on: ${params.focusTopic.trim()}.`
      : DEFAULT_ACTION_PROMPTS[params.action]);

  const branchValue = p.branch || p.discipline || p.specialisation;
  const profilePayload: Record<string, unknown> = {
    studentId: p.studentId,
    ...(p.fullName ? { fullName: p.fullName, full_name: p.fullName, name: p.fullName } : {}),
    ...(p.email ? { email: p.email } : {}),
    ...(p.academicCategory ? { academicCategory: p.academicCategory, academic_category: p.academicCategory } : {}),
    ...(p.degree ? { degree: p.degree } : {}),
    ...(branchValue ? { branch: branchValue } : {}),
    ...(p.discipline ? { discipline: p.discipline } : {}),
    ...(p.specialisation ? { specialization: p.specialisation, specialisation: p.specialisation } : {}),
    ...(p.academicYear ? { academicYear: p.academicYear, academic_year: p.academicYear } : {}),
    ...(p.semester ? { semester: p.semester } : {}),
    ...(p.college ? { college: p.college } : {}),
    ...(p.targetRole ? { targetRole: p.targetRole, target_role: p.targetRole, target_career_role: p.targetRole } : {}),
    learningLevel: p.learningLevel,
    skill_level: p.learningLevel,
    skills: p.skills,
    interests: p.interests,
    ...(p.careerGoals ? { careerGoals: p.careerGoals, career_goals: p.careerGoals } : {}),
    ...(typeof p.weeklyStudyHours === 'number' ? { weeklyStudyHours: p.weeklyStudyHours } : {}),
  };

  // Provide both flat top-level fields and nested `profile`/`student` objects
  // so n8n's Normalize Profile and Is Profile Valid nodes can read either structure cleanly.
  const requestBody = JSON.stringify({
    source: 'skillpilot-ai-3',
    executionId,
    action: params.action,
    actionLabel: ACTION_DISPLAY_LABELS[params.action],
    prompt: effectivePrompt,
    message: effectivePrompt,
    ...(params.focusTopic?.trim() ? { focusTopic: params.focusTopic.trim() } : {}),
    requestedAt: retrievedAt,
    student_id: p.studentId,
    ...(p.fullName ? { full_name: p.fullName, name: p.fullName } : {}),
    ...(p.email ? { email: p.email } : {}),
    ...(p.degree ? { degree: p.degree } : {}),
    ...(branchValue ? { branch: branchValue } : {}),
    ...(p.discipline ? { discipline: p.discipline } : {}),
    ...(p.specialisation ? { specialization: p.specialisation } : {}),
    ...(p.academicYear ? { academic_year: p.academicYear } : {}),
    ...(p.semester ? { semester: p.semester } : {}),
    ...(p.college ? { college: p.college } : {}),
    ...(p.targetRole ? { target_role: p.targetRole, targetRole: p.targetRole, target_career_role: p.targetRole } : {}),
    skill_level: p.learningLevel,
    skills: p.skills,
    interests: p.interests,
    ...(p.careerGoals ? { career_goals: p.careerGoals } : {}),
    profile: profilePayload,
    student: profilePayload,
    ...(params.extraContext ? { context: params.extraContext } : {}),
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/plain;q=0.9',
    'User-Agent': 'SkillPilot-AI-Backend/3.0',
    'X-SkillPilot-Execution-Id': executionId,
    'X-SkillPilot-Action': params.action,
    'X-SkillPilot-Workflow': workflowType,
    'X-SkillPilot-Timestamp': retrievedAt,
  };

  const secret = getConfiguredWebhookSecret();
  if (secret) {
    headers['X-SkillPilot-Webhook-Secret'] = secret;
    headers['X-SkillPilot-Signature'] = computeHmacSignature(requestBody, secret);
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(webhook.url, {
      method: 'POST',
      headers,
      body: requestBody,
      signal: AbortSignal.timeout(N8N_AI_WORKFLOW_TIMEOUT_MS),
    });

    const latencyMs = Date.now() - startedAt;
    const rawText = await res.text().catch(() => '');
    let parsedBody: unknown = rawText;
    if (rawText.trim()) {
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        parsedBody = rawText;
      }
    }

    if (!res.ok) {
      const normalizedErr = normalizeAndValidateN8nResponsePayload(parsedBody, params.action);
      const isValidation = res.status === 400 || res.status === 422 || normalizedErr.isValidationError;
      const errorMessage =
        res.status === 404
          ? 'n8n webhook returned HTTP 404. Ensure your n8n workflow is published/active and N8N_WEBHOOK_URL points to the Production Webhook URL (not /webhook-test/).'
          : normalizedErr.errorMessage ||
            `n8n AI workflow returned HTTP ${res.status}. Check your n8n workflow execution log and Gemini credentials.`;

      recordExecution({
        executionId,
        workflowType,
        eventType: params.action,
        triggerSource: 'manual_test',
        studentId: p.studentId,
        targetCareerRole: p.targetRole || p.discipline || 'Unselected Career Track',
        learningLevel: p.learningLevel,
        engineeringBranch: p.branch || 'general',
        status: 'error',
        httpStatus: res.status,
        latencyMs,
        summary: `n8n ${params.action} failed (HTTP ${res.status}).`,
        message: errorMessage,
        triggeredAt: retrievedAt,
      });

      return {
        ok: false,
        status: isValidation ? 'validation_error' : 'error',
        action: params.action,
        executionId,
        retrievedAt,
        httpStatus: res.status,
        latencyMs,
        webhookSource: webhook.source,
        headline: ACTION_DISPLAY_LABELS[params.action],
        summary: '',
        sections: [],
        errorMessage,
        missingFields: normalizedErr.missingFields,
        studentSnapshot,
      };
    }

    const validated = normalizeAndValidateN8nResponsePayload(parsedBody, params.action);
    if (!validated.valid) {
      recordExecution({
        executionId,
        workflowType,
        eventType: params.action,
        triggerSource: 'manual_test',
        studentId: p.studentId,
        targetCareerRole: p.targetRole || p.discipline || 'Unselected Career Track',
        learningLevel: p.learningLevel,
        engineeringBranch: p.branch || 'general',
        status: 'error',
        httpStatus: res.status,
        latencyMs,
        summary: `n8n ${params.action} response validation failed.`,
        message: validated.errorMessage || 'Invalid response from n8n workflow.',
        triggeredAt: retrievedAt,
      });

      return {
        ok: false,
        status: validated.isValidationError ? 'validation_error' : 'error',
        action: params.action,
        executionId,
        retrievedAt,
        httpStatus: res.status,
        latencyMs,
        webhookSource: webhook.source,
        headline: validated.headline,
        summary: '',
        sections: [],
        errorMessage: validated.errorMessage,
        missingFields: validated.missingFields,
        studentSnapshot,
      };
    }

    const successMsg = `n8n AI workflow (${params.action}) completed in ${latencyMs}ms.`;
    recordExecution({
      executionId,
      workflowType,
      eventType: params.action,
      triggerSource: 'manual_test',
      studentId: p.studentId,
      targetCareerRole: p.targetRole || p.discipline || 'Unselected Career Track',
      learningLevel: p.learningLevel,
      engineeringBranch: p.branch || 'general',
      status: 'delivered',
      httpStatus: res.status,
      latencyMs,
      summary: successMsg,
      message: successMsg,
      triggeredAt: retrievedAt,
    });

    return {
      ok: true,
      status: 'success',
      action: params.action,
      executionId,
      retrievedAt,
      httpStatus: res.status,
      latencyMs,
      webhookSource: webhook.source,
      headline: validated.headline,
      summary: validated.summary,
      sections: validated.sections,
      studentSnapshot,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    const errorMessage = isTimeout
      ? `n8n AI workflow timed out after ${Math.round(N8N_AI_WORKFLOW_TIMEOUT_MS / 1000)}s. Your n8n Gemini node may still be finishing — please retry shortly.`
      : `Unable to reach n8n webhook: ${err instanceof Error ? err.message : 'Network error'}.`;

    recordExecution({
      executionId,
      workflowType,
      eventType: params.action,
      triggerSource: 'manual_test',
      studentId: p.studentId,
      targetCareerRole: p.targetRole || p.discipline || 'Unselected Career Track',
      learningLevel: p.learningLevel,
      engineeringBranch: p.branch || 'general',
      status: 'error',
      latencyMs,
      summary: `n8n ${params.action} ${isTimeout ? 'timed out' : 'network error'}.`,
      message: errorMessage,
      triggeredAt: retrievedAt,
    });

    return {
      ok: false,
      status: isTimeout ? 'timeout' : 'error',
      action: params.action,
      executionId,
      retrievedAt,
      latencyMs,
      webhookSource: webhook.source,
      headline: ACTION_DISPLAY_LABELS[params.action],
      summary: '',
      sections: [],
      errorMessage,
      studentSnapshot,
    };
  }
}
