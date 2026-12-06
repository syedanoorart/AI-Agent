import crypto from 'node:crypto';
import { Type } from '@google/genai';
import {
  createGeminiClient,
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL,
  generateContentWithFallback,
  safeParseJsonResponse,
} from '../lib/geminiClient.ts';
import {
  buildDifficultyGuidanceBlock,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import {
  AdaptiveRoadmapOutputSchema,
  type AdaptiveRoadmapOutput,
  RoadmapTaskVerificationOutputSchema,
  type RoadmapTaskVerificationOutput,
} from '../lib/schemas.ts';

/**
 * Modular AI Provider Layer for Roadmap Adaptation & Task Evidence Verification
 *
 * Architecture:
 * 1. If `FASTAPI_BACKEND_URL` is configured, forwards `POST /api/roadmap/adapt`
 *    directly to the Python FastAPI service (`backend_fastapi/main.py`).
 * 2. Otherwise runs the identical modular provider pipeline locally in Node:
 *    - Primary Provider: Gemini (`GEMINI_API_KEY`, model `GEMINI_MODEL` / `gemini-4-hydrogen`)
 *    - Configurable Fallback Provider: OpenAI-compatible chat completions endpoint
 *      supporting Groq (`GROQ_API_KEY`), OpenAI (`OPENAI_API_KEY`), OpenRouter
 *      (`OPENROUTER_API_KEY`), or custom `AI_FALLBACK_BASE_URL` + `AI_FALLBACK_API_KEY`.
 * 3. SHA-256 request-hash TTL caching (10 min, max 100 entries) avoids redundant API
 *    calls when the student clicks Adapt repeatedly with unchanged inputs.
 * 4. STRICT HONESTY: Never fabricates fake AI adaptations or fake approvals when
 *    providers are unavailable or rate-limited. Returns structured errors so the UI
 *    preserves the existing roadmap and displays a clear Retry action.
 */

export interface RoadmapAdaptRequestPayload {
  studentId: string;
  profile: {
    fullName?: string;
    academicCategory?: string;
    degree?: string;
    discipline?: string;
    specialisation?: string;
    engineeringBranch?: string;
    graduationStatus?: string;
    targetCareerRole: string;
    currentSkillLevel?: string;
    weeklyStudyHours?: number;
    careerGoals?: string;
    learningInterests?: string[];
  };
  selfReportedSkills: string[];
  verifiedSkills: Array<{ skill: string; score: number }>;
  assessmentResults: Array<{
    title: string;
    percentage: number;
    weaknesses: string[];
    completedAt: string;
  }>;
  skillGaps: Array<{ skill: string; priority: string; gapScore?: number }>;
  completedOrVerifiedTasks: Array<{ id: string; title: string; skillFocus: string; phaseId: string }>;
  inProgressTasks: Array<{ id: string; title: string; skillFocus: string; phaseId: string; status: string }>;
  submittedEvidenceSummaries: Array<{ taskId: string; title: string; verdict: string; score?: number }>;
  existingPhases: Array<{
    id: string;
    dayRange: string;
    title: string;
    focusSummary: string;
    milestoneTitle: string;
    milestoneOutcome: string;
    tasks: Array<{
      id: string;
      title: string;
      type: string;
      skillFocus: string;
      estimatedHours: string;
      status: string;
      completed: boolean;
    }>;
  }>;
  userNotes?: string;
}

export interface RoadmapAdaptServiceResult {
  roadmap: AdaptiveRoadmapOutput;
  backendEngine: 'fastapi' | 'node_modular_provider';
  providerUsed: string;
  cached: boolean;
}

export class RoadmapProviderError extends Error {
  statusCode: number;
  code: 'RATE_LIMITED' | 'QUOTA_EXHAUSTED' | 'PROVIDER_UNAVAILABLE' | 'TIMEOUT' | 'INVALID_RESPONSE';
  retryable: boolean;

  constructor(
    message: string,
    statusCode: number,
    code: RoadmapProviderError['code'],
    retryable = true
  ) {
    super(message);
    this.name = 'RoadmapProviderError';
    this.statusCode = statusCode;
    this.code = code;
    this.retryable = retryable;
  }
}

interface CacheEntry {
  result: RoadmapAdaptServiceResult;
  expiresAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 100;
const adaptationCache = new Map<string, CacheEntry>();

function computeRequestHash(payload: RoadmapAdaptRequestPayload): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex');
}

function getCachedAdaptation(key: string): RoadmapAdaptServiceResult | null {
  const entry = adaptationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    adaptationCache.delete(key);
    return null;
  }
  return { ...entry.result, cached: true };
}

function setCachedAdaptation(key: string, result: RoadmapAdaptServiceResult): void {
  if (adaptationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = adaptationCache.keys().next().value;
    if (oldestKey) adaptationCache.delete(oldestKey);
  }
  adaptationCache.set(key, {
    result: { ...result, cached: false },
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

interface FallbackProviderConfig {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
}

function resolveFallbackProviderConfig(): FallbackProviderConfig | null {
  const explicitProvider = (process.env.AI_FALLBACK_PROVIDER ?? '').trim().toLowerCase();
  const explicitKey = (process.env.AI_FALLBACK_API_KEY ?? '').trim();
  const explicitBase = (process.env.AI_FALLBACK_BASE_URL ?? '').trim();
  const explicitModel = (process.env.AI_FALLBACK_MODEL ?? '').trim();

  if (explicitBase && explicitKey) {
    return {
      name: explicitProvider || 'openai-compatible-fallback',
      apiKey: explicitKey,
      baseUrl: explicitBase.replace(/\/$/, ''),
      model: explicitModel || 'llama-3.3-70b-versatile',
    };
  }
  if (process.env.GROQ_API_KEY?.trim()) {
    return {
      name: 'groq',
      apiKey: process.env.GROQ_API_KEY.trim(),
      baseUrl: 'https://api.groq.com/openai/v1',
      model: explicitModel || 'llama-3.3-70b-versatile',
    };
  }
  if (process.env.OPENROUTER_API_KEY?.trim()) {
    return {
      name: 'openrouter',
      apiKey: process.env.OPENROUTER_API_KEY.trim(),
      baseUrl: 'https://openrouter.ai/api/v1',
      model: explicitModel || 'google/gemini-2.0-flash-001',
    };
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      name: 'openai',
      apiKey: process.env.OPENAI_API_KEY.trim(),
      baseUrl: 'https://api.openai.com/v1',
      model: explicitModel || 'gpt-4o-mini',
    };
  }
  return null;
}

export function getRoadmapProviderHealth(): {
  fastApiConfigured: boolean;
  primaryProvider: { name: string; model: string; configured: boolean };
  fallbackProvider: { name: string; model: string; configured: boolean } | null;
  cacheEntries: number;
} {
  const fallback = resolveFallbackProviderConfig();
  return {
    fastApiConfigured: Boolean(process.env.FASTAPI_BACKEND_URL?.trim()),
    primaryProvider: {
      name: 'gemini',
      model: process.env.GEMINI_MODEL?.trim() || GEMINI_MODEL,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
    fallbackProvider: fallback
      ? { name: fallback.name, model: fallback.model, configured: true }
      : null,
    cacheEntries: adaptationCache.size,
  };
}

function classifyError(err: unknown): RoadmapProviderError {
  if (err instanceof RoadmapProviderError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (/429|rate.?limit|resource_exhausted|quota/i.test(msg)) {
    const isQuota = /quota|billing|exceeded/i.test(msg);
    return new RoadmapProviderError(
      isQuota
        ? 'AI roadmap quota is currently exhausted. Your existing roadmap has been preserved — please retry shortly or configure a fallback AI provider.'
        : 'AI roadmap service is temporarily rate-limited. Your existing roadmap has been preserved — please retry in a few seconds.',
      429,
      isQuota ? 'QUOTA_EXHAUSTED' : 'RATE_LIMITED',
      true
    );
  }
  if (/timeout|aborted|ETIMEDOUT/i.test(msg)) {
    return new RoadmapProviderError(
      'AI roadmap generation timed out. Your existing roadmap is unchanged — click Retry to try again.',
      504,
      'TIMEOUT',
      true
    );
  }
  const isHighDemand = /high demand|503|unavailable|overloaded/i.test(msg);
  return new RoadmapProviderError(
    isHighDemand
      ? 'The primary AI model is temporarily experiencing high demand. Your existing roadmap has been preserved — please click Retry in a moment or configure a fallback AI provider.'
      : 'AI roadmap provider is temporarily unavailable. Your existing roadmap has been preserved — please retry shortly.',
    503,
    'PROVIDER_UNAVAILABLE',
    true
  );
}

function buildRoadmapAdaptationPrompt(payload: RoadmapAdaptRequestPayload): string {
  const verifiedList =
    payload.verifiedSkills.length > 0
      ? payload.verifiedSkills.map((s) => `${s.skill} (${s.score}%)`).join(', ')
      : 'None verified yet — prioritize foundational proof tasks';
  const selfReportedList =
    payload.selfReportedSkills.length > 0
      ? payload.selfReportedSkills.join(', ')
      : 'None listed';
  const gapsList =
    payload.skillGaps.length > 0
      ? payload.skillGaps.map((g) => `${g.skill} [${g.priority}]`).join(', ')
      : 'Derive top role-critical skill gaps for the target career';
  const assessmentsList =
    payload.assessmentResults.length > 0
      ? payload.assessmentResults
          .slice(0, 5)
          .map(
            (a) =>
              `- ${a.title}: ${a.percentage}% (Weak areas: ${a.weaknesses.join(', ') || 'None'})`
          )
          .join('\n')
      : 'No practical assessments completed yet.';
  const verifiedTasks =
    payload.completedOrVerifiedTasks.length > 0
      ? payload.completedOrVerifiedTasks.map((t) => `[${t.phaseId}] ${t.title} (${t.skillFocus})`).join('\n')
      : 'None';
  const inProgressTasks =
    payload.inProgressTasks.length > 0
      ? payload.inProgressTasks.map((t) => `[${t.phaseId}] ${t.title} (${t.status})`).join('\n')
      : 'None';

  const effectiveLevel = resolveEffectiveSkillLevel(null, payload.profile.currentSkillLevel);
  const targetDifficulty = skillLevelToLabDifficulty(effectiveLevel);
  const difficultyBlock = buildDifficultyGuidanceBlock(targetDifficulty, 'roadmap');

  return [
    'Generate an adapted, evidence-grounded 90-day learning roadmap (3 phases: Days 1-30, Days 31-60, Days 61-90) for this student.',
    '',
    difficultyBlock,
    '',
    '=== STUDENT PROFILE (SINGLE SOURCE OF TRUTH) ===',
    `Target Career Role: ${payload.profile.targetCareerRole}`,
    `Academic Category: ${payload.profile.academicCategory || 'Engineering'}`,
    `Degree: ${payload.profile.degree || 'Undergraduate'}`,
    `Discipline / Specialisation: ${[payload.profile.discipline, payload.profile.specialisation].filter(Boolean).join(' · ') || payload.profile.engineeringBranch || 'General'}`,
    `Graduation Status: ${payload.profile.graduationStatus || 'Student'}`,
    `Current Skill Level: ${effectiveLevel} (${targetDifficulty})`,
    `Weekly Study Hours: ${payload.profile.weeklyStudyHours || 10} hrs/week`,
    `Learning Interests: ${(payload.profile.learningInterests ?? []).join(', ') || 'Aligned with target career'}`,
    payload.profile.careerGoals ? `Career Goals: ${payload.profile.careerGoals}` : '',
    payload.userNotes ? `Student Adaptation Focus Note: ${payload.userNotes}` : '',
    '',
    '=== SKILL & EVIDENCE STATE ===',
    `Verified Skills (earned via assessments/labs): ${verifiedList}`,
    `Self-Reported Skills (UNASSESSED — do NOT assume mastery): ${selfReportedList}`,
    `Priority Skill Gaps: ${gapsList}`,
    'Recent Assessments:',
    assessmentsList,
    '',
    '=== EXISTING ROADMAP PROGRESS (DO NOT REPEAT ALREADY VERIFIED OR IN-PROGRESS TASKS) ===',
    'Already Verified Tasks (preserved automatically by backend):',
    verifiedTasks,
    'Currently In-Progress / Submitted Tasks (preserved automatically by backend):',
    inProgressTasks,
    '',
    '=== STRICT ADAPTATION RULES ===',
    `1. Every phase, task, and milestone MUST be tailored specifically to "${payload.profile.targetCareerRole}" and the student's actual discipline (${payload.profile.discipline || payload.profile.engineeringBranch || 'their field'}) at ${effectiveLevel} (${targetDifficulty}) difficulty. Never insert unrelated web-dev/Full-Stack tasks unless the target career is Full-Stack.`,
    '2. Do NOT duplicate tasks already listed as Verified or In-Progress above — generate fresh, logical next tasks that build on completed work and close remaining skill gaps.',
    '3. Balance task types across "Concept", "Lab", "Project Build", and "Verification" (3-4 concrete, verifiable tasks per phase).',
    '4. Every task title must be concrete enough that a student can submit tangible proof (code, calculations, circuit/design spec, testbench, diagram, or written technical explanation).',
    '5. Explain transparently in `whyChangesWereMade` and `adaptationSummary` exactly what changed based on the student profile, learning level, gaps, and completed progress.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function callFastApiRoadmapAdapt(
  payload: RoadmapAdaptRequestPayload
): Promise<RoadmapAdaptServiceResult> {
  const baseUrl = process.env.FASTAPI_BACKEND_URL?.trim().replace(/\/$/, '');
  if (!baseUrl) {
    throw new RoadmapProviderError('FastAPI backend URL is not configured.', 503, 'PROVIDER_UNAVAILABLE');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(`${baseUrl}/api/roadmap/adapt`);
  } catch {
    throw new RoadmapProviderError('Invalid FASTAPI_BACKEND_URL configuration.', 503, 'PROVIDER_UNAVAILABLE', false);
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new RoadmapProviderError('FASTAPI_BACKEND_URL must use http or https.', 503, 'PROVIDER_UNAVAILABLE', false);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35_000);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    const internalSecret = process.env.FASTAPI_INTERNAL_SECRET?.trim();
    if (internalSecret) {
      headers['X-Internal-Secret'] = internalSecret;
    }

    const res = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data as { detail?: string; error?: string }).detail ||
        (data as { error?: string }).error ||
        `FastAPI roadmap service returned HTTP ${res.status}.`;
      throw new RoadmapProviderError(
        msg,
        res.status === 429 ? 429 : 503,
        res.status === 429 ? 'RATE_LIMITED' : 'PROVIDER_UNAVAILABLE',
        true
      );
    }

    const roadmap = AdaptiveRoadmapOutputSchema.parse((data as { roadmap?: unknown }).roadmap ?? data);
    return {
      roadmap,
      backendEngine: 'fastapi',
      providerUsed: String((data as { providerUsed?: string }).providerUsed || 'fastapi'),
      cached: Boolean((data as { cached?: boolean }).cached),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callGeminiForRoadmap(
  prompt: string
): Promise<{ roadmap: AdaptiveRoadmapOutput; modelUsed: string }> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new RoadmapProviderError('GEMINI_API_KEY is not configured on the server.', 503, 'PROVIDER_UNAVAILABLE', false);
  }
  const response = await generateContentWithFallback(ai, {
    contents: prompt,
    config: {
      systemInstruction:
        'You are SkillPilot Adaptive Roadmap Architect. Create rigorous, discipline-accurate 90-day learning plans strictly calibrated to the student learning level, profile, target career, verified evidence, and skill gaps.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          adaptationSummary: { type: Type.STRING },
          whyChangesWereMade: { type: Type.ARRAY, items: { type: Type.STRING } },
          weeklyHoursTarget: { type: Type.NUMBER },
          phases: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                dayRange: { type: Type.STRING },
                title: { type: Type.STRING },
                focusSummary: { type: Type.STRING },
                milestoneTitle: { type: Type.STRING },
                milestoneOutcome: { type: Type.STRING },
                tasks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      type: { type: Type.STRING },
                      estimatedHours: { type: Type.STRING },
                      skillFocus: { type: Type.STRING },
                    },
                    required: ['id', 'title', 'type', 'estimatedHours', 'skillFocus'],
                  },
                },
              },
              required: [
                'id',
                'dayRange',
                'title',
                'focusSummary',
                'milestoneTitle',
                'milestoneOutcome',
                'tasks',
              ],
            },
          },
        },
        required: ['adaptationSummary', 'whyChangesWereMade', 'weeklyHoursTarget', 'phases'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new RoadmapProviderError('Gemini returned an empty roadmap response.', 502, 'INVALID_RESPONSE', true);
  }
  const parsed = safeParseJsonResponse(rawText) as Record<string, unknown>;
  return {
    roadmap: normalizeRoadmapOutput(parsed),
    modelUsed: `${GEMINI_MODEL} (fallback: ${GEMINI_FALLBACK_MODEL})`,
  };
}

async function callFallbackOpenAiCompatibleProvider(
  cfg: FallbackProviderConfig,
  systemInstruction: string,
  userPrompt: string
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new RoadmapProviderError(
        `Fallback provider (${cfg.name}) returned HTTP ${res.status}: ${errText.slice(0, 140)}`,
        res.status === 429 ? 429 : 503,
        res.status === 429 ? 'RATE_LIMITED' : 'PROVIDER_UNAVAILABLE',
        true
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new RoadmapProviderError(
        `Fallback provider (${cfg.name}) returned an empty completion.`,
        502,
        'INVALID_RESPONSE',
        true
      );
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeRoadmapOutput(raw: Record<string, unknown>): AdaptiveRoadmapOutput {
  const allowedTypes = new Set(['Concept', 'Lab', 'Project Build', 'Verification']);
  const phasesRaw = Array.isArray(raw.phases) ? raw.phases : [];
  const normalizedPhases = phasesRaw.slice(0, 3).map((p: Record<string, unknown>, idx: number) => {
    const tasksRaw = Array.isArray(p.tasks) ? p.tasks : [];
    return {
      id: String(p.id || `phase-${idx + 1}`),
      dayRange: String(p.dayRange || (idx === 0 ? 'Days 1–30' : idx === 1 ? 'Days 31–60' : 'Days 61–90')),
      title: String(p.title || `Phase ${idx + 1}`),
      focusSummary: String(p.focusSummary || ''),
      milestoneTitle: String(p.milestoneTitle || `Phase ${idx + 1} Milestone`),
      milestoneOutcome: String(p.milestoneOutcome || ''),
      tasks: tasksRaw.map((t: Record<string, unknown>, tIdx: number) => ({
        id: String(t.id || `p${idx + 1}-t${tIdx + 1}-${Date.now().toString(36)}`),
        title: String(t.title || 'Learning Task'),
        type: allowedTypes.has(String(t.type))
          ? (String(t.type) as 'Concept' | 'Lab' | 'Project Build' | 'Verification')
          : 'Lab',
        estimatedHours: String(t.estimatedHours || '4h'),
        skillFocus: String(t.skillFocus || 'Core Skill'),
      })),
    };
  });

  return AdaptiveRoadmapOutputSchema.parse({
    adaptationSummary: String(raw.adaptationSummary || 'Roadmap adapted to your profile and skill gaps.'),
    whyChangesWereMade: Array.isArray(raw.whyChangesWereMade)
      ? raw.whyChangesWereMade.map((w) => String(w)).slice(0, 8)
      : ['Aligned roadmap phases with your saved target career and current skill evidence.'],
    weeklyHoursTarget: Math.max(4, Math.min(40, Number(raw.weeklyHoursTarget) || 10)),
    phases: normalizedPhases,
  });
}

export async function adaptRoadmapWithProviderLayer(
  payload: RoadmapAdaptRequestPayload,
  options?: { bypassCache?: boolean }
): Promise<RoadmapAdaptServiceResult> {
  const cacheKey = computeRequestHash(payload);
  if (!options?.bypassCache) {
    const cached = getCachedAdaptation(cacheKey);
    if (cached) return cached;
  }

  // 1. Prefer dedicated Python FastAPI backend when FASTAPI_BACKEND_URL is configured
  if (process.env.FASTAPI_BACKEND_URL?.trim()) {
    try {
      const fastApiResult = await callFastApiRoadmapAdapt(payload);
      setCachedAdaptation(cacheKey, fastApiResult);
      return fastApiResult;
    } catch (fastApiErr) {
      // If FastAPI is unreachable and no local keys exist, surface error cleanly
      const hasLocalKeys = Boolean(process.env.GEMINI_API_KEY?.trim() || resolveFallbackProviderConfig());
      if (!hasLocalKeys) {
        throw classifyError(fastApiErr);
      }
      // Otherwise fall through gracefully to modular local provider layer
    }
  }

  const prompt = buildRoadmapAdaptationPrompt(payload);
  const errors: RoadmapProviderError[] = [];

  // 2. Primary Provider: Gemini (with secondary Gemini model fallback on demand spikes)
  if (process.env.GEMINI_API_KEY?.trim()) {
    try {
      const { roadmap, modelUsed } = await callGeminiForRoadmap(prompt);
      const result: RoadmapAdaptServiceResult = {
        roadmap,
        backendEngine: 'node_modular_provider',
        providerUsed: `gemini:${modelUsed}`,
        cached: false,
      };
      setCachedAdaptation(cacheKey, result);
      return result;
    } catch (err) {
      errors.push(classifyError(err));
    }
  }

  // 3. Configurable Fallback Provider (Groq / OpenRouter / OpenAI / custom OpenAI-compatible)
  const fallbackCfg = resolveFallbackProviderConfig();
  if (fallbackCfg) {
    try {
      const jsonSchemaInstruction = [
        'You are SkillPilot Adaptive Roadmap Architect. Return ONLY valid JSON matching:',
        '{ "adaptationSummary": string, "whyChangesWereMade": string[], "weeklyHoursTarget": number, "phases": [{ "id": "phase-1"|"phase-2"|"phase-3", "dayRange": string, "title": string, "focusSummary": string, "milestoneTitle": string, "milestoneOutcome": string, "tasks": [{ "id": string, "title": string, "type": "Concept"|"Lab"|"Project Build"|"Verification", "estimatedHours": string, "skillFocus": string }] }] }',
      ].join('\n');
      const rawJson = await callFallbackOpenAiCompatibleProvider(fallbackCfg, jsonSchemaInstruction, prompt);
      const parsed = JSON.parse(rawJson.replace(/^```json\s*/i, '').replace(/```$/, '').trim());
      const roadmap = normalizeRoadmapOutput(parsed);
      const result: RoadmapAdaptServiceResult = {
        roadmap,
        backendEngine: 'node_modular_provider',
        providerUsed: `${fallbackCfg.name}:${fallbackCfg.model}`,
        cached: false,
      };
      setCachedAdaptation(cacheKey, result);
      return result;
    } catch (err) {
      errors.push(classifyError(err));
    }
  }

  if (errors.length > 0) {
    throw errors[0];
  }

  throw new RoadmapProviderError(
    'No AI roadmap provider is configured on the server (set GEMINI_API_KEY or a fallback provider key in server environment).',
    503,
    'PROVIDER_UNAVAILABLE',
    false
  );
}

/**
 * Evaluates student-submitted evidence for a Roadmap Task.
 * - Rejects empty/trivial/gibberish submissions before calling AI.
 * - When AI is available, evaluates technical/conceptual depth strictly and approves ONLY if score >= 70 & approved === true.
 * - When AI is unavailable, returns `{ evaluatorMode: 'pending_review' }` so the task stays `submitted` (NEVER falsely marked `verified`).
 */
export async function evaluateRoadmapTaskEvidence(params: {
  taskTitle: string;
  taskType: string;
  skillFocus: string;
  targetCareerRole: string;
  discipline: string;
  submissionText: string;
  artifactUrl?: string;
}): Promise<
  | { evaluatorMode: 'ai_verified'; providerUsed: string; result: RoadmapTaskVerificationOutput }
  | { evaluatorMode: 'pending_review'; reason: string }
> {
  const prompt = [
    'You are a strict academic & engineering verification reviewer for SkillPilot AI.',
    'Evaluate whether the student submitted genuine, relevant, sufficient evidence of completing this roadmap task.',
    '',
    `Task Title: ${params.taskTitle}`,
    `Task Type: ${params.taskType}`,
    `Skill Focus: ${params.skillFocus}`,
    `Student Discipline: ${params.discipline}`,
    `Target Career: ${params.targetCareerRole}`,
    params.artifactUrl ? `Submitted Deliverable Link: ${params.artifactUrl}` : 'Submitted Deliverable Link: None',
    '',
    'Student Submitted Evidence:',
    params.submissionText,
    '',
    'STRICT VERIFICATION RULES:',
    '- NEVER approve empty, generic, one-liner, off-topic, copy-pasted task titles, or "I completed this / done / ok" submissions.',
    '- For Lab / Project Build / Verification tasks: require concrete technical evidence such as code/Verilog/SPICE snippets, quantitative calculations, architecture/circuit decisions, test results, or debugging observations.',
    '- For Concept tasks: require an accurate, substantive explanation in the student own words covering core principles, trade-offs, or worked examples.',
    '- Set `approved: true` ONLY when `score >= 70` AND the evidence genuinely proves learning/execution for this specific task.',
    '- If insufficient or irrelevant, set `approved: false`, explain clearly why in `feedback`, and list concrete `missingElements`.',
  ].join('\n');

  const ai = createGeminiClient();
  if (ai) {
    try {
      const response = await generateContentWithFallback(ai, {
        contents: prompt,
        config: {
          systemInstruction:
            'You are SkillPilot Evidence Verifier. Reject superficial or irrelevant claims and approve only concrete, accurate evidence of task completion.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              approved: { type: Type.BOOLEAN },
              score: { type: Type.NUMBER },
              feedback: { type: Type.STRING },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingElements: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedImprovement: { type: Type.STRING },
            },
            required: [
              'approved',
              'score',
              'feedback',
              'strengths',
              'missingElements',
              'suggestedImprovement',
            ],
          },
        },
      });
      const parsed = RoadmapTaskVerificationOutputSchema.parse(
        safeParseJsonResponse(response.text ?? '')
      );
      const strictApproved = Boolean(parsed.approved && parsed.score >= 70);
      return {
        evaluatorMode: 'ai_verified',
        providerUsed: `gemini:${GEMINI_MODEL}`,
        result: { ...parsed, approved: strictApproved },
      };
    } catch {
      // Fall through to external fallback provider or honest pending_review
    }
  }

  const fallbackCfg = resolveFallbackProviderConfig();
  if (fallbackCfg) {
    try {
      const sys =
        'You are SkillPilot Evidence Verifier. Return ONLY valid JSON: { "approved": boolean, "score": number (0-100), "feedback": string, "strengths": string[], "missingElements": string[], "suggestedImprovement": string }. Approve ONLY if score >= 70 and evidence genuinely proves task completion.';
      const rawJson = await callFallbackOpenAiCompatibleProvider(fallbackCfg, sys, prompt);
      const parsed = RoadmapTaskVerificationOutputSchema.parse(
        JSON.parse(rawJson.replace(/^```json\s*/i, '').replace(/```$/, '').trim())
      );
      return {
        evaluatorMode: 'ai_verified',
        providerUsed: `${fallbackCfg.name}:${fallbackCfg.model}`,
        result: { ...parsed, approved: Boolean(parsed.approved && parsed.score >= 70) },
      };
    } catch {
      // Fall through to honest pending_review
    }
  }

  return {
    evaluatorMode: 'pending_review',
    reason:
      'AI evaluation service is currently unavailable. Your evidence has been saved as Submitted (Pending Verification) and has NOT been falsely marked Verified.',
  };
}
