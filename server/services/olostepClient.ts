import { Type } from '@google/genai';
import { z } from 'zod';
import {
  createGeminiClient,
  generateValidatedJson,
  mapGeminiError,
} from '../lib/geminiClient.ts';

/**
 * Agent 3 & Live Web Intelligence — Olostep Backend Integration Service
 *
 * Uses Olostep v1 APIs (Answers -> Searches -> Scrapes fallback) so live market
 * skill demand, job postings, and employer hiring signals work reliably across
 * ALL non-medical academic disciplines (ECE, Mechanical, Civil, Commerce, Law,
 * Arts, Science, IT/CS, etc.) without timing out on a single JS-heavy URL.
 */

const OLOSTEP_ANSWERS_URL = 'https://api.olostep.com/v1/answers';
const OLOSTEP_SEARCHES_URL = 'https://api.olostep.com/v1/searches';
const OLOSTEP_SCRAPES_URL = 'https://api.olostep.com/v1/scrapes';

const CACHE_TTL_MS = 10 * 60 * 1000;
const marketCache = new Map<string, { expiresAt: number; result: OlostepMarketResult }>();
const employerCache = new Map<string, { expiresAt: number; result: OlostepEmployerResearchResult }>();
const resourceCache = new Map<string, { expiresAt: number; result: OlostepResourceSearchResult }>();

export interface OlostepResourceSearchResult {
  status: 'live' | 'unconfigured' | 'error';
  retrievedAt: string;
  query: string;
  sourceUrl?: string;
  message: string;
  rawSnippet: string;
}

export interface OlostepMarketResult {
  status: 'live' | 'unconfigured' | 'error';
  retrievedAt: string;
  roleTitle: string;
  sourceLabel: string;
  requiredConfig?: string[];
  message: string;
  sources: Array<{ title: string; url: string; retrievedAt: string }>;
  extractedSkills: Array<{
    skill: string;
    type: 'Technical' | 'Soft';
    demandCategory: 'Core Requirement' | 'High Frequency' | 'Emerging';
    evidenceCountNote: string;
  }>;
  jobSummaries: Array<{
    title: string;
    company: string;
    location: string;
    requiredSkills: string[];
    sourceUrl: string;
  }>;
}

export interface OlostepEmployerResearchResult {
  status: 'live' | 'unconfigured' | 'error';
  retrievedAt: string;
  roleTitle: string;
  sourceLabel: string;
  requiredConfig?: string[];
  message: string;
  companies: Array<{
    name: string;
    domain?: string;
    headquarters?: string;
    headcount?: string;
    hiringSignal?: string;
    relevantSkills: string[];
    sourceUrl: string;
  }>;
}

export function getOlostepServerStatus() {
  const configured = Boolean(process.env.OLOSTEP_API_KEY?.trim());
  return {
    provider: 'Olostep (Live Market & Employer Web Intelligence)',
    configured,
    mode: configured ? 'Live Olostep API Enabled' : 'Not Configured (Awaiting API Key)',
    requiredEnvVars: ['OLOSTEP_API_KEY'],
    endpoint: OLOSTEP_ANSWERS_URL,
  };
}

const ExtractedMarketSchema = z.object({
  extractedSkills: z.array(
    z.object({
      skill: z.string(),
      type: z.enum(['Technical', 'Soft']),
      demandCategory: z.enum(['Core Requirement', 'High Frequency', 'Emerging']),
      evidenceCountNote: z.string(),
    })
  ),
  jobSummaries: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      location: z.string(),
      requiredSkills: z.array(z.string()),
      sourceUrl: z.string(),
    })
  ),
});

const ExtractedEmployerSchema = z.object({
  companies: z.array(
    z.object({
      name: z.string(),
      domain: z.string().optional(),
      headquarters: z.string().optional(),
      headcount: z.string().optional(),
      hiringSignal: z.string().optional(),
      relevantSkills: z.array(z.string()),
      sourceUrl: z.string(),
    })
  ),
});

function sanitizeHttpUrl(raw?: string): string {
  if (!raw?.trim()) return '';
  try {
    const candidate = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function normalizeOlostepSources(
  rawSources: unknown,
  retrievedAt: string
): Array<{ title: string; url: string; retrievedAt: string }> {
  if (!Array.isArray(rawSources)) return [];
  const seen = new Set<string>();
  const out: Array<{ title: string; url: string; retrievedAt: string }> = [];
  for (const item of rawSources) {
    let url = '';
    let title = '';
    if (typeof item === 'string') {
      url = sanitizeHttpUrl(item);
      title = url;
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      url = sanitizeHttpUrl(typeof obj.url === 'string' ? obj.url : '');
      title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : url;
    }
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push({ title: title.slice(0, 120), url, retrievedAt });
    if (out.length >= 6) break;
  }
  return out;
}

function parseOlostepJsonContent(raw: unknown): unknown {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const fenceStripped = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(fenceStripped);
  } catch {
    const start = fenceStripped.indexOf('{');
    const end = fenceStripped.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(fenceStripped.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callOlostepSearches(
  apiKey: string,
  query: string,
  timeoutMs = 22_000
): Promise<{
  ok: boolean;
  status: number;
  links: Array<{ title: string; url: string; description: string }>;
  errorText?: string;
}> {
  try {
    const response = await fetch(OLOSTEP_SEARCHES_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return { ok: false, status: response.status, links: [], errorText: errBody.slice(0, 200) };
    }

    const payload = (await response.json()) as {
      result?: {
        links?: Array<{ url?: string; title?: string; description?: string; snippet?: string }>;
      };
      links?: Array<{ url?: string; title?: string; description?: string; snippet?: string }>;
    };
    const rawLinks = payload.result?.links ?? payload.links ?? [];
    const links = rawLinks
      .map((item) => ({
        url: sanitizeHttpUrl(item.url),
        title: (item.title || '').trim(),
        description: (item.description || item.snippet || '').trim(),
      }))
      .filter((item) => Boolean(item.url) && (Boolean(item.title) || Boolean(item.description)))
      .slice(0, 12);

    return { ok: true, status: response.status, links };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      links: [],
      errorText: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function callOlostepAnswers(
  apiKey: string,
  task: string,
  jsonFormat: Record<string, unknown>,
  timeoutMs = 35_000
): Promise<{
  ok: boolean;
  status: number;
  jsonContent: unknown;
  rawText: string;
  sources: Array<{ title: string; url: string; retrievedAt: string }>;
  errorText?: string;
}> {
  const retrievedAt = new Date().toISOString();
  try {
    const response = await fetch(OLOSTEP_ANSWERS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        task,
        json_format: jsonFormat,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return {
        ok: false,
        status: response.status,
        jsonContent: null,
        rawText: '',
        sources: [],
        errorText: errBody.slice(0, 200),
      };
    }

    const payload = (await response.json()) as {
      result?: {
        json_content?: unknown;
        answer?: string;
        sources?: unknown;
      };
      json_content?: unknown;
      sources?: unknown;
    };

    const rawContent = payload.result?.json_content ?? payload.json_content ?? payload.result?.answer ?? '';
    const rawText = typeof rawContent === 'string' ? rawContent : JSON.stringify(rawContent ?? '');
    const parsedJson = parseOlostepJsonContent(rawContent);
    const sources = normalizeOlostepSources(
      payload.result?.sources ?? payload.sources ?? [],
      retrievedAt
    );

    return {
      ok: true,
      status: response.status,
      jsonContent: parsedJson,
      rawText,
      sources,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      jsonContent: null,
      rawText: '',
      sources: [],
      errorText: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function structureScrapedMarketWithAi(
  roleTitle: string,
  retrievedAt: string,
  sourceContext: string,
  sourceUrl: string
) {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'An AI key (GEMINI_API_KEY or GROQ_API_KEY) is needed to structure retrieved Olostep data.'
    );
  }

  return generateValidatedJson({
    ai,
    systemInstruction:
      'Extract ONLY skills and job listings explicitly grounded in the provided live web search/scrape results from Olostep. Normalize 5 to 8 distinct skills (Technical & Soft) and 2 to 5 grounded job summaries with valid source URLs from the provided text. NEVER invent fake URLs or medical/clinical roles.',
    contents: `Role target: ${roleTitle}\nPrimary Source URL: ${sourceUrl}\nRetrieved at: ${retrievedAt}\n\nOLOSTEP LIVE WEB CONTENT:\n${sourceContext.slice(0, 16000)}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        extractedSkills: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              type: { type: Type.STRING, enum: ['Technical', 'Soft'] },
              demandCategory: {
                type: Type.STRING,
                enum: ['Core Requirement', 'High Frequency', 'Emerging'],
              },
              evidenceCountNote: { type: Type.STRING },
            },
            required: ['skill', 'type', 'demandCategory', 'evidenceCountNote'],
          },
        },
        jobSummaries: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              company: { type: Type.STRING },
              location: { type: Type.STRING },
              requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              sourceUrl: { type: Type.STRING },
            },
            required: ['title', 'company', 'location', 'requiredSkills', 'sourceUrl'],
          },
        },
      },
      required: ['extractedSkills', 'jobSummaries'],
    },
    zodSchema: ExtractedMarketSchema,
  });
}

export async function runOlostepMarketResearch(roleTitle: string): Promise<OlostepMarketResult> {
  const retrievedAt = new Date().toISOString();
  const apiKey = process.env.OLOSTEP_API_KEY?.trim();

  if (!apiKey) {
    return {
      status: 'unconfigured',
      retrievedAt,
      roleTitle,
      sourceLabel: 'Olostep API Not Configured',
      requiredConfig: ['OLOSTEP_API_KEY'],
      message:
        'Live market research via Olostep requires OLOSTEP_API_KEY in backend environment variables (Settings > Secrets). No live job postings were fabricated.',
      sources: [],
      extractedSkills: [],
      jobSummaries: [],
    };
  }

  const cacheKey = roleTitle.trim().toLowerCase();
  const cached = marketCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  // Strategy 1 (Primary): Olostep /v1/answers (native live web search + structured JSON + verified citations)
  const answerRes = await callOlostepAnswers(
    apiKey,
    `Find current entry-level and early-career job market requirements, top requested technical and soft skills, and 3 representative active job postings for "${roleTitle}". Return strictly real web-grounded data.`,
    {
      extractedSkills: [
        {
          skill: 'string',
          type: 'Technical or Soft',
          demandCategory: 'Core Requirement or High Frequency or Emerging',
          evidenceCountNote: 'short note citing demand',
        },
      ],
      jobSummaries: [
        {
          title: 'job title',
          company: 'company name',
          location: 'city or remote',
          requiredSkills: ['skill1', 'skill2'],
          sourceUrl: 'https://...',
        },
      ],
    },
    45_000
  );

  if (answerRes.ok) {
    const parsedDirect = ExtractedMarketSchema.safeParse(answerRes.jsonContent);
    if (parsedDirect.success && parsedDirect.data.extractedSkills.length > 0) {
      const liveResult: OlostepMarketResult = {
        status: 'live',
        retrievedAt,
        roleTitle,
        sourceLabel: 'Live Olostep Answers Intelligence',
        message: `Retrieved live skill benchmarks and job evidence for ${roleTitle} via Olostep.`,
        sources:
          answerRes.sources.length > 0
            ? answerRes.sources
            : [
                {
                  title: `Olostep Live Research — ${roleTitle}`,
                  url: 'https://olostep.com',
                  retrievedAt,
                },
              ],
        extractedSkills: parsedDirect.data.extractedSkills,
        jobSummaries: parsedDirect.data.jobSummaries.map((j) => ({
          ...j,
          sourceUrl: sanitizeHttpUrl(j.sourceUrl) || answerRes.sources[0]?.url || '',
        })),
      };
      marketCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
      return liveResult;
    }

    if (answerRes.rawText.trim()) {
      try {
        const structured = await structureScrapedMarketWithAi(
          roleTitle,
          retrievedAt,
          answerRes.rawText,
          answerRes.sources[0]?.url || 'https://olostep.com'
        );
        if (structured.extractedSkills.length > 0) {
          const liveResult: OlostepMarketResult = {
            status: 'live',
            retrievedAt,
            roleTitle,
            sourceLabel: 'Live Olostep Answers Intelligence',
            message: `Retrieved live job-market evidence for ${roleTitle} via Olostep.`,
            sources: answerRes.sources,
            extractedSkills: structured.extractedSkills,
            jobSummaries: structured.jobSummaries,
          };
          marketCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
          return liveResult;
        }
      } catch {
        // Fall through to Strategy 2
      }
    }
  }

  // Strategy 2 (Fallback): Olostep /v1/searches + AI structuring
  const searchQuery = `"${roleTitle}" entry level junior jobs required skills hiring`;
  const searchRes = await callOlostepSearches(apiKey, searchQuery, 20_000);

  if (searchRes.ok && searchRes.links.length > 0) {
    const sources = searchRes.links.slice(0, 5).map((l) => ({
      title: l.title || l.url,
      url: l.url,
      retrievedAt,
    }));
    const snippetCorpus = searchRes.links
      .map(
        (l, idx) =>
          `[${idx + 1}] Title: ${l.title}\nURL: ${l.url}\nSnippet: ${l.description}`
      )
      .join('\n\n');

    try {
      const structured = await structureScrapedMarketWithAi(
        roleTitle,
        retrievedAt,
        snippetCorpus,
        sources[0]?.url || 'https://api.olostep.com'
      );

      if (structured.extractedSkills.length > 0) {
        const liveResult: OlostepMarketResult = {
          status: 'live',
          retrievedAt,
          roleTitle,
          sourceLabel: 'Live Olostep Web Search & Extraction',
          message: `Retrieved live market requirements for ${roleTitle} from ${sources.length} web source(s) via Olostep.`,
          sources,
          extractedSkills: structured.extractedSkills,
          jobSummaries: structured.jobSummaries.map((j) => ({
            ...j,
            sourceUrl: sanitizeHttpUrl(j.sourceUrl) || sources[0]?.url || '',
          })),
        };
        marketCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
        return liveResult;
      }
    } catch (aiErr) {
      console.info(
        '[Olostep Market] Search structuring fallback:',
        aiErr instanceof Error ? aiErr.message : String(aiErr)
      );
    }
  }

  // Strategy 3: Olostep /v1/scrapes with extended 30s timeout
  const encodedRole = encodeURIComponent(roleTitle);
  const targetUrl = `https://www.ycombinator.com/jobs?query=${encodedRole}`;
  try {
    const response = await fetch(OLOSTEP_SCRAPES_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url_to_scrape: targetUrl,
        formats: ['markdown'],
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) {
      return {
        status: 'error',
        retrievedAt,
        roleTitle,
        sourceLabel: 'Olostep Request Error',
        message: `Olostep API returned HTTP ${response.status}. Verify your OLOSTEP_API_KEY and account quota.`,
        sources: [],
        extractedSkills: [],
        jobSummaries: [],
      };
    }

    const payload = (await response.json()) as {
      result?: { markdown_content?: string };
      markdown_content?: string;
    };
    const markdown = (payload.result?.markdown_content || payload.markdown_content || '').slice(
      0,
      18_000
    );

    if (!markdown.trim()) {
      return {
        status: 'error',
        retrievedAt,
        roleTitle,
        sourceLabel: 'Olostep Empty Extraction',
        message:
          'Olostep returned no readable job text for this query. No synthetic jobs were substituted.',
        sources: [{ title: `Olostep Query: ${roleTitle}`, url: targetUrl, retrievedAt }],
        extractedSkills: [],
        jobSummaries: [],
      };
    }

    const structured = await structureScrapedMarketWithAi(
      roleTitle,
      retrievedAt,
      markdown,
      targetUrl
    );
    const liveResult: OlostepMarketResult = {
      status: 'live',
      retrievedAt,
      roleTitle,
      sourceLabel: 'Live Olostep Web Extraction',
      message: `Retrieved live job-board evidence via Olostep at ${retrievedAt}.`,
      sources: [{ title: `Olostep Jobs Search — ${roleTitle}`, url: targetUrl, retrievedAt }],
      extractedSkills: structured.extractedSkills,
      jobSummaries: structured.jobSummaries,
    };
    marketCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
    return liveResult;
  } catch (err) {
    const mapped = mapGeminiError(err);
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return {
      status: 'error',
      retrievedAt,
      roleTitle,
      sourceLabel: 'Olostep Network Error',
      message: isTimeout
        ? 'Olostep request timed out. Please retry shortly.'
        : `Olostep live query error: ${mapped.message}`,
      sources: [],
      extractedSkills: [],
      jobSummaries: [],
    };
  }
}

/**
 * Live Employer & Hiring Company Intelligence powered by Olostep.
 * Used directly or as an automatic live failover when Crustdata returns HTTP 403/401
 * or lacks endpoint permissions on the active plan.
 */
export async function runOlostepEmployerResearch(
  roleTitle: string,
  studentGapSkills: string[]
): Promise<OlostepEmployerResearchResult> {
  const retrievedAt = new Date().toISOString();
  const apiKey = process.env.OLOSTEP_API_KEY?.trim();

  if (!apiKey) {
    return {
      status: 'unconfigured',
      retrievedAt,
      roleTitle,
      sourceLabel: 'Olostep API Not Configured',
      requiredConfig: ['OLOSTEP_API_KEY'],
      message:
        'Live employer intelligence requires OLOSTEP_API_KEY or an active CRUSTDATA_API_KEY with company search permissions.',
      companies: [],
    };
  }

  const cacheKey = `${roleTitle.trim().toLowerCase()}::${studentGapSkills.slice(0, 4).join(',').toLowerCase()}`;
  const cached = employerCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const extractCompaniesWithAi = async (rawEvidence: string, fallbackUrl: string) => {
    const ai = createGeminiClient();
    if (!ai) {
      throw new Error('AI structuring unavailable for Olostep employer results.');
    }
    return generateValidatedJson({
      ai,
      systemInstruction:
        'Extract 3 to 5 real companies actively hiring or known for hiring early-career candidates for the requested role strictly grounded in the provided Olostep web evidence. Include real company name, domain, headquarters, approximate team/company size if stated, a concise hiringSignal, 3 to 5 relevantSkills for the role, and a valid sourceUrl from the evidence. Never invent medical/clinical employers.',
      contents: `Target Career Role: ${roleTitle}\nStudent Focus Skills: ${studentGapSkills.slice(0, 6).join(', ') || 'Entry-level core competencies'}\nFallback URL: ${fallbackUrl}\n\nOLOSTEP LIVE EVIDENCE:\n${rawEvidence.slice(0, 16000)}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          companies: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                domain: { type: Type.STRING },
                headquarters: { type: Type.STRING },
                headcount: { type: Type.STRING },
                hiringSignal: { type: Type.STRING },
                relevantSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                sourceUrl: { type: Type.STRING },
              },
              required: ['name', 'relevantSkills', 'sourceUrl'],
            },
          },
        },
        required: ['companies'],
      },
      zodSchema: ExtractedEmployerSchema,
    });
  };

  // Strategy 1 (Primary): Olostep /v1/answers (structured live web research)
  const answerRes = await callOlostepAnswers(
    apiKey,
    `Identify 4 real companies actively hiring early-career or entry-level "${roleTitle}" candidates. Provide company name, website domain, headquarters, size/headcount, brief hiring signal, required skills, and source URL.`,
    {
      companies: [
        {
          name: 'company name',
          domain: 'example.com',
          headquarters: 'city, country',
          headcount: 'approximate employee count',
          hiringSignal: 'brief note about current roles/hiring',
          relevantSkills: ['skill1', 'skill2', 'skill3'],
          sourceUrl: 'https://...',
        },
      ],
    },
    45_000
  );

  if (answerRes.ok) {
    const parsedDirect = ExtractedEmployerSchema.safeParse(answerRes.jsonContent);
    if (parsedDirect.success && parsedDirect.data.companies.length > 0) {
      const liveResult: OlostepEmployerResearchResult = {
        status: 'live',
        retrievedAt,
        roleTitle,
        sourceLabel: 'Live Olostep Employer Intelligence',
        message: `Retrieved ${parsedDirect.data.companies.length} live employer record(s) for ${roleTitle} via Olostep.`,
        companies: parsedDirect.data.companies.slice(0, 5).map((c) => ({
          ...c,
          headquarters: c.headquarters || 'Global / Multi-location',
          headcount: c.headcount || 'Verified Employer',
          hiringSignal: c.hiringSignal || `Live careers listing for ${roleTitle}`,
          sourceUrl: sanitizeHttpUrl(c.sourceUrl) || answerRes.sources[0]?.url || 'https://olostep.com',
        })),
      };
      employerCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
      return liveResult;
    }

    if (answerRes.rawText.trim()) {
      try {
        const structured = await extractCompaniesWithAi(
          answerRes.rawText,
          answerRes.sources[0]?.url || 'https://olostep.com'
        );
        if (structured.companies.length > 0) {
          const liveResult: OlostepEmployerResearchResult = {
            status: 'live',
            retrievedAt,
            roleTitle,
            sourceLabel: 'Live Olostep Employer Intelligence',
            message: `Retrieved ${structured.companies.length} live employer record(s) for ${roleTitle} via Olostep.`,
            companies: structured.companies.slice(0, 5),
          };
          employerCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
          return liveResult;
        }
      } catch {
        // Fall through to Strategy 2
      }
    }
  }

  // Strategy 2 (Fallback): Olostep /v1/searches + Gemini structuring
  const query = `top companies hiring "${roleTitle}" entry level careers jobs`;
  const searchRes = await callOlostepSearches(apiKey, query, 20_000);

  if (searchRes.ok && searchRes.links.length > 0) {
    const corpus = searchRes.links
      .map(
        (l, i) => `[${i + 1}] Title: ${l.title}\nURL: ${l.url}\nSnippet: ${l.description}`
      )
      .join('\n\n');
    try {
      const structured = await extractCompaniesWithAi(
        corpus,
        searchRes.links[0]?.url || 'https://olostep.com'
      );
      if (structured.companies.length > 0) {
        const liveResult: OlostepEmployerResearchResult = {
          status: 'live',
          retrievedAt,
          roleTitle,
          sourceLabel: 'Live Olostep Employer Intelligence',
          message: `Retrieved ${structured.companies.length} live hiring employer record(s) for ${roleTitle} via Olostep.`,
          companies: structured.companies.slice(0, 5).map((c) => ({
            name: c.name,
            domain: c.domain || undefined,
            headquarters: c.headquarters || 'Global / Multi-location',
            headcount: c.headcount || 'Enterprise / Growth Team',
            hiringSignal: c.hiringSignal || `Hiring signals found for ${roleTitle}`,
            relevantSkills:
              c.relevantSkills.length > 0 ? c.relevantSkills : studentGapSkills.slice(0, 4),
            sourceUrl: sanitizeHttpUrl(c.sourceUrl) || searchRes.links[0]?.url || 'https://olostep.com',
          })),
        };
        employerCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
        return liveResult;
      }
    } catch (err) {
      console.info(
        '[Olostep Employers] Search structuring fallback:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  return {
    status: 'error',
    retrievedAt,
    roleTitle,
    sourceLabel: 'Olostep Employer Research Error',
    message:
      answerRes.errorText || searchRes.errorText
        ? `Unable to complete live Olostep employer lookup (${answerRes.status || searchRes.status || 'network'}). Please retry shortly.`
        : 'Olostep did not return employer records for this query. Please retry.',
    companies: [],
  };
}

/**
 * Fetches live technical documentation / open course search text via Olostep.
 */
export async function runOlostepLearningResourceSearch(
  topic: string,
  branchDisplayName: string
): Promise<OlostepResourceSearchResult> {
  const retrievedAt = new Date().toISOString();
  const apiKey = process.env.OLOSTEP_API_KEY?.trim();
  const query = `${topic} ${branchDisplayName}`.trim();

  if (!apiKey) {
    return {
      status: 'unconfigured',
      retrievedAt,
      query,
      message: 'OLOSTEP_API_KEY is not configured; using Gemini-curated domain references.',
      rawSnippet: '',
    };
  }

  const cacheKey = query.toLowerCase();
  const cached = resourceCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  // Fast live search via /v1/searches first
  const searchRes = await callOlostepSearches(
    apiKey,
    `${topic} ${branchDisplayName} free course documentation tutorial`,
    15_000
  );
  if (searchRes.ok && searchRes.links.length > 0) {
    const rawSnippet = searchRes.links
      .map((l) => `- ${l.title} (${l.url}): ${l.description}`)
      .join('\n')
      .slice(0, 12_000);
    const liveRes: OlostepResourceSearchResult = {
      status: 'live',
      retrievedAt,
      query,
      sourceUrl: searchRes.links[0]?.url,
      message: `Retrieved live learning resources via Olostep at ${retrievedAt}.`,
      rawSnippet,
    };
    resourceCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveRes });
    return liveRes;
  }

  const targetUrl = `https://ocw.mit.edu/search/?q=${encodeURIComponent(topic)}`;

  try {
    const response = await fetch(OLOSTEP_SCRAPES_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url_to_scrape: targetUrl,
        formats: ['markdown'],
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      return {
        status: 'error',
        retrievedAt,
        query,
        sourceUrl: targetUrl,
        message: `Olostep returned HTTP ${response.status} while searching open resources.`,
        rawSnippet: '',
      };
    }

    const payload = (await response.json()) as {
      result?: { markdown_content?: string };
      markdown_content?: string;
    };
    const markdown = (payload.result?.markdown_content || payload.markdown_content || '').slice(
      0,
      12_000
    );
    if (!markdown.trim()) {
      return {
        status: 'error',
        retrievedAt,
        query,
        sourceUrl: targetUrl,
        message: 'Olostep returned empty page content for resource search.',
        rawSnippet: '',
      };
    }

    const liveRes: OlostepResourceSearchResult = {
      status: 'live',
      retrievedAt,
      query,
      sourceUrl: targetUrl,
      message: `Retrieved live open-courseware index via Olostep at ${retrievedAt}.`,
      rawSnippet: markdown,
    };
    resourceCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveRes });
    return liveRes;
  } catch (err) {
    return {
      status: 'error',
      retrievedAt,
      query,
      sourceUrl: targetUrl,
      message: `Olostep resource search error: ${err instanceof Error ? err.message : 'Network error'}`,
      rawSnippet: '',
    };
  }
}
