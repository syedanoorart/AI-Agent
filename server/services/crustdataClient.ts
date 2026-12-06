/**
 * Agent 4: Employer Intelligence — Live Employer Research Service
 *
 * Queries Crustdata first when CRUSTDATA_API_KEY is active and permitted.
 * If Crustdata returns HTTP 403/401 (e.g., restricted endpoint on current plan)
 * or is unconfigured, automatically fails over to live Olostep Employer Intelligence
 * using the connected OLOSTEP_API_KEY so students always get live, grounded results.
 */

import { runOlostepEmployerResearch } from './olostepClient.ts';

const CRUSTDATA_API_URL = 'https://api.crustdata.com/screener/company/search';
const CACHE_TTL_MS = 10 * 60 * 1000;
const employerCache = new Map<string, { expiresAt: number; result: CrustdataEmployerResult }>();

export interface CrustdataEmployerResult {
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

export function getCrustdataServerStatus() {
  const crustdataConfigured = Boolean(process.env.CRUSTDATA_API_KEY?.trim());
  const olostepConfigured = Boolean(process.env.OLOSTEP_API_KEY?.trim());
  return {
    provider: 'Employer Intelligence (Crustdata + Olostep Live Failover)',
    configured: crustdataConfigured || olostepConfigured,
    mode: crustdataConfigured
      ? olostepConfigured
        ? 'Live Crustdata API + Olostep Live Failover'
        : 'Live Crustdata API Enabled'
      : olostepConfigured
        ? 'Live Olostep Employer Intelligence Enabled'
        : 'Not Configured (Awaiting API Key)',
    requiredEnvVars: ['CRUSTDATA_API_KEY', 'OLOSTEP_API_KEY'],
    endpoint: CRUSTDATA_API_URL,
  };
}

async function queryCrustdataScreener(
  apiKey: string,
  authHeader: string,
  includeVersionHeader: boolean
): Promise<Response> {
  const headers: Record<string, string> = {
    Authorization: authHeader,
    'Content-Type': 'application/json',
  };
  if (includeVersionHeader) {
    headers['x-api-version'] = '2025-11-01';
  }
  return fetch(CRUSTDATA_API_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      filters: {
        op: 'and',
        conditions: [
          {
            column: 'job_openings_count',
            type: '>',
            value: 0,
          },
        ],
      },
      limit: 5,
    }),
    signal: AbortSignal.timeout(15_000),
  });
}

export async function runCrustdataEmployerResearch(
  roleTitle: string,
  studentGapSkills: string[]
): Promise<CrustdataEmployerResult> {
  const retrievedAt = new Date().toISOString();
  const crustdataKey = process.env.CRUSTDATA_API_KEY?.trim();
  const olostepKey = process.env.OLOSTEP_API_KEY?.trim();

  if (!crustdataKey && !olostepKey) {
    return {
      status: 'unconfigured',
      retrievedAt,
      roleTitle,
      sourceLabel: 'Employer Intelligence API Not Configured',
      requiredConfig: ['OLOSTEP_API_KEY', 'CRUSTDATA_API_KEY'],
      message:
        'Live employer hiring intelligence requires OLOSTEP_API_KEY or CRUSTDATA_API_KEY in backend environment variables (Settings > Secrets).',
      companies: [],
    };
  }

  const cacheKey = `${roleTitle.trim().toLowerCase()}::${studentGapSkills.slice(0, 4).join(',').toLowerCase()}`;
  const cached = employerCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  let crustdataFailureReason: string | null = null;

  if (crustdataKey) {
    try {
      // Try standard Crustdata Token auth, and if 401/403 also retry with Bearer + x-api-version
      let response = await queryCrustdataScreener(crustdataKey, `Token ${crustdataKey}`, false);
      if (response.status === 401 || response.status === 403) {
        response = await queryCrustdataScreener(crustdataKey, `Bearer ${crustdataKey}`, true);
      }

      if (response.ok) {
        const payload = (await response.json()) as {
          companies?: Array<{
            company_name?: string;
            company_website_domain?: string;
            headquarters?: string;
            headcount?: number;
            job_openings_count?: number;
          }>;
        };

        const rawCompanies = Array.isArray(payload.companies) ? payload.companies : [];
        if (rawCompanies.length > 0) {
          const companies = rawCompanies.slice(0, 5).map((c) => ({
            name: c.company_name || 'Unnamed Employer',
            domain: c.company_website_domain,
            headquarters: c.headquarters || 'Location not listed in record',
            headcount: c.headcount ? `${c.headcount} employees` : 'Headcount unavailable',
            hiringSignal:
              typeof c.job_openings_count === 'number'
                ? `${c.job_openings_count} tracked open listings in Crustdata`
                : 'Hiring volume not reported',
            relevantSkills: studentGapSkills.slice(0, 4),
            sourceUrl: c.company_website_domain
              ? `https://${c.company_website_domain}`
              : 'https://crustdata.com',
          }));

          const liveResult: CrustdataEmployerResult = {
            status: 'live',
            retrievedAt,
            roleTitle,
            sourceLabel: 'Live Crustdata Employer API',
            message: `Retrieved ${companies.length} employer record(s) from Crustdata at ${retrievedAt}.`,
            companies,
          };
          employerCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
          return liveResult;
        }
      } else {
        crustdataFailureReason = `Crustdata returned HTTP ${response.status}`;
      }
    } catch (err) {
      crustdataFailureReason =
        err instanceof Error ? err.message : 'Crustdata network failure';
    }
  }

  // Automatic live failover to Olostep Employer Intelligence when Crustdata is 403/401/unavailable
  if (olostepKey) {
    console.info(
      `[Employer Intelligence] Routing "${roleTitle}" to live Olostep Employer Intelligence` +
        (crustdataFailureReason ? ` (${crustdataFailureReason}).` : '.')
    );
    const olostepResult = await runOlostepEmployerResearch(roleTitle, studentGapSkills);
    if (olostepResult.status === 'live') {
      const liveResult: CrustdataEmployerResult = {
        status: 'live',
        retrievedAt: olostepResult.retrievedAt,
        roleTitle,
        sourceLabel: 'Live Olostep Employer Intelligence',
        message: olostepResult.message,
        companies: olostepResult.companies,
      };
      employerCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, result: liveResult });
      return liveResult;
    }
    return {
      status: olostepResult.status,
      retrievedAt: olostepResult.retrievedAt,
      roleTitle,
      sourceLabel: olostepResult.sourceLabel,
      message: olostepResult.message,
      companies: [],
    };
  }

  return {
    status: 'error',
    retrievedAt,
    roleTitle,
    sourceLabel: 'Crustdata Request Error',
    message: `${crustdataFailureReason || 'Crustdata request failed'}. Verify CRUSTDATA_API_KEY permissions or configure OLOSTEP_API_KEY for live employer intelligence.`,
    companies: [],
  };
}
