import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  FlaskConical,
  HelpCircle,
  Lightbulb,
  Loader2,
  Save,
  Send,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import type {
  AgentSessionState,
  LabAssessmentResultItem,
  LabDetailResponse,
  LabEnrollmentItem,
  LabProgressItem,
  LabSubmissionItem,
} from '../../types';
import {
  askLabAssistant,
  fetchLabDetail,
  saveLabProgress,
  startLabEnrollment,
  submitLabAssessment,
} from '../../services/labsApiClient';
import { LabInteractiveWorkbench } from './LabInteractiveWorkbench';

interface LabWorkspaceViewProps {
  labId: string;
  onBack: () => void;
  onSyncAgentSession?: (session: AgentSessionState) => void;
  onNotify?: (
    title: string,
    message: string,
    kind?: 'info' | 'success' | 'warning' | 'error'
  ) => void;
  onLabProgressUpdated?: () => void;
}

interface AssistantChatMessage {
  id: string;
  role: 'student' | 'assistant';
  content: string;
  modelUsed?: string;
}

export function LabWorkspaceView({
  labId,
  onBack,
  onSyncAgentSession,
  onNotify,
  onLabProgressUpdated,
}: LabWorkspaceViewProps) {
  const [detail, setDetail] = useState<LabDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [enrollment, setEnrollment] = useState<LabEnrollmentItem | null>(null);
  const [progress, setProgress] = useState<LabProgressItem | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [activeStepNumber, setActiveStepNumber] = useState<number>(1);
  const [revealedStepHints, setRevealedStepHints] = useState<Record<number, boolean>>({});
  const [showGeneralHints, setShowGeneralHints] = useState(false);

  const [workspaceState, setWorkspaceState] = useState<Record<string, unknown>>({});
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Assessment & submission states
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [practicalResponse, setPracticalResponse] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<LabAssessmentResultItem | null>(null);
  const [latestSubmission, setLatestSubmission] = useState<LabSubmissionItem | null>(null);
  const [submissionHistory, setSubmissionHistory] = useState<LabSubmissionItem[]>([]);

  // Gemini AI Lab Assistant state
  const [chatMessages, setChatMessages] = useState<AssistantChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await fetchLabDetail(labId);
        if (cancelled) return;
        setDetail(data);
        setEnrollment(data.enrollment);
        setProgress(data.progress);
        setCompletedSteps(data.progress?.completedSteps ?? []);
        setWorkspaceState(data.progress?.workspaceState ?? {});
        setSubmissionHistory(data.submissions ?? []);
        setLatestSubmission(data.submissions?.[0] ?? null);
        setLatestResult(data.assessmentResults?.[0] ?? null);

        if (data.submissions?.[0]?.submissionContent?.practicalResponse) {
          setPracticalResponse(data.submissions[0].submissionContent.practicalResponse);
        }

        setChatMessages([
          {
            id: 'welcome',
            role: 'assistant',
            content: `Welcome to "${data.lab.title}" (${data.degree?.category ?? 'Practical Lab'} · ${data.subject?.name ?? ''}). I can explain concepts, give progressive hints on any step, review your workspace draft, or create extra practice exercises — without spoiling the final answer.`,
          },
        ]);

        // Enroll / touch last_accessed_at automatically (sets in_progress, NEVER completed)
        const started = await startLabEnrollment(data.lab.id);
        if (!cancelled) {
          setEnrollment(started.enrollment);
          setProgress(started.progress);
          onLabProgressUpdated?.();
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load laboratory.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [labId]);

  const progressPct = progress?.progressPercentage ?? 0;

  const workspaceDraftSummary = useMemo(() => {
    const parts: string[] = [];
    if (typeof workspaceState.code === 'string' && workspaceState.code.trim()) {
      parts.push(`Code Draft:\n${workspaceState.code.slice(0, 1000)}`);
    }
    if (workspaceState.simulationParams) {
      parts.push(`Simulation Params: ${JSON.stringify(workspaceState.simulationParams)}`);
    }
    if (workspaceState.observationNotes) {
      parts.push(`Observations: ${String(workspaceState.observationNotes)}`);
    }
    if (workspaceState.ledgerRows) {
      parts.push(`Ledger Entries: ${JSON.stringify(workspaceState.ledgerRows).slice(0, 900)}`);
    }
    if (workspaceState.worksheetFields) {
      parts.push(`Worksheet: ${JSON.stringify(workspaceState.worksheetFields).slice(0, 900)}`);
    }
    if (practicalResponse.trim()) {
      parts.push(`Practical Response Draft:\n${practicalResponse.slice(0, 1000)}`);
    }
    return parts.join('\n\n');
  }, [workspaceState, practicalResponse]);

  const handleToggleStep = async (stepNumber: number) => {
    if (!detail) return;
    const nextSteps = completedSteps.includes(stepNumber)
      ? completedSteps.filter((n) => n !== stepNumber)
      : [...completedSteps, stepNumber].sort((a, b) => a - b);

    setCompletedSteps(nextSteps);
    setActiveStepNumber(stepNumber);
    try {
      const res = await saveLabProgress(detail.lab.id, {
        completedSteps: nextSteps,
        workspaceState,
      });
      setProgress(res.progress);
      setEnrollment(res.enrollment);
      setDraftSavedAt(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
      onLabProgressUpdated?.();
    } catch (err) {
      onNotify?.(
        'Progress Sync Failed',
        err instanceof Error ? err.message : 'Unable to save step progress.',
        'error'
      );
    }
  };

  const handleSaveWorkspaceDraft = async () => {
    if (!detail) return;
    setSavingDraft(true);
    try {
      const res = await saveLabProgress(detail.lab.id, {
        completedSteps,
        workspaceState,
      });
      setProgress(res.progress);
      setEnrollment(res.enrollment);
      setDraftSavedAt(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
      onLabProgressUpdated?.();
      onNotify?.('Lab Draft Saved', 'Your interactive workspace and step progress are saved.', 'success');
    } catch (err) {
      onNotify?.(
        'Save Failed',
        err instanceof Error ? err.message : 'Could not save your workspace draft.',
        'error'
      );
    } finally {
      setSavingDraft(false);
    }
  };

  const handleCaptureFromWorkbench = (snippet: string) => {
    setPracticalResponse((prev) => (prev.trim() ? `${prev.trim()}\n\n${snippet}` : snippet));
    onNotify?.('Added to Submission', 'Workbench output appended to your practical submission.', 'info');
  };

  const handleAskAssistant = async (overridePrompt?: string) => {
    if (!detail) return;
    const question = (overridePrompt ?? chatInput).trim();
    if (!question || assistantBusy) return;

    const studentMsg: AssistantChatMessage = {
      id: `u-${Date.now()}`,
      role: 'student',
      content: question,
    };
    const nextHistory = [...chatMessages, studentMsg];
    setChatMessages(nextHistory);
    if (!overridePrompt) setChatInput('');
    setAssistantBusy(true);
    setAssistantError(null);

    try {
      const res = await askLabAssistant(detail.lab.id, {
        message: question,
        activeStepNumber,
        workspaceDraft: workspaceDraftSummary,
        chatHistory: nextHistory
          .filter((m) => m.id !== 'welcome')
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.content })),
      });
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          modelUsed: res.modelUsed,
        },
      ]);
    } catch (err) {
      setAssistantError(
        err instanceof Error ? err.message : 'Unable to reach Gemini AI Lab Assistant.'
      );
    } finally {
      setAssistantBusy(false);
    }
  };

  const handleSubmitLab = async () => {
    if (!detail || submitting) return;
    if (practicalResponse.trim().length < 25) {
      setSubmitError(
        'Please write a substantive practical response (at least 25 characters) before submitting.'
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitBanner(null);

    try {
      const res = await submitLabAssessment(detail.lab.id, {
        practicalResponse: practicalResponse.trim(),
        mcqAnswers,
        shortAnswers,
        workspaceSnapshot: workspaceState,
      });

      setEnrollment(res.enrollment);
      setProgress(res.progress);
      setLatestSubmission(res.submission);
      if (res.assessmentResult) setLatestResult(res.assessmentResult);
      if (!res.duplicate) {
        setSubmissionHistory((prev) => [res.submission, ...prev]);
      }
      if (res.session && onSyncAgentSession) {
        onSyncAgentSession(res.session);
      }
      onLabProgressUpdated?.();

      if (res.duplicate) {
        setSubmitBanner(
          res.message ||
            'Identical submission already graded. Update your response to submit a new attempt.'
        );
        onNotify?.('Duplicate Submission Prevented', 'Modify your answer to submit a new attempt.', 'info');
      } else if (res.submission.passed) {
        setSubmitBanner(
          `Lab Completed! You scored ${res.submission.score}% and met the verification passing bar.`
        );
        onNotify?.(
          `Lab Passed (${res.submission.score}%)`,
          `Completed "${detail.lab.title}" and updated your verified skill ledger.`,
          'success'
        );
      } else {
        setSubmitBanner(
          `Submission graded at ${res.submission.score}%. Review the rubric feedback below and revise to pass (${detail.assessment?.passingScore ?? 60}% required).`
        );
        onNotify?.(
          `Lab Graded (${res.submission.score}%)`,
          'Review feedback and revise your practical deliverable to unlock completion.',
          'warning'
        );
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission grading failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="sp-card p-12 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="w-7 h-7 text-[#22D3EE] animate-spin" />
        <p className="text-sm font-semibold text-[#F1F5F9]">Loading interactive laboratory workspace...</p>
        <p className="text-xs text-[#94A3B8]">
          Syncing instructions, workbench tools, saved progress, and assessment rubric.
        </p>
      </div>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="sp-card p-8 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Universal Labs</span>
        </button>
        <div className="flex items-start gap-3 p-4 rounded-[12px] bg-red-500/10 border border-red-400/40 text-red-200 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{loadError || 'Laboratory could not be loaded.'}</span>
        </div>
      </div>
    );
  }

  const { lab, steps, assessment, degree, specialization, subject } = detail;
  const statusBadge =
    enrollment?.status === 'completed'
      ? { label: 'Completed', cls: 'bg-[#14B8A6]/15 text-[#14B8A6] border-[#14B8A6]/40' }
      : enrollment?.status === 'submitted'
        ? { label: 'Submitted · Needs Revision', cls: 'bg-[#F5B942]/15 text-[#F5B942] border-[#F5B942]/40' }
        : { label: 'In Progress', cls: 'bg-[#22D3EE]/15 text-[#22D3EE] border-[#22D3EE]/40' };

  return (
    <div className="space-y-6">
      {/* Top Navigation & Lab Header */}
      <div className="sp-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Labs</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-[8px] border text-[11px] font-semibold ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
            <span className="px-2.5 py-1 rounded-[8px] bg-[#132741] border border-[#1E3A5F] text-[11px] font-medium text-[#CBD5E1]">
              {lab.difficulty}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#132741] border border-[#1E3A5F] text-[11px] font-medium text-[#CBD5E1]">
              <Clock className="w-3 h-3 text-[#22D3EE]" />
              {lab.estimatedDuration}
            </span>
            {lab.generatedByAi && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#F5B942]/15 border border-[#F5B942]/35 text-[11px] font-semibold text-[#F5B942]">
                <Sparkles className="w-3 h-3" />
                AI Generated
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#14B8A6]">
            {degree?.category ?? 'Academic Lab'} · {degree?.name ?? ''} · {specialization?.name ?? ''} ·{' '}
            {subject?.name ?? ''}
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F5F9]">
            {lab.title}
          </h1>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">{lab.description}</p>
        </div>

        {/* Persisted Progress Bar */}
        <div className="pt-3 border-t border-[#1E3A5F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8] font-medium">
                Persisted Lab Progress ({completedSteps.length}/{steps.length} steps checked)
              </span>
              <span className="font-mono font-bold text-[#22D3EE] tabular-nums">{progressPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#0B1A2E] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              {enrollment?.status === 'completed'
                ? 'Assessment passed — laboratory verified at 100%.'
                : 'Completing steps saves progress up to 90%. Passing the practical assessment unlocks 100% completion.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {draftSavedAt && (
              <span className="text-[11px] font-mono text-[#94A3B8]">Saved {draftSavedAt}</span>
            )}
            <button
              type="button"
              onClick={() => void handleSaveWorkspaceDraft()}
              disabled={savingDraft}
              className="sp-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {savingDraft ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 text-[#22D3EE]" />
              )}
              <span>Save Progress</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Two-Column Lab Layout: Left = Instructions, Interactive Workbench & Assessment; Right = Gemini AI Lab Assistant */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* Objectives & Required Tools */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="sp-card p-5 space-y-2.5">
              <h2 className="font-display text-sm font-bold text-[#F1F5F9] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#14B8A6]" />
                Learning Objectives
              </h2>
              <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                {lab.learningObjectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6] shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sp-card p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#F1F5F9] flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#22D3EE]" />
                Required Tools & Expected Outcome
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {lab.toolsRequired.map((tool, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-[8px] bg-[#0B1A2E] border border-[#1E3A5F] text-[11px] font-medium text-[#CBD5E1]"
                  >
                    {tool}
                  </span>
                ))}
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                <strong className="text-[#E2E8F0]">Expected Outcome:</strong> {lab.expectedOutcome}
              </p>
            </div>
          </div>

          {/* Step-by-Step Guided Procedure */}
          <div className="sp-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-[#22D3EE]" />
                Step-by-Step Practical Procedure
              </h2>
              {lab.hints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowGeneralHints((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B942] hover:underline cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{showGeneralHints ? 'Hide Lab Hints' : `View Lab Hints (${lab.hints.length})`}</span>
                </button>
              )}
            </div>

            {showGeneralHints && lab.hints.length > 0 && (
              <div className="p-3.5 rounded-[10px] bg-[#F5B942]/10 border border-[#F5B942]/35 space-y-1.5 text-xs text-[#FEF3C7]">
                {lab.hints.map((h, i) => (
                  <p key={i}>
                    <strong>Hint {i + 1}:</strong> {h}
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-3">
              {steps.map((step) => {
                const isChecked = completedSteps.includes(step.stepNumber);
                const isActive = activeStepNumber === step.stepNumber;
                const hintOpen = Boolean(revealedStepHints[step.stepNumber]);
                return (
                  <div
                    key={step.id}
                    onClick={() => setActiveStepNumber(step.stepNumber)}
                    className={`p-4 rounded-[12px] border transition-colors ${
                      isActive
                        ? 'bg-[#132741] border-[#14B8A6]/60'
                        : 'bg-[#0B1A2E]/70 border-[#1E3A5F] hover:border-[#22D3EE]/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleStep(step.stepNumber);
                        }}
                        aria-label={`Mark step ${step.stepNumber} complete`}
                        className="mt-0.5 shrink-0 cursor-pointer"
                      >
                        {isChecked ? (
                          <CheckCircle2 className="w-5 h-5 text-[#14B8A6]" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#64748B] hover:text-[#22D3EE]" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-[#F1F5F9]">
                            Step {step.stepNumber}: {step.title}
                          </h3>
                          {step.hint && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRevealedStepHints((prev) => ({
                                  ...prev,
                                  [step.stepNumber]: !prev[step.stepNumber],
                                }));
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F5B942] hover:underline cursor-pointer"
                            >
                              <HelpCircle className="w-3 h-3" />
                              <span>{hintOpen ? 'Hide Hint' : 'Hint'}</span>
                              {hintOpen ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-[#CBD5E1] leading-relaxed">{step.instructions}</p>
                        {step.expectedOutcome && (
                          <p className="text-[11px] text-[#94A3B8]">
                            <span className="font-semibold text-[#22D3EE]">Check:</span>{' '}
                            {step.expectedOutcome}
                          </p>
                        )}
                        {hintOpen && step.hint && (
                          <div className="mt-2 p-2.5 rounded-[8px] bg-[#F5B942]/10 border border-[#F5B942]/30 text-[11px] text-[#FEF3C7]">
                            {step.hint}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Workbench */}
          <LabInteractiveWorkbench
            config={lab.interactiveConfig}
            workspaceState={workspaceState}
            onChange={setWorkspaceState}
            onCaptureToResponse={handleCaptureFromWorkbench}
          />

          {/* Practical Task & Assessment Submission Panel */}
          <div className="sp-card p-5 sm:p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F5B942]" />
                Practical Task & Graded Assessment
              </h2>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{lab.practicalTask}</p>
            </div>

            {/* Assessment Questions */}
            {assessment && assessment.questions.length > 0 && (
              <div className="space-y-4 pt-2 border-t border-[#1E3A5F]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F1F5F9]">
                    Verification Questions ({assessment.questions.length})
                  </span>
                  <span className="font-mono text-[#94A3B8]">
                    Passing Bar: {assessment.passingScore}%
                  </span>
                </div>

                {assessment.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#F1F5F9] leading-relaxed">
                        Q{idx + 1}. {q.prompt}
                      </p>
                      <span className="font-mono text-[11px] text-[#22D3EE] shrink-0">
                        {q.marks} pts
                      </span>
                    </div>

                    {q.type === 'mcq' && q.options ? (
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const selected = mcqAnswers[q.id] === optIdx;
                          return (
                            <label
                              key={optIdx}
                              className={`flex items-start gap-2.5 p-2.5 rounded-[8px] border text-xs cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#F1F5F9]'
                                  : 'bg-[#132741]/60 border-[#1E3A5F] text-[#CBD5E1] hover:border-[#22D3EE]/40'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`mcq-${q.id}`}
                                checked={selected}
                                onChange={() =>
                                  setMcqAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                }
                                className="mt-0.5 accent-[#14B8A6]"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <textarea
                        rows={3}
                        value={shortAnswers[q.id] ?? ''}
                        onChange={(e) =>
                          setShortAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Write your clear, evidence-backed explanation..."
                        className="w-full rounded-[8px] bg-[#132741] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#14B8A6]"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Practical Deliverable Textarea */}
            <div className="space-y-2 pt-2 border-t border-[#1E3A5F]">
              <label
                htmlFor="practical-submission-input"
                className="block text-xs font-semibold text-[#F1F5F9]"
              >
                Your Practical Lab Deliverable & Analysis
              </label>
              <textarea
                id="practical-submission-input"
                rows={6}
                value={practicalResponse}
                onChange={(e) => setPracticalResponse(e.target.value)}
                placeholder="Paste or compile your workbench measurements, code, ledger summary, or structured practical deliverable here..."
                className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3.5 py-3 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#14B8A6]"
              />
              {assessment && assessment.evaluationRubric.length > 0 && (
                <div className="flex flex-wrap gap-2 text-[11px] text-[#94A3B8]">
                  <span className="font-semibold text-[#CBD5E1]">Rubric Weights:</span>
                  {assessment.evaluationRubric.map((r, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded bg-[#132741] border border-[#1E3A5F]"
                    >
                      {r.criterion} ({r.weight}%)
                    </span>
                  ))}
                </div>
              )}
            </div>

            {submitError && (
              <div className="p-3 rounded-[10px] bg-red-500/10 border border-red-400/40 text-xs text-red-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {submitBanner && (
              <div className="p-3 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/45 text-xs text-[#F1F5F9] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0 mt-0.5" />
                <span>{submitBanner}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#94A3B8]">
                Objective MCQs are graded deterministically; practical work is evaluated by Gemini AI against the rubric.
              </p>
              <button
                type="button"
                onClick={() => void handleSubmitLab()}
                disabled={submitting}
                className="sp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Evaluating Submission...</span>
                  </>
                ) : (
                  <>
                    <Award className="w-4 h-4" />
                    <span>Submit Lab for Grading</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Graded Assessment Result & Rubric Feedback */}
          {(latestResult || latestSubmission) && (
            <div className="sp-card p-5 sm:p-6 space-y-5 border-[#14B8A6]/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                    Latest Evaluation Report
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Persisted in your SkillPilot academic record · {submissionHistory.length}{' '}
                    attempt{submissionHistory.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">
                      {latestResult?.score ?? latestSubmission?.score ?? 0}%
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        (latestResult?.passed ?? latestSubmission?.passed)
                          ? 'text-[#14B8A6]'
                          : 'text-[#F5B942]'
                      }`}
                    >
                      {(latestResult?.passed ?? latestSubmission?.passed)
                        ? 'Passed Verification Bar'
                        : 'Needs Revision'}
                    </p>
                  </div>
                </div>
              </div>

              {latestResult && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F]">
                    <p className="text-[11px] text-[#94A3B8]">Objective MCQ Score</p>
                    <p className="font-mono text-base font-bold text-[#F1F5F9] mt-0.5">
                      {latestResult.objectiveScore}%
                    </p>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F]">
                    <p className="text-[11px] text-[#94A3B8]">Practical & Rubric Score</p>
                    <p className="font-mono text-base font-bold text-[#F1F5F9] mt-0.5">
                      {latestResult.subjectiveScore}%
                    </p>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F]">
                    <p className="text-[11px] text-[#94A3B8]">Status</p>
                    <p className="text-sm font-bold text-[#14B8A6] mt-0.5">
                      {latestResult.passed ? 'Completed' : 'Revision Open'}
                    </p>
                  </div>
                </div>
              )}

              <div className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] space-y-2">
                <p className="text-xs font-semibold text-[#22D3EE]">Evaluator Feedback</p>
                <p className="text-xs text-[#E2E8F0] leading-relaxed">
                  {latestResult?.feedback ?? latestSubmission?.feedback}
                </p>
              </div>

              {latestSubmission && latestSubmission.rubricBreakdown.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#F1F5F9]">Rubric Breakdown</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {latestSubmission.rubricBreakdown.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#F1F5F9]">{item.criterion}</span>
                          <span className="font-mono font-bold text-[#22D3EE]">
                            {item.score}/{item.maxWeight}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8]">{item.notes}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {latestResult && latestResult.questionBreakdown.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#F1F5F9]">Question-by-Question Review</p>
                  <div className="space-y-2">
                    {latestResult.questionBreakdown.map((qb) => (
                      <div
                        key={qb.questionId}
                        className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] space-y-1 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                            {qb.isCorrect ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-[#F5B942] shrink-0" />
                            )}
                            {qb.prompt}
                          </span>
                          <span className="font-mono text-[11px] text-[#22D3EE] shrink-0">
                            {qb.marksAwarded}/{qb.maxMarks}
                          </span>
                        </div>
                        {qb.selectedAnswer && (
                          <p className="text-[11px] text-[#94A3B8]">
                            Your answer: <span className="text-[#E2E8F0]">{qb.selectedAnswer}</span>
                          </p>
                        )}
                        {qb.correctAnswer && (
                          <p className="text-[11px] text-[#14B8A6]">
                            Expected: {qb.correctAnswer}
                          </p>
                        )}
                        <p className="text-[11px] text-[#CBD5E1]">{qb.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {latestResult && latestResult.areasForImprovement.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#F5B942]">Recommended Improvements</p>
                  <ul className="space-y-1 text-xs text-[#CBD5E1] list-disc pl-4">
                    {latestResult.areasForImprovement.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sticky Column: Gemini AI Lab Assistant */}
        <aside className="xl:col-span-4 xl:sticky xl:top-24">
          <div className="sp-card p-5 flex flex-col h-[640px] max-h-[82vh]">
            <div className="pb-3 border-b border-[#1E3A5F] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-[10px] bg-gradient-to-br from-[#14B8A6] to-[#22D3EE] flex items-center justify-center">
                  <Bot className="w-4 h-4 text-[#061A26]" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#F1F5F9]">
                    Gemini AI Lab Assistant
                  </h2>
                  <p className="text-[11px] text-[#94A3B8]">
                    Step #{activeStepNumber} · Socratic Hints & Concept Coach
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Contextual Prompts */}
            <div className="py-2.5 border-b border-[#1E3A5F] flex flex-wrap gap-1.5">
              {[
                { label: `Explain Step ${activeStepNumber}`, prompt: `Explain the core concept behind Step ${activeStepNumber} simply.` },
                { label: 'Give me a hint', prompt: `Give me a gentle hint for Step ${activeStepNumber} without giving away the full answer.` },
                { label: 'Review my draft', prompt: 'Review my current workspace draft and point out any mistakes or gaps.' },
                { label: 'Extra practice', prompt: 'Give me one short extra practice exercise aligned to this lab.' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  disabled={assistantBusy}
                  onClick={() => void handleAskAssistant(btn.prompt)}
                  className="px-2.5 py-1 rounded-[8px] bg-[#0B1A2E] border border-[#1E3A5F] hover:border-[#14B8A6]/60 text-[11px] font-medium text-[#CBD5E1] hover:text-[#22D3EE] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {/* Chat Feed */}
            <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-[12px] text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'student'
                      ? 'bg-[#14B8A6]/15 border border-[#14B8A6]/35 text-[#F1F5F9] ml-6'
                      : 'bg-[#0B1A2E] border border-[#1E3A5F] text-[#E2E8F0] mr-4'
                  }`}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider mb-1 text-[#94A3B8]">
                    {msg.role === 'student' ? 'You' : 'Lab Assistant'}
                  </p>
                  {msg.content}
                </div>
              ))}
              {assistantBusy && (
                <div className="p-3 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#94A3B8] flex items-center gap-2 mr-4">
                  <Loader2 className="w-3.5 h-3.5 text-[#22D3EE] animate-spin" />
                  <span>Thinking through your lab step...</span>
                </div>
              )}
              {assistantError && (
                <div className="p-3 rounded-[10px] bg-red-500/10 border border-red-400/40 text-xs text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{assistantError}</span>
                </div>
              )}
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskAssistant();
              }}
              className="pt-3 border-t border-[#1E3A5F] flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about concepts, formulas, or mistakes..."
                className="flex-1 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#14B8A6]"
              />
              <button
                type="submit"
                disabled={assistantBusy || !chatInput.trim()}
                aria-label="Send message to Lab Assistant"
                className="sp-btn-primary p-2.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
