import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Flag,
  Clock,
  ArrowRight,
  Bot,
  Loader2,
  ShieldCheck,
  AlertCircle,
  PlayCircle,
  FileCheck2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Send,
  ExternalLink,
} from 'lucide-react';
import {
  AgentSessionState,
  CareerRoleId,
  LearningResourceItem,
  PageId,
  RecommendedProject,
  RoadmapPhase,
  RoadmapTask,
  RoadmapTaskStatus,
  SkillGapItem,
  StudentProfile,
} from '../types';
import {
  adaptRoadmapViaFastApiBackend,
  submitRoadmapTaskEvidenceViaApi,
  updateRoadmapTaskStatusViaApi,
} from '../services/agentApiClient';
import { useStudentProfile } from '../context/StudentProfileContext';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { LearningResourcesPanel } from '../components/roadmap/LearningResourcesPanel';
import { N8nWorkflowActionCard } from '../components/N8nWorkflowActionCard';
import { JourneyBar } from '../components/JourneyBar';

interface RoadmapPageProps {
  roleId: CareerRoleId;
  profile?: StudentProfile;
  phases: RoadmapPhase[];
  project: RecommendedProject;
  gapItems: SkillGapItem[];
  savedResources?: LearningResourceItem[];
  weeklyStudyHours: number;
  adaptationReason?: string;
  onUpdatePhases?: (phases: RoadmapPhase[], adaptationReason?: string) => void;
  onToggleTask?: (phaseId: string, taskId: string) => void;
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

function getTaskStatus(task: RoadmapTask): RoadmapTaskStatus {
  if (task.status) return task.status;
  return task.completed ? 'verified' : 'not_started';
}

function getStatusMeta(status: RoadmapTaskStatus): {
  label: string;
  textClass: string;
  borderClass: string;
  bgClass: string;
} {
  switch (status) {
    case 'verified':
      return {
        label: 'Verified',
        textClass: 'text-[#F5B942]',
        borderClass: 'border-[#F5B942]/45',
        bgClass: 'bg-[#F5B942]/10',
      };
    case 'submitted':
      return {
        label: 'Submitted · Pending Review',
        textClass: 'text-[#22D3EE]',
        borderClass: 'border-[#22D3EE]/45',
        bgClass: 'bg-[#22D3EE]/10',
      };
    case 'in_progress':
      return {
        label: 'In Progress',
        textClass: 'text-[#14B8A6]',
        borderClass: 'border-[#14B8A6]/45',
        bgClass: 'bg-[#14B8A6]/10',
      };
    default:
      return {
        label: 'Not Started',
        textClass: 'text-[#94A3B8]',
        borderClass: 'border-[#1E3A5F]',
        bgClass: 'bg-[#0B1A2E]/75',
      };
  }
}

export function RoadmapPage({
  profile,
  phases,
  project,
  gapItems,
  savedResources = [],
  weeklyStudyHours,
  adaptationReason,
  onUpdatePhases,
  onSyncAgentSession,
  onNavigate,
}: RoadmapPageProps) {
  const [selectedPhaseId, setSelectedPhaseId] = useState<'all' | string>('all');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  // Per-task draft evidence inputs
  const [draftTextByTask, setDraftTextByTask] = useState<Record<string, string>>({});
  const [draftUrlByTask, setDraftUrlByTask] = useState<Record<string, string>>({});
  const [taskBusyId, setTaskBusyId] = useState<string | null>(null);
  const [taskFeedbackByTask, setTaskFeedbackByTask] = useState<
    Record<string, { type: 'success' | 'warning' | 'error'; message: string }>
  >({});

  // AI adaptation state
  const [isAdapting, setIsAdapting] = useState(false);
  const [adaptBanner, setAdaptBanner] = useState<{
    summary: string;
    reasons: string[];
    provider: string;
    cached: boolean;
  } | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);

  const { profile: ctxProfile, identity } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const resolvedTargetCareer = identity.targetCareerRole || '';

  const totalTasks = phases.reduce((acc, p) => acc + p.tasks.length, 0);
  const verifiedTasks = phases.reduce(
    (acc, p) => acc + p.tasks.filter((t) => getTaskStatus(t) === 'verified').length,
    0
  );
  const inProgressTasks = phases.reduce(
    (acc, p) => acc + p.tasks.filter((t) => getTaskStatus(t) === 'in_progress').length,
    0
  );
  const submittedTasks = phases.reduce(
    (acc, p) => acc + p.tasks.filter((t) => getTaskStatus(t) === 'submitted').length,
    0
  );
  const overallPct = totalTasks > 0 ? Math.round((verifiedTasks / totalTasks) * 100) : 0;

  const visiblePhases =
    selectedPhaseId === 'all' ? phases : phases.filter((p) => p.id === selectedPhaseId);

  const handleAdaptRoadmap = async (bypassCache = false) => {
    setIsAdapting(true);
    setAgentError(null);
    setAdaptBanner(null);
    try {
      const res = await adaptRoadmapViaFastApiBackend({
        currentPhases: phases,
        targetCareerRole: resolvedTargetCareer || undefined,
        bypassCache,
      });
      onSyncAgentSession(res.session);
      if (res.phases && res.phases.length > 0 && onUpdatePhases) {
        onUpdatePhases(res.phases, res.adaptationSummary);
      }
      setAdaptBanner({
        summary: res.adaptationSummary,
        reasons: res.whyChangesWereMade ?? [],
        provider: res.providerUsed,
        cached: res.cached,
      });
    } catch (err) {
      // Preserve existing roadmap completely on error
      setAgentError(
        err instanceof Error
          ? err.message
          : 'Unable to adapt your roadmap right now. Your existing roadmap has been preserved.'
      );
    } finally {
      setIsAdapting(false);
    }
  };

  const handleMarkStatus = async (taskId: string, nextStatus: 'not_started' | 'in_progress') => {
    setTaskBusyId(taskId);
    setTaskFeedbackByTask((prev) => {
      const copy = { ...prev };
      delete copy[taskId];
      return copy;
    });
    try {
      const res = await updateRoadmapTaskStatusViaApi({
        taskId,
        status: nextStatus,
        phases,
      });
      onSyncAgentSession(res.session);
      if (onUpdatePhases && res.phases) {
        onUpdatePhases(res.phases);
      }
      setTaskFeedbackByTask((prev) => ({
        ...prev,
        [taskId]: {
          type: 'success',
          message:
            nextStatus === 'in_progress'
              ? 'Marked as In Progress. Submit your work evidence below when ready for verification.'
              : 'Status reset to Not Started.',
        },
      }));
    } catch (err) {
      setTaskFeedbackByTask((prev) => ({
        ...prev,
        [taskId]: {
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to update task status.',
        },
      }));
    } finally {
      setTaskBusyId(null);
    }
  };

  const handleSubmitEvidence = async (task: RoadmapTask) => {
    const submissionText = (draftTextByTask[task.id] ?? task.evidence?.submissionText ?? '').trim();
    const artifactUrl = (draftUrlByTask[task.id] ?? task.evidence?.artifactUrl ?? '').trim();

    if (submissionText.length < 30) {
      setTaskFeedbackByTask((prev) => ({
        ...prev,
        [task.id]: {
          type: 'error',
          message:
            'Provide substantive learning evidence (at least 30 characters — e.g., calculations, code, explanation, or deliverable summary).',
        },
      }));
      return;
    }

    setTaskBusyId(task.id);
    setTaskFeedbackByTask((prev) => {
      const copy = { ...prev };
      delete copy[task.id];
      return copy;
    });

    try {
      const res = await submitRoadmapTaskEvidenceViaApi({
        taskId: task.id,
        submissionText,
        artifactUrl: artifactUrl || undefined,
        phases,
      });
      onSyncAgentSession(res.session);
      if (onUpdatePhases && res.phases) {
        onUpdatePhases(res.phases);
      }

      if (res.verified) {
        setTaskFeedbackByTask((prev) => ({
          ...prev,
          [task.id]: {
            type: 'success',
            message: `Verified (${res.evidence.aiScore ?? 0}/100). ${res.evidence.aiFeedback ?? 'Task now counts toward your verified roadmap progress.'}`,
          },
        }));
      } else if (res.evidence.aiVerdict === 'pending_review') {
        setTaskFeedbackByTask((prev) => ({
          ...prev,
          [task.id]: {
            type: 'warning',
            message:
              res.evidence.aiFeedback ??
              'Evidence saved as Submitted (Pending Verification) because AI evaluation is currently unavailable. Progress percentage only increases after verification.',
          },
        }));
      } else {
        setTaskFeedbackByTask((prev) => ({
          ...prev,
          [task.id]: {
            type: 'warning',
            message: `Needs Revision (${res.evidence.aiScore ?? 0}/100): ${res.evidence.aiFeedback ?? 'Expand your evidence with concrete task-specific proof and resubmit.'}`,
          },
        }));
      }
    } catch (err) {
      setTaskFeedbackByTask((prev) => ({
        ...prev,
        [task.id]: {
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to submit task evidence.',
        },
      }));
    } finally {
      setTaskBusyId(null);
    }
  };

  const renderStatusIcon = (status: RoadmapTaskStatus) => {
    if (status === 'verified') {
      return <CheckCircle2 className="w-5 h-5 text-[#F5B942] mt-0.5 shrink-0" />;
    }
    if (status === 'submitted') {
      return <FileCheck2 className="w-5 h-5 text-[#22D3EE] mt-0.5 shrink-0" />;
    }
    if (status === 'in_progress') {
      return <PlayCircle className="w-5 h-5 text-[#14B8A6] mt-0.5 shrink-0" />;
    }
    return <Circle className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" />;
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Adaptive 30 / 60 / 90-Day Career Roadmap
            {resolvedTargetCareer ? ` · ${resolvedTargetCareer}` : ''}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            90-Day Career Development Roadmap
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
            Progress increases only when tasks are genuinely verified with submitted evidence
            (calculations, code, explanations, or deliverables)—aligned with{' '}
            <span className="font-semibold text-[#F1F5F9]">
              {resolvedTargetCareer || 'your saved target career'}
            </span>
            {project?.title ? ` and ${project.title}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
          <button
            type="button"
            disabled={isAdapting}
            onClick={() => void handleAdaptRoadmap(false)}
            className="sp-btn-primary px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
          >
            {isAdapting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Bot className="w-3.5 h-3.5" />
            )}
            <span>{isAdapting ? 'Adapting Roadmap...' : 'Adapt Roadmap with AI'}</span>
          </button>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]">
            <button
              type="button"
              onClick={() => setSelectedPhaseId('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                selectedPhaseId === 'all'
                  ? 'bg-[#14B8A6] text-[#061A26]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              All 90 Days
            </button>
            {phases.map((phase) => (
              <button
                key={phase.id}
                type="button"
                onClick={() => setSelectedPhaseId(phase.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                  selectedPhaseId === phase.id
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {phase.dayRange}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!identity.hasCompleteAcademicIdentity && (
        <MissingProfileInlinePrompt pageName="Learning Roadmap" />
      )}

      {agentError && (
        <div className="p-4 rounded-[12px] bg-red-950/60 border border-red-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span>{agentError}</span>
          </div>
          <button
            type="button"
            disabled={isAdapting}
            onClick={() => void handleAdaptRoadmap(true)}
            className="sp-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Adaptation</span>
          </button>
        </div>
      )}

      {adaptBanner && (
        <div className="p-4 rounded-[14px] bg-[#132741] border border-[#14B8A6]/45 space-y-2 text-xs text-[#CBD5E1]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-[#F1F5F9]">
              <ShieldCheck className="w-4 h-4 text-[#14B8A6]" />
              <span>Roadmap Adapted Successfully</span>
            </div>
            <span className="font-mono text-[11px] text-[#22D3EE]">
              Provider: {adaptBanner.provider}
              {adaptBanner.cached ? ' (cached)' : ''}
            </span>
          </div>
          <p className="text-[#CBD5E1] leading-relaxed">{adaptBanner.summary}</p>
          {adaptBanner.reasons.length > 0 && (
            <ul className="list-disc list-inside space-y-0.5 text-[#94A3B8]">
              {adaptBanner.reasons.map((r, i) => (
                <li key={`${r}-${i}`}>{r}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!adaptBanner && adaptationReason && (
        <div className="p-4 rounded-[14px] bg-[#132741] border border-[#14B8A6]/40 text-xs text-[#CBD5E1]">
          <p className="font-semibold text-[#F1F5F9]">Why Your Active Roadmap Was Adapted</p>
          <p className="mt-1 text-[#94A3B8] leading-relaxed">{adaptationReason}</p>
        </div>
      )}

      {/* Overall Progress & Phase Overview Strip */}
      <section className="sp-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
              Verified 90-Day Execution
            </p>
            <p className="mt-1 font-display text-xl font-bold text-[#F1F5F9] tabular-nums">
              {verifiedTasks} of {totalTasks} tasks verified ({overallPct}%)
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {inProgressTasks} in progress · {submittedTasks} submitted (pending review) · Only
              evidence-verified tasks count toward completion.
            </p>
          </div>
          <div className="text-xs text-[#94A3B8] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#22D3EE]" />
            <span className="tabular-nums">
              Target Study Pace:{' '}
              <strong className="text-[#F1F5F9]">{weeklyStudyHours} hrs/week</strong>
            </span>
          </div>
        </div>

        <div className="h-2.5 w-full bg-[#0B1A2E] rounded-full overflow-hidden border border-[#1E3A5F]">
          <div
            className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
            style={{ width: `${overallPct}%` }}
          />
        </div>

        {/* 3-Horizon Timeline Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#1E3A5F]">
          {phases.map((phase, index) => {
            const verifiedCount = phase.tasks.filter(
              (t) => getTaskStatus(t) === 'verified'
            ).length;
            const pct =
              phase.tasks.length > 0 ? Math.round((verifiedCount / phase.tasks.length) * 100) : 0;
            const isComplete = phase.tasks.length > 0 && pct === 100;
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() =>
                  setSelectedPhaseId(selectedPhaseId === phase.id ? 'all' : phase.id)
                }
                className={`text-left p-4 rounded-[12px] border transition-all duration-200 cursor-pointer ${
                  selectedPhaseId === phase.id
                    ? 'border-[#14B8A6] bg-[#14B8A6]/10'
                    : 'border-[#1E3A5F] bg-[#0B1A2E]/80 hover:border-[#14B8A6]/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#22D3EE]">
                    0{index + 1} · {phase.dayRange}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums inline-flex items-center gap-1 ${
                      isComplete ? 'text-[#F5B942]' : 'text-[#F1F5F9]'
                    }`}
                  >
                    {isComplete && <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B942]" />}
                    {pct}%
                  </span>
                </div>
                <p className="mt-1.5 font-display text-sm font-bold text-[#F1F5F9]">
                  {phase.title}
                </p>
                <div className="mt-2.5 h-1.5 w-full bg-[#132741] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Detailed Phase Breakdowns */}
      <section className="space-y-6">
        {visiblePhases.map((phase, idx) => {
          const verifiedCount = phase.tasks.filter(
            (t) => getTaskStatus(t) === 'verified'
          ).length;
          const phasePct =
            phase.tasks.length > 0 ? Math.round((verifiedCount / phase.tasks.length) * 100) : 0;
          const phaseDone = phase.tasks.length > 0 && phasePct === 100;

          return (
            <div key={phase.id} className="sp-card overflow-hidden">
              {/* Phase Header */}
              <div className="p-6 border-b border-[#1E3A5F] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#14B8A6]">
                    Phase 0{idx + 1} · {phase.dayRange}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#F1F5F9]">
                    {phase.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#94A3B8] max-w-3xl leading-relaxed">
                    {phase.focusSummary}
                  </p>
                </div>

                <div className="lg:text-right shrink-0">
                  <p
                    className={`font-mono text-lg font-bold tabular-nums inline-flex items-center gap-2 ${
                      phaseDone ? 'text-[#F5B942]' : 'text-[#F1F5F9]'
                    }`}
                  >
                    {phaseDone && <CheckCircle2 className="w-5 h-5 text-[#F5B942]" />}
                    <span>
                      {verifiedCount}/{phase.tasks.length} Verified ({phasePct}%)
                    </span>
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Click a task to track progress & submit proof
                  </p>
                </div>
              </div>

              {/* Phase Task List with Inline Evidence Verification Drawer */}
              <div className="divide-y divide-[#1E3A5F]">
                {phase.tasks.map((task) => {
                  const status = getTaskStatus(task);
                  const statusMeta = getStatusMeta(status);
                  const isExpanded = expandedTaskId === task.id;
                  const isBusy = taskBusyId === task.id;
                  const draftText =
                    draftTextByTask[task.id] ?? task.evidence?.submissionText ?? '';
                  const draftUrl =
                    draftUrlByTask[task.id] ?? task.evidence?.artifactUrl ?? '';
                  const localMsg = taskFeedbackByTask[task.id];

                  return (
                    <div key={task.id} className="transition-colors">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTaskId((prev) => (prev === task.id ? null : task.id))
                        }
                        className="w-full text-left px-6 py-4 flex items-start gap-3.5 hover:bg-[#183252]/60 transition-colors cursor-pointer"
                      >
                        {renderStatusIcon(status)}

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                              className={`text-sm font-medium ${
                                status === 'verified' ? 'text-[#CBD5E1]' : 'text-[#F1F5F9]'
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-[6px] border text-[11px] font-semibold ${statusMeta.textClass} ${statusMeta.borderClass} ${statusMeta.bgClass}`}
                              >
                                {statusMeta.label}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-[#94A3B8]" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
                              )}
                            </div>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#94A3B8]">
                            <span className="font-medium text-[#CBD5E1]">{task.type}</span>
                            <span aria-hidden="true">·</span>
                            <span>Focus: {task.skillFocus}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#22D3EE]">
                              {task.estimatedHours}
                            </span>
                            {task.evidence?.aiScore !== undefined && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[#F5B942]">
                                  Score: {task.evidence.aiScore}/100
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>

                      {/* Inline Verification Workspace */}
                      {isExpanded && (
                        <div className="px-6 pb-5 pt-2 bg-[#0B1A2E]/65 border-t border-[#1E3A5F]/60 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs text-[#94A3B8]">
                              Clicking a task does not mark it complete. Mark it{' '}
                              <strong className="text-[#CBD5E1]">In Progress</strong> while
                              working, then submit proof of learning for verification.
                            </p>
                            {status !== 'verified' && (
                              <div className="flex items-center gap-2">
                                {status !== 'in_progress' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleMarkStatus(task.id, 'in_progress')}
                                    className="sp-btn-secondary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <PlayCircle className="w-3.5 h-3.5 text-[#14B8A6]" />
                                    )}
                                    <span>Mark In Progress</span>
                                  </button>
                                )}
                                {status === 'in_progress' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleMarkStatus(task.id, 'not_started')}
                                    className="px-3 py-1.5 rounded-[8px] border border-[#1E3A5F] text-xs text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer disabled:opacity-50"
                                  >
                                    Reset to Not Started
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Existing Verification Feedback */}
                          {task.evidence?.aiFeedback && (
                            <div
                              className={`p-3.5 rounded-[10px] border text-xs space-y-1.5 ${
                                status === 'verified'
                                  ? 'bg-[#F5B942]/10 border-[#F5B942]/35 text-[#F1F5F9]'
                                  : 'bg-[#132741]/90 border-[#22D3EE]/35 text-[#CBD5E1]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                                <span>
                                  {status === 'verified'
                                    ? 'Verified Learning Evidence'
                                    : task.evidence.aiVerdict === 'pending_review'
                                      ? 'Submitted · Pending Verification'
                                      : 'Revision Requested'}
                                </span>
                                {task.evidence.aiScore !== undefined && (
                                  <span className="font-mono text-[#F5B942]">
                                    {task.evidence.aiScore}/100
                                  </span>
                                )}
                              </div>
                              <p className="text-[#CBD5E1] leading-relaxed">
                                {task.evidence.aiFeedback}
                              </p>
                              {task.evidence.missingElements &&
                                task.evidence.missingElements.length > 0 && (
                                  <ul className="list-disc list-inside text-[#94A3B8] space-y-0.5 pt-1">
                                    {task.evidence.missingElements.map((m, i) => (
                                      <li key={`${m}-${i}`}>{m}</li>
                                    ))}
                                  </ul>
                                )}
                              {task.evidence.artifactUrl && (
                                <a
                                  href={task.evidence.artifactUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline pt-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>View Submitted Deliverable Link</span>
                                </a>
                              )}
                            </div>
                          )}

                          {/* Evidence Submission Form */}
                          <div className="space-y-3">
                            <div>
                              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                                {task.type === 'Concept'
                                  ? 'Learning Explanation, Key Takeaways & Applied Example (min 30 chars)'
                                  : 'Task Deliverable Evidence — Code, Calculations, Lab Results, or Technical Summary (min 30 chars)'}
                              </label>
                              <textarea
                                rows={4}
                                value={draftText}
                                onChange={(e) =>
                                  setDraftTextByTask((prev) => ({
                                    ...prev,
                                    [task.id]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  task.type === 'Concept'
                                    ? `Explain the core concepts behind "${task.skillFocus}", how you applied them, and one pitfall or design trade-off you verified...`
                                    : `Paste your working code snippet, calculations with units, lab measurements, or step-by-step deliverable summary for "${task.title}"...`
                                }
                                className="w-full p-3 rounded-[10px] bg-[#071322] border border-[#1E3A5F] text-[#F1F5F9] placeholder-[#94A3B8]/60 text-xs font-mono leading-relaxed focus:outline-none focus:border-[#14B8A6] focus:ring-2 focus:ring-[#14B8A6]/30"
                              />
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                              <div className="flex-1">
                                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1">
                                  Optional Project / Repo / Document Link (https://...)
                                </label>
                                <input
                                  type="url"
                                  value={draftUrl}
                                  onChange={(e) =>
                                    setDraftUrlByTask((prev) => ({
                                      ...prev,
                                      [task.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="https://github.com/..."
                                  className="sp-input w-full px-3 py-2 text-xs"
                                />
                              </div>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSubmitEvidence(task)}
                                className="sp-btn-primary px-4 py-2 text-xs whitespace-nowrap cursor-pointer disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {isBusy
                                    ? 'Evaluating Evidence...'
                                    : status === 'verified'
                                      ? 'Update & Re-Verify Evidence'
                                      : 'Submit Evidence for Verification'}
                                </span>
                              </button>
                            </div>

                            {localMsg && (
                              <div
                                className={`p-3 rounded-[10px] border text-xs flex items-start gap-2 ${
                                  localMsg.type === 'error'
                                    ? 'bg-red-950/60 border-red-400/40 text-red-200'
                                    : localMsg.type === 'warning'
                                      ? 'bg-[#F5B942]/10 border-[#F5B942]/40 text-[#F5B942]'
                                      : 'bg-[#14B8A6]/10 border-[#14B8A6]/40 text-[#14B8A6]'
                                }`}
                              >
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{localMsg.message}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Phase Milestone Outcome Footer */}
              <div className="px-6 py-4 bg-[#0B1A2E]/70 border-t border-[#1E3A5F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Flag
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      phaseDone ? 'text-[#F5B942]' : 'text-[#14B8A6]'
                    }`}
                  />
                  <div className="text-xs">
                    <p className="font-semibold text-[#F1F5F9]">
                      {phase.milestoneTitle}{' '}
                      <span className="font-mono text-[11px] text-[#94A3B8]">
                        ({phaseDone ? 'Milestone Unlocked' : 'Complete & verify phase tasks to unlock'})
                      </span>
                    </p>
                    <p className="text-[#94A3B8] mt-0.5">{phase.milestoneOutcome}</p>
                  </div>
                </div>
                {phase.id === 'phase-2' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('assessment')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Retake Assessment</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {phase.id === 'phase-3' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>View Capstone Brief</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Learning Resource Discovery Module */}
      <LearningResourcesPanel
        profile={activeProfile}
        gapItems={gapItems}
        savedResources={savedResources}
        onSyncAgentSession={onSyncAgentSession}
      />

      <N8nWorkflowActionCard
        allowedActions={['learning_roadmap']}
        defaultAction="learning_roadmap"
        title="n8n AI Learning Roadmap Advisor"
        subtitle="Generate personalized learning roadmap milestones and project steps from your connected n8n AI workflow."
        onSyncAgentSession={onSyncAgentSession}
      />

      <JourneyBar currentPage="roadmap" onNavigate={onNavigate} />
    </div>
  );
}
