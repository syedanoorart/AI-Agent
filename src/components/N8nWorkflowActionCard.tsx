import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { AgentSessionState, N8nAiWorkflowAction, N8nAiWorkflowResult } from '../types';
import { invokeN8nAiWorkflowViaApi } from '../services/agentApiClient';
import { useStudentProfile } from '../context/StudentProfileContext';

const ACTION_META: Record<
  N8nAiWorkflowAction,
  {
    label: string;
    shortLabel: string;
    description: string;
    placeholder: string;
  }
> = {
  career_guidance: {
    label: 'Career Guidance',
    shortLabel: 'Career Guidance',
    description: 'Personalized role direction, strengths, and career progression strategy.',
    placeholder: 'Optional: ask a specific career question (e.g., core vs software path)...',
  },
  companion_assessment: {
    label: 'Companion Assessment',
    shortLabel: 'Assessment Mentor',
    description: 'Targeted self-check questions and practical evaluation focus for your branch.',
    placeholder: 'Optional: specify a topic or skill you want assessed...',
  },
  skill_gap: {
    label: 'Skill Gap Analysis',
    shortLabel: 'Skill Gaps',
    description: 'Compare your current profile skills against your target role requirements.',
    placeholder: 'Optional: focus on a specific skill area or job expectation...',
  },
  learning_roadmap: {
    label: 'Learning Roadmap',
    shortLabel: 'Roadmap',
    description: 'Structured phased study plan, hands-on projects, and weekly milestones.',
    placeholder: 'Optional: mention your exam schedule, weekly hours, or timeline goal...',
  },
  internship_guidance: {
    label: 'Internship Guidance',
    shortLabel: 'Internships',
    description: 'Internship prep checklist, target company types, and portfolio tips.',
    placeholder: 'Optional: mention target semester, preferred industry, or location...',
  },
};

interface N8nWorkflowActionCardProps {
  allowedActions: N8nAiWorkflowAction[];
  defaultAction?: N8nAiWorkflowAction;
  title?: string;
  subtitle?: string;
  focusTopic?: string;
  compact?: boolean;
  onSyncAgentSession?: (session: AgentSessionState) => void;
}

export function N8nWorkflowActionCard({
  allowedActions,
  defaultAction,
  title = 'n8n AI Workflow Mentor',
  subtitle,
  focusTopic,
  compact = false,
  onSyncAgentSession,
}: N8nWorkflowActionCardProps) {
  const { profile, identity } = useStudentProfile();
  const [selectedAction, setSelectedAction] = useState<N8nAiWorkflowAction>(
    defaultAction ?? allowedActions[0] ?? 'career_guidance'
  );
  const [customPrompt, setCustomPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [resultByAction, setResultByAction] = useState<
    Partial<Record<N8nAiWorkflowAction, N8nAiWorkflowResult>>
  >({});

  const activeMeta = ACTION_META[selectedAction];
  const currentResult = resultByAction[selectedAction] ?? null;

  const skillCount = profile?.existingSkills?.length ?? 0;
  const interestCount =
    (profile?.learningInterests?.length ?? 0) + (profile?.technicalInterests?.length ?? 0);

  const handleRunWorkflow = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setNetworkError(null);

    try {
      const mergedSkills = Array.from(
        new Set((profile?.existingSkills ?? []).map((s) => s.trim()).filter(Boolean))
      );
      const mergedInterests = Array.from(
        new Set(
          [...(profile?.learningInterests ?? []), ...(profile?.technicalInterests ?? [])]
            .map((s) => s.trim())
            .filter(Boolean)
        )
      );
      const response = await invokeN8nAiWorkflowViaApi({
        action: selectedAction,
        prompt: customPrompt.trim() || undefined,
        focusTopic,
        profileContext: {
          fullName: profile?.fullName?.trim() || undefined,
          email: profile?.email?.trim() || undefined,
          academicCategory: identity.academicCategory ?? profile?.academicCategory,
          degree: identity.degree?.trim() || profile?.degree?.trim() || undefined,
          branch:
            identity.displayDiscipline && identity.displayDiscipline !== 'Academic Profile Pending'
              ? identity.displayDiscipline
              : profile?.discipline?.trim() || profile?.customBranchName?.trim() || undefined,
          discipline: identity.discipline?.trim() || profile?.discipline?.trim() || undefined,
          specialisation:
            identity.specialisation?.trim() || profile?.specialisation?.trim() || undefined,
          academicYear: profile?.graduationYear?.trim() || undefined,
          semester: profile?.semester?.trim() || undefined,
          college: profile?.university?.trim() || undefined,
          skills: mergedSkills,
          interests: mergedInterests,
          targetRole: identity.targetCareerRole?.trim() || profile?.targetCareerRole?.trim() || undefined,
          learningLevel: identity.skillLevel,
          careerGoals:
            profile?.careerAspirations?.freeTextGoals?.trim() ||
            profile?.careerGoals?.trim() ||
            undefined,
        },
      });

      setResultByAction((prev) => ({
        ...prev,
        [selectedAction]: response.result,
      }));

      if (response.session && onSyncAgentSession) {
        onSyncAgentSession(response.session);
      }
    } catch (err) {
      setNetworkError(
        err instanceof Error
          ? err.message
          : 'Unable to complete the n8n AI workflow request right now.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="sp-card border-[#14B8A6]/35 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#22D3EE]">
              <Workflow className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>n8n Connected Workflow</span>
            </span>
            {currentResult?.ok && typeof currentResult.latencyMs === 'number' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#14B8A6] tabular-nums">
                <CheckCircle2 className="w-3 h-3" />
                <span>Synced · {(currentResult.latencyMs / 1000).toFixed(1)}s</span>
              </span>
            )}
          </div>
          <h2 className="font-display text-base font-bold text-[#F1F5F9]">{title}</h2>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {subtitle || activeMeta.description}
          </p>
        </div>

        <button
          type="button"
          disabled={isLoading}
          onClick={() => void handleRunWorkflow()}
          className="sp-btn-primary px-4 py-2 text-xs whitespace-nowrap self-start shrink-0 disabled:opacity-50 cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Running {activeMeta.shortLabel}...</span>
            </>
          ) : currentResult?.ok ? (
            <>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refresh {activeMeta.shortLabel}</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              <span>Run {activeMeta.shortLabel}</span>
            </>
          )}
        </button>
      </div>

      {/* Multi-action selector when multiple actions are enabled on this feature */}
      {allowedActions.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="n8n AI workflow actions"
        >
          {allowedActions.map((act) => {
            const active = act === selectedAction;
            return (
              <button
                key={act}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={isLoading}
                onClick={() => {
                  setSelectedAction(act);
                  setNetworkError(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'bg-[#14B8A6] text-[#061A26] border-[#14B8A6]'
                    : 'bg-[#0B1A2E] text-[#CBD5E1] border-[#1E3A5F] hover:border-[#14B8A6]/60 hover:text-[#F1F5F9]'
                }`}
              >
                {ACTION_META[act].shortLabel}
              </button>
            );
          })}
        </div>
      )}

      {/* Authenticated Supabase Profile Context Preview */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2.5 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-[11px] text-[#94A3B8]">
        <span>
          Degree:{' '}
          <strong className="text-[#F1F5F9]">{identity.degree || 'Not set'}</strong>
        </span>
        <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
        <span>
          Branch / Field:{' '}
          <strong className="text-[#F1F5F9]">{identity.displayDiscipline}</strong>
        </span>
        <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
        <span>
          Target Role:{' '}
          <strong className="text-[#22D3EE]">
            {identity.targetCareerRole || 'Not selected'}
          </strong>
        </span>
        <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
        <span className="font-mono tabular-nums">
          {skillCount} skill{skillCount === 1 ? '' : 's'} · {interestCount} interest
          {interestCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* Optional Custom Prompt Input */}
      {!compact && (
        <div className="flex items-center gap-2 bg-[#0B1A2E] border border-[#1E3A5F] focus-within:border-[#14B8A6] rounded-[10px] px-3 py-2">
          <Sparkles className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            disabled={isLoading}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleRunWorkflow();
              }
            }}
            placeholder={activeMeta.placeholder}
            className="flex-1 bg-transparent text-xs text-[#F1F5F9] placeholder:text-[#94A3B8]/65 focus:outline-none disabled:opacity-50 min-w-0"
          />
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="rounded-[10px] bg-[#0B1A2E] border border-[#22D3EE]/35 px-4 py-3 flex items-center gap-3 text-xs text-[#CBD5E1]">
          <Loader2 className="w-4 h-4 text-[#22D3EE] animate-spin shrink-0" />
          <div>
            <p className="font-semibold text-[#F1F5F9]">
              Sending your verified profile to the n8n AI workflow...
            </p>
            <p className="text-[11px] text-[#94A3B8] mt-0.5">
              Action: <span className="font-mono text-[#22D3EE]">{selectedAction}</span> · Waiting
              for validated AI guidance (up to 35s timeout).
            </p>
          </div>
        </div>
      )}

      {/* Network / Timeout / Validation Error State */}
      {(networkError || (currentResult && !currentResult.ok)) && !isLoading && (
        <div className="rounded-[10px] bg-red-950/50 border border-red-400/40 px-4 py-3 space-y-2 text-xs text-red-100">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {currentResult?.status === 'timeout' ? (
                <Clock className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 min-w-0">
                <p className="font-semibold text-red-200">
                  {currentResult?.status === 'timeout'
                    ? 'n8n Workflow Timed Out'
                    : currentResult?.status === 'validation_error'
                      ? 'Profile Validation Notice from n8n'
                      : currentResult?.status === 'unconfigured'
                        ? 'n8n Webhook Configuration Needed'
                        : 'n8n Workflow Request Failed'}
                </p>
                <p className="text-red-100/90 leading-relaxed">
                  {networkError || currentResult?.errorMessage}
                </p>
                {currentResult?.missingFields && currentResult.missingFields.length > 0 && (
                  <p className="text-[11px] text-[#F5B942]">
                    Missing profile fields reported by n8n:{' '}
                    <span className="font-mono">{currentResult.missingFields.join(', ')}</span>
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleRunWorkflow()}
              className="px-2.5 py-1 rounded-[8px] bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-[11px] font-semibold text-red-100 shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Validated AI Response Display */}
      {currentResult?.ok && !isLoading && (
        <div className="rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#1E3A5F]">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#14B8A6]">
                Validated n8n AI Output · {ACTION_META[currentResult.action].label}
              </p>
              <h3 className="mt-0.5 font-display text-sm sm:text-base font-bold text-[#F1F5F9]">
                {currentResult.headline}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
              Profile: {currentResult.studentSnapshot.profileSource === 'supabase' ? 'Supabase' : 'Session'}
            </span>
          </div>

          {currentResult.summary && (
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed whitespace-pre-wrap">
              {currentResult.summary}
            </p>
          )}

          {currentResult.sections.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {currentResult.sections.map((section) => (
                <div
                  key={section.title}
                  className="rounded-[10px] bg-[#132741]/70 border border-[#1E3A5F] p-3.5 space-y-2"
                >
                  <h4 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#22D3EE]">
                    {section.title}
                  </h4>
                  <ul className="space-y-1.5">
                    {section.items.map((item, idx) => (
                      <li
                        key={`${section.title}-${idx}`}
                        className="text-xs text-[#CBD5E1] leading-relaxed flex items-start gap-2"
                      >
                        <span className="text-[#F5B942] mt-0.5 shrink-0">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
