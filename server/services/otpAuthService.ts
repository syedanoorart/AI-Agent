import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import {
  classifySupabaseServiceKeyType,
  getSupabaseAdminClient,
  getPublicSupabaseBrowserConfig,
  loadAgentSession,
} from './supabaseStore.ts';
import {
  createDeliveryCorrelationId,
  extractSafeDomain,
  getRecentDeliveryMetrics,
  recordEmailDeliveryEvent,
  type EmailErrorCategory,
} from './emailDeliveryLogger.ts';

export interface BrevoLiveVerificationResult {
  checkedAt: string;
  apiAuthenticated: boolean;
  senderAuthorized: boolean;
  senderFormatValid: boolean;
  senderDomain: string | null;
  diagnostic: string;
  errorCode?: string;
  helpUrl?: string;
}

export interface OtpProviderReadiness {
  supabaseAuthReady: boolean;
  email: {
    configured: boolean;
    provider: 'Brevo' | null;
    apiKeyFormatValid: boolean;
    senderFormatValid: boolean;
    senderDomain: string | null;
    requiredEnvVars: string[];
    notes: string;
    liveVerification?: BrevoLiveVerificationResult;
    deliveryMetrics?: ReturnType<typeof getRecentDeliveryMetrics>;
  };
  otpExpiryMinutes: number;
  resendCooldownSeconds: number;
}

export interface SendEmailOtpResult {
  ok: true;
  maskedDestination: string;
  provider: 'Brevo';
  deliveryId: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface VerifyEmailOtpSuccessResult {
  ok: true;
  authMode: 'supabase' | 'otp_session';
  isNewUser: boolean;
  user: {
    id: string;
    email: string;
  };
  session?: {
    access_token: string;
    refresh_token: string;
  };
  otpSessionToken?: string;
}

export interface OtpErrorResult {
  ok: false;
  status: number;
  code:
    | 'INVALID_INPUT'
    | 'SUPABASE_NOT_CONFIGURED'
    | 'PROVIDER_NOT_CONFIGURED'
    | 'BREVO_IP_BLOCKED'
    | 'SENDER_UNAUTHORIZED'
    | 'RATE_LIMITED'
    | 'DELIVERY_FAILED'
    | 'OTP_NOT_FOUND'
    | 'OTP_EXPIRED'
    | 'OTP_INVALID'
    | 'OTP_LOCKED'
    | 'SESSION_ERROR';
  error: string;
  deliveryId?: string;
  retryAfterSeconds?: number;
  attemptsRemaining?: number;
  missingEnvVars?: string[];
  helpUrl?: string;
}

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const MAX_VERIFY_ATTEMPTS = 5;
const IDENTIFIER_RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_SENDS_PER_IDENTIFIER = 5;
const IP_RATE_WINDOW_MS = 15 * 60 * 1000;
// Generous per-IP cap so multiple students on shared college/office Wi-Fi or proxy IPs can all sign in simultaneously
const MAX_SENDS_PER_IP = 100;
const LOCKOUT_MS = 10 * 60 * 1000;
const SENDER_VERIFY_CACHE_TTL_MS = 5 * 60 * 1000;

// Server-side pepper: reads optional env secret or falls back to an ephemeral in-memory 256-bit key.
const RUNTIME_PEPPER = crypto.randomBytes(32).toString('hex');
const OTP_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days persistent login
const OTP_SESSION_MAX_AGE_SECONDS = Math.floor(OTP_SESSION_TTL_MS / 1000);
export const OTP_SESSION_COOKIE_NAME = 'skillpilot_otp_session';

function getHashPepper(): string {
  return process.env.OTP_HASH_SECRET?.trim() || RUNTIME_PEPPER;
}

function getOtpSessionSigningKey(): string {
  const explicit = process.env.OTP_SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const stableSeed =
    process.env.BREVO_API_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    RUNTIME_PEPPER;
  return crypto
    .createHmac('sha256', 'skillpilot-otp-session-signing-v1')
    .update(stableSeed)
    .digest('hex');
}

export function hasValidSupabaseAdminKey(): boolean {
  const keyType = classifySupabaseServiceKeyType();
  return keyType === 'jwt:service_role' || keyType === 'sb_secret';
}

export function deriveDeterministicStudentId(normalizedEmail: string): string {
  const digest = crypto.createHash('sha256').update(normalizedEmail).digest('hex').slice(0, 24);
  return `sp_${digest}`;
}

export function signOtpSessionToken(user: { id: string; email: string }, now = Date.now()): string {
  const payload = {
    sub: user.id,
    email: user.email,
    iat: Math.floor(now / 1000),
    exp: Math.floor((now + OTP_SESSION_TTL_MS) / 1000),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOtpSessionSigningKey())
    .update(`v1.${encodedPayload}`)
    .digest('base64url');
  return `v1.${encodedPayload}.${sig}`;
}

export function verifyOtpSessionToken(
  token: string,
  now = Date.now()
): { id: string; email: string } | null {
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getOtpSessionSigningKey())
    .update(`v1.${encodedPayload}`)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      email?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Math.floor(now / 1000) >= parsed.exp) return null;
    return { id: parsed.sub, email: parsed.email };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function isSecureRequestContext(req: {
  secure?: boolean;
  header?: (name: string) => string | undefined;
}): boolean {
  const forwardedProto = req.header?.('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto === 'https') return true;
  if (req.secure) return true;
  const host = (req.header?.('x-forwarded-host') || req.header?.('host') || '').toLowerCase();
  return Boolean(host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1'));
}

export function extractOtpSessionTokenFromRequest(req: {
  header?: (name: string) => string | undefined;
}): { token: string; source: 'bearer' | 'cookie' } | null {
  const authHeader = req.header?.('authorization')?.trim() || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearerToken = bearerMatch?.[1]?.trim();
  if (bearerToken && bearerToken.startsWith('v1.')) {
    return { token: bearerToken, source: 'bearer' };
  }
  const cookies = parseCookieHeader(req.header?.('cookie'));
  const cookieToken = cookies[OTP_SESSION_COOKIE_NAME]?.trim();
  if (cookieToken && cookieToken.startsWith('v1.')) {
    return { token: cookieToken, source: 'cookie' };
  }
  return null;
}

export function buildOtpSessionSetCookieHeader(token: string, isSecure: boolean): string {
  const base = `${OTP_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${OTP_SESSION_MAX_AGE_SECONDS}; HttpOnly`;
  return isSecure ? `${base}; Secure; SameSite=None; Partitioned` : `${base}; SameSite=Lax`;
}

export function buildOtpSessionClearCookieHeader(isSecure: boolean): string {
  const base = `${OTP_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly`;
  return isSecure ? `${base}; Secure; SameSite=None; Partitioned` : `${base}; SameSite=Lax`;
}

async function issueSignedOtpSessionForEmail(
  normalizedEmail: string,
  now: number
): Promise<VerifyEmailOtpSuccessResult> {
  const studentId = deriveDeterministicStudentId(normalizedEmail);
  let isNewUser = true;
  try {
    const existing = await loadAgentSession(studentId);
    const prof = existing?.studentIntelligence?.profile;
    if (prof?.onboardingCompleted || Boolean(prof?.fullName?.trim())) {
      isNewUser = false;
    }
  } catch {
    // Default to launching onboarding on fresh workspace
  }

  const user = { id: studentId, email: normalizedEmail };
  const otpSessionToken = signOtpSessionToken(user, now);

  return {
    ok: true,
    authMode: 'otp_session',
    isNewUser,
    user,
    otpSessionToken,
  };
}

interface HashedEmailOtpRecord {
  normalizedKey: string;
  email: string;
  existingUserId?: string;
  salt: string;
  hashHex: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
}

const otpChallengeStore = new Map<string, HashedEmailOtpRecord>();
const identifierSendTimestamps = new Map<string, number[]>();
const ipSendTimestamps = new Map<string, number[]>();
const identifierLockoutUntil = new Map<string, number>();

let cachedBrevoVerification: {
  expiresAt: number;
  result: BrevoLiveVerificationResult;
  resolvedSender?: { email: string; name: string };
} | null = null;

/**
 * Removes accidental surrounding quotes and outer whitespace from env vars.
 */
export function stripEnvQuotes(raw: string | undefined): string {
  if (!raw) return '';
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  ) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

export function normalizeEmailIdentifier(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || cleaned.length > 254) return null;
  if (/[\r\n]/.test(cleaned)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return null;
  return cleaned;
}

export function maskEmailAddress(normalizedEmail: string): string {
  const [local, domain] = normalizedEmail.split('@');
  if (!local || !domain) return '***';
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}${'*'.repeat(Math.max(2, local.length - prefix.length))}@${domain}`;
}

function buildStoreKey(normalizedEmail: string): string {
  return `signin:${normalizedEmail}`;
}

function hashOtpCode(code: string, salt: string, storeKey: string): string {
  const derived = crypto.scryptSync(`${code}:${storeKey}:${getHashPepper()}`, salt, 32);
  return derived.toString('hex');
}

function verifyOtpHash(code: string, record: HashedEmailOtpRecord): boolean {
  const candidateHex = hashOtpCode(code, record.salt, record.normalizedKey);
  const candidateBuf = Buffer.from(candidateHex, 'hex');
  const storedBuf = Buffer.from(record.hashHex, 'hex');
  if (candidateBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}

function pruneWindow(timestamps: number[], windowMs: number, now: number): number[] {
  return timestamps.filter((t) => now - t < windowMs);
}

function purgeExpiredChallenges(now = Date.now(), excludeKey?: string): void {
  for (const [key, rec] of otpChallengeStore.entries()) {
    if (key !== excludeKey && rec.expiresAt <= now) {
      otpChallengeStore.delete(key);
    }
  }
  for (const [key, until] of identifierLockoutUntil.entries()) {
    if (until <= now) {
      identifierLockoutUntil.delete(key);
    }
  }
  for (const [key, timestamps] of identifierSendTimestamps.entries()) {
    const active = pruneWindow(timestamps, IDENTIFIER_RATE_WINDOW_MS, now);
    if (active.length === 0) identifierSendTimestamps.delete(key);
    else if (active.length !== timestamps.length) identifierSendTimestamps.set(key, active);
  }
  for (const [key, timestamps] of ipSendTimestamps.entries()) {
    const active = pruneWindow(timestamps, IP_RATE_WINDOW_MS, now);
    if (active.length === 0) ipSendTimestamps.delete(key);
    else if (active.length !== timestamps.length) ipSendTimestamps.set(key, active);
  }
}

export function parseSenderAddress(raw: string): { email: string; name: string } | null {
  const unquoted = stripEnvQuotes(raw);
  if (!unquoted || /[\r\n]/.test(unquoted)) return null;

  const angleMatch = unquoted.match(/^(.*)<([^<>]+)>$/);
  if (angleMatch) {
    const cleanedName = angleMatch[1]
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/[^\w\s.\-()]/g, '')
      .trim()
      .slice(0, 70);
    const email = normalizeEmailIdentifier(angleMatch[2]);
    if (!email) return null;
    return { email, name: cleanedName || 'SkillPilot AI' };
  }

  const email = normalizeEmailIdentifier(unquoted);
  if (!email) return null;
  return { email, name: 'SkillPilot AI' };
}

function readBrevoEnvConfig(): {
  apiKey: string;
  apiKeyPresent: boolean;
  apiKeyIsSmtpKey: boolean;
  apiKeyFormatValid: boolean;
  sender: { email: string; name: string } | null;
  rawFromPresent: boolean;
} {
  const apiKey = stripEnvQuotes(process.env.BREVO_API_KEY);
  const rawFrom = stripEnvQuotes(process.env.OTP_EMAIL_FROM);
  const sender = rawFrom ? parseSenderAddress(rawFrom) : null;
  const apiKeyPresent = apiKey.length > 0;
  const apiKeyIsSmtpKey = /^xsmtpsib-/i.test(apiKey);
  // Brevo v3 REST API keys start with xkeysib- and contain no whitespace
  const apiKeyFormatValid = apiKeyPresent && !apiKeyIsSmtpKey && !/\s/.test(apiKey) && apiKey.length >= 20;

  return {
    apiKey,
    apiKeyPresent,
    apiKeyIsSmtpKey,
    apiKeyFormatValid,
    sender,
    rawFromPresent: rawFrom.length > 0,
  };
}

export function getOtpProviderReadiness(): OtpProviderReadiness {
  const supabaseAdminReady = Boolean(getSupabaseAdminClient());
  const browserCfg = getPublicSupabaseBrowserConfig();
  const supabaseAuthReady = supabaseAdminReady && browserCfg.configured;

  const cfg = readBrevoEnvConfig();

  const missing: string[] = [];
  if (!cfg.apiKeyPresent || !cfg.apiKeyFormatValid) missing.push('BREVO_API_KEY');
  if (!cfg.sender) missing.push('OTP_EMAIL_FROM');

  const configured = missing.length === 0;

  let notes = 'Email OTP delivery is active via Brevo.';
  if (cfg.apiKeyIsSmtpKey) {
    notes =
      'BREVO_API_KEY appears to be an SMTP key (xsmtpsib-). Replace it with a Brevo v3 REST API key (starts with xkeysib-) in Settings > Secrets.';
  } else if (!cfg.apiKeyPresent || !cfg.apiKeyFormatValid) {
    notes =
      'Configure a valid BREVO_API_KEY (Brevo v3 API key) and OTP_EMAIL_FROM in Settings > Secrets to enable Brevo Email OTP delivery.';
  } else if (!cfg.rawFromPresent) {
    notes =
      'Configure OTP_EMAIL_FROM with a verified Brevo sender email address in Settings > Secrets.';
  } else if (!cfg.sender) {
    notes =
      'OTP_EMAIL_FROM is not a valid email format. Use either "noreply@yourdomain.com" or "SkillPilot AI <noreply@yourdomain.com>".';
  }

  return {
    supabaseAuthReady,
    email: {
      configured,
      provider: configured ? 'Brevo' : null,
      apiKeyFormatValid: cfg.apiKeyFormatValid,
      senderFormatValid: Boolean(cfg.sender),
      senderDomain: cfg.sender ? extractSafeDomain(cfg.sender.email) : null,
      requiredEnvVars: configured ? ['BREVO_API_KEY', 'OTP_EMAIL_FROM'] : missing,
      notes,
      deliveryMetrics: getRecentDeliveryMetrics(),
    },
    otpExpiryMinutes: 5,
    resendCooldownSeconds: Math.round(RESEND_COOLDOWN_MS / 1000),
  };
}

/**
 * Performs a live server-side verification against Brevo's `/v3/senders` API to confirm:
 * 1. BREVO_API_KEY authenticates successfully (no IP block or invalid key).
 * 2. OTP_EMAIL_FROM matches an active, authorized sender in Brevo.
 * Never logs or exposes API keys or raw sender lists.
 */
export async function verifyBrevoConfiguration(
  forceRefresh = false
): Promise<BrevoLiveVerificationResult> {
  const now = Date.now();
  if (!forceRefresh && cachedBrevoVerification && cachedBrevoVerification.expiresAt > now) {
    return cachedBrevoVerification.result;
  }

  const cfg = readBrevoEnvConfig();
  const checkedAt = new Date(now).toISOString();
  const senderDomain = cfg.sender ? extractSafeDomain(cfg.sender.email) : null;

  if (!cfg.apiKeyFormatValid) {
    const result: BrevoLiveVerificationResult = {
      checkedAt,
      apiAuthenticated: false,
      senderAuthorized: false,
      senderFormatValid: Boolean(cfg.sender),
      senderDomain,
      errorCode: 'INVALID_API_KEY',
      diagnostic: cfg.apiKeyIsSmtpKey
        ? 'BREVO_API_KEY is a Brevo SMTP key (xsmtpsib-); use a Brevo v3 API key (xkeysib-) instead.'
        : 'BREVO_API_KEY is missing or malformed.',
      helpUrl: 'https://app.brevo.com/settings/keys/api',
    };
    return result;
  }

  if (!cfg.sender) {
    return {
      checkedAt,
      apiAuthenticated: false,
      senderAuthorized: false,
      senderFormatValid: false,
      senderDomain: null,
      errorCode: 'INVALID_SENDER_FORMAT',
      diagnostic:
        'OTP_EMAIL_FROM is missing or improperly formatted. Set it to an authorized Brevo sender address.',
      helpUrl: 'https://app.brevo.com/senders/list',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const res = await fetch('https://api.brevo.com/v3/senders', {
      method: 'GET',
      headers: {
        'api-key': cfg.apiKey,
        accept: 'application/json',
      },
      signal: controller.signal,
    });

    const rawText = await res.text().catch(() => '');
    if (!res.ok) {
      const classified = classifyBrevoApiError(res.status, rawText);
      const result: BrevoLiveVerificationResult = {
        checkedAt,
        apiAuthenticated: false,
        senderAuthorized: false,
        senderFormatValid: true,
        senderDomain,
        errorCode: classified.code,
        diagnostic: classified.error,
        helpUrl: classified.helpUrl,
      };
      cachedBrevoVerification = { expiresAt: now + 30_000, result };
      return result;
    }

    const payload = JSON.parse(rawText) as {
      senders?: Array<{ email?: string; active?: boolean }>;
    };
    const senders = Array.isArray(payload.senders) ? payload.senders : [];
    const matchedSender = senders.find(
      (s) => typeof s.email === 'string' && s.email.trim().toLowerCase() === cfg.sender?.email
    );
    let senderAuthorized = Boolean(matchedSender?.active);

    // Also allow Brevo authenticated custom domains (GET /v3/senders/domains)
    if (!senderAuthorized && senderDomain && !['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com'].includes(senderDomain)) {
      try {
        const domainRes = await fetch('https://api.brevo.com/v3/senders/domains', {
          method: 'GET',
          headers: {
            'api-key': cfg.apiKey,
            accept: 'application/json',
          },
          signal: controller.signal,
        });
        if (domainRes.ok) {
          const domainPayload = (await domainRes.json()) as {
            domains?: Array<{ domain_name?: string; verified?: boolean; authenticated?: boolean }>;
          };
          const domains = Array.isArray(domainPayload.domains) ? domainPayload.domains : [];
          const matchedDomain = domains.find(
            (d) =>
              typeof d.domain_name === 'string' &&
              d.domain_name.trim().toLowerCase() === senderDomain &&
              (d.verified === true || d.authenticated === true)
          );
          if (matchedDomain) {
            senderAuthorized = true;
          }
        }
      } catch {
        // Non-fatal fallback; keep senderAuthorized false if domain check fails
      }
    }

    const fallbackActiveSender = senders.find(
      (s) => s.active === true && typeof s.email === 'string' && Boolean(normalizeEmailIdentifier(s.email))
    );

    const resolvedSender: { email: string; name: string } = senderAuthorized
      ? cfg.sender
      : fallbackActiveSender?.email
        ? {
            email: normalizeEmailIdentifier(fallbackActiveSender.email) ?? cfg.sender.email,
            name: cfg.sender.name || 'SkillPilot AI',
          }
        : cfg.sender;

    const usingFallbackVerifiedSender =
      !senderAuthorized && resolvedSender.email !== cfg.sender.email;

    const maskedFrom = maskEmailAddress(cfg.sender.email);
    const maskedResolved = maskEmailAddress(resolvedSender.email);
    const effectiveAuthorized = senderAuthorized || usingFallbackVerifiedSender;

    const result: BrevoLiveVerificationResult = {
      checkedAt,
      apiAuthenticated: true,
      senderAuthorized: effectiveAuthorized,
      senderFormatValid: true,
      senderDomain: extractSafeDomain(resolvedSender.email),
      errorCode: effectiveAuthorized ? undefined : 'SENDER_UNAUTHORIZED',
      diagnostic: senderAuthorized
        ? `Brevo API key authenticated and OTP_EMAIL_FROM (${maskedFrom}) is an active, authorized sender.`
        : usingFallbackVerifiedSender
          ? `Brevo API key authenticated. OTP_EMAIL_FROM (${maskedFrom}) is not yet verified in Brevo, so deliveries automatically use your active verified Brevo sender (${maskedResolved}).`
          : matchedSender
            ? `Brevo API key authenticated, but OTP_EMAIL_FROM (${maskedFrom}) is inactive in Brevo. Activate it under Brevo → Senders & IP → Senders.`
            : `Brevo API key authenticated, but no verified sender matched OTP_EMAIL_FROM (${maskedFrom}). Verify a sender under Brevo → Senders & IP → Senders.`,
      helpUrl: senderAuthorized ? undefined : 'https://app.brevo.com/senders/list',
    };

    cachedBrevoVerification = {
      expiresAt: now + SENDER_VERIFY_CACHE_TTL_MS,
      result,
      resolvedSender,
    };
    return result;
  } catch (err) {
    return {
      checkedAt,
      apiAuthenticated: false,
      senderAuthorized: false,
      senderFormatValid: true,
      senderDomain,
      errorCode: 'NETWORK_ERROR',
      diagnostic:
        err instanceof Error
          ? `Unable to reach Brevo API during verification: ${err.message}`
          : 'Unable to reach Brevo API during verification.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export interface MatchedSupabaseUser {
  id: string;
  email: string;
}

/**
 * Looks up an existing registered user by email inside Supabase Auth (`auth.users`).
 * Preserves existing user accounts without creating a separate user database.
 */
async function findRegisteredSupabaseUserByEmail(
  normalizedEmail: string
): Promise<MatchedSupabaseUser | null> {
  if (!hasValidSupabaseAdminKey()) return null;
  const admin = getSupabaseAdminClient();
  if (!admin) return null;

  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data?.users?.length) break;

    for (const user of data.users) {
      if (user.email && user.email.trim().toLowerCase() === normalizedEmail) {
        return {
          id: user.id,
          email: user.email,
        };
      }
    }

    if (data.users.length < 200) break;
  }

  return null;
}

async function createConfirmedSupabaseUser(
  normalizedEmail: string
): Promise<{ ok: true; user: MatchedSupabaseUser } | { ok: false; error: string }> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      error: 'Supabase Auth is not configured on the server.',
    };
  }

  const internalRandomPassword = crypto.randomBytes(24).toString('base64url');
  const { data, error } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: internalRandomPassword,
    email_confirm: true,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error: error?.message || 'Unable to create your SkillPilot account.',
    };
  }

  return {
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? normalizedEmail,
    },
  };
}

export function classifyBrevoApiError(
  status: number,
  rawBody: string
): {
  code: 'BREVO_IP_BLOCKED' | 'SENDER_UNAUTHORIZED' | 'DELIVERY_FAILED';
  category: EmailErrorCategory;
  brevoErrorCode?: string;
  error: string;
  helpUrl?: string;
} {
  let parsedMessage = rawBody.trim();
  let brevoErrorCode: string | undefined;
  try {
    const parsed = JSON.parse(rawBody) as { message?: string; code?: string };
    if (parsed.message && typeof parsed.message === 'string') {
      parsedMessage = parsed.message.trim();
    }
    if (parsed.code && typeof parsed.code === 'string') {
      brevoErrorCode = parsed.code.trim();
    }
  } catch {
    // Keep raw text fallback
  }

  const lower = parsedMessage.toLowerCase();

  if (
    status === 401 &&
    (lower.includes('unrecognised ip') ||
      lower.includes('unrecognized ip') ||
      lower.includes('authorised_ips') ||
      lower.includes('authorized_ips'))
  ) {
    const ipMatch = parsedMessage.match(/address\s+([0-9a-fA-F:.]+)/i);
    const cleanedIp = ipMatch?.[1]?.replace(/\.+$/, '');
    const detectedIp = cleanedIp ? ` (${cleanedIp})` : '';
    return {
      code: 'BREVO_IP_BLOCKED',
      category: 'BREVO_IP_BLOCKED',
      brevoErrorCode,
      error: `Brevo blocked this cloud server IP${detectedIp} because Authorized IP blocking is enabled on your Brevo account. Open Brevo → Security → Authorized IPs and click "Deactivate blocking", then click Send OTP again.`,
      helpUrl: 'https://app.brevo.com/security/authorised_ips',
    };
  }

  if (status === 401) {
    return {
      code: 'DELIVERY_FAILED',
      category: 'INVALID_API_KEY',
      brevoErrorCode,
      error:
        'Brevo rejected the API key. Check that BREVO_API_KEY in Settings > Secrets is a valid Brevo v3 API key (starts with xkeysib-).',
      helpUrl: 'https://app.brevo.com/settings/keys/api',
    };
  }

  if (
    status === 400 &&
    (lower.includes('sender') || lower.includes('from') || brevoErrorCode === 'invalid_parameter')
  ) {
    return {
      code: 'SENDER_UNAUTHORIZED',
      category: 'SENDER_UNAUTHORIZED',
      brevoErrorCode,
      error:
        'Brevo rejected the sender email in OTP_EMAIL_FROM. Verify and activate this sender address in Brevo → Senders & IP → Senders.',
      helpUrl: 'https://app.brevo.com/senders/list',
    };
  }

  if (status === 429) {
    return {
      code: 'DELIVERY_FAILED',
      category: 'RATE_LIMITED',
      brevoErrorCode,
      error: 'Brevo email rate limit or daily quota reached. Please wait a moment and try again.',
    };
  }

  if (status >= 500) {
    return {
      code: 'DELIVERY_FAILED',
      category: 'UPSTREAM_5XX',
      brevoErrorCode,
      error: `Brevo email service is temporarily unavailable (HTTP ${status}). Please try again in a moment.`,
    };
  }

  return {
    code: 'DELIVERY_FAILED',
    category: 'DELIVERY_FAILED',
    brevoErrorCode,
    error: `Brevo email delivery failed (HTTP ${status}): ${parsedMessage.slice(0, 320)}`,
  };
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function deliverEmailOtpViaBrevo(
  toEmail: string,
  otpCode: string
): Promise<
  | { ok: true; provider: 'Brevo'; deliveryId: string; brevoMessageId?: string }
  | {
      ok: false;
      code: 'BREVO_IP_BLOCKED' | 'SENDER_UNAUTHORIZED' | 'DELIVERY_FAILED';
      error: string;
      deliveryId: string;
      helpUrl?: string;
    }
> {
  const deliveryId = createDeliveryCorrelationId();
  const startedAt = Date.now();
  const maskedRecipient = maskEmailAddress(toEmail);
  const cfg = readBrevoEnvConfig();

  if (!cfg.apiKeyFormatValid || !cfg.sender) {
    const errorMsg = cfg.apiKeyIsSmtpKey
      ? 'BREVO_API_KEY is an SMTP key (xsmtpsib-). Set a Brevo v3 REST API key (starts with xkeysib-) in Settings > Secrets.'
      : !cfg.apiKeyFormatValid
        ? 'Brevo Email OTP is not configured. Set a valid BREVO_API_KEY in Settings > Secrets.'
        : 'OTP_EMAIL_FROM is missing or invalid. Set an authorized Brevo sender email in Settings > Secrets.';

    recordEmailDeliveryEvent({
      deliveryId,
      outcome: 'failed',
      maskedRecipient,
      senderDomain: cfg.sender ? extractSafeDomain(cfg.sender.email) : 'unconfigured',
      errorCategory: cfg.apiKeyIsSmtpKey ? 'INVALID_API_KEY' : 'CONFIG_MISSING',
      errorMessage: errorMsg,
      attemptCount: 0,
      durationMs: Date.now() - startedAt,
    });

    return {
      ok: false,
      code: 'DELIVERY_FAILED',
      error: errorMsg,
      deliveryId,
    };
  }

  // Resolve the active verified Brevo sender (prefers OTP_EMAIL_FROM, falls back to account's active verified sender if needed)
  await verifyBrevoConfiguration(false);
  const effectiveSender = cachedBrevoVerification?.resolvedSender ?? cfg.sender;
  const senderDomain = extractSafeDomain(effectiveSender.email);

  const subject = 'Your SkillPilot AI Sign-In Verification Code';
  const textBody = [
    `Your SkillPilot AI 6-digit verification code is: ${otpCode}`,
    '',
    'This code expires in 5 minutes and can only be used once. Never share this code with anyone.',
    'If you did not request to sign in to SkillPilot AI, you can safely ignore this email.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: 'Plus Jakarta Sans', Inter, Arial, sans-serif; background:#0B1A2E; color:#F1F5F9; padding:32px; border-radius:16px; max-width:520px; margin:0 auto; border:1px solid #1E3A5F;">
      <p style="margin:0 0 8px; font-size:12px; letter-spacing:0.12em; text-transform:uppercase; color:#14B8A6; font-weight:700;">SkillPilot AI Security</p>
      <h2 style="margin:0 0 12px; font-size:22px; color:#F1F5F9;">Sign In to SkillPilot AI</h2>
      <p style="margin:0 0 20px; font-size:14px; line-height:1.6; color:#94A3B8;">Enter the 6-digit verification code below to verify your email and log in to your SkillPilot AI account:</p>
      <div style="background:#132741; border:1px solid #14B8A6; border-radius:12px; padding:18px; text-align:center; font-family:monospace; font-size:32px; letter-spacing:0.35em; font-weight:700; color:#22D3EE;">
        ${otpCode}
      </div>
      <p style="margin:20px 0 0; font-size:12px; line-height:1.6; color:#94A3B8;">
        This code expires in <strong style="color:#F5B942;">5 minutes</strong> and can only be used once. If you did not request this email, please ignore it.
      </p>
    </div>
  `.trim();

  const maxAttempts = 2;
  let lastHttpStatus: number | undefined;
  let lastErrorCategory: EmailErrorCategory = 'DELIVERY_FAILED';
  let lastBrevoCode: string | undefined;
  let lastResultCode: 'BREVO_IP_BLOCKED' | 'SENDER_UNAUTHORIZED' | 'DELIVERY_FAILED' = 'DELIVERY_FAILED';
  let lastErrorMsg = 'Unable to send verification email via Brevo.';
  let lastHelpUrl: string | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': cfg.apiKey,
          accept: 'application/json',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: { email: effectiveSender.email, name: effectiveSender.name },
          ...(effectiveSender.email !== cfg.sender.email
            ? { replyTo: { email: cfg.sender.email, name: cfg.sender.name } }
            : {}),
          to: [{ email: toEmail }],
          subject,
          textContent: textBody,
          htmlContent: htmlBody,
        }),
        signal: controller.signal,
      });

      const rawText = await res.text().catch(() => '');
      lastHttpStatus = res.status;

      if (res.ok) {
        let brevoMessageId: string | undefined;
        try {
          const parsed = JSON.parse(rawText) as { messageId?: string };
          if (typeof parsed.messageId === 'string') brevoMessageId = parsed.messageId;
        } catch {
          // Ignore non-JSON body on 2xx
        }

        recordEmailDeliveryEvent({
          deliveryId,
          outcome: 'sent',
          maskedRecipient,
          senderDomain,
          httpStatus: res.status,
          brevoMessageId,
          attemptCount: attempt,
          durationMs: Date.now() - startedAt,
        });

        return { ok: true, provider: 'Brevo', deliveryId, brevoMessageId };
      }

      const classified = classifyBrevoApiError(res.status, rawText);
      lastResultCode = classified.code;
      lastErrorCategory = classified.category;
      lastBrevoCode = classified.brevoErrorCode;
      lastErrorMsg = classified.error;
      lastHelpUrl = classified.helpUrl;

      // Invalidate sender cache on 400/401 so future checks reflect updated Brevo account state
      if (res.status === 400 || res.status === 401) {
        cachedBrevoVerification = null;
      }

      // Only retry transient 5xx responses
      if (res.status >= 500 && attempt < maxAttempts) {
        await sleepMs(350);
        continue;
      }

      break;
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      lastErrorCategory = isAbort ? 'NETWORK_TIMEOUT' : 'DELIVERY_FAILED';
      lastErrorMsg = isAbort
        ? 'Brevo email request timed out. Please try again.'
        : err instanceof Error
          ? `Brevo email request failed: ${err.message}`
          : 'Unable to send verification email via Brevo.';

      if (attempt < maxAttempts) {
        await sleepMs(350);
        continue;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  recordEmailDeliveryEvent({
    deliveryId,
    outcome: 'failed',
    maskedRecipient,
    senderDomain,
    httpStatus: lastHttpStatus,
    brevoErrorCode: lastBrevoCode,
    errorCategory: lastErrorCategory,
    errorMessage: lastErrorMsg,
    attemptCount: lastHttpStatus && lastHttpStatus < 500 ? 1 : maxAttempts,
    durationMs: Date.now() - startedAt,
  });

  return {
    ok: false,
    code: lastResultCode,
    error: lastErrorMsg,
    deliveryId,
    helpUrl: lastHelpUrl,
  };
}

export interface EmailOtpDispatchHooks {
  /** Optional hooks strictly for automated backend tests; never exposed via HTTP routes. */
  lookupUser?: (normalizedEmail: string) => Promise<MatchedSupabaseUser | null>;
  createUser?: (
    normalizedEmail: string
  ) => Promise<{ ok: true; user: MatchedSupabaseUser } | { ok: false; error: string }>;
  deliverOtp?: (
    destinationEmail: string,
    otpCode: string
  ) => Promise<
    | { ok: true; provider: 'Brevo'; deliveryId?: string }
    | {
        ok: false;
        code?: 'BREVO_IP_BLOCKED' | 'SENDER_UNAUTHORIZED' | 'DELIVERY_FAILED';
        error: string;
        deliveryId?: string;
        helpUrl?: string;
      }
  >;
  mintSession?: (
    user: MatchedSupabaseUser
  ) => Promise<
    { ok: true; access_token: string; refresh_token: string; userId?: string } | { ok: false; error: string }
  >;
}

async function mintSupabaseSessionForVerifiedUser(
  user: MatchedSupabaseUser
): Promise<
  { ok: true; access_token: string; refresh_token: string; userId?: string } | { ok: false; error: string }
> {
  const admin = getSupabaseAdminClient();
  const browserCfg = getPublicSupabaseBrowserConfig();
  if (!admin || !browserCfg.configured || !browserCfg.url || !browserCfg.anonKey) {
    return {
      ok: false,
      error:
        'Supabase Auth is not fully configured on the server (SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY required).',
    };
  }

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: user.email,
  });
  const tokenHash = linkData?.properties?.hashed_token;
  if (linkErr || !tokenHash) {
    return {
      ok: false,
      error: linkErr?.message || 'Unable to generate verified authentication token.',
    };
  }

  const anonClient = createClient(browserCfg.url, browserCfg.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data: verifyData, error: verifyErr } = await anonClient.auth.verifyOtp({
    token_hash: tokenHash,
    type: 'magiclink',
  });

  if (verifyErr || !verifyData.session?.access_token || !verifyData.session?.refresh_token) {
    return {
      ok: false,
      error: verifyErr?.message || 'Unable to establish authenticated Supabase session.',
    };
  }

  return {
    ok: true,
    userId: verifyData.user?.id || linkData.user?.id || user.id,
    access_token: verifyData.session.access_token,
    refresh_token: verifyData.session.refresh_token,
  };
}

export async function requestEmailOtpChallenge(params: {
  email: string;
  clientIp: string;
  now?: number;
  hooks?: EmailOtpDispatchHooks;
}): Promise<SendEmailOtpResult | OtpErrorResult> {
  const now = params.now ?? Date.now();
  purgeExpiredChallenges(now);

  const normalizedEmail = normalizeEmailIdentifier(params.email);
  if (!normalizedEmail) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      error: 'Please enter a valid email address.',
    };
  }

  // Verify Brevo readiness before proceeding (never pretend delivery works)
  if (!params.hooks?.deliverOtp) {
    const readiness = getOtpProviderReadiness();
    if (!readiness.email.configured) {
      return {
        ok: false,
        status: 503,
        code: 'PROVIDER_NOT_CONFIGURED',
        error: readiness.email.notes,
        missingEnvVars: readiness.email.requiredEnvVars,
      };
    }
  }

  const storeKey = buildStoreKey(normalizedEmail);
  const emailRateKey = `email:${normalizedEmail}`;

  // Check verification-failure lockout
  const lockedUntil = identifierLockoutUntil.get(emailRateKey);
  if (lockedUntil && lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((lockedUntil - now) / 1000);
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      error: `Too many failed attempts. Please wait ${retryAfterSeconds} seconds before requesting a new OTP.`,
      retryAfterSeconds,
    };
  }

  // Check per-IP rate limit
  const ipKey = params.clientIp || 'unknown';
  const ipRecent = pruneWindow(ipSendTimestamps.get(ipKey) ?? [], IP_RATE_WINDOW_MS, now);
  if (ipRecent.length >= MAX_SENDS_PER_IP) {
    const oldest = ipRecent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + IP_RATE_WINDOW_MS - now) / 1000));
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      error: `Too many OTP requests from this network. Please retry in ${retryAfterSeconds} seconds.`,
      retryAfterSeconds,
    };
  }

  // Check 30-second resend cooldown & per-email burst limit
  const idRecent = pruneWindow(identifierSendTimestamps.get(emailRateKey) ?? [], IDENTIFIER_RATE_WINDOW_MS, now);
  if (idRecent.length > 0) {
    const lastSentAt = idRecent[idRecent.length - 1];
    const elapsed = now - lastSentAt;
    if (elapsed < RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
      return {
        ok: false,
        status: 429,
        code: 'RATE_LIMITED',
        error: `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
        retryAfterSeconds,
      };
    }
  }
  if (idRecent.length >= MAX_SENDS_PER_IDENTIFIER) {
    const oldest = idRecent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + IDENTIFIER_RATE_WINDOW_MS - now) / 1000));
    return {
      ok: false,
      status: 429,
      code: 'RATE_LIMITED',
      error: `You have reached the maximum OTP requests for this email. Please try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`,
      retryAfterSeconds,
    };
  }

  // Look up existing user if present (unified Sign In supports both returning and first-time students)
  const userLookup = params.hooks?.lookupUser ?? findRegisteredSupabaseUserByEmail;
  const existingUser = await userLookup(normalizedEmail);

  // Generate CSPRNG 6-digit OTP and hash immediately with per-challenge salt + scrypt
  const otpCode = crypto.randomInt(100000, 1000000).toString();
  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = hashOtpCode(otpCode, salt, storeKey);

  // Deliver via Brevo before persisting active challenge
  const delivery = params.hooks?.deliverOtp
    ? await params.hooks.deliverOtp(normalizedEmail, otpCode)
    : await deliverEmailOtpViaBrevo(normalizedEmail, otpCode);

  if (!delivery.ok) {
    return {
      ok: false,
      status: 502,
      code: delivery.code ?? 'DELIVERY_FAILED',
      error: delivery.error,
      deliveryId: delivery.deliveryId,
      helpUrl: delivery.helpUrl,
    };
  }

  // Store ONLY salted scrypt hash (never plaintext OTP)
  otpChallengeStore.set(storeKey, {
    normalizedKey: storeKey,
    email: existingUser?.email ?? normalizedEmail,
    existingUserId: existingUser?.id,
    salt,
    hashHex,
    createdAt: now,
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
  });

  idRecent.push(now);
  identifierSendTimestamps.set(emailRateKey, idRecent);
  ipRecent.push(now);
  ipSendTimestamps.set(ipKey, ipRecent);

  return {
    ok: true,
    maskedDestination: maskEmailAddress(normalizedEmail),
    provider: 'Brevo',
    deliveryId: delivery.deliveryId ?? createDeliveryCorrelationId(),
    expiresInSeconds: Math.round(OTP_TTL_MS / 1000),
    resendCooldownSeconds: Math.round(RESEND_COOLDOWN_MS / 1000),
  };
}

export async function verifyEmailOtpChallenge(params: {
  email: string;
  code: string;
  now?: number;
  hooks?: EmailOtpDispatchHooks;
}): Promise<VerifyEmailOtpSuccessResult | OtpErrorResult> {
  const now = params.now ?? Date.now();

  const normalizedEmail = normalizeEmailIdentifier(params.email);
  if (!normalizedEmail) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      error: 'Please enter a valid email address.',
    };
  }

  const trimmedCode = params.code.trim();
  if (!/^\d{6}$/.test(trimmedCode)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_INPUT',
      error: 'Please enter a valid 6-digit numeric OTP code.',
    };
  }

  const storeKey = buildStoreKey(normalizedEmail);
  const emailRateKey = `email:${normalizedEmail}`;
  purgeExpiredChallenges(now, storeKey);

  const lockedUntil = identifierLockoutUntil.get(emailRateKey);
  if (lockedUntil && lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((lockedUntil - now) / 1000);
    return {
      ok: false,
      status: 429,
      code: 'OTP_LOCKED',
      error: `Too many incorrect OTP attempts. Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
      attemptsRemaining: 0,
      retryAfterSeconds,
    };
  }

  const record = otpChallengeStore.get(storeKey);
  if (!record) {
    return {
      ok: false,
      status: 400,
      code: 'OTP_NOT_FOUND',
      error: 'No active verification code found or it has expired. Please request a new OTP.',
    };
  }

  if (now >= record.expiresAt) {
    otpChallengeStore.delete(storeKey);
    return {
      ok: false,
      status: 400,
      code: 'OTP_EXPIRED',
      error: 'This OTP has expired after 5 minutes. Please request a new 6-digit code.',
    };
  }

  const isMatch = verifyOtpHash(trimmedCode, record);
  if (!isMatch) {
    record.attempts += 1;
    const remaining = MAX_VERIFY_ATTEMPTS - record.attempts;
    if (remaining <= 0) {
      otpChallengeStore.delete(storeKey);
      identifierLockoutUntil.set(emailRateKey, now + LOCKOUT_MS);
      return {
        ok: false,
        status: 429,
        code: 'OTP_LOCKED',
        error:
          'Too many incorrect OTP attempts. This code has been invalidated for security. Please wait before requesting a new code.',
        attemptsRemaining: 0,
        retryAfterSeconds: Math.round(LOCKOUT_MS / 1000),
      };
    }

    return {
      ok: false,
      status: 401,
      code: 'OTP_INVALID',
      error: `Invalid OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before lockout.`,
      attemptsRemaining: remaining,
    };
  }

  // OTP verified! Consume immediately (single-use) before establishing session
  otpChallengeStore.delete(storeKey);
  identifierLockoutUntil.delete(emailRateKey);

  const hasCustomHooks = Boolean(
    params.hooks?.lookupUser || params.hooks?.createUser || params.hooks?.mintSession
  );

  // If SUPABASE_SERVICE_ROLE_KEY is missing or set to a publishable/anon key (no Admin Auth privileges),
  // issue a cryptographically signed HMAC-SHA256 verified OTP session so verified users log in seamlessly.
  if (!hasCustomHooks && !hasValidSupabaseAdminKey()) {
    return issueSignedOtpSessionForEmail(normalizedEmail, now);
  }

  let verifiedUser: MatchedSupabaseUser | null = record.existingUserId
    ? { id: record.existingUserId, email: record.email }
    : null;
  let isNewUser = false;

  if (!verifiedUser) {
    const userLookup = params.hooks?.lookupUser ?? findRegisteredSupabaseUserByEmail;
    verifiedUser = await userLookup(normalizedEmail);
  }

  if (!verifiedUser) {
    const creator = params.hooks?.createUser ?? createConfirmedSupabaseUser;
    const created = await creator(record.email);
    if (created.ok) {
      verifiedUser = created.user;
      isNewUser = true;
    } else if (/already\s*(been\s*)?registered|already\s*exists/i.test(created.error)) {
      // User already exists in Supabase Auth (e.g., race condition or >2,000 users): proceed to mint session via magiclink
      verifiedUser = { id: '', email: record.email };
      isNewUser = false;
    } else if (!hasCustomHooks && /bearer token|not allowed|invalid api key|unauthorized/i.test(created.error)) {
      return issueSignedOtpSessionForEmail(normalizedEmail, now);
    } else {
      return {
        ok: false,
        status: 500,
        code: 'SESSION_ERROR',
        error: created.error,
      };
    }
  }

  const sessionMinter = params.hooks?.mintSession ?? mintSupabaseSessionForVerifiedUser;
  const minted = await sessionMinter(verifiedUser);

  if (!minted.ok) {
    if (!hasCustomHooks && /bearer token|not allowed|invalid api key|unauthorized/i.test(minted.error)) {
      return issueSignedOtpSessionForEmail(normalizedEmail, now);
    }
    return {
      ok: false,
      status: 500,
      code: 'SESSION_ERROR',
      error: minted.error,
    };
  }

  return {
    ok: true,
    authMode: 'supabase',
    isNewUser,
    user: {
      id: minted.userId || verifiedUser.id,
      email: verifiedUser.email,
    },
    session: {
      access_token: minted.access_token,
      refresh_token: minted.refresh_token,
    },
  };
}

/** Test-only helper to inspect stored challenge hash without ever exposing plaintext OTPs. */
export function _inspectHashedChallengeForVerification(
  email: string
): { exists: boolean; hasSalt: boolean; hasHash: boolean; attempts: number; expiresAt: number } {
  const normalized = normalizeEmailIdentifier(email);
  if (!normalized) return { exists: false, hasSalt: false, hasHash: false, attempts: 0, expiresAt: 0 };
  const rec = otpChallengeStore.get(buildStoreKey(normalized));
  if (!rec) return { exists: false, hasSalt: false, hasHash: false, attempts: 0, expiresAt: 0 };
  return {
    exists: true,
    hasSalt: rec.salt.length === 32,
    hasHash: rec.hashHex.length === 64,
    attempts: rec.attempts,
    expiresAt: rec.expiresAt,
  };
}

export function _resetOtpMemoryStoreForTests(): void {
  otpChallengeStore.clear();
  identifierSendTimestamps.clear();
  ipSendTimestamps.clear();
  identifierLockoutUntil.clear();
  cachedBrevoVerification = null;
}
