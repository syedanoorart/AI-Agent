import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  buildOtpSessionClearCookieHeader,
  buildOtpSessionSetCookieHeader,
  extractOtpSessionTokenFromRequest,
  getOtpProviderReadiness,
  isSecureRequestContext,
  requestEmailOtpChallenge,
  verifyBrevoConfiguration,
  verifyEmailOtpChallenge,
  verifyOtpSessionToken,
} from '../services/otpAuthService.ts';
import {
  classifySupabaseServiceKeyType,
  getSupabaseAdminClient,
} from '../services/supabaseStore.ts';

const router = Router();

const SendEmailOtpBodySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
});

const VerifyEmailOtpBodySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(254),
  code: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code.'),
});

function resolveClientIp(req: Request): string {
  const forwarded = req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim().slice(0, 64);
    if (first) return first;
  }
  return (req.socket.remoteAddress || req.ip || 'unknown').slice(0, 64);
}

// 1. Public Brevo Email OTP readiness status (optional ?verify=true runs live Brevo + Supabase Admin check; never exposes secrets)
router.get('/status', async (req: Request, res: Response) => {
  const readiness = getOtpProviderReadiness();
  if (req.query.verify === 'true') {
    const liveVerification = await verifyBrevoConfiguration(true);
    const adminKeyType = classifySupabaseServiceKeyType();
    let supabaseAdminCheck: { ok: boolean; error?: string } = {
      ok: false,
      error: 'Supabase admin client not configured.',
    };
    const admin = getSupabaseAdminClient();
    if (admin) {
      try {
        const { error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
        supabaseAdminCheck = error ? { ok: false, error: error.message } : { ok: true };
      } catch (err) {
        supabaseAdminCheck = {
          ok: false,
          error: err instanceof Error ? err.message : 'Admin auth check failed.',
        };
      }
    }

    res.json({
      ...readiness,
      supabaseAdminKeyType: adminKeyType,
      supabaseAdminCheck,
      email: {
        ...readiness.email,
        liveVerification,
      },
    });
    return;
  }
  res.json(readiness);
});

// 2. Request a secure 6-digit Sign-In Email OTP via Brevo
router.post('/send', async (req: Request, res: Response) => {
  const parsed = SendEmailOtpBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter a valid email address.',
      code: 'INVALID_INPUT',
    });
    return;
  }

  try {
    const result = await requestEmailOtpChallenge({
      email: parsed.data.email,
      clientIp: resolveClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({
        error: result.error,
        code: result.code,
        deliveryId: result.deliveryId,
        retryAfterSeconds: result.retryAfterSeconds,
        missingEnvVars: result.missingEnvVars,
        helpUrl: result.helpUrl,
      });
      return;
    }

    res.json({
      sent: true,
      maskedDestination: result.maskedDestination,
      provider: result.provider,
      deliveryId: result.deliveryId,
      expiresInSeconds: result.expiresInSeconds,
      resendCooldownSeconds: result.resendCooldownSeconds,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to send OTP right now.',
      code: 'DELIVERY_FAILED',
    });
  }
});

// 3. Verify 6-digit Email OTP on the backend and establish a persistent authenticated session
router.post('/verify', async (req: Request, res: Response) => {
  const parsed = VerifyEmailOtpBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter a valid 6-digit verification code.',
      code: 'INVALID_INPUT',
    });
    return;
  }

  try {
    const result = await verifyEmailOtpChallenge({
      email: parsed.data.email,
      code: parsed.data.code,
    });

    if (!result.ok) {
      res.status(result.status).json({
        error: result.error,
        code: result.code,
        attemptsRemaining: result.attemptsRemaining,
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return;
    }

    if (result.authMode === 'otp_session' && result.otpSessionToken) {
      const secure = isSecureRequestContext(req);
      res.setHeader('Set-Cookie', buildOtpSessionSetCookieHeader(result.otpSessionToken, secure));
    }

    res.json({
      verified: true,
      authMode: result.authMode,
      isNewUser: result.isNewUser,
      user: result.user,
      session: result.session,
      otpSessionToken: result.otpSessionToken,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to verify OTP right now.',
      code: 'SESSION_ERROR',
    });
  }
});

// 4. Verify a signed HMAC-SHA256 OTP session (from HttpOnly cookie or Bearer header) on visit/reload
router.get('/session', (req: Request, res: Response) => {
  const extracted = extractOtpSessionTokenFromRequest(req);
  if (!extracted) {
    res.status(401).json({ authenticated: false });
    return;
  }
  const verified = verifyOtpSessionToken(extracted.token);
  if (!verified) {
    const secure = isSecureRequestContext(req);
    res.setHeader('Set-Cookie', buildOtpSessionClearCookieHeader(secure));
    res.status(401).json({ authenticated: false });
    return;
  }
  res.json({
    authenticated: true,
    user: verified,
  });
});

// 5. Sign out & clear persistent HttpOnly OTP session cookie
router.post('/logout', (req: Request, res: Response) => {
  const secure = isSecureRequestContext(req);
  res.setHeader('Set-Cookie', buildOtpSessionClearCookieHeader(secure));
  res.json({ signedOut: true });
});

export default router;
