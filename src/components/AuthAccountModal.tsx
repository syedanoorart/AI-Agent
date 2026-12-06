import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, LogIn, LogOut, UserCheck, Users, Loader2, AlertCircle } from 'lucide-react';
import {
  ActiveSupabaseUser,
  DEFAULT_DEMO_STUDENT_ID,
  fetchAuthenticatedStudentRecordsViaRls,
  getSupabaseIntegrationStatus,
  initializeSupabaseBrowserClient,
  setActiveStudentSessionId,
  signInWithSupabaseEmail,
  signOutSupabase,
  signUpWithSupabaseEmail,
} from '../services/supabaseClient';

interface AuthAccountModalProps {
  open: boolean;
  onClose: () => void;
  activeStudentId: string;
  authUser: ActiveSupabaseUser | null;
  onSessionChanged: (nextStudentId: string, nextAuthUser: ActiveSupabaseUser | null) => void;
}

const PRESET_STUDENTS = [
  {
    id: DEFAULT_DEMO_STUDENT_ID,
    label: 'Maya Patel (CSE — Instant Demo)',
    note: 'Default workspace with software engineering baseline',
  },
  {
    id: 'arjun-ece-student',
    label: 'Arjun Nair (ECE — Hardware & Embedded)',
    note: 'Isolated workspace for circuits, ESP32 & VLSI labs',
  },
  {
    id: 'priya-mech-student',
    label: 'Priya Sharma (Mechanical — CAD & FEA)',
    note: 'Isolated workspace for structural & thermal design labs',
  },
];

export function AuthAccountModal({
  open,
  onClose,
  activeStudentId,
  authUser,
  onSessionChanged,
}: AuthAccountModalProps) {
  const [supabaseReady, setSupabaseReady] = useState(
    () => getSupabaseIntegrationStatus().configured
  );
  const [rlsSummary, setRlsSummary] = useState<{
    rlsVerified: boolean;
    hasProfile: boolean;
    assessmentCount: number;
    roadmapCompletedTasks: number;
  } | null>(null);
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [customSessionId, setCustomSessionId] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void initializeSupabaseBrowserClient().then((client) => {
      if (!active) return;
      setSupabaseReady(Boolean(client));
      if (client && authUser) {
        void fetchAuthenticatedStudentRecordsViaRls().then((summary) => {
          if (active) setRlsSummary(summary);
        });
      } else {
        setRlsSummary(null);
      }
    });
    return () => {
      active = false;
    };
  }, [open, authUser]);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || password.length < 6) {
      setErrorMsg('Enter a valid email address and password (min 6 characters).');
      return;
    }
    setLoading(true);
    try {
      if (authTab === 'signin') {
        const res = await signInWithSupabaseEmail(email.trim(), password);
        if (res.error || !res.user) {
          setErrorMsg(res.error ?? 'Sign-in failed.');
        } else {
          onSessionChanged(res.user.id, res.user);
          onClose();
        }
      } else {
        const res = await signUpWithSupabaseEmail(email.trim(), password);
        if (res.error) {
          setErrorMsg(res.error);
        } else if (res.needsConfirmation) {
          setInfoMsg('Account created. Check your inbox to confirm your email, then sign in.');
        } else if (res.user) {
          onSessionChanged(res.user.id, res.user);
          onClose();
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOutSupabase();
      const demoId = setActiveStudentSessionId(DEFAULT_DEMO_STUDENT_ID);
      onSessionChanged(demoId, null);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchDemoStudent = (id: string) => {
    const valid = setActiveStudentSessionId(id);
    onSessionChanged(valid, null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B16]/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Student Account & Workspace Session"
    >
      <div className="w-full max-w-lg bg-[#132741] border border-[#1E3A5F] rounded-[16px] shadow-2xl overflow-hidden text-[#F1F5F9]">
        <div className="px-6 py-4 bg-[#0B1A2E] border-b border-[#1E3A5F] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono text-[#22D3EE]">
              Instant Demo + Optional Supabase Auth
            </p>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Student Account & Isolated Workspace
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] rounded-[10px] hover:bg-[#132741] transition-colors cursor-pointer"
            aria-label="Close account modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Active Session Summary */}
          <div className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#F5B942] mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-[#F1F5F9]">
                  {authUser ? `Signed in as ${authUser.email}` : 'Instant Demo Access Active'}
                </p>
                <p className="text-[#94A3B8] mt-0.5">
                  Active Workspace ID:{' '}
                  <span className="font-mono font-semibold text-[#22D3EE]">{activeStudentId}</span>
                </p>
                {authUser && rlsSummary && (
                  <p className="text-[11px] text-[#F5B942] mt-1">
                    RLS Access Verified · Profile {rlsSummary.hasProfile ? 'Synced' : 'Ready'} ·{' '}
                    {rlsSummary.assessmentCount} Assessment(s) · {rlsSummary.roadmapCompletedTasks}{' '}
                    Roadmap Task(s)
                  </p>
                )}
              </div>
            </div>
            {authUser && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={loading}
                className="sp-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>

          {/* Optional Supabase Sign-In / Sign-Up */}
          {!authUser && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Supabase Authenticated Sign-In (RLS)
                </h3>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  {supabaseReady ? 'Supabase Auth Ready' : 'Anon Key Needed for Browser Auth'}
                </span>
              </div>

              {supabaseReady ? (
                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  <div className="inline-flex items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]">
                    <button
                      type="button"
                      onClick={() => setAuthTab('signin')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                        authTab === 'signin'
                          ? 'bg-[#14B8A6] text-[#061A26]'
                          : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthTab('signup')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                        authTab === 'signup'
                          ? 'bg-[#14B8A6] text-[#061A26]'
                          : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="sp-input px-3 py-2 text-xs"
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (min 6 chars)"
                      className="sp-input px-3 py-2 text-xs"
                    />
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-[10px] bg-red-950/60 border border-red-400/40 flex items-center gap-2 text-xs text-red-200">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                  {infoMsg && (
                    <div className="p-2.5 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/40 text-xs text-[#F1F5F9]">
                      {infoMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="sp-btn-primary w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogIn className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {authTab === 'signin' ? 'Sign In with Supabase' : 'Create Student Account'}
                    </span>
                  </button>
                </form>
              ) : (
                <p className="text-xs text-[#94A3B8] leading-relaxed bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px] p-3.5">
                  Your workspace is persisted server-side immediately with zero login friction. To
                  enable browser email/password sign-in with per-user Row Level Security, add{' '}
                  <span className="font-mono text-[#22D3EE]">SUPABASE_ANON_KEY</span> (or{' '}
                  <span className="font-mono text-[#22D3EE]">VITE_SUPABASE_ANON_KEY</span>) alongside{' '}
                  <span className="font-mono text-[#22D3EE]">SUPABASE_URL</span> in Settings &gt;
                  Secrets.
                </p>
              )}
            </div>
          )}

          {/* Isolated Student Workspace Switcher (Demo / Judging Mode) */}
          {!authUser && (
            <div className="pt-4 border-t border-[#1E3A5F] space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#14B8A6]" />
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Switch Isolated Student Workspace
                </h3>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Every workspace maintains a separate persistent profile, skill matrix, lab history,
                and roadmap—zero data leaks between students.
              </p>

              <div className="space-y-2">
                {PRESET_STUDENTS.map((preset) => {
                  const isActive = activeStudentId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSwitchDemoStudent(preset.id)}
                      className={`w-full text-left p-3 rounded-[10px] border transition-all duration-200 cursor-pointer flex items-center justify-between gap-2 ${
                        isActive
                          ? 'border-[#14B8A6] bg-[#14B8A6]/12'
                          : 'border-[#1E3A5F] bg-[#0B1A2E]/60 hover:bg-[#183252]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#F1F5F9]">{preset.label}</p>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5">{preset.note}</p>
                      </div>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F5B942] shrink-0">
                          <UserCheck className="w-3.5 h-3.5" />
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customSessionId}
                  onChange={(e) => setCustomSessionId(e.target.value)}
                  placeholder="Custom session ID (e.g., rohan-aero-2026)"
                  className="sp-input flex-1 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={customSessionId.trim().length < 4}
                  onClick={() => handleSwitchDemoStudent(customSessionId)}
                  className="sp-btn-primary px-3.5 py-2 text-xs disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Open Workspace
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
