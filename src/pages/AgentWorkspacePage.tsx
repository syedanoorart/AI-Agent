import React, { useMemo, useState } from 'react';
import {
  Send,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  XCircle,
  ExternalLink,
  Wrench,
  ArrowRight,
  Loader2,
  FileText,
  Code2,
  Briefcase,
  Rocket,
  Lightbulb,
  Trophy,
  Circle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Square,
  X,
} from 'lucide-react';
import {
  AgentApprovalRequest,
  AgentSessionState,
  AssessmentResult,
  BackendHealthReport,
  NextActionPlan,
  PageId,
  RecommendedProject,
  ResumeData,
  SkillGapItem,
  StageStatus,
  StudentProfile,
  WorkflowStageId,
} from '../types';
import {
  ProjectLaptopGraphic,
  RisingBarsGraphic,
  SkillPilotMascotAvatar,
  SkillPilotMascotHero,
} from '../components/AgentMascotArt';
import { StudentAvatar } from '../components/StudentAvatar';
import { N8nWorkflowActionCard } from '../components/N8nWorkflowActionCard';
import { useStudentProfile } from '../context/StudentProfileContext';

const WORKFLOW_STAGES: Array<{
  id: WorkflowStageId;
  shortLabel: string;
  runningLabel: string;
  targetPage: PageId;
}> = [
  {
    id: 'resume_intelligence',
    shortLabel: 'Resume Analysis',
    runningLabel: 'Analyzing resume claims & evidence...',
    targetPage: 'resume',
  },
  {
    id: 'practical_assessment',
    shortLabel: 'Assessment',
    runningLabel: 'Evaluating practical skill evidence...',
    targetPage: 'assessment',
  },
  {
    id: 'market_intelligence',
    shortLabel: 'Market Research (Olostep)',
    runningLabel: 'Fetching job market data from Olostep...',
    targetPage: 'market',
  },
  {
    id: 'employer_intelligence',
    shortLabel: 'Employer Signals (Crustdata)',
    runningLabel: 'Checking employer hiring signals via Crustdata...',
    targetPage: 'employer',
  },
  {
    id: 'skill_gap_reasoning',
    shortLabel: 'Skill Gap Report',
    runningLabel: 'Comparing skill gaps and evidence boundaries...',
    targetPage: 'skill-gap',
  },
  {
    id: 'project_recommendation',
    shortLabel: 'Project Plan',
    runningLabel: 'Drafting personalized capstone project...',
    targetPage: 'projects',
  },
  {
    id: 'learning_roadmap',
    shortLabel: 'Roadmap',
    runningLabel: 'Generating adaptive 90-day roadmap...',
    targetPage: 'roadmap',
  },
];

const QUICK_PROMPTS = [
  'Analyze my resume and suggest a personalized project for my top skill gap.',
  'Run my Three-Way Skill Gap Reasoning and explain what needs practical testing first.',
  'Check live market demand via Olostep and employer hiring signals via Crustdata.',
  'Adapt my 90-day learning roadmap based on my current progress and request my approval.',
];

function formatIsoTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function getStageStatusNote(status: StageStatus): string {
  switch (status) {
    case 'completed':
      return 'Complete';
    case 'awaiting_approval':
      return 'Awaiting Approval';
    case 'blocked_unconfigured':
      return 'API Key Required';
    case 'running':
      return 'In Progress';
    case 'error':
      return 'Retry Needed';
    default:
      return 'Pending';
  }
}

interface AgentWorkspacePageProps {
  profile: StudentProfile;
  resume: ResumeData;
  assessment: AssessmentResult | null;
  gapItems: SkillGapItem[];
  project: RecommendedProject;
  session: AgentSessionState | null;
  nextAction?: NextActionPlan | null;
  health: BackendHealthReport | null;
  readinessScore: number;
  busyLabel: string | null;
  isWorkflowRunning?: boolean;
  errorMessage: string | null;
  errorRetryLabel?: string | null;
  onSendMessage: (message: string, actionLabel?: string) => Promise<void>;
  onRunWorkflow: (forceRestart?: boolean) => Promise<void>;
  onStopWorkflow?: () => void;
  onRetryLastAction?: () => Promise<void>;
  onDismissError?: () => void;
  onDecideApproval: (
    approval: AgentApprovalRequest,
    decision: 'approved' | 'declined'
  ) => Promise<void>;
  onToggleLearningTask?: (
    taskId: string,
    nextStatus: 'pending' | 'in_progress' | 'completed'
  ) => Promise<void>;
  onNavigate: (page: PageId) => void;
}

export function AgentWorkspacePage({
  profile,
  resume,
  assessment,
  gapItems,
  project,
  session,
  nextAction,
  health,
  readinessScore,
  busyLabel,
  isWorkflowRunning = false,
  errorMessage,
  errorRetryLabel,
  onSendMessage,
  onRunWorkflow,
  onStopWorkflow,
  onRetryLastAction,
  onDismissError,
  onDecideApproval,
  onToggleLearningTask,
  onNavigate,
}: AgentWorkspacePageProps) {
  const { profile: ctxProfile, identity } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const [inputText, setInputText] = useState('');
  const [promptCursor, setPromptCursor] = useState(0);
  const [showActivityDrawer, setShowActivityDrawer] = useState(false);

  const resolvedTargetCareer =
    identity.targetCareerRole || identity.displayDiscipline || 'Target Career Not Set';
  const role = {
    title: resolvedTargetCareer,
    shortTitle: resolvedTargetCareer,
  };
  const firstName = activeProfile.fullName.split(' ')[0] || 'Student';

  const pendingApprovals = useMemo(
    () => (session?.pendingApprovals ?? []).filter((a) => a.status === 'pending'),
    [session]
  );

  const strongestSkills = useMemo(() => {
    const proven = gapItems
      .filter((g) => g.category === 'proven-in-demand')
      .slice(0, 3)
      .map((g) => g.skill);
    if (proven.length > 0) return proven;
    return resume.claimedSkills.slice(0, 3).map((s) => s.name);
  }, [gapItems, resume.claimedSkills]);

  const topGap = useMemo(
    () => gapItems.find((g) => g.category !== 'proven-in-demand') ?? gapItems[0],
    [gapItems]
  );

  // 5-Step Progress Checklist synced to real workspace + agent stage states
  const careerMilestones = useMemo(() => {
    const st = session?.stageStatuses;
    return [
      {
        id: 'resume_intelligence' as WorkflowStageId,
        label: 'Resume Analysis',
        done: resume.status === 'Analyzed' || st?.resume_intelligence === 'completed',
        targetPage: 'resume' as PageId,
      },
      {
        id: 'practical_assessment' as WorkflowStageId,
        label: 'Assessment',
        done: Boolean(assessment) || st?.practical_assessment === 'completed',
        targetPage: 'assessment' as PageId,
      },
      {
        id: 'skill_gap_reasoning' as WorkflowStageId,
        label: 'Skill Gap Report',
        done: st?.skill_gap_reasoning === 'completed',
        targetPage: 'skill-gap' as PageId,
      },
      {
        id: 'project_recommendation' as WorkflowStageId,
        label: 'Project Plan',
        done:
          st?.project_recommendation === 'completed' ||
          project.status === 'In Progress' ||
          project.status === 'Completed',
        targetPage: 'projects' as PageId,
      },
      {
        id: 'learning_roadmap' as WorkflowStageId,
        label: 'Roadmap',
        done: st?.learning_roadmap === 'completed',
        targetPage: 'roadmap' as PageId,
      },
    ];
  }, [session?.stageStatuses, resume.status, assessment, project.status]);

  const remainingCoreSteps = careerMilestones.filter((m) => !m.done).length;

  const completedWorkflowStages = WORKFLOW_STAGES.filter(
    (s) => session?.stageStatuses[s.id] === 'completed'
  ).length;
  const workflowProgressPct = Math.round(
    (completedWorkflowStages / WORKFLOW_STAGES.length) * 100
  );

  // Donut Ring Geometry
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.min(100, Math.max(0, readinessScore)) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || busyLabel) return;
    setInputText('');
    await onSendMessage(trimmed);
  };

  const handleCyclePrompt = () => {
    const nextPrompt = QUICK_PROMPTS[promptCursor % QUICK_PROMPTS.length];
    setInputText(nextPrompt);
    setPromptCursor((c) => c + 1);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start pt-1 sm:pt-0">
      {/* LEFT / CENTER STAGE (8 cols on XL) */}
      <div className="xl:col-span-8 space-y-5 min-w-0">
        {/* 1. Cockpit Hero AI Companion Greeting */}
        <section className="relative overflow-hidden rounded-[16px] sp-hero-grid border border-[#1E3A5F] px-4 py-5 sm:px-7 sm:py-7 shadow-xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 left-8 w-72 h-72 rounded-full bg-[#14B8A6]/12 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 right-12 w-72 h-72 rounded-full bg-[#22D3EE]/10 blur-3xl"
          />

          <div className="relative flex flex-col md:flex-row items-center gap-4 md:gap-6">
            <div className="shrink-0">
              <SkillPilotMascotHero className="w-24 h-24 sm:w-36 sm:h-36 md:w-44 md:h-44" />
            </div>

            <div className="flex-1 min-w-0 w-full space-y-3.5 text-center md:text-left">
              {/* Cockpit Pilot Speech Bubble */}
              <div className="relative inline-block w-full sm:w-auto bg-[#132741] border border-[#1E3A5F] text-[#F1F5F9] rounded-[16px] px-4 py-3.5 sm:px-5 sm:py-4 shadow-lg max-w-xl text-left">
                <p className="text-[11px] font-mono font-semibold text-[#14B8A6]">
                  Discover Your Potential · Build Your Skills ·{' '}
                  <span className="text-[#F5B942]">Prove Your Abilities</span>
                </p>
                <h1 className="mt-1 font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#F1F5F9]">
                  Hello {firstName}!
                </h1>
                <p className="mt-1 text-sm sm:text-[15px] leading-relaxed text-[#94A3B8]">
                  I&apos;m your{' '}
                  <strong className="font-semibold text-[#F1F5F9]">SkillPilot Career Agent</strong>.
                  Let&apos;s analyze your skills and chart your{' '}
                  <span className="font-semibold text-[#22D3EE]">{role.shortTitle}</span> flight
                  path.
                </p>
              </div>

              {/* Live Agent Status & Quick Workflow Trigger */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[10px] bg-[#0B1A2E]/90 border border-[#1E3A5F] text-xs">
                  {busyLabel ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 text-[#22D3EE] animate-spin shrink-0" />
                      <span className="font-semibold text-[#22D3EE] truncate max-w-[300px]">
                        {busyLabel}
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                      <span className="font-semibold text-[#14B8A6]">Agent Ready</span>
                      <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                      <span className="text-[#94A3B8]">What would you like to do today?</span>
                    </>
                  )}
                </div>

                {isWorkflowRunning && onStopWorkflow ? (
                  <button
                    type="button"
                    onClick={onStopWorkflow}
                    className="sp-btn-secondary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs whitespace-nowrap cursor-pointer border-[#F5B942]/45 text-[#F5B942]"
                  >
                    <Square className="w-3 h-3" />
                    <span>Pause Workflow</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(busyLabel)}
                    onClick={() => void onRunWorkflow(false)}
                    className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>
                      {completedWorkflowStages > 0 ? 'Resume Workflow' : 'Run Full Audit'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Four Quick-Action Agent Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={() =>
              void onSendMessage(
                'Analyze my resume for missing evidence and tell me what needs practical testing first.',
                'Analyse My Resume'
              )
            }
            className="group sp-card-hover text-left p-4 flex items-center gap-3.5 cursor-pointer disabled:opacity-50"
          >
            <span className="w-10 h-10 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/30 flex items-center justify-center text-[#14B8A6] shrink-0 group-hover:scale-105 transition-transform">
              <FileText className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#F1F5F9] truncate">
                Analyse My Resume
              </span>
              <span className="block text-xs text-[#94A3B8] truncate">Get skill insights</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assessment')}
            className="group sp-card-hover text-left p-4 flex items-center gap-3.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-[10px] bg-[#22D3EE]/15 border border-[#22D3EE]/30 flex items-center justify-center text-[#22D3EE] shrink-0 group-hover:scale-105 transition-transform">
              <Code2 className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#F1F5F9] truncate">
                Take Assessment
              </span>
              <span className="block text-xs text-[#94A3B8] truncate">Test my skills</span>
            </span>
          </button>

          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={() =>
              void onSendMessage(
                'Check live market demand via Olostep and employer hiring signals via Crustdata for my target role.',
                'Explore Career'
              )
            }
            className="group sp-card-hover text-left p-4 flex items-center gap-3.5 cursor-pointer disabled:opacity-50"
          >
            <span className="w-10 h-10 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/30 flex items-center justify-center text-[#14B8A6] shrink-0 group-hover:scale-105 transition-transform">
              <Briefcase className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#F1F5F9] truncate">
                Explore Career
              </span>
              <span className="block text-xs text-[#94A3B8] truncate">Check job demand</span>
            </span>
          </button>

          <button
            type="button"
            disabled={Boolean(busyLabel)}
            onClick={() =>
              void onSendMessage(
                'Analyze my top skill gap and propose a personalized capstone project for my approval.',
                'Get a Project'
              )
            }
            className="group sp-card-hover text-left p-4 flex items-center gap-3.5 cursor-pointer disabled:opacity-50"
          >
            <span className="w-10 h-10 rounded-[10px] bg-[#F5B942]/15 border border-[#F5B942]/30 flex items-center justify-center text-[#F5B942] shrink-0 group-hover:scale-105 transition-transform">
              <Rocket className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[#F1F5F9] truncate">
                Get a Project
              </span>
              <span className="block text-xs text-[#94A3B8] truncate">Build something</span>
            </span>
          </button>
        </section>

        {/* Error Banner */}
        {errorMessage && (
          <div className="rounded-[12px] bg-red-950/60 border border-red-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-red-100">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold text-red-200">Backend Agent Notice</p>
                <p className="mt-0.5 text-red-200/85 leading-relaxed">{errorMessage}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={() =>
                  void (onRetryLastAction ? onRetryLastAction() : onRunWorkflow(false))
                }
                className="px-3 py-1.5 rounded-[8px] bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-xs font-semibold text-red-100 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {errorRetryLabel || 'Retry Action'}
              </button>
              {onDismissError && (
                <button
                  type="button"
                  aria-label="Dismiss notice"
                  onClick={onDismissError}
                  className="p-1.5 rounded-[8px] text-red-200/75 hover:text-red-100 hover:bg-red-500/20 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Human-in-the-Loop Pending Approval Queue */}
        {pendingApprovals.length > 0 && (
          <section
            id="agent-approvals-section"
            className="sp-card p-5 space-y-4 border-[#F5B942]/45"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1E3A5F]">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#F5B942] shrink-0" />
                <div>
                  <h2 className="font-display text-sm font-bold text-[#F1F5F9]">
                    Approval Required Before Applying Changes ({pendingApprovals.length})
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Review the agent&apos;s rationale and confirm before replacing your active
                    project or 90-day roadmap.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {pendingApprovals.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-[11px] font-mono text-[#F5B942]">
                      Proposed Action · {formatIsoTime(req.createdAt)}
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#F1F5F9]">{req.title}</h3>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{req.rationale}</p>
                    <p className="text-[11px] text-[#94A3B8]">
                      Impact: <span className="text-[#F1F5F9] font-medium">{req.impactSummary}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(busyLabel)}
                      onClick={() => void onDecideApproval(req, 'declined')}
                      className="sp-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyLabel)}
                      onClick={() => void onDecideApproval(req, 'approved')}
                      className="sp-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve & Apply</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Main Agent Conversation & Step-by-Step Execution Stream */}
        <section className="sp-card p-5 space-y-5">
          <div className="space-y-4 max-h-[430px] overflow-y-auto pr-1">
            {/* Live Multi-Step Execution Card */}
            <div className="flex items-start gap-3.5">
              <SkillPilotMascotAvatar className="w-10 h-10 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 rounded-[16px] bg-[#0B1A2E] border border-[#1E3A5F] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-display font-bold text-[#F1F5F9]">SkillPilot Agent</span>
                    <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                    <span className="text-[#94A3B8] text-xs sm:text-sm">
                      {busyLabel
                        ? busyLabel
                        : completedWorkflowStages > 0
                          ? `Persisted workflow state (${completedWorkflowStages} of ${WORKFLOW_STAGES.length} stages complete)`
                          : 'Ready to run your 7-stage career workflow'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#22D3EE] tabular-nums">
                      {completedWorkflowStages}/{WORKFLOW_STAGES.length} steps
                    </span>
                    {completedWorkflowStages > 0 && (
                      <button
                        type="button"
                        disabled={Boolean(busyLabel)}
                        onClick={() => void onRunWorkflow(true)}
                        title="Re-run all workflow stages"
                        className="p-1 text-[#94A3B8] hover:text-[#F1F5F9] rounded-[8px] hover:bg-[#132741] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Teal-to-Cyan Progress Track */}
                <div className="mt-3 h-2 w-full bg-[#132741] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
                    style={{
                      width: `${busyLabel ? Math.max(28, workflowProgressPct) : Math.max(8, workflowProgressPct)}%`,
                    }}
                  />
                </div>

                {/* Steps + Right Flight Telemetry Callout */}
                <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <ul className="lg:col-span-8 space-y-2.5">
                    {WORKFLOW_STAGES.map((stage) => {
                      const status = session?.stageStatuses[stage.id] ?? 'pending';
                      return (
                        <li key={stage.id}>
                          <button
                            type="button"
                            onClick={() => onNavigate(stage.targetPage)}
                            className="w-full text-left flex items-start gap-2.5 group cursor-pointer"
                          >
                            {status === 'completed' ? (
                              <CheckCircle2 className="w-4 h-4 text-[#F5B942] mt-0.5 shrink-0" />
                            ) : status === 'running' ? (
                              <Loader2 className="w-4 h-4 text-[#22D3EE] animate-spin mt-0.5 shrink-0" />
                            ) : status === 'awaiting_approval' ? (
                              <ShieldCheck className="w-4 h-4 text-[#F5B942] mt-0.5 shrink-0" />
                            ) : status === 'blocked_unconfigured' ? (
                              <AlertTriangle className="w-4 h-4 text-[#94A3B8] mt-0.5 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0" />
                            )}

                            <div className="min-w-0 flex-1 flex flex-wrap items-baseline justify-between gap-x-2">
                              <span
                                className={`text-xs sm:text-sm font-medium group-hover:text-[#22D3EE] transition-colors ${
                                  status === 'completed'
                                    ? 'text-[#F1F5F9]'
                                    : status === 'running'
                                      ? 'text-[#22D3EE] font-semibold'
                                      : 'text-[#94A3B8]'
                                }`}
                              >
                                {stage.shortLabel}
                              </span>
                              <span
                                className={`font-mono text-[11px] ${
                                  status === 'completed'
                                    ? 'text-[#F5B942]'
                                    : status === 'awaiting_approval'
                                      ? 'text-[#F5B942]'
                                      : status === 'running'
                                        ? 'text-[#22D3EE]'
                                        : 'text-[#94A3B8]/80'
                                }`}
                              >
                                {getStageStatusNote(status)}
                              </span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Right Telemetry Callout */}
                  <div className="lg:col-span-4 flex flex-col items-center justify-center text-center p-4 rounded-[12px] bg-[#132741] border border-[#1E3A5F]">
                    <p className="text-xs font-semibold text-[#F1F5F9] leading-snug">
                      {busyLabel
                        ? 'Executing live backend tools...'
                        : pendingApprovals.length > 0
                          ? `${pendingApprovals.length} proposal awaiting your approval`
                          : nextAction
                            ? nextAction.reason
                            : topGap
                              ? `Top gap focus: ${topGap.skill}`
                              : 'Finding the best project for you'}
                    </p>
                    <p className="mt-1.5 text-[11px] text-[#22D3EE]">
                      {nextAction?.recommendedTool
                        ? `Next tool: ${nextAction.recommendedTool}`
                        : session?.persistenceMode === 'supabase'
                          ? 'Synced to Supabase'
                          : 'Persisted in server memory'}
                    </p>
                    <div className="mt-3 w-20 h-1.5 rounded-full bg-gradient-to-r from-[#14B8A6]/20 via-[#22D3EE] to-[#14B8A6]/20" />
                  </div>
                </div>
              </div>
            </div>

            {/* Real Chat History Messages */}
            {session?.chatHistory.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <SkillPilotMascotAvatar className="w-9 h-9 shrink-0 mt-0.5" />
                )}

                <div
                  className={`max-w-[85%] rounded-[16px] px-4 py-3.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] text-[#061A26] font-medium'
                      : 'bg-[#0B1A2E] border border-[#1E3A5F] text-[#F1F5F9]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {/* Real Executed Backend Tool Traces */}
                  {msg.toolsInvoked && msg.toolsInvoked.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-[#1E3A5F] space-y-1">
                      <p className="text-[11px] font-semibold text-[#22D3EE] flex items-center gap-1.5">
                        <Wrench className="w-3 h-3" />
                        Tools Executed ({msg.toolsInvoked.length})
                      </p>
                      {msg.toolsInvoked.map((tool, idx) => (
                        <p key={`${tool.name}-${idx}`} className="text-xs text-[#94A3B8]">
                          <span className="font-mono text-[#F1F5F9]">{tool.name}</span> —{' '}
                          {tool.summary}
                        </p>
                      ))}
                    </div>
                  )}

                  {/* Source Citations */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2.5 pt-2.5 border-t border-[#1E3A5F] space-y-1">
                      <p className="text-[11px] font-semibold text-[#14B8A6]">Sources</p>
                      {msg.sources.map((src, idx) => (
                        <div key={`${src.title}-${idx}`} className="text-xs text-[#22D3EE]">
                          {src.url ? (
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span>{src.title}</span>
                          )}
                          {src.note && <span className="text-[#94A3B8] ml-1.5">({src.note})</span>}
                        </div>
                      ))}
                    </div>
                  )}

                  <p
                    className={`mt-2 text-[10px] font-mono text-right tabular-nums ${
                      msg.role === 'user' ? 'text-[#061A26]/70' : 'text-[#94A3B8]'
                    }`}
                  >
                    {formatIsoTime(msg.timestamp)}
                  </p>
                </div>

                {msg.role === 'user' && (
                  <StudentAvatar
                    src={profile.profileImageUrl || profile.avatarUrl}
                    fullName={profile.fullName}
                    email={profile.email}
                    sizeClass="w-9 h-9"
                    textClass="text-xs"
                    borderClass="border border-[#14B8A6]/50 mt-0.5"
                  />
                )}
              </div>
            ))}
          </div>

          {/* 4. Bottom Prompt Composer Bar (10px radius + Teal Focus Ring) */}
          <div className="pt-2 space-y-2">
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2.5 bg-[#0B1A2E] border border-[#1E3A5F] focus-within:border-[#14B8A6] focus-within:ring-2 focus-within:ring-[#14B8A6]/30 rounded-[10px] px-3 py-2 transition-all"
            >
              <button
                type="button"
                onClick={handleCyclePrompt}
                title="Insert a suggested career command"
                aria-label="Insert a suggested career command"
                className="p-2 text-[#94A3B8] hover:text-[#22D3EE] rounded-[8px] hover:bg-[#132741] transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={Boolean(busyLabel)}
                placeholder="Ask me anything about your career..."
                className="flex-1 bg-transparent text-sm text-[#F1F5F9] placeholder:text-[#94A3B8]/65 focus:outline-none disabled:opacity-50 min-w-0"
              />

              <button
                type="submit"
                disabled={Boolean(busyLabel) || !inputText.trim()}
                aria-label="Send message to SkillPilot Career Agent"
                className="sp-btn-primary w-9 h-9 flex items-center justify-center disabled:opacity-40 shrink-0 cursor-pointer"
              >
                {busyLabel ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#94A3B8]">
              <button
                type="button"
                disabled={Boolean(busyLabel)}
                onClick={() =>
                  void onSendMessage('Find the best project for my skill gaps and request my approval.')
                }
                className="inline-flex items-center gap-1.5 hover:text-[#F1F5F9] transition-colors cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#F5B942]" />
                <span>Tip: Try &ldquo;Find the best project for my skill gaps&rdquo;</span>
              </button>
            </div>
          </div>
        </section>

        {/* Connected n8n AI Workflow Mentor (All 5 Student Actions) */}
        <N8nWorkflowActionCard
          allowedActions={[
            'career_guidance',
            'companion_assessment',
            'skill_gap',
            'learning_roadmap',
            'internship_guidance',
          ]}
          defaultAction="career_guidance"
          title="n8n AI Career Mentor & Multi-Action Workflow"
          subtitle="Send your verified Supabase student profile directly to your connected n8n AI workflow for Career Guidance, Companion Assessment, Skill Gap, Learning Roadmap, or Internship Guidance."
        />

        {/* Collapsible Live Backend Activity Log & Service Status */}
        <section className="sp-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowActivityDrawer((v) => !v)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#183252]/60 transition-colors cursor-pointer"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-display font-semibold text-[#F1F5F9]">
                Backend Tool Activity Log & Integrations
              </span>
              <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
              <span className="font-mono text-[#94A3B8] tabular-nums">
                {session?.activities.length ?? 0} persisted events
              </span>
              <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
              <span className={health?.gemini.configured ? 'text-[#14B8A6]' : 'text-[#F5B942]'}>
                Gemini {health?.gemini.configured ? 'Connected' : 'Unconfigured'}
              </span>
              <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
              <span className="text-[#94A3B8]">
                Olostep {health?.olostep.configured ? 'Live' : 'Key Required'}
              </span>
              <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
              <span className="text-[#94A3B8]">
                Crustdata {health?.crustdata.configured ? 'Live' : 'Key Required'}
              </span>
            </div>
            {showActivityDrawer ? (
              <ChevronUp className="w-4 h-4 text-[#94A3B8] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0" />
            )}
          </button>

          {showActivityDrawer && (
            <div className="px-5 pb-5 pt-3 border-t border-[#1E3A5F] space-y-4">
              {session?.studentIntelligence && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F]">
                    <p className="text-[#94A3B8] text-[11px]">Verified Skills</p>
                    <p className="font-mono text-base font-bold text-[#F5B942] tabular-nums">
                      {session.studentIntelligence.latestProgress?.verifiedSkillsCount ??
                        session.studentIntelligence.skillProfile.filter((s) => s.status === 'verified').length}
                    </p>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F]">
                    <p className="text-[#94A3B8] text-[11px]">Demonstrated</p>
                    <p className="font-mono text-base font-bold text-[#22D3EE] tabular-nums">
                      {session.studentIntelligence.latestProgress?.demonstratedSkillsCount ??
                        session.studentIntelligence.skillProfile.filter((s) => s.status === 'demonstrated').length}
                    </p>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F]">
                    <p className="text-[#94A3B8] text-[11px]">Assessment Trend</p>
                    <p className="font-mono text-base font-bold text-[#F1F5F9] tabular-nums">
                      {session.studentIntelligence.latestProgress?.scoreDelta !== null &&
                      session.studentIntelligence.latestProgress?.scoreDelta !== undefined
                        ? `${session.studentIntelligence.latestProgress.scoreDelta >= 0 ? '+' : ''}${session.studentIntelligence.latestProgress.scoreDelta}%`
                        : `${session.studentIntelligence.assessmentHistory.length} run(s)`}
                    </p>
                  </div>
                  <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F]">
                    <p className="text-[#94A3B8] text-[11px]">Evaluated Projects</p>
                    <p className="font-mono text-base font-bold text-[#14B8A6] tabular-nums">
                      {session.studentIntelligence.projectSubmissions.length}
                    </p>
                  </div>
                </div>
              )}

              {session?.studentIntelligence?.learningTasks &&
                session.studentIntelligence.learningTasks.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#22D3EE]">
                      Personalised Agent Learning Tasks ({session.studentIntelligence.learningTasks.length})
                    </p>
                    <ul className="space-y-1.5">
                      {session.studentIntelligence.learningTasks.slice(0, 5).map((task) => {
                        const done = task.status === 'completed';
                        return (
                          <li
                            key={task.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                void onToggleLearningTask?.(task.id, done ? 'pending' : 'completed')
                              }
                              className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                            >
                              {done ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B942] shrink-0" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-[#94A3B8]/50 shrink-0" />
                              )}
                              <span
                                className={`truncate ${
                                  done ? 'line-through text-[#94A3B8]' : 'text-[#F1F5F9]'
                                }`}
                              >
                                {task.title}
                              </span>
                            </button>
                            <span className="font-mono text-[10px] text-[#14B8A6] shrink-0">
                              {task.skillFocus}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

              {!session || session.activities.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-3">
                  No backend tool executions recorded yet. Click any quick action card or run the
                  full audit to inspect timestamped server tool logs.
                </p>
              ) : (
                <ul className="divide-y divide-[#1E3A5F] max-h-60 overflow-y-auto pr-1">
                  {session.activities.slice(0, 12).map((evt) => (
                    <li key={evt.id} className="py-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            evt.status === 'completed'
                              ? 'text-[#F5B942]'
                              : evt.status === 'awaiting_approval'
                                ? 'text-[#F5B942]'
                                : evt.status === 'warning'
                                  ? 'text-[#22D3EE]'
                                  : evt.status === 'error'
                                    ? 'text-red-300'
                                    : 'text-[#14B8A6]'
                          }`}
                        >
                          {evt.label}
                        </span>
                        <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums shrink-0">
                          {formatIsoTime(evt.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-relaxed">{evt.detail}</p>
                      {evt.toolName && (
                        <p className="text-[11px] font-mono text-[#14B8A6]/80">
                          Tool: {evt.toolName}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] hover:text-[#F1F5F9] cursor-pointer"
                >
                  <span>Inspect Integration Settings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT INSIGHTS RAIL (4 cols on XL) */}
      <aside className="xl:col-span-4 space-y-5">
        {/* Card 1: Your Career Progress */}
        <section className="sp-card-hover p-5">
          <h2 className="font-display text-base font-bold text-[#F1F5F9]">Your Career Progress</h2>

          <div className="mt-4 flex items-center gap-5">
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <defs>
                  <linearGradient id="sp-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#14B8A6" />
                    <stop offset="100%" stopColor="#22D3EE" />
                  </linearGradient>
                </defs>
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  stroke="#0B1A2E"
                  strokeWidth="8.5"
                  fill="none"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  stroke="url(#sp-ring-grad)"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-bold text-[#F1F5F9] tabular-nums leading-none">
                  {readinessScore}%
                </span>
                <span className="mt-1 text-[11px] font-semibold text-[#14B8A6]">
                  {readinessScore >= 70 ? 'On Track' : 'Building'}
                </span>
              </div>
            </div>

            {/* 5-Stage Milestone Checklist — Amber #F5B942 checks for Completed Milestones */}
            <ul className="flex-1 min-w-0 space-y-2.5">
              {careerMilestones.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.targetPage)}
                    className="w-full flex items-center justify-between gap-2 text-left group cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-[#F5B942] shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-[#1E3A5F] shrink-0" />
                      )}
                      <span
                        className={`text-xs truncate group-hover:text-[#22D3EE] transition-colors ${
                          item.done ? 'text-[#F1F5F9] font-semibold' : 'text-[#94A3B8]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    <span
                      className={`text-[11px] font-mono shrink-0 ${
                        item.done ? 'text-[#F5B942]' : 'text-[#94A3B8]/65'
                      }`}
                    >
                      {item.done ? 'Done' : 'Open'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Card 2: Key Insights */}
        <section className="sp-card-hover p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-[#F5B942]" />
              <span>Key Insights</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('skill-gap')}
              className="text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
            >
              Full Audit →
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <p className="text-[#94A3B8]">Your strongest verified skills:</p>
              <p className="mt-1.5 text-sm font-semibold text-[#F5B942] leading-relaxed">
                {strongestSkills.join('  ·  ')}
              </p>
            </div>

            <div className="pt-2.5 border-t border-[#1E3A5F] flex items-baseline justify-between gap-3">
              <span className="text-[#94A3B8] shrink-0">Top Skill Gap:</span>
              <button
                type="button"
                onClick={() => onNavigate('skill-gap')}
                className="font-semibold text-[#22D3EE] hover:text-[#F1F5F9] text-right truncate cursor-pointer"
              >
                {topGap?.skill ?? 'None flagged'}
              </button>
            </div>

            <div className="pt-2.5 border-t border-[#1E3A5F] flex items-baseline justify-between gap-3">
              <span className="text-[#94A3B8] shrink-0">Target Role Focus:</span>
              <button
                type="button"
                onClick={() => onNavigate('market')}
                className="font-semibold text-[#F1F5F9] hover:text-[#22D3EE] text-right truncate cursor-pointer"
              >
                {role.shortTitle}
              </button>
            </div>
          </div>
        </section>

        {/* Card 3: Recommended Project */}
        <section className="sp-card-hover p-5">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <h2 className="font-display text-base font-bold text-[#F1F5F9]">Recommended Project</h2>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <h3 className="font-display text-sm font-bold text-[#F1F5F9] leading-snug">
                {project.title}
              </h3>
              <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-3">
                {project.subtitle}
              </p>
            </div>
            <ProjectLaptopGraphic className="w-24 h-20 shrink-0 hidden sm:block" />
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
            >
              <span>View Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {project.duration} · {project.difficulty}
            </span>
          </div>
        </section>

        {/* Card 4: Keep Going Motivational Milestone Card */}
        <button
          type="button"
          onClick={() => onNavigate('roadmap')}
          className="sp-card-hover w-full text-left p-5 flex items-center justify-between gap-4 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#F5B942] shrink-0" />
              <h2 className="font-display text-base font-bold text-[#F5B942]">Keep Going!</h2>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
              {remainingCoreSteps > 0
                ? `You're just ${remainingCoreSteps} step${remainingCoreSteps === 1 ? '' : 's'} away from completing your full career audit.`
                : 'All 5 core career milestones are active and verified!'}
            </p>
          </div>
          <RisingBarsGraphic className="w-20 h-14 shrink-0" />
        </button>
      </aside>
    </div>
  );
}
