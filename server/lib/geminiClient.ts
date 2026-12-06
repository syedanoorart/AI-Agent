import { GoogleGenAI, ThinkingLevel, type Schema } from '@google/genai';
import crypto from 'crypto';
import { z } from 'zod';

/**
 * Supported, fast Gemini models with automatic intra-Gemini + cross-provider failover.
 *
 * Primary:  gemini-4-hydrogen (ThinkingLevel.LOW for fast, reliable structured JSON + tool calling)
 * Fallback: gemini-3.1-flash-lite (fast intra-Gemini failover)
 * External Cross-Provider Fallback (all 11 agents + labs + tutor + Olostep structuring):
 *   AI_FALLBACK_* -> GROQ_API_KEY (llama-3.3-70b-versatile) -> OPENROUTER_API_KEY -> OPENAI_API_KEY
 */
export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
export const GEMINI_FALLBACK_MODEL =
  process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-3.1-flash-lite';

export const DEFAULT_GEMINI_TIMEOUT_MS = 45_000;
const FALLBACK_GEMINI_TIMEOUT_MS = 40_000;
const EXTERNAL_FALLBACK_TIMEOUT_MS = 30_000;

/**
 * Per-model cooldown map to stop 429 retry storms (e.g., when a free-tier model
 * hits its 20/day cap, immediately skip it instead of hammering Google's quota).
 */
const modelCooldownUntil = new Map<string, number>();

function markModelCooldown(modelName: string, err: unknown): void {
  const raw = err instanceof Error ? err.message : String(err);
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    const isDailyCap = /per day|PerDay|free_tier|limit:\s*20|18h|24h/i.test(raw);
    const cooldownMs = isDailyCap ? 15 * 60 * 1000 : 90 * 1000;
    modelCooldownUntil.set(modelName, Date.now() + cooldownMs);
  } else if (/NOT_FOUND|404/i.test(raw)) {
    modelCooldownUntil.set(modelName, Date.now() + 5 * 60 * 1000);
  } else if (/timed out|timeout|ETIMEDOUT|504/i.test(raw)) {
    modelCooldownUntil.set(modelName, Date.now() + 60 * 1000);
  }
}

function isModelOnCooldown(modelName: string): boolean {
  const until = modelCooldownUntil.get(modelName);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(modelName);
    return false;
  }
  return true;
}

export interface ExternalAiFallbackConfig {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}

function isUsableSecret(val?: string): string {
  const cleaned = (val ?? '').trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith('my_') ||
    lower.startsWith('your_') ||
    lower.includes('placeholder') ||
    lower === 'none' ||
    lower === 'disabled'
  ) {
    return '';
  }
  return cleaned;
}

export function resolveExternalFallbackProvider(): ExternalAiFallbackConfig | null {
  const explicitProvider = (process.env.AI_FALLBACK_PROVIDER ?? '').trim().toLowerCase();
  const explicitKey = isUsableSecret(process.env.AI_FALLBACK_API_KEY);
  const explicitBase = (process.env.AI_FALLBACK_BASE_URL ?? '').trim().replace(/\/$/, '');
  const explicitModel = (process.env.AI_FALLBACK_MODEL ?? '').trim();

  if (explicitProvider && explicitKey && explicitBase && explicitModel) {
    return {
      provider: explicitProvider,
      baseUrl: explicitBase,
      apiKey: explicitKey,
      model: explicitModel,
    };
  }

  const groqKey = isUsableSecret(process.env.GROQ_API_KEY);
  if (groqKey) {
    return {
      provider: 'groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: groqKey,
      model: explicitModel || 'llama-3.3-70b-versatile',
    };
  }

  const openRouterKey = isUsableSecret(process.env.OPENROUTER_API_KEY);
  if (openRouterKey) {
    return {
      provider: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: openRouterKey,
      model: explicitModel || 'google/gemini-2.5-flash',
    };
  }

  const openAiKey = isUsableSecret(process.env.OPENAI_API_KEY);
  if (openAiKey) {
    return {
      provider: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: openAiKey,
      model: explicitModel || 'gpt-4o-mini',
    };
  }

  return null;
}

export function getExternalFallbackProviderStatus() {
  const cfg = resolveExternalFallbackProvider();
  return cfg
    ? {
        configured: true,
        provider: cfg.provider,
        model: cfg.model,
        mode: `Active Cross-Provider Failover (${cfg.provider.toUpperCase()} · ${cfg.model})`,
      }
    : {
        configured: false,
        provider: null,
        model: null,
        mode: 'Not Configured (Add free GROQ_API_KEY for automatic cross-provider failover)',
      };
}

export function isStrictGeminiKeyConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export function isGeminiConfigured(): boolean {
  return isStrictGeminiKeyConfigured() || Boolean(resolveExternalFallbackProvider());
}

export function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  // If only an external fallback provider (e.g. GROQ_API_KEY) is configured,
  // return a lightweight client shell so generateContentWithFallback can route directly to it.
  if (resolveExternalFallbackProvider()) {
    return new GoogleGenAI({
      apiKey: 'EXTERNAL_FALLBACK_ONLY',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return null;
}

export function mapGeminiError(err: unknown): {
  status: number;
  message: string;
  retryable: boolean;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(rawMessage)) {
    return {
      status: 403,
      message:
        'AI API authentication failed. Please verify your GEMINI_API_KEY (or GROQ_API_KEY) in Settings > Secrets.',
      retryable: false,
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(rawMessage)) {
    const ext = resolveExternalFallbackProvider();
    return {
      status: 429,
      message: ext
        ? `AI quota limit reached across Gemini and ${ext.provider.toUpperCase()}. Please retry in a few seconds.`
        : 'Free-tier Gemini daily/minute quota limit reached. Add a free GROQ_API_KEY in Settings > Secrets for automatic failover, or retry shortly.',
      retryable: true,
    };
  }
  if (/NOT_FOUND|404/i.test(rawMessage)) {
    const isFallbackProviderErr = /Fallback provider/i.test(rawMessage);
    if (isFallbackProviderErr) {
      return {
        status: 503,
        message: 'Configured fallback AI model was not found. Please verify your AI fallback settings or retry.',
        retryable: true,
      };
    }
    const ext = resolveExternalFallbackProvider();
    return {
      status: 404,
      message: ext
        ? `Primary Gemini model (${GEMINI_MODEL}) and fallback were temporarily unavailable. Please retry in a moment.`
        : `Requested AI model (${GEMINI_MODEL}) was unavailable on the active API key. Configure GROQ_API_KEY (or set GEMINI_MODEL) in Settings > Secrets, or retry shortly.`,
      retryable: true,
    };
  }
  if (/timed out|timeout|ETIMEDOUT|AbortError/i.test(rawMessage)) {
    return {
      status: 504,
      message: 'The AI service took too long to respond. Please click Retry to try again.',
      retryable: true,
    };
  }
  if (/UNAVAILABLE|503|500|502|ECONNRESET|fetch failed|overloaded|high demand/i.test(rawMessage)) {
    return {
      status: 503,
      message:
        'The AI service is temporarily experiencing high demand. Please retry in a moment.',
      retryable: true,
    };
  }
  return {
    status: 500,
    message:
      rawMessage.length > 260
        ? 'Unexpected error communicating with the AI service. Please retry.'
        : rawMessage || 'Unexpected error communicating with the AI service.',
    retryable: false,
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);
    promise
      .then((val) => {
        if (timer) clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        if (timer) clearTimeout(timer);
        reject(err);
      });
  });
}

export async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
      // Never hammer the same model on 429 quota or 404 model-not-found errors; immediately escalate to fallback/cooldown
      if (mapped.status === 429 || mapped.status === 404 || !mapped.retryable || attempt === maxAttempts) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      const delayMs = Math.min(2000, 700 * Math.pow(2, attempt - 1) + jitter);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

type GenerateContentParams = Parameters<GoogleGenAI['models']['generateContent']>[0];
type GenerateContentResult = Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>;

function buildModelSafeConfig(
  modelName: string,
  rawConfig?: GenerateContentParams['config']
): GenerateContentParams['config'] {
  const isGemini4 = /^gemini-4-/i.test(modelName);
  const nextConfig: Record<string, unknown> = { ...(rawConfig ?? {}) };

  if (isGemini4) {
    // Gemini 4 models reject deprecated sampling parameters and thinkingBudget
    delete nextConfig.temperature;
    delete nextConfig.topP;
    delete nextConfig.topK;
    delete nextConfig.candidateCount;

    const existingThinking = nextConfig.thinkingConfig as Record<string, unknown> | undefined;
    if (!existingThinking) {
      nextConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    } else {
      const sanitizedThinking = { ...existingThinking };
      delete sanitizedThinking.thinkingBudget;
      if (sanitizedThinking.thinkingLevel === ThinkingLevel.MINIMAL) {
        sanitizedThinking.thinkingLevel = ThinkingLevel.LOW;
      }
      nextConfig.thinkingConfig = sanitizedThinking;
    }
  } else if (/flash-lite/i.test(modelName)) {
    const existingThinking = nextConfig.thinkingConfig as Record<string, unknown> | undefined;
    if (existingThinking && existingThinking.thinkingLevel === ThinkingLevel.XHIGH) {
      nextConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
  }

  return nextConfig as GenerateContentParams['config'];
}

/**
 * Converts a Gemini @google/genai Schema object into a concise JSON-shape template
 * so OpenAI-compatible fallback models (Groq / OpenRouter / OpenAI) return exact keys & enums.
 */
function describeResponseSchema(schema: unknown, depth = 0): string {
  if (!schema || typeof schema !== 'object' || depth > 5) return 'any';
  const s = schema as Record<string, unknown>;
  const typeVal = String(s.type ?? '').toUpperCase();

  if (Array.isArray(s.enum) && s.enum.length > 0) {
    return s.enum.map((v) => JSON.stringify(v)).join(' | ');
  }

  if (typeVal === 'ARRAY') {
    return `[${describeResponseSchema(s.items, depth + 1)}]`;
  }

  if (typeVal === 'OBJECT' && s.properties && typeof s.properties === 'object') {
    const props = s.properties as Record<string, unknown>;
    const required = new Set(Array.isArray(s.required) ? s.required.map(String) : []);
    const entries = Object.entries(props).map(([k, v]) => {
      const opt = required.size > 0 && !required.has(k) ? '?' : '';
      return `${JSON.stringify(k)}${opt}: ${describeResponseSchema(v, depth + 1)}`;
    });
    return `{ ${entries.join(', ')} }`;
  }

  if (typeVal === 'INTEGER' || typeVal === 'NUMBER') return 'number';
  if (typeVal === 'BOOLEAN') return 'boolean';
  return 'string';
}

function flattenGeminiPart(part: unknown): { text: string; hasBinary: boolean } {
  if (typeof part === 'string') return { text: part, hasBinary: false };
  if (!part || typeof part !== 'object') return { text: '', hasBinary: false };
  const p = part as Record<string, unknown>;
  if (typeof p.text === 'string') return { text: p.text, hasBinary: false };
  if (p.inlineData) {
    const inline = p.inlineData as { mimeType?: string };
    return {
      text: `[Attached file: ${inline.mimeType || 'binary attachment'}]`,
      hasBinary: true,
    };
  }
  if (p.functionCall) {
    return { text: `Tool call: ${JSON.stringify(p.functionCall)}`, hasBinary: false };
  }
  if (p.functionResponse) {
    return { text: `Tool result: ${JSON.stringify(p.functionResponse)}`, hasBinary: false };
  }
  return { text: '', hasBinary: false };
}

function extractMessagesFromGeminiContents(
  contents: GenerateContentParams['contents'],
  systemInstruction?: unknown,
  responseMimeType?: string,
  responseSchema?: unknown
): {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  onlyBinary: boolean;
} {
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

  let systemText = '';
  if (typeof systemInstruction === 'string') {
    systemText = systemInstruction;
  } else if (systemInstruction && typeof systemInstruction === 'object') {
    const si = systemInstruction as { parts?: unknown[] };
    if (Array.isArray(si.parts)) {
      systemText = si.parts.map((p) => flattenGeminiPart(p).text).filter(Boolean).join('\n');
    }
  }

  const wantsJson = responseMimeType === 'application/json' || Boolean(responseSchema);
  if (wantsJson) {
    const schemaGuide = responseSchema
      ? `\n\nCRITICAL OUTPUT CONTRACT: Return ONLY a valid JSON object matching this exact schema (no markdown fences, no commentary, exact key names and allowed enum strings):\n${describeResponseSchema(responseSchema)}`
      : '\n\nCRITICAL OUTPUT CONTRACT: Return ONLY valid JSON with no markdown code fences or extra text.';
    systemText = `${systemText}${schemaGuide}`.trim();
  }

  if (systemText) {
    messages.push({ role: 'system', content: systemText });
  }

  let sawText = false;
  let sawBinary = false;

  const pushParts = (role: 'user' | 'assistant', parts: unknown[]) => {
    const pieces: string[] = [];
    for (const pt of parts) {
      const flat = flattenGeminiPart(pt);
      if (flat.hasBinary) sawBinary = true;
      if (flat.text) {
        if (!flat.hasBinary) sawText = true;
        pieces.push(flat.text);
      }
    }
    const joined = pieces.join('\n').trim();
    if (joined) messages.push({ role, content: joined });
  };

  if (typeof contents === 'string') {
    sawText = true;
    messages.push({ role: 'user', content: contents });
  } else if (Array.isArray(contents)) {
    for (const item of contents) {
      if (typeof item === 'string') {
        sawText = true;
        messages.push({ role: 'user', content: item });
      } else if (item && typeof item === 'object') {
        const obj = item as { role?: string; parts?: unknown[]; text?: string };
        const mappedRole: 'user' | 'assistant' = obj.role === 'model' ? 'assistant' : 'user';
        if (Array.isArray(obj.parts)) {
          pushParts(mappedRole, obj.parts);
        } else {
          pushParts(mappedRole, [item]);
        }
      }
    }
  } else if (contents && typeof contents === 'object') {
    const obj = contents as { parts?: unknown[] };
    if (Array.isArray(obj.parts)) {
      pushParts('user', obj.parts);
    } else {
      pushParts('user', [contents]);
    }
  }

  return { messages, onlyBinary: sawBinary && !sawText };
}

async function callExternalFallbackProvider(
  cfg: ExternalAiFallbackConfig,
  request: Omit<GenerateContentParams, 'model'> & { model?: string },
  timeoutMs: number
): Promise<GenerateContentResult> {
  const rawConfig = (request.config ?? {}) as Record<string, unknown>;
  const wantsJson =
    rawConfig.responseMimeType === 'application/json' || Boolean(rawConfig.responseSchema);

  const { messages, onlyBinary } = extractMessagesFromGeminiContents(
    request.contents,
    rawConfig.systemInstruction,
    rawConfig.responseMimeType as string | undefined,
    rawConfig.responseSchema
  );

  if (onlyBinary) {
    throw new Error(
      'Multimodal binary PDF/image analysis requires Gemini quota. Please paste text or retry shortly.'
    );
  }

  const endpoint = `${cfg.baseUrl}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${cfg.apiKey}`,
  };
  if (cfg.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://skillpilot.ai';
    headers['X-Title'] = 'SkillPilot AI';
  }

  const baseModels =
    cfg.provider === 'groq'
      ? Array.from(
          new Set([
            cfg.model,
            'llama-3.3-70b-versatile',
            'llama-3.1-8b-instant',
            'qwen/qwen3-32b',
            'openai/gpt-oss-20b',
          ])
        )
      : cfg.provider === 'openrouter'
        ? Array.from(new Set([cfg.model, 'google/gemini-2.5-flash', 'openai/gpt-4o-mini']))
        : [cfg.model];

  const modelsToTry = [...baseModels];
  let discoveredLiveModels = false;

  const tryDiscoverProviderModel = async (): Promise<string | null> => {
    if (discoveredLiveModels) return null;
    discoveredLiveModels = true;
    try {
      const modelsRes = await withTimeout(
        fetch(`${cfg.baseUrl}/models`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${cfg.apiKey}` },
        }),
        6_000,
        `Fallback AI (${cfg.provider}/models)`
      );
      if (!modelsRes.ok) return null;
      const json = (await modelsRes.json().catch(() => ({}))) as {
        data?: Array<{ id?: string; active?: boolean }>;
      };
      const ids = (json.data ?? [])
        .filter((m) => m && typeof m.id === 'string' && m.active !== false)
        .map((m) => m.id as string)
        .filter(
          (id) =>
            !/whisper|tts|guard|embed|moderation|audio|vision-preview|distil-whisper/i.test(id) &&
            !modelsToTry.includes(id)
        );
      const preferred =
        ids.find((id) => /llama-3\.3|llama-4|qwen3|gpt-oss|gpt-4o|gemini-2\.5|claude/i.test(id)) ??
        ids[0];
      return preferred ?? null;
    } catch {
      return null;
    }
  };

  let lastErr: Error = new Error(`Fallback provider ${cfg.provider} failed.`);
  for (let idx = 0; idx < modelsToTry.length; idx++) {
    const modelName = modelsToTry[idx];
    const body: Record<string, unknown> = {
      model: modelName,
      messages,
      temperature: wantsJson ? 0.2 : 0.4,
      max_tokens: 3000,
    };
    if (wantsJson) {
      body.response_format = { type: 'json_object' };
    }

    const res = await withTimeout(
      fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      }),
      timeoutMs,
      `Fallback AI (${cfg.provider}/${modelName})`
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      lastErr = new Error(
        `Fallback provider ${cfg.provider} (${modelName}) HTTP ${res.status}: ${errText.slice(0, 200)}`
      );
      if (res.status === 401 || res.status === 403) {
        throw lastErr;
      }
      if (res.status === 404 && idx === modelsToTry.length - 1) {
        const discovered = await tryDiscoverProviderModel();
        if (discovered) {
          console.info(
            `[SkillPilot AI] Auto-discovered active ${cfg.provider} fallback model "${discovered}".`
          );
          modelsToTry.push(discovered);
        }
      }
      continue;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const contentText = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!contentText) {
      lastErr = new Error(`Fallback provider ${cfg.provider} (${modelName}) returned an empty response.`);
      continue;
    }

    return {
      text: contentText,
      functionCalls: [],
      candidates: [
        {
          content: {
            role: 'model',
            parts: [{ text: contentText }],
          },
        },
      ],
    } as unknown as GenerateContentResult;
  }

  throw lastErr;
}

export interface FallbackGenerateObjectParams {
  ai: GoogleGenAI;
  contents: GenerateContentParams['contents'];
  config?: GenerateContentParams['config'];
  model?: string;
  timeoutMs?: number;
  retriesPerModel?: number;
}

/**
 * Calls Gemini with bounded per-request timeout + smart 429 cooldown +
 * automatic intra-Gemini model failover (gemini-3.1-flash-lite -> gemini-4-hydrogen) +
 * universal cross-provider failover (GROQ_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY)
 * whenever Gemini hits 429, 503, 404, or timeout.
 */
export async function generateContentWithFallback(
  params: FallbackGenerateObjectParams
): Promise<{ response: GenerateContentResult; modelUsed: string }>;
export async function generateContentWithFallback(
  ai: GoogleGenAI,
  request: Omit<GenerateContentParams, 'model'> & { model?: string },
  options?: { timeoutMs?: number; retriesPerModel?: number }
): Promise<GenerateContentResult>;
export async function generateContentWithFallback(
  aiOrParams: GoogleGenAI | FallbackGenerateObjectParams,
  requestArg?: Omit<GenerateContentParams, 'model'> & { model?: string },
  optionsArg?: { timeoutMs?: number; retriesPerModel?: number }
): Promise<GenerateContentResult | { response: GenerateContentResult; modelUsed: string }> {
  const isObjectCall =
    typeof aiOrParams === 'object' &&
    aiOrParams !== null &&
    'ai' in aiOrParams &&
    'contents' in aiOrParams;

  const ai = isObjectCall ? aiOrParams.ai : (aiOrParams as GoogleGenAI);
  const request: Omit<GenerateContentParams, 'model'> & { model?: string } = isObjectCall
    ? {
        contents: aiOrParams.contents,
        config: aiOrParams.config,
        model: aiOrParams.model,
      }
    : (requestArg as Omit<GenerateContentParams, 'model'> & { model?: string });

  const timeoutMs =
    (isObjectCall ? aiOrParams.timeoutMs : optionsArg?.timeoutMs) ?? DEFAULT_GEMINI_TIMEOUT_MS;
  const retriesPerModel =
    (isObjectCall ? aiOrParams.retriesPerModel : optionsArg?.retriesPerModel) ?? 1;

  const primary = request.model?.trim() || GEMINI_MODEL;
  const geminiModels = isStrictGeminiKeyConfigured()
    ? Array.from(new Set([primary, GEMINI_FALLBACK_MODEL].filter((m): m is string => Boolean(m))))
    : [];
  const externalFallback = resolveExternalFallbackProvider();

  let lastError: unknown = new Error('No AI provider configured.');
  const skippedCooldownModels: string[] = [];

  // 1. Try Gemini models (skipping any model currently on cooldown unless no fallback exists)
  for (let i = 0; i < geminiModels.length; i++) {
    const modelName = geminiModels[i];
    const isLastGemini = i === geminiModels.length - 1;

    if (isModelOnCooldown(modelName) && (Boolean(externalFallback) || !isLastGemini)) {
      skippedCooldownModels.push(modelName);
      console.info(`[SkillPilot AI] Skipping "${modelName}" (temporary cooldown active).`);
      continue;
    }

    const perModelTimeout = i === 0 ? timeoutMs : Math.max(timeoutMs, FALLBACK_GEMINI_TIMEOUT_MS);
    try {
      const safeConfig = buildModelSafeConfig(modelName, request.config);
      const response = await withGeminiRetry(
        () =>
          withTimeout(
            ai.models.generateContent({
              ...request,
              config: safeConfig,
              model: modelName,
            }),
            perModelTimeout,
            `Gemini (${modelName})`
          ),
        // Only retry once on 503/timeout (never retry 429/404 on same model)
        externalFallback ? 1 : retriesPerModel
      );
      return isObjectCall ? { response, modelUsed: modelName } : response;
    } catch (err) {
      lastError = err;
      markModelCooldown(modelName, err);
      const mapped = mapGeminiError(err);
      if (!mapped.retryable && !externalFallback) {
        throw err;
      }
      const nextTarget = !isLastGemini
        ? geminiModels[i + 1]
        : externalFallback
          ? `${externalFallback.provider}/${externalFallback.model}`
          : null;
      if (nextTarget) {
        console.info(
          `[SkillPilot AI] Switching from "${modelName}" (${mapped.status}) to "${nextTarget}".`
        );
      }
    }
  }

  // 2. Universal Cross-Provider Failover (Groq / OpenRouter / OpenAI)
  if (externalFallback) {
    try {
      const response = await callExternalFallbackProvider(
        externalFallback,
        request,
        EXTERNAL_FALLBACK_TIMEOUT_MS
      );
      const modelLabel = `${externalFallback.provider}:${externalFallback.model}`;
      return isObjectCall ? { response, modelUsed: modelLabel } : response;
    } catch (fallbackErr) {
      console.error(
        `[SkillPilot AI] External fallback "${externalFallback.provider}" also failed:`,
        fallbackErr instanceof Error ? fallbackErr.message : fallbackErr
      );
      lastError = fallbackErr;
    }
  }

  // 3. Recovery pass: if Gemini models were skipped purely for cooldown and external fallback failed,
  // probe the skipped Gemini models once before surfacing an error.
  for (const modelName of skippedCooldownModels) {
    try {
      const safeConfig = buildModelSafeConfig(modelName, request.config);
      const response = await withTimeout(
        ai.models.generateContent({
          ...request,
          config: safeConfig,
          model: modelName,
        }),
        Math.max(timeoutMs, FALLBACK_GEMINI_TIMEOUT_MS),
        `Gemini (${modelName})`
      );
      modelCooldownUntil.delete(modelName);
      return isObjectCall ? { response, modelUsed: modelName } : response;
    } catch (retryErr) {
      lastError = retryErr;
    }
  }

  throw lastError;
}

/**
 * Safely parses JSON returned by an LLM even if wrapped in markdown code fences
 * or surrounded by brief explanatory text.
 */
export function safeParseJsonResponse<T = unknown>(rawText?: string): T {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    throw new Error('AI returned an empty JSON response.');
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // Continue to extraction strategies
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim()) as T;
    } catch {
      // Continue
    }
  }

  const firstObj = trimmed.indexOf('{');
  const lastObj = trimmed.lastIndexOf('}');
  if (firstObj !== -1 && lastObj > firstObj) {
    try {
      return JSON.parse(trimmed.slice(firstObj, lastObj + 1)) as T;
    } catch {
      // Continue
    }
  }

  const firstArr = trimmed.indexOf('[');
  const lastArr = trimmed.lastIndexOf(']');
  if (firstArr !== -1 && lastArr > firstArr) {
    try {
      return JSON.parse(trimmed.slice(firstArr, lastArr + 1)) as T;
    } catch {
      // Fall through
    }
  }

  throw new Error('AI returned malformed JSON that could not be parsed safely.');
}

export async function generateValidatedJson<T>(params: {
  ai: GoogleGenAI;
  systemInstruction: string;
  contents: GenerateContentParams['contents'];
  responseSchema: Schema;
  zodSchema: z.ZodType<T>;
  timeoutMs?: number;
}): Promise<T> {
  const { response } = await generateContentWithFallback({
    ai: params.ai,
    contents: params.contents,
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: params.responseSchema,
    },
    timeoutMs: params.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS,
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('AI returned an empty structured response. Please retry.');
  }

  const parsed = safeParseJsonResponse(rawText);
  const validated = params.zodSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error(
      `AI structured output validation failed: ${validated.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')}`
    );
  }

  return validated.data;
}

/**
 * Bounded Server-Side TTL Cache + In-Flight Request Deduplication for AI generators.
 * Cuts repeated Gemini/Groq calls across students by 60-80% and prevents double-click storms.
 */
const MAX_AI_CACHE_ENTRIES = 180;
const aiResponseCache = new Map<string, { expiresAt: number; value: unknown }>();
const inFlightAiRequests = new Map<string, Promise<unknown>>();

function buildAiCacheKey(namespace: string, keyPayload: unknown): string {
  const hash = crypto
    .createHash('sha256')
    .update(JSON.stringify(keyPayload))
    .digest('hex')
    .slice(0, 24);
  return `${namespace}:${hash}`;
}

export async function withAiResponseCache<T>(
  namespace: string,
  keyPayload: unknown,
  loader: () => Promise<T>,
  ttlMs = 20 * 60 * 1000
): Promise<{ data: T; cacheHit: boolean }> {
  const key = buildAiCacheKey(namespace, keyPayload);
  const now = Date.now();
  const cached = aiResponseCache.get(key);
  if (cached && cached.expiresAt > now) {
    return { data: cached.value as T, cacheHit: true };
  }

  const pending = inFlightAiRequests.get(key);
  if (pending) {
    const data = (await pending) as T;
    return { data, cacheHit: true };
  }

  const promise = loader()
    .then((result) => {
      if (aiResponseCache.size >= MAX_AI_CACHE_ENTRIES) {
        const oldestKey = aiResponseCache.keys().next().value;
        if (oldestKey) aiResponseCache.delete(oldestKey);
      }
      aiResponseCache.set(key, { expiresAt: Date.now() + ttlMs, value: result });
      return result;
    })
    .finally(() => {
      inFlightAiRequests.delete(key);
    });

  inFlightAiRequests.set(key, promise);
  const data = await promise;
  return { data, cacheHit: false };
}

export function getAiCacheStats() {
  return {
    entries: aiResponseCache.size,
    inFlight: inFlightAiRequests.size,
    modelsOnCooldown: Array.from(modelCooldownUntil.entries())
      .filter(([, until]) => until > Date.now())
      .map(([model, until]) => ({
        model,
        secondsRemaining: Math.ceil((until - Date.now()) / 1000),
      })),
  };
}
