import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Code2,
  Bug,
  HelpCircle,
  Cpu,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Bot,
  Loader2,
  AlertCircle,
  Wrench,
  Compass,
  BookOpen,
  History,
} from 'lucide-react';
import {
  AgentSessionState,
  AssessmentHistoryRecord,
  AssessmentQuestion,
  AssessmentResult,
  CareerRoleId,
  CircuitSubmissionRecord,
  CoreLabSubmissionRecord,
  PageId,
  QuestionFormat,
  ResumeData,
  StudentProfile,
} from '../types';
import { ENGINEERING_BRANCHES } from '../data/engineeringBranches';
import { getCuratedAssessmentPackForProfile } from '../data/domainAssessmentsCatalog';
import { deriveLegacyRoleBucket } from '../utils/academicProfileResolver';
import { useStudentProfile } from '../context/StudentProfileContext';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { SearchableCareerRoleSelect } from '../components/SearchableCareerRoleSelect';
import {
  evaluateAssessmentViaAgent,
  generateAdaptiveAssessmentViaAgent,
} from '../services/agentApiClient';
import { HardwareCircuitLabPanel } from '../components/assessment/HardwareCircuitLabPanel';
import { CoreEngineeringLabPanel } from '../components/assessment/CoreEngineeringLabPanel';
import { N8nWorkflowActionCard } from '../components/N8nWorkflowActionCard';
import { JourneyBar } from '../components/JourneyBar';

interface AssessmentPageProps {
  selectedRoleId: CareerRoleId;
  onRoleChange: (roleId: CareerRoleId) => void;
  profile?: StudentProfile;
  resume: ResumeData;
  latestResult: AssessmentResult | null;
  assessmentHistory?: AssessmentHistoryRecord[];
  circuitSubmissions?: CircuitSubmissionRecord[];
  coreLabSubmissions?: CoreLabSubmissionRecord[];
  onSubmitAssessment: (result: AssessmentResult) => void;
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

const FORMAT_LABELS: Record<QuestionFormat, { label: string; icon: typeof Code2 }> = {
  'multiple-choice': { label: 'Applied Concept Check', icon: HelpCircle },
  coding: { label: 'Practical Implementation', icon: Code2 },
  debugging: { label: 'Diagnostic / Debugging', icon: Bug },
  'problem-solving': { label: 'Scenario Problem Solving', icon: Cpu },
};

export function AssessmentPage({
  selectedRoleId,
  onRoleChange,
  profile: propProfile,
  resume,
  latestResult,
  assessmentHistory = [],
  circuitSubmissions = [],
  coreLabSubmissions = [],
  onSubmitAssessment,
  onSyncAgentSession,
  onNavigate,
}: AssessmentPageProps) {
  const {
    profile: contextProfile,
    identity,
    updateTargetCareerRole,
  } = useStudentProfile();

  const activeProfile = contextProfile ?? propProfile;

  const [assessmentMode, setAssessmentMode] = useState<'written' | 'hardware' | 'core-lab'>('written');
  const [aiQuestions, setAiQuestions] = useState<AssessmentQuestion[] | null>(null);
  const [adaptationRationale, setAdaptationRationale] = useState<string | null>(null);
  const [activeDifficultyLabel, setActiveDifficultyLabel] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [showCrossDisciplinary, setShowCrossDisciplinary] = useState(false);
  const [isUpdatingTrack, setIsUpdatingTrack] = useState(false);

  // Authoritative branch & discipline labels — NEVER default to CSE or Full-Stack
  const branchSupportsHardware = Boolean(
    identity.isEngineering &&
      identity.engineeringBranch &&
      ENGINEERING_BRANCHES[identity.engineeringBranch]?.supportsHardwareWorkspace
  );
  const branchSupportsCoreLab = Boolean(
    identity.isEngineering &&
      identity.engineeringBranch &&
      ENGINEERING_BRANCHES[identity.engineeringBranch]?.supportsCoreEngineeringLab
  );

  // Active track title comes strictly from the student's chosen target role (never hardcoded CSE track)
  const activeTrackRole = identity.targetCareerRole ?? '';

  // Degree- & discipline-matched role pills for quick switching
  const quickTrackRoles = useMemo(() => {
    const ordered: string[] = [];
    for (const role of identity.matchedRoles) {
      if (!ordered.some((r) => r.toLowerCase() === role.toLowerCase())) {
        ordered.push(role);
      }
      if (ordered.length >= 5) break;
    }
    if (
      activeTrackRole &&
      !ordered.some((r) => r.toLowerCase() === activeTrackRole.toLowerCase())
    ) {
      ordered.unshift(activeTrackRole);
    }
    return ordered;
  }, [activeTrackRole, identity.matchedRoles]);

  // Curated domain-specific assessment pack matched to degree + branch + target role
  const curatedPack = useMemo(
    () => getCuratedAssessmentPackForProfile(identity, activeTrackRole || undefined),
    [identity, activeTrackRole]
  );

  const roleQuestions = useMemo(() => {
    if (aiQuestions && aiQuestions.length > 0) return aiQuestions;
    return curatedPack.questions;
  }, [curatedPack, aiQuestions]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [optionResponses, setOptionResponses] = useState<Record<string, string>>({});
  const [codeResponses, setCodeResponses] = useState<Record<string, string>>({});
  const [viewMode, setViewMode] = useState<'taking' | 'results'>('taking');
  const [codeCheckFeedback, setCodeCheckFeedback] = useState<string | null>(null);

  // Reset active question state whenever academic profile or target role changes so
  // new or switched assessments ALWAYS start truthfully at 0% (never falsely marked complete),
  // while preserving completed assessmentHistory.
  useEffect(() => {
    setAiQuestions(null);
    setAdaptationRationale(null);
    setActiveDifficultyLabel(null);
    setOptionResponses({});
    const starterMap: Record<string, string> = {};
    curatedPack.questions.forEach((q) => {
      if (q.starterCode) starterMap[q.id] = q.starterCode;
    });
    setCodeResponses(starterMap);
    setCurrentIndex(0);
    setViewMode('taking');
    setCodeCheckFeedback(null);
    setAgentError(null);
  }, [identity.academicSignature, curatedPack.domainKey, activeTrackRole]);

  // Keep non-engineering profiles strictly in written/domain assessment mode
  useEffect(() => {
    if (!identity.isEngineering && assessmentMode !== 'written') {
      setAssessmentMode('written');
    }
  }, [identity.isEngineering, assessmentMode]);

  const safeIndex = Math.min(currentIndex, Math.max(0, roleQuestions.length - 1));
  const activeQuestion = roleQuestions[safeIndex];

  // Truthful progress calculation: a coding question only counts as answered once the student
  // actually modifies/writes code beyond the prefilled starter template!
  const isQuestionAnswered = (q: AssessmentQuestion): boolean => {
    if (q.format === 'coding') {
      const submitted = (codeResponses[q.id] ?? '').trim();
      const starter = (q.starterCode ?? '').trim();
      return submitted.length > 25 && submitted !== starter;
    }
    return Boolean(optionResponses[q.id]);
  };

  const answeredCount = roleQuestions.filter(isQuestionAnswered).length;
  const progressPct =
    roleQuestions.length > 0 ? Math.round((answeredCount / roleQuestions.length) * 100) : 0;

  const handleSelectTrackRole = async (roleTitle: string) => {
    const trimmed = roleTitle.trim();
    if (!trimmed || trimmed.toLowerCase() === activeTrackRole.toLowerCase()) return;
    setIsUpdatingTrack(true);
    setAgentError(null);
    try {
      const nextBucket = deriveLegacyRoleBucket(trimmed);
      onRoleChange(nextBucket);
      await updateTargetCareerRole(trimmed);
      setShowCrossDisciplinary(false);
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Unable to switch target assessment track right now.'
      );
    } finally {
      setIsUpdatingTrack(false);
    }
  };

  const handleGenerateAdaptiveQuestions = async () => {
    if (!activeTrackRole) return;
    setAgentError(null);
    setIsGenerating(true);
    try {
      const demoMap = latestResult?.demonstratedBySkill ?? {};
      const previousWeakSkills = Object.entries(demoMap)
        .filter(([, score]) => score < 72)
        .map(([skill]) => skill);
      const previousStrongSkills = Object.entries(demoMap)
        .filter(([, score]) => score >= 72)
        .map(([skill]) => skill);

      const { generated, session } = await generateAdaptiveAssessmentViaAgent({
        roleTitle: activeTrackRole,
        academicCategory: identity.academicCategory ?? undefined,
        degree: identity.degree || undefined,
        discipline: identity.discipline || undefined,
        specialisation: identity.specialisation || undefined,
        engineeringBranch: identity.engineeringBranch ?? undefined,
        customBranchName: activeProfile?.customBranchName,
        customSkillCategories: activeProfile?.customSkillCategories,
        currentSkillLevel: identity.skillLevel,
        technicalInterests: activeProfile?.technicalInterests,
        careerGoals: activeProfile?.careerGoals,
        claimedSkills: Array.from(
          new Set([
            ...(activeProfile?.existingSkills ?? []),
            ...resume.claimedSkills.map((s) => s.name),
          ])
        ),
        previousWeakSkills,
        previousStrongSkills,
      });

      onSyncAgentSession(session);
      const mapped: AssessmentQuestion[] = generated.questions.map((q) => ({
        ...q,
        roleIds: [selectedRoleId],
      }));
      setAiQuestions(mapped);
      setAdaptationRationale(generated.adaptationRationale);
      setActiveDifficultyLabel(generated.targetDifficulty ?? null);
      setOptionResponses({});
      const starterMap: Record<string, string> = {};
      mapped.forEach((q) => {
        if (q.starterCode) starterMap[q.id] = q.starterCode;
      });
      setCodeResponses(starterMap);
      setCurrentIndex(0);
      setViewMode('taking');
      setCodeCheckFeedback(null);
    } catch (err) {
      setAgentError(
        err instanceof Error
          ? err.message
          : 'Failed to generate adaptive questions from Assessment Agent.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunCodeCheck = () => {
    if (!activeQuestion || activeQuestion.format !== 'coding') return;
    const code = codeResponses[activeQuestion.id] ?? '';
    const tokens = activeQuestion.expectedCodeTokens ?? [];
    if (tokens.length === 0) {
      setCodeCheckFeedback(
        'Submission looks populated. Submit assessment for full AI rubric evaluation.'
      );
      return;
    }
    const passed = tokens.filter((t) => code.includes(t));
    if (passed.length === tokens.length) {
      setCodeCheckFeedback(`All ${tokens.length}/${tokens.length} structural checks passed.`);
    } else {
      const missing = tokens.filter((t) => !code.includes(t));
      setCodeCheckFeedback(
        `Passed ${passed.length}/${tokens.length} checks. Missing expected elements: ${missing.join(', ')}.`
      );
    }
  };

  const handleSubmit = async () => {
    if (!activeTrackRole) return;
    setAgentError(null);
    setIsEvaluating(true);
    try {
      const submissions = roleQuestions.map((q) => {
        let studentResponse = '';
        if (q.format === 'coding') {
          studentResponse = codeResponses[q.id] ?? q.starterCode ?? '(no solution submitted)';
        } else {
          const selectedId = optionResponses[q.id];
          const chosen = q.options?.find((o) => o.id === selectedId);
          studentResponse = chosen
            ? `Option ${chosen.id}: ${chosen.label}`
            : '(no option selected)';
        }

        const expectedAnswerOrTokens =
          q.format === 'coding'
            ? `Expected patterns: ${(q.expectedCodeTokens ?? []).join(', ')}. Rubric: ${q.rubricExplanation}`
            : `Correct option id: ${q.correctOptionId}. Rubric: ${q.rubricExplanation}`;

        return {
          questionId: q.id,
          skillTested: q.skillTested,
          format: q.format,
          title: q.title,
          prompt: q.prompt,
          points: q.points,
          expectedAnswerOrTokens,
          studentResponse,
        };
      });

      const { evaluation, session } = await evaluateAssessmentViaAgent({
        roleId: identity.legacyRoleBucket,
        roleTitle: activeTrackRole,
        academicCategory: identity.academicCategory ?? undefined,
        degree: identity.degree || undefined,
        discipline: identity.discipline || undefined,
        specialisation: identity.specialisation || undefined,
        engineeringBranch: identity.engineeringBranch ?? undefined,
        customBranchName: activeProfile?.customBranchName,
        claimedSkills: Array.from(
          new Set([
            ...(activeProfile?.existingSkills ?? []),
            ...resume.claimedSkills.map((s) => s.name),
          ])
        ),
        submissions,
      });

      onSyncAgentSession(session);

      const demonstratedBySkill: Record<string, number> = {
        ...(latestResult?.demonstratedBySkill ?? {}),
      };
      evaluation.demonstratedSkills.forEach((d) => {
        demonstratedBySkill[d.skill] = d.score;
      });

      const result: AssessmentResult = {
        roleId: identity.legacyRoleBucket,
        completedAt: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        totalScore: evaluation.totalScore,
        maxScore: evaluation.maxScore,
        percentage: evaluation.percentage,
        dimensionScores: evaluation.dimensionScores,
        strengths: evaluation.strengths,
        weaknesses: evaluation.weaknesses,
        recommendedNextDifficulty: evaluation.recommendedNextDifficulty,
        demonstratedBySkill,
        answers: evaluation.questionFeedback.map((fb) => ({
          questionId: fb.questionId,
          isCorrect: fb.isCorrect,
          scoreAwarded: fb.scoreAwarded,
          feedback: fb.feedback,
        })),
        untestedOrNeedsFurtherTesting: evaluation.untestedOrNeedsFurtherTesting,
        nextAdaptationSuggestion: evaluation.nextAdaptationSuggestion,
      };

      onSubmitAssessment(result);
      setViewMode('results');
    } catch (err) {
      setAgentError(
        err instanceof Error
          ? err.message
          : 'Unable to evaluate assessment via backend Agent 02.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleRetake = () => {
    setOptionResponses({});
    const starterMap: Record<string, string> = {};
    roleQuestions.forEach((q) => {
      if (q.starterCode) starterMap[q.id] = q.starterCode;
    });
    setCodeResponses(starterMap);
    setCurrentIndex(0);
    setCodeCheckFeedback(null);
    setViewMode('taking');
  };

  // If the student's degree, branch/discipline, or target career role is incomplete,
  // render the inline selector directly instead of falling back to CSE / Full-Stack!
  if (!identity.hasCompleteAcademicIdentity) {
    return (
      <div className="space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Agent 02 · Practical Skill Assessment
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Verify Demonstrated Domain Ability
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
            Every assessment module is tailored to your saved academic discipline, specialization,
            and target career role. Complete your academic details below to load domain-accurate
            questions.
          </p>
        </div>

        <MissingProfileInlinePrompt pageName="Practical Skill Assessment" />

        {assessmentHistory.length > 0 && (
          <div className="sp-card p-5">
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              Previous Completed Assessments ({assessmentHistory.length})
            </h3>
            <div className="mt-3 divide-y divide-[#1E3A5F] text-xs">
              {assessmentHistory.slice(0, 5).map((attempt) => (
                <div
                  key={attempt.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-medium text-[#F1F5F9]">
                    {attempt.roleTitle} · {attempt.difficultyLevel}
                  </span>
                  <span className="font-mono text-[#94A3B8] tabular-nums">
                    {attempt.percentage}% ({attempt.totalScore}/{attempt.maxScore} pts) ·{' '}
                    {new Date(attempt.completedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <JourneyBar currentPage="assessment" onNavigate={onNavigate} />
      </div>
    );
  }

  const FormatIcon = activeQuestion ? FORMAT_LABELS[activeQuestion.format].icon : HelpCircle;

  return (
    <div className="space-y-8">
      {/* Header & Dynamic Degree-Matched Role Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Agent 02 · Practical Skill Assessment
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Verify Demonstrated {identity.isEngineering ? 'Engineering' : 'Domain'} Ability
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
            Tailored for <strong className="text-[#F1F5F9]">{identity.displayDiscipline}</strong>{' '}
            targeting <strong className="text-[#22D3EE]">{activeTrackRole}</strong>. Complete the
            curated domain set below or generate an adaptive Gemini AI question set on demand.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
          <button
            type="button"
            disabled={isGenerating || isEvaluating}
            onClick={() => void handleGenerateAdaptiveQuestions()}
            className="sp-btn-primary px-4 py-2 text-xs whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Bot className="w-4 h-4" />
            )}
            <span>{isGenerating ? 'Adapting Questions…' : 'Generate Adaptive AI Set'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCrossDisciplinary((v) => !v)}
            className={`sp-btn-secondary px-3.5 py-2 text-xs whitespace-nowrap cursor-pointer ${
              showCrossDisciplinary ? 'border-[#22D3EE] text-[#22D3EE]' : ''
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>
              {showCrossDisciplinary ? 'Hide Role Switcher' : 'Explore Cross-Disciplinary Roles'}
            </span>
          </button>
        </div>
      </div>

      {/* Degree-Matched Track Pills + Optional Cross-Disciplinary Role Picker */}
      <div className="sp-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <BookOpen className="w-3.5 h-3.5 text-[#14B8A6]" />
            <span>
              Degree-Matched Tracks for{' '}
              <strong className="text-[#F1F5F9]">{identity.displayDiscipline}</strong>
            </span>
          </div>
          {isUpdatingTrack && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Syncing track across workspace…</span>
            </span>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Select degree-matched career track for assessment"
        >
          {quickTrackRoles.map((roleTitle) => {
            const active = roleTitle.toLowerCase() === activeTrackRole.toLowerCase();
            return (
              <button
                key={roleTitle}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={isUpdatingTrack}
                onClick={() => void handleSelectTrackRole(roleTitle)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-[8px] border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'bg-[#14B8A6] text-[#061A26] border-[#14B8A6]'
                    : 'bg-[#0B1A2E] text-[#CBD5E1] border-[#1E3A5F] hover:border-[#14B8A6]/60 hover:text-[#F1F5F9]'
                }`}
              >
                {roleTitle}
              </button>
            );
          })}
        </div>

        {showCrossDisciplinary && (
          <div className="pt-3 border-t border-[#1E3A5F]">
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Choose any non-medical career track (syncs with your saved profile)
            </label>
            <SearchableCareerRoleSelect
              value={activeTrackRole}
              onChange={(nextRole) => {
                void handleSelectTrackRole(nextRole);
              }}
              matchedRoles={identity.matchedRoles}
              disciplineLabel={identity.displayDiscipline}
              placeholder="Search Embedded Systems, Mechanical Design, Financial Analyst, Content Writer..."
            />
          </div>
        )}
      </div>

      {/* Assessment Workspace Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 sp-card p-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]">
          <button
            type="button"
            onClick={() => setAssessmentMode('written')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
              assessmentMode === 'written'
                ? 'bg-[#14B8A6] text-[#061A26]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>
              {identity.isEngineering
                ? 'Adaptive Domain & Technical Assessment'
                : 'Adaptive Domain Assessment'}
            </span>
          </button>

          {identity.isEngineering && (
            <>
              <button
                type="button"
                onClick={() => setAssessmentMode('hardware')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                  assessmentMode === 'hardware'
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>
                  Hardware &amp; Circuit Lab
                  {branchSupportsHardware ? ' (Recommended for Your Branch)' : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAssessmentMode('core-lab')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                  assessmentMode === 'core-lab'
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>
                  Mechanical, Civil &amp; Core Lab
                  {branchSupportsCoreLab ? ' (Recommended for Your Branch)' : ''}
                </span>
              </button>
            </>
          )}
        </div>

        <span className="text-xs text-[#94A3B8] px-2">
          Active Discipline: <strong className="text-[#F1F5F9]">{identity.displayDiscipline}</strong>{' '}
          · Level: <strong className="text-[#22D3EE]">{identity.skillLevel}</strong>
        </span>
      </div>

      {assessmentMode === 'hardware' && identity.isEngineering ? (
        <HardwareCircuitLabPanel
          profile={activeProfile}
          circuitSubmissions={circuitSubmissions}
          onSyncAgentSession={onSyncAgentSession}
        />
      ) : assessmentMode === 'core-lab' && identity.isEngineering ? (
        <CoreEngineeringLabPanel
          profile={activeProfile}
          coreLabSubmissions={coreLabSubmissions}
          onSyncAgentSession={onSyncAgentSession}
        />
      ) : (
        <>
          {agentError && (
            <div className="bg-red-950/60 border border-red-400/40 rounded-[12px] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs text-red-200">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                <span>{agentError}</span>
              </div>
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerateAdaptiveQuestions()}
                className="px-3 py-1.5 rounded-[8px] bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-xs font-semibold text-red-100 cursor-pointer disabled:opacity-50"
              >
                Retry AI Set
              </button>
            </div>
          )}

          {adaptationRationale ? (
            <div className="bg-[#132741] border border-[#14B8A6]/40 rounded-[14px] px-5 py-3.5 text-xs text-[#CBD5E1]">
              <span className="font-semibold text-[#F1F5F9]">
                Agent 02 Adaptation Rationale ({identity.displayDiscipline}
                {activeDifficultyLabel ? ` · ${activeDifficultyLabel} Difficulty` : ''}):{' '}
              </span>
              {adaptationRationale}
            </div>
          ) : (
            <div className="bg-[#132741] border border-[#1E3A5F] rounded-[14px] px-5 py-3.5 text-xs text-[#CBD5E1] flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-semibold text-[#F1F5F9]">{curatedPack.domainTitle}: </span>
                <span>{curatedPack.domainSubtitle}</span>
              </div>
              <span className="font-mono text-[11px] text-[#14B8A6]">
                {curatedPack.modules.length} Domain Modules Loaded
              </span>
            </div>
          )}

          {/* Authoritative Profile & Progress Summary Bar */}
          <div className="sp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
              <div>
                <span className="text-[#94A3B8]">
                  {identity.isEngineering ? 'Engineering Branch: ' : 'Academic Discipline: '}
                </span>
                <span className="font-semibold text-[#F1F5F9]">{identity.displayDiscipline}</span>
              </div>
              <div>
                <span className="text-[#94A3B8]">Selected Track: </span>
                <span className="font-semibold text-[#F1F5F9]">{activeTrackRole}</span>
              </div>
              <div>
                <span className="text-[#94A3B8]">Current Attempt Progress: </span>
                <span className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                  {answeredCount}/{roleQuestions.length} answered ({progressPct}%)
                </span>
              </div>
              {latestResult && (
                <div>
                  <span className="text-[#94A3B8]">Latest Verified Score: </span>
                  <span className="font-mono font-semibold text-[#F5B942] tabular-nums">
                    {latestResult.percentage}% ({latestResult.completedAt})
                  </span>
                </div>
              )}
            </div>

            {latestResult && (
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'results' ? 'taking' : 'results')}
                className="sp-btn-secondary px-3.5 py-1.5 text-xs whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                {viewMode === 'results' ? 'Return to Questions' : 'View Latest Score Report'}
              </button>
            )}
          </div>

          {viewMode === 'taking' && activeQuestion ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <aside className="lg:col-span-4 sp-card p-5 h-fit">
                <div className="flex items-center justify-between pb-3 border-b border-[#1E3A5F]">
                  <h2 className="font-display text-sm font-bold text-[#F1F5F9]">
                    {aiQuestions ? 'AI-Adapted Modules' : `${curatedPack.domainTitle}`}
                  </h2>
                  <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                    {roleQuestions.length} items
                  </span>
                </div>

                <div className="mt-3 h-2 w-full bg-[#0B1A2E] rounded-full overflow-hidden border border-[#1E3A5F]">
                  <div
                    className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <ol className="mt-4 space-y-2">
                  {roleQuestions.map((q, index) => {
                    const isSelected = index === safeIndex;
                    const isAnswered = isQuestionAnswered(q);

                    return (
                      <li key={q.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentIndex(index);
                            setCodeCheckFeedback(null);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-[10px] border transition-all duration-200 cursor-pointer ${
                            isSelected
                              ? 'bg-[#14B8A6]/15 text-[#F1F5F9] border-[#14B8A6]'
                              : 'bg-[#0B1A2E]/75 text-[#CBD5E1] border-[#1E3A5F] hover:border-[#14B8A6]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono tabular-nums text-[#94A3B8]">
                              0{index + 1} · {FORMAT_LABELS[q.format].label}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                isAnswered
                                  ? 'text-[#F5B942]'
                                  : isSelected
                                    ? 'text-[#22D3EE]'
                                    : 'text-[#94A3B8]'
                              }`}
                            >
                              {isAnswered ? 'Ready' : 'Open'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-semibold text-[#F1F5F9] truncate">
                            {q.skillTested}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <button
                  type="button"
                  disabled={isEvaluating || answeredCount === 0}
                  onClick={() => void handleSubmit()}
                  className="mt-5 w-full sp-btn-primary py-2.5 px-4 text-sm disabled:opacity-50 cursor-pointer"
                >
                  {isEvaluating && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {isEvaluating
                      ? 'Evaluating via Agent 02…'
                      : answeredCount === 0
                        ? 'Answer at least 1 question to submit'
                        : 'Submit & Grade with AI'}
                  </span>
                </button>

                {assessmentHistory.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#1E3A5F]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                      <History className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span>Saved Assessment History ({assessmentHistory.length})</span>
                    </div>
                    <div className="mt-2 space-y-1.5 text-[11px]">
                      {assessmentHistory.slice(0, 3).map((attempt) => (
                        <div
                          key={attempt.id}
                          className="flex items-center justify-between gap-2 text-[#94A3B8]"
                        >
                          <span className="truncate">{attempt.roleTitle}</span>
                          <span className="font-mono text-[#F5B942] shrink-0">
                            {attempt.percentage}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </aside>

              <div className="lg:col-span-8 sp-card p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1E3A5F] text-xs text-[#94A3B8]">
                    <div className="flex items-center gap-2">
                      <FormatIcon className="w-4 h-4 text-[#22D3EE]" />
                      <span className="font-semibold text-[#F1F5F9]">
                        {FORMAT_LABELS[activeQuestion.format].label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Skill: {activeQuestion.skillTested}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#14B8A6] font-medium">{activeQuestion.difficulty}</span>
                    </div>
                    <span className="font-mono tabular-nums text-[#CBD5E1]">
                      Question {safeIndex + 1} of {roleQuestions.length} · {activeQuestion.points}{' '}
                      pts
                    </span>
                  </div>

                  <h2 className="mt-5 font-display text-xl font-bold text-[#F1F5F9]">
                    {activeQuestion.title}
                  </h2>
                  <p className="mt-2.5 text-sm text-[#CBD5E1] leading-relaxed">
                    {activeQuestion.prompt}
                  </p>

                  {activeQuestion.codeSnippet && (
                    <pre className="mt-5 p-4 rounded-[10px] bg-[#071322] border border-[#1E3A5F] text-[#F1F5F9] font-mono text-xs leading-relaxed overflow-x-auto">
                      <code>{activeQuestion.codeSnippet}</code>
                    </pre>
                  )}

                  {activeQuestion.format === 'coding' ? (
                    <div className="mt-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="coding-challenge-editor"
                          className="text-xs font-semibold text-[#CBD5E1]"
                        >
                          Implementation Editor
                        </label>
                        <button
                          type="button"
                          onClick={handleRunCodeCheck}
                          className="sp-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
                        >
                          Run Automated Checks
                        </button>
                      </div>
                      <textarea
                        id="coding-challenge-editor"
                        rows={12}
                        spellCheck={false}
                        value={codeResponses[activeQuestion.id] ?? activeQuestion.starterCode ?? ''}
                        onChange={(e) =>
                          setCodeResponses((prev) => ({
                            ...prev,
                            [activeQuestion.id]: e.target.value,
                          }))
                        }
                        className="w-full p-4 rounded-[10px] bg-[#071322] border border-[#1E3A5F] text-[#F1F5F9] font-mono text-xs leading-relaxed focus:outline-none focus:border-[#14B8A6] focus:ring-2 focus:ring-[#14B8A6]/30"
                      />
                      {codeCheckFeedback && (
                        <p className="text-xs text-[#CBD5E1] bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px] p-3">
                          {codeCheckFeedback}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-6 space-y-3">
                      {activeQuestion.options?.map((opt) => {
                        const selected = optionResponses[activeQuestion.id] === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setOptionResponses((prev) => ({
                                ...prev,
                                [activeQuestion.id]: opt.id,
                              }))
                            }
                            className={`w-full text-left p-4 rounded-[12px] border transition-all duration-200 cursor-pointer ${
                              selected
                                ? 'border-[#14B8A6] bg-[#14B8A6]/12'
                                : 'border-[#1E3A5F] bg-[#0B1A2E]/75 hover:border-[#14B8A6]/50'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${
                                  selected
                                    ? 'border-[#14B8A6] bg-[#14B8A6] text-[#061A26]'
                                    : 'border-[#1E3A5F] text-[#94A3B8]'
                                }`}
                              >
                                {opt.id.toUpperCase()}
                              </span>
                              <div>
                                <p className="text-sm font-medium text-[#F1F5F9]">{opt.label}</p>
                                {opt.detail && (
                                  <p className="mt-1 text-xs text-[#94A3B8]">{opt.detail}</p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-5 border-t border-[#1E3A5F] flex items-center justify-between gap-4">
                  <button
                    type="button"
                    disabled={safeIndex === 0}
                    onClick={() => {
                      setCurrentIndex((i) => Math.max(0, i - 1));
                      setCodeCheckFeedback(null);
                    }}
                    className="sp-btn-secondary px-3.5 py-2 text-sm disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  {safeIndex < roleQuestions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIndex((i) => Math.min(roleQuestions.length - 1, i + 1));
                        setCodeCheckFeedback(null);
                      }}
                      className="sp-btn-primary px-4 py-2 text-sm cursor-pointer"
                    >
                      <span>Next Question</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isEvaluating || answeredCount === 0}
                      onClick={() => void handleSubmit()}
                      className="sp-btn-primary px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"
                    >
                      {isEvaluating && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Submit Practical Assessment</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {latestResult && (
                <>
                  <div className="sp-card sp-hero-grid border-[#14B8A6]/40 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F5B942]">
                        Practical Verification Complete · {latestResult.completedAt}
                      </p>
                      <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F1F5F9] tabular-nums">
                        Demonstrated Score: {latestResult.percentage}% ({latestResult.totalScore}/
                        {latestResult.maxScore} pts)
                      </h2>
                      <p className="mt-2 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
                        {latestResult.nextAdaptationSuggestion ||
                          'Your demonstrated skill ratings have been synced directly to your Three-Way Skill Gap Analysis and Career Readiness Score.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={handleRetake}
                        className="sp-btn-secondary px-4 py-2 text-sm cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Retake Assessment</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('skill-gap')}
                        className="sp-btn-primary px-4 py-2 text-sm cursor-pointer"
                      >
                        <span>View Skill Gap Reasoning</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {latestResult.dimensionScores && (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        {
                          label: 'Conceptual Understanding',
                          score: latestResult.dimensionScores.conceptualUnderstanding,
                        },
                        {
                          label: 'Practical Application',
                          score: latestResult.dimensionScores.practicalApplication,
                        },
                        {
                          label: 'Problem-Solving',
                          score: latestResult.dimensionScores.problemSolving,
                        },
                        {
                          label: 'Technical Reasoning',
                          score: latestResult.dimensionScores.technicalReasoning,
                        },
                      ].map((dim) => (
                        <div key={dim.label} className="sp-card-hover p-4">
                          <p className="text-xs text-[#94A3B8]">{dim.label}</p>
                          <p className="mt-1 font-mono text-2xl font-bold text-[#F1F5F9] tabular-nums">
                            {dim.score}%
                          </p>
                          <div className="mt-2.5 h-2 w-full bg-[#0B1A2E] rounded-full overflow-hidden border border-[#1E3A5F]">
                            <div
                              className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE]"
                              style={{ width: `${dim.score}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {assessmentHistory.length > 0 && (
                    <div className="sp-card p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                          Persisted Assessment History ({assessmentHistory.length} attempt
                          {assessmentHistory.length === 1 ? '' : 's'})
                        </h3>
                        {latestResult.recommendedNextDifficulty && (
                          <span className="font-mono text-xs text-[#22D3EE]">
                            Next Adaptive Difficulty: {latestResult.recommendedNextDifficulty}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 divide-y divide-[#1E3A5F] text-xs">
                        {assessmentHistory.slice(0, 8).map((attempt) => (
                          <div
                            key={attempt.id}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                          >
                            <span className="font-medium text-[#F1F5F9]">
                              {attempt.roleTitle} · {attempt.difficultyLevel}
                              {attempt.engineeringBranch
                                ? ` (${attempt.engineeringBranch.toUpperCase()})`
                                : ''}
                            </span>
                            <span className="font-mono text-[#94A3B8] tabular-nums">
                              {attempt.percentage}% ({attempt.totalScore}/{attempt.maxScore} pts) ·{' '}
                              {new Date(attempt.completedAt).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Demonstrated vs Untested Distinction */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 sp-card p-6">
                      <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                        Demonstrated Ability by Skill (Dataset B)
                      </h3>
                      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {Object.entries(latestResult.demonstratedBySkill).map(([skill, score]) => {
                          const verified = score >= 72;
                          return (
                            <div
                              key={skill}
                              className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F]"
                            >
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-semibold text-[#F1F5F9]">{skill}</span>
                                <span
                                  className={`font-mono font-bold tabular-nums inline-flex items-center gap-1 ${
                                    verified ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                                  }`}
                                >
                                  {verified && <CheckCircle2 className="w-3.5 h-3.5" />}
                                  {score}%
                                </span>
                              </div>
                              <div className="mt-2 h-2 w-full bg-[#132741] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE]"
                                  style={{ width: `${score}%` }}
                                />
                              </div>
                              <p className="mt-2 text-xs text-[#94A3B8]">
                                {verified
                                  ? 'Meets industry entry benchmark'
                                  : 'Below hiring threshold — prioritized in Skill Gap Analysis'}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="lg:col-span-5 sp-card p-6">
                      <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                        Untested / Needs Further Testing
                      </h3>
                      <p className="text-xs text-[#94A3B8] mt-0.5">
                        Absence of test evidence does not imply lack of ability — schedule targeted
                        follow-up modules.
                      </p>
                      {latestResult.untestedOrNeedsFurtherTesting &&
                      latestResult.untestedOrNeedsFurtherTesting.length > 0 ? (
                        <ul className="mt-4 divide-y divide-[#1E3A5F] text-xs">
                          {latestResult.untestedOrNeedsFurtherTesting.map((item) => (
                            <li key={item.skill} className="py-3">
                              <p className="font-semibold text-[#F1F5F9]">{item.skill}</p>
                              <p className="mt-0.5 text-[#94A3B8]">{item.reason}</p>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-4 text-xs text-[#94A3B8]">
                          Generate an Adaptive AI Set to probe untested resume claims or adjacent
                          market requirements.
                        </p>
                      )}
                    </div>
                  </div>

                  {latestResult.answers.length > 0 && (
                    <div className="sp-card p-6">
                      <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                        Question-by-Question Evaluation Rubric
                      </h3>
                      <div className="mt-4 divide-y divide-[#1E3A5F]">
                        {latestResult.answers.map((ans) => {
                          const q = roleQuestions.find((item) => item.id === ans.questionId);
                          return (
                            <div key={ans.questionId} className="py-4 flex items-start gap-3">
                              {ans.isCorrect ? (
                                <CheckCircle2 className="w-5 h-5 text-[#F5B942] shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-5 h-5 text-[#22D3EE] shrink-0 mt-0.5" />
                              )}
                              <div>
                                <p className="text-sm font-semibold text-[#F1F5F9]">
                                  {q?.title ?? ans.questionId}{' '}
                                  <span className="font-mono text-xs font-normal text-[#94A3B8] tabular-nums">
                                    · {ans.scoreAwarded}/{q?.points ?? 20} pts
                                    {q ? ` · ${q.skillTested}` : ''}
                                  </span>
                                </p>
                                <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                                  {ans.feedback}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}

      <N8nWorkflowActionCard
        allowedActions={['companion_assessment']}
        defaultAction="companion_assessment"
        title="n8n Companion Assessment Mentor"
        subtitle="Request branch-specific practice questions and evaluation tips from your connected n8n AI workflow using your saved Supabase profile."
        onSyncAgentSession={onSyncAgentSession}
      />

      <JourneyBar currentPage="assessment" onNavigate={onNavigate} />
    </div>
  );
}
