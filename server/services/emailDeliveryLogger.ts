import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type EmailDeliveryOutcome = 'sent' | 'failed';

export type EmailErrorCategory =
  | 'CONFIG_MISSING'
  | 'INVALID_API_KEY'
  | 'BREVO_IP_BLOCKED'
  | 'SENDER_UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'UPSTREAM_5XX'
  | 'NETWORK_TIMEOUT'
  | 'DELIVERY_FAILED';

export interface EmailDeliveryLogEntry {
  timestamp: string;
  deliveryId: string;
  provider: 'Brevo';
  outcome: EmailDeliveryOutcome;
  maskedRecipient: string;
  senderDomain: string;
  httpStatus?: number;
  brevoMessageId?: string;
  brevoErrorCode?: string;
  errorCategory?: EmailErrorCategory;
  errorMessage?: string;
  attemptCount: number;
  durationMs: number;
}

const MAX_IN_MEMORY_EVENTS = 50;
const MAX_LOG_FILE_BYTES = 256 * 1024; // 256 KB cap before rotation
const LOG_DIR = path.resolve(process.cwd(), 'server', 'data');
const LOG_FILE = path.join(LOG_DIR, 'email-delivery-errors.log');

const recentDeliveryEvents: EmailDeliveryLogEntry[] = [];

export function createDeliveryCorrelationId(): string {
  return `otp_del_${crypto.randomBytes(6).toString('hex')}`;
}

/**
 * Redacts API keys, auth tokens, and potential 6-digit OTPs before any log output.
 */
export function sanitizeLogText(input: string): string {
  return input
    .replace(/xkeysib-[a-zA-Z0-9_-]+/gi, '[REDACTED_BREVO_API_KEY]')
    .replace(/xsmtpsib-[a-zA-Z0-9_-]+/gi, '[REDACTED_BREVO_SMTP_KEY]')
    .replace(/Bearer\s+[a-zA-Z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b\d{6}\b/g, '[REDACTED_OTP]')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 400);
}

export function extractSafeDomain(email: string): string {
  const atIndex = email.lastIndexOf('@');
  if (atIndex === -1 || atIndex === email.length - 1) return 'invalid-domain';
  return email.slice(atIndex + 1).toLowerCase();
}

function appendFailureToDiskLog(entry: EmailDeliveryLogEntry): void {
  try {
    if (!fs.existsSync(LOG_DIR)) {
      fs.mkdirSync(LOG_DIR, { recursive: true, mode: 0o700 });
    }
    if (fs.existsSync(LOG_FILE)) {
      const stats = fs.statSync(LOG_FILE);
      if (stats.size >= MAX_LOG_FILE_BYTES) {
        const rotated = `${LOG_FILE}.prev`;
        fs.renameSync(LOG_FILE, rotated);
      }
    }
    fs.appendFileSync(LOG_FILE, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Disk logging must never crash auth flows on read-only filesystems
  }
}

export function recordEmailDeliveryEvent(
  event: Omit<EmailDeliveryLogEntry, 'timestamp' | 'provider'>
): EmailDeliveryLogEntry {
  const sanitized: EmailDeliveryLogEntry = {
    timestamp: new Date().toISOString(),
    provider: 'Brevo',
    ...event,
    errorMessage: event.errorMessage ? sanitizeLogText(event.errorMessage) : undefined,
  };

  recentDeliveryEvents.unshift(sanitized);
  if (recentDeliveryEvents.length > MAX_IN_MEMORY_EVENTS) {
    recentDeliveryEvents.length = MAX_IN_MEMORY_EVENTS;
  }

  if (sanitized.outcome === 'failed') {
    console.error('[EmailOTP][Brevo][DeliveryFailed]', JSON.stringify(sanitized));
    appendFailureToDiskLog(sanitized);
  } else {
    console.info(
      '[EmailOTP][Brevo][DeliverySent]',
      JSON.stringify({
        timestamp: sanitized.timestamp,
        deliveryId: sanitized.deliveryId,
        maskedRecipient: sanitized.maskedRecipient,
        senderDomain: sanitized.senderDomain,
        httpStatus: sanitized.httpStatus,
        brevoMessageId: sanitized.brevoMessageId,
        attemptCount: sanitized.attemptCount,
        durationMs: sanitized.durationMs,
      })
    );
  }

  return sanitized;
}

export function getRecentDeliveryMetrics(): {
  totalRecorded: number;
  recentSent: number;
  recentFailed: number;
  lastFailureAt: string | null;
  lastFailureCategory: EmailErrorCategory | null;
} {
  let recentSent = 0;
  let recentFailed = 0;
  let lastFailure: EmailDeliveryLogEntry | undefined;

  for (const ev of recentDeliveryEvents) {
    if (ev.outcome === 'sent') recentSent += 1;
    else {
      recentFailed += 1;
      if (!lastFailure) lastFailure = ev;
    }
  }

  return {
    totalRecorded: recentDeliveryEvents.length,
    recentSent,
    recentFailed,
    lastFailureAt: lastFailure?.timestamp ?? null,
    lastFailureCategory: lastFailure?.errorCategory ?? null,
  };
}

export function _getRecentDeliveryEventsForTests(): EmailDeliveryLogEntry[] {
  return [...recentDeliveryEvents];
}

export function _clearDeliveryEventsForTests(): void {
  recentDeliveryEvents.length = 0;
}
