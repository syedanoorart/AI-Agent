import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  GraduationCap,
  Loader2,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wrench,
} from 'lucide-react';
import { ASSETS } from '../data/demoData';
import { ACADEMIC_CATEGORY_LIST } from '../data/academicDisciplines';
import { SkillPilotLogoMark } from '../components/AgentMascotArt';
import { OtpCodeInput } from '../components/OtpCodeInput';
import {
  ActiveSupabaseUser,
  OtpProviderStatus,
  consumeSupabaseAuthCallbackFromUrl,
  fetchOtpProviderStatus,
  getSupabaseIntegrationStatus,
  initializeSupabaseBrowserClient,
  requestEmailOtp,
  signInWithSupabaseGoogle,
  verifyEmailOtp,
} from '../services/supabaseClient';

interface AuthLandingPageProps {
  onAuthenticated: (user: ActiveSupabaseUser, isNewRegistration: boolean) => void;
  onEnterDemoMode: (launchOnboarding?: boolean) => void;
}

type OtpStep = 'email' | 'verify';

export function AuthLandingPage({
  onAuthenticated,
  onEnterDemoMode,
}: AuthLandingPageProps) {
  const [supabaseReady, setSupabaseReady] = useState(
    () => getSupabaseIntegrationStatus().configured
  );
  const [otpStatus, setOtpStatus] = useState<OtpProviderStatus | null>(null);

  // Unified Sign-In Email OTP state
  const [otpStep, setOtpStep] = useState<OtpStep>('email');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [maskedDestination, setMaskedDestination] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [missingProviderVars, setMissingProviderVars] = useState<string[] | null>(null);
  const [errorHelpUrl, setErrorHelpUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void initializeSupabaseBrowserClient().then(async (client) => {
      if (!mounted) return;
      setSupabaseReady(Boolean(client));
      if (client) {
        const callbackResult = await consumeSupabaseAuthCallbackFromUrl();
        if (mounted && callbackResult.error) {
          setErrorMsg(callbackResult.error);
        }
      }
    });
    void fetchOtpProviderStatus().then((status) => {
      if (mounted && status) {
        setOtpStatus(status);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const handleSendOtp = async (e?: React.FormEvent, isResend = false) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setMissingProviderVars(null);
    setErrorHelpUrl(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (isResend) {
      setResendingOtp(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await requestEmailOtp(trimmedEmail);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Unable to send OTP verification code.');
        if (res.missingEnvVars?.length) {
          setMissingProviderVars(res.missingEnvVars);
        }
        if (res.helpUrl) {
          setErrorHelpUrl(res.helpUrl);
        }
        if (res.retryAfterSeconds && res.retryAfterSeconds > 0 && res.retryAfterSeconds <= 120) {
          setResendSeconds(res.retryAfterSeconds);
        }
        return;
      }

      setMaskedDestination(res.maskedDestination ?? trimmedEmail);
      setOtpCode('');
      setOtpStep('verify');
      setResendSeconds(res.resendCooldownSeconds ?? 30);
      setSuccessMsg(
        `A 6-digit verification code has been emailed to ${res.maskedDestination ?? trimmedEmail}. It expires in 5 minutes.`
      );
    } finally {
      setLoading(false);
      setResendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setErrorHelpUrl(null);

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('Please enter all 6 digits of your verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyEmailOtp(email.trim(), otpCode.trim());
      if (res.error || !res.user) {
        setErrorMsg(res.error ?? 'Invalid or expired OTP code. Please try again.');
        if (res.code === 'OTP_EXPIRED' || res.code === 'OTP_LOCKED') {
          setOtpCode('');
        }
        return;
      }

      setSuccessMsg(
        res.isNewUser
          ? 'Email verified! Launching your SkillPilot onboarding…'
          : 'Email verified! Logging you into your SkillPilot dashboard…'
      );
      onAuthenticated(res.user, res.isNewUser);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setErrorHelpUrl(null);
    setGoogleLoading(true);
    try {
      const res = await signInWithSupabaseGoogle();
      if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1A2E] text-[#F1F5F9] flex flex-col relative overflow-x-hidden">
      {/* Subtle Cockpit Grid + Atmospheric Radial Glows */}
      <div className="fixed inset-0 pointer-events-none sp-hero-grid opacity-80" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 left-1/4 w-[28rem] h-[28rem] rounded-full bg-[#14B8A6]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 right-1/5 w-[30rem] h-[30rem] rounded-full bg-[#22D3EE]/10 blur-3xl"
      />

      {/* Sticky Top Header */}
      <header className="relative z-20 border-b border-[#1E3A5F] bg-[#0B1A2E]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-[72px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SkillPilotLogoMark className="w-9 h-9 shrink-0" />
            <div className="leading-tight">
              <span className="font-display font-bold text-lg tracking-tight text-[#F1F5F9] block">
                SkillPilot <span className="text-[#22D3EE]">AI</span>
              </span>
              <span className="text-[11px] text-[#94A3B8] hidden sm:block">
                Universal Academic &amp; Career Intelligence
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEnterDemoMode(true)}
              className="hidden sm:inline-flex sp-btn-secondary px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5B942]" />
              <span>Try 6-Step Onboarding</span>
            </button>
            <button
              type="button"
              onClick={() => onEnterDemoMode(false)}
              className="sp-btn-secondary px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <span>Instant Demo Mode</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#22D3EE]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Auth-First Cockpit Split */}
      <main className="relative z-10 flex-1 flex items-center">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left 7 Cols: Brand Identity, 3-Line Tagline & Universal Discipline Proof */}
            <div className="lg:col-span-7 space-y-6">
              <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#14B8A6] tracking-wide">
                <GraduationCap className="w-4 h-4 text-[#22D3EE]" />
                <span>Welcome to SkillPilot AI · Built for Students Across Every Discipline</span>
              </p>

              {/* Three Visually Distinct Tagline Lines (3rd line Warm Amber #F5B942) */}
              <h1 className="font-display font-extrabold tracking-tight text-[clamp(2.25rem,4.4vw,3.85rem)] leading-[1.08] space-y-1">
                <span className="block text-[#F1F5F9]">Discover Your Potential.</span>
                <span className="block bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] bg-clip-text text-transparent">
                  Build Your Skills.
                </span>
                <span className="block text-[#F5B942]">Prove Your Abilities.</span>
              </h1>

              <p className="text-base text-[#94A3B8] leading-[1.65] max-w-2xl">
                Whether you study Engineering, Commerce &amp; Accounting, Business Management,
                Computer Applications, Science, Arts &amp; Humanities, Law, Design, Media,
                Architecture, Education, Agriculture, or Vocational Trades—SkillPilot AI maps your
                skills, prescribes practical challenges, and builds employer-ready proof.
              </p>

              {/* Three-Pillar Flight Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-[12px] bg-[#132741]/90 border border-[#1E3A5F]">
                  <Compass className="w-4 h-4 text-[#14B8A6] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#F1F5F9]">Discover Potential</p>
                    <p className="text-[11px] text-[#94A3B8]">6-step academic profile</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-[12px] bg-[#132741]/90 border border-[#1E3A5F]">
                  <Wrench className="w-4 h-4 text-[#22D3EE] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#F1F5F9]">Build Skills</p>
                    <p className="text-[11px] text-[#94A3B8]">AI challenges &amp; roadmaps</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-[12px] bg-[#132741]/90 border border-[#F5B942]/35">
                  <Trophy className="w-4 h-4 text-[#F5B942] shrink-0" />
                  <div>
                    <p className="font-semibold text-[#F5B942]">Prove Abilities</p>
                    <p className="text-[11px] text-[#94A3B8]">Verified evidence portfolio</p>
                  </div>
                </div>
              </div>

              {/* Flight-Path Visual Banner with Supported Discipline Count */}
              <div className="relative rounded-[16px] overflow-hidden border border-[#1E3A5F] bg-[#132741] shadow-xl">
                <img
                  src={ASSETS.heroWorkspace}
                  alt="SkillPilot AI cockpit trajectory visual"
                  className="w-full h-44 sm:h-52 object-cover opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A2E] via-[#0B1A2E]/65 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#22D3EE]">
                      17 Universal Academic Categories · 4-Tier Verified Skill Intelligence
                    </p>
                    <span className="font-mono text-[11px] font-bold text-[#F5B942]">
                      Email OTP Verified
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] text-[#CBD5E1]">
                    {ACADEMIC_CATEGORY_LIST.slice(0, 8).map((cat) => (
                      <span
                        key={cat.id}
                        className="px-2 py-0.5 rounded-md bg-[#0B1A2E]/85 border border-[#1E3A5F]"
                      >
                        {cat.shortName}
                      </span>
                    ))}
                    <span className="px-2 py-0.5 rounded-md bg-[#14B8A6]/15 border border-[#14B8A6]/40 text-[#22D3EE] font-medium">
                      +9 more &amp; Custom
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Unified Email OTP Sign-In Card */}
            <div className="lg:col-span-5">
              <div className="sp-card p-6 sm:p-8 shadow-2xl border-[#1E3A5F] bg-[#132741]/95">
                <div className="flex items-center justify-between gap-3 pb-5 border-b border-[#1E3A5F]">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#14B8A6] mb-1">
                      <LogIn className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>Sign In</span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                      {otpStep === 'verify' ? 'Verify OTP & Log In' : 'Sign In with Email OTP'}
                    </h2>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      {otpStep === 'verify'
                        ? 'Enter the 6-digit verification code sent to your email to log in to SkillPilot AI.'
                        : 'Enter your email address to receive a 6-digit verification code and log in.'}
                    </p>
                  </div>
                  <SkillPilotLogoMark className="w-8 h-8 shrink-0" />
                </div>

                <div className="mt-5 space-y-4">
                  {otpStep === 'email' ? (
                    <form onSubmit={(e) => void handleSendOtp(e, false)} className="space-y-4">
                      <div>
                        <label
                          htmlFor="auth-otp-email"
                          className="block text-xs font-semibold text-[#CBD5E1] mb-1.5"
                        >
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-otp-email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="student@university.edu"
                            className="sp-input w-full pl-10 pr-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                          Open to all students — enter any valid email address to receive your 6-digit OTP and sign in.
                        </p>
                      </div>

                      {/* Honest Provider Configuration Guidance if Brevo Secrets Are Missing */}
                      {otpStatus && !otpStatus.email.configured && (
                        <div className="p-3 rounded-[10px] bg-[#0B1A2E]/90 border border-[#F5B942]/40 text-xs text-[#CBD5E1] space-y-1.5">
                          <p className="font-semibold text-[#F5B942] flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Brevo Email OTP Configuration Required</span>
                          </p>
                          <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                            {otpStatus.email.notes}
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {otpStatus.email.requiredEnvVars.map((envVar) => (
                              <span
                                key={envVar}
                                className="px-2 py-0.5 rounded bg-[#132741] border border-[#1E3A5F] font-mono text-[10px] text-[#22D3EE]"
                              >
                                {envVar}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {errorMsg && (
                        <div
                          role="alert"
                          className="p-3 rounded-[10px] bg-red-950/65 border border-red-400/40 flex items-start gap-2.5 text-xs text-red-200"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                          <div className="space-y-2 flex-1">
                            <p className="leading-relaxed">{errorMsg}</p>
                            {errorHelpUrl && (
                              <a
                                href={errorHelpUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 font-semibold text-[#22D3EE] hover:text-[#14B8A6] underline underline-offset-2"
                              >
                                <span>
                                  {errorHelpUrl.includes('/senders')
                                    ? 'Open Brevo Senders & IP Settings'
                                    : 'Open Brevo Security Settings'}
                                </span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {missingProviderVars && missingProviderVars.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {missingProviderVars.map((v) => (
                                  <span
                                    key={v}
                                    className="px-1.5 py-0.5 rounded bg-red-950 border border-red-400/40 font-mono text-[10px] text-red-200"
                                  >
                                    {v}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {successMsg && (
                        <div
                          role="status"
                          className="p-3 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/45 flex items-start gap-2.5 text-xs text-[#F1F5F9]"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#F5B942] mt-0.5" />
                          <span>{successMsg}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading}
                        className="sp-btn-primary w-full py-3 px-4 text-sm disabled:opacity-50 cursor-pointer"
                      >
                        {loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-4 h-4" />
                        )}
                        <span>{loading ? 'Sending OTP…' : 'Send OTP'}</span>
                      </button>
                    </form>
                  ) : (
                    /* STEP 2: 6-DIGIT EMAIL OTP VERIFICATION SCREEN */
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                      <div className="p-3.5 rounded-[12px] bg-[#0B1A2E]/90 border border-[#1E3A5F] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] text-[#94A3B8]">6-digit OTP sent via email to</p>
                          <p className="text-xs sm:text-sm font-semibold text-[#22D3EE] truncate">
                            {maskedDestination}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpStep('email');
                            setOtpCode('');
                            setErrorMsg(null);
                            setSuccessMsg(null);
                            setErrorHelpUrl(null);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#94A3B8] hover:text-[#F1F5F9] shrink-0 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Change</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-semibold text-[#CBD5E1]">
                            Enter 6-Digit Verification Code
                          </label>
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
                            <Clock className="w-3 h-3 text-[#F5B942]" />
                            <span>Valid for 5 min</span>
                          </span>
                        </div>
                        <OtpCodeInput
                          value={otpCode}
                          onChange={(next) => {
                            setOtpCode(next);
                            if (errorMsg) setErrorMsg(null);
                          }}
                          disabled={loading}
                          hasError={Boolean(errorMsg)}
                        />
                      </div>

                      {errorMsg && (
                        <div
                          role="alert"
                          className="p-3 rounded-[10px] bg-red-950/65 border border-red-400/40 flex items-start gap-2.5 text-xs text-red-200"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                          <div className="space-y-2 flex-1">
                            <p className="leading-relaxed">{errorMsg}</p>
                            {errorHelpUrl && (
                              <a
                                href={errorHelpUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 font-semibold text-[#22D3EE] hover:text-[#14B8A6] underline underline-offset-2"
                              >
                                <span>Open Brevo Security Settings</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      {successMsg && (
                        <div
                          role="status"
                          className="p-3 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/45 flex items-start gap-2.5 text-xs text-[#F1F5F9]"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#F5B942] mt-0.5" />
                          <span>{successMsg}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading || otpCode.length !== 6}
                        className="sp-btn-primary w-full py-3 px-4 text-sm disabled:opacity-50 cursor-pointer"
                      >
                        {loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <LogIn className="w-4 h-4" />
                        )}
                        <span>{loading ? 'Logging in…' : 'Verify OTP & Log In'}</span>
                      </button>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span className="text-[#94A3B8]">Didn&apos;t receive the email?</span>
                        <button
                          type="button"
                          disabled={resendSeconds > 0 || resendingOtp || loading}
                          onClick={() => void handleSendOtp(undefined, true)}
                          className="inline-flex items-center gap-1.5 font-semibold text-[#22D3EE] hover:text-[#14B8A6] disabled:text-[#94A3B8] disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${resendingOtp ? 'animate-spin' : ''}`}
                          />
                          <span>
                            {resendingOtp
                              ? 'Resending…'
                              : resendSeconds > 0
                                ? `Resend OTP in ${resendSeconds}s`
                                : 'Resend OTP'}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Google Authentication (when Supabase browser auth is configured) */}
                {supabaseReady && otpStep === 'email' && (
                  <div className="mt-4 space-y-4">
                    <div className="relative flex items-center justify-center">
                      <div className="w-full border-t border-[#1E3A5F]" />
                      <span className="bg-[#132741] px-3 text-[11px] font-medium text-[#94A3B8] whitespace-nowrap">
                        or continue with
                      </span>
                      <div className="w-full border-t border-[#1E3A5F]" />
                    </div>

                    <button
                      type="button"
                      disabled={googleLoading}
                      onClick={() => void handleGoogleSignIn()}
                      className="sp-btn-secondary w-full py-2.5 px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {googleLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Mail className="w-4 h-4 text-[#22D3EE]" />
                      )}
                      <span>Continue with Google</span>
                    </button>
                  </div>
                )}

                {!supabaseReady && (
                  <p className="mt-4 text-[11px] text-[#94A3B8] leading-relaxed bg-[#0B1A2E]/85 border border-[#1E3A5F] rounded-[10px] p-3">
                    Supabase authentication activates automatically when{' '}
                    <span className="font-mono text-[#22D3EE]">SUPABASE_URL</span> and{' '}
                    <span className="font-mono text-[#22D3EE]">SUPABASE_ANON_KEY</span> are set.
                    Use Instant Demo Mode below to explore all features immediately.
                  </p>
                )}

                {/* Instant Demo Mode & Guided Onboarding Launcher */}
                <div className="mt-6 pt-5 border-t border-[#1E3A5F] space-y-2.5">
                  <p className="text-xs font-semibold text-[#CBD5E1]">
                    Want to explore right away?
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onEnterDemoMode(true)}
                      className="sp-btn-secondary py-2.5 px-3 text-xs font-semibold cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#F5B942]" />
                      <span>6-Step Onboarding</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEnterDemoMode(false)}
                      className="sp-btn-secondary py-2.5 px-3 text-xs font-semibold cursor-pointer"
                    >
                      <span>Enter Demo Cockpit</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#22D3EE]" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
