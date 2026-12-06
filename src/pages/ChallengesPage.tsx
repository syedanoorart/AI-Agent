import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Bot,
  CheckCircle2,
  Cpu,
  Flame,
  Loader2,
  Send,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  AgentSessionState,
  CircuitSubmissionRecord,
  CoreLabSubmissionRecord,
  PageId,
  StudentProfile,
  UniversalChallengeEvaluation,
  UniversalPracticalChallenge,
} from '../types';
import {
  getAcademicCategoryDef,
  getUniversalDisciplineLabel,
} from '../data/academicDisciplines';
import {
  evaluateUniversalChallengeViaAgent,
  generateUniversalChallengeViaAgent,
} from '../services/agentApiClient';
import { HardwareCircuitLabPanel } from '../components/assessment/HardwareCircuitLabPanel';
import { CoreEngineeringLabPanel } from '../components/assessment/CoreEngineeringLabPanel';

interface ChallengesPageProps {
  profile: StudentProfile;
  circuitSubmissions: CircuitSubmissionRecord[];
  coreLabSubmissions: CoreLabSubmissionRecord[];
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

type ChallengeWorkspaceTab = 'universal' | 'circuit' | 'core-lab';

export function ChallengesPage({
  profile,
  circuitSubmissions,
  coreLabSubmissions,
  onSyncAgentSession,
  onNavigate,
}: ChallengesPageProps) {
  const categoryDef = getAcademicCategoryDef(profile.academicCategory);
  const disciplineLabel = getUniversalDisciplineLabel(profile);
  const isEngineering = (profile.academicCategory ?? 'engineering') === 'engineering';

  const [activeTab, setActiveTab] = useState<ChallengeWorkspaceTab>('universal');
  const [selectedTopic, setSelectedTopic] = useState<string>(
    categoryDef.practicalChallengeTopics[0] ?? 'Applied Real-World Case Challenge'
  );
  const [customTopic, setCustomTopic] = useState('');
  const effectiveSkillLevel =
    profile.learningLevelPreference ?? profile.currentSkillLevel ?? 'Beginner';
  const profileDifficulty: 'Foundational' | 'Intermediate' | 'Advanced' =
    effectiveSkillLevel === 'Advanced'
      ? 'Advanced'
      : effectiveSkillLevel === 'Intermediate'
        ? 'Intermediate'
        : 'Foundational';
  const [difficulty, setDifficulty] = useState<'Foundational' | 'Intermediate' | 'Advanced'>(
    profileDifficulty
  );

  useEffect(() => {
    setDifficulty(profileDifficulty);
  }, [profileDifficulty]);

  const [challenge, setChallenge] = useState<UniversalPracticalChallenge | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [evaluation, setEvaluation] = useState<UniversalChallengeEvaluation | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const topicPresets = useMemo(
    () => categoryDef.practicalChallengeTopics,
    [categoryDef.practicalChallengeTopics]
  );

  const handleGenerateChallenge = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    setEvaluation(null);
    try {
      const topicFocus = customTopic.trim() || selectedTopic;
      const res = await generateUniversalChallengeViaAgent({
        topicFocus,
        difficulty,
      });
      setChallenge(res.challenge);
      onSyncAgentSession(res.session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate practical challenge.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEvaluateSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    if (submissionText.trim().length < 30) {
      setErrorMsg(
        'Please write a detailed practical response (at least 30 characters) covering your approach, evidence, and deliverable.'
      );
      return;
    }

    setIsEvaluating(true);
    setErrorMsg(null);
    try {
      const res = await evaluateUniversalChallengeViaAgent({
        challengeTitle: challenge.title,
        scenario: challenge.scenario,
        skillsTested: challenge.skillsTested,
        evaluationChecklist: challenge.evaluationChecklist,
        studentSubmission: submissionText.trim(),
      });
      setEvaluation(res.evaluation);
      onSyncAgentSession(res.session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to evaluate challenge submission.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="sp-card sp-hero-grid p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6] flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#F5B942]" />
              <span>Practical Proof Arena · {categoryDef.name}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
              Practical Challenges & Labs
            </h1>
            <p className="text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
              Prove your <span className="text-[#F1F5F9] font-medium">{disciplineLabel}</span>{' '}
              capabilities on realistic, employer-style briefs. Passing the verification bar promotes
              tested skills directly to <span className="text-[#F5B942] font-semibold">Verified</span>{' '}
              in your career ledger and portfolio dossier.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px] self-start">
            <button
              type="button"
              onClick={() => setActiveTab('universal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                activeTab === 'universal'
                  ? 'bg-[#14B8A6] text-[#061A26]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{categoryDef.shortName} Challenges</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('circuit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                activeTab === 'circuit'
                  ? 'bg-[#14B8A6] text-[#061A26]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>
                Circuit Lab{isEngineering ? '' : ' (Eng)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('core-lab')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                activeTab === 'core-lab'
                  ? 'bg-[#14B8A6] text-[#061A26]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                Core Design Lab{isEngineering ? '' : ' (Eng)'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {activeTab === 'circuit' && (
        <HardwareCircuitLabPanel
          profile={profile}
          circuitSubmissions={circuitSubmissions}
          onSyncAgentSession={onSyncAgentSession}
        />
      )}

      {activeTab === 'core-lab' && (
        <CoreEngineeringLabPanel
          profile={profile}
          coreLabSubmissions={coreLabSubmissions}
          onSyncAgentSession={onSyncAgentSession}
        />
      )}

      {activeTab === 'universal' && (
        <div className="space-y-6">
          {/* Challenge Generator Controls */}
          <section className="sp-card p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                  Generate a {disciplineLabel} Practical Challenge
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Select a discipline brief or type your own focus topic to launch a rubric-graded
                  scenario.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as 'Foundational' | 'Intermediate' | 'Advanced')
                  }
                  className="sp-input px-3 py-2 text-xs font-medium cursor-pointer"
                  aria-label="Challenge difficulty"
                >
                  <option value="Foundational" className="bg-[#0B1A2E]">
                    Foundational
                  </option>
                  <option value="Intermediate" className="bg-[#0B1A2E]">
                    Intermediate
                  </option>
                  <option value="Advanced" className="bg-[#0B1A2E]">
                    Advanced
                  </option>
                </select>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleGenerateChallenge()}
                  className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Bot className="w-4 h-4" />
                  )}
                  <span>{isGenerating ? 'Building Brief…' : 'Generate Challenge'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Recommended Topics for {categoryDef.name}
              </p>
              <div className="flex flex-wrap gap-2">
                {topicPresets.map((topic) => {
                  const active = !customTopic.trim() && selectedTopic === topic;
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => {
                        setSelectedTopic(topic);
                        setCustomTopic('');
                      }}
                      className={`px-3 py-1.5 rounded-[8px] text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#F1F5F9]'
                          : 'bg-[#0B1A2E] border-[#1E3A5F] text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Or enter a custom challenge topic (e.g. Financial Ratio Audit, UX Checkout Redesign, Case Brief, Lesson Plan)…"
                className="sp-input w-full px-3.5 py-2 text-xs"
              />
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-[10px] bg-red-950/60 border border-red-400/40 flex flex-wrap items-center justify-between gap-2 text-xs text-red-200">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{errorMsg}</span>
                </div>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleGenerateChallenge()}
                  className="px-2.5 py-1 rounded-[8px] bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-[11px] font-semibold text-red-100 cursor-pointer disabled:opacity-50"
                >
                  Retry
                </button>
              </div>
            )}
          </section>

          {/* Active Challenge Brief & Submission Form */}
          {challenge && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 sp-card p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#22D3EE]">{challenge.discipline}</span>
                  <span className="font-mono text-[#F5B942] font-semibold">
                    {challenge.difficulty} · {challenge.academicCategory}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-[#F1F5F9]">
                  {challenge.title}
                </h3>

                <div className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#14B8A6]">
                    Real-World Scenario
                  </p>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed whitespace-pre-line">
                    {challenge.scenario}
                  </p>
                </div>

                <div className="p-4 rounded-[12px] bg-[#0B1A2E]/70 border border-[#1E3A5F] space-y-1.5">
                  <p className="text-xs font-semibold text-[#F1F5F9]">Task Brief & Expected Deliverable</p>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{challenge.taskPrompt}</p>
                  <p className="text-[11px] text-[#22D3EE] pt-1">
                    Deliverable Format: {challenge.expectedDeliverableFormat}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#F1F5F9] mb-2">
                    Evaluation Rubric Checklist
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#94A3B8]">
                    {challenge.evaluationChecklist.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="text-[#22D3EE] font-mono">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#1E3A5F]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
                    Skills Tested for Verification
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {challenge.skillsTested.map((sk) => (
                      <span
                        key={sk}
                        className="px-2.5 py-1 rounded-[8px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-6">
                <form onSubmit={handleEvaluateSubmission} className="sp-card p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                      Your Practical Solution Submission
                    </h3>
                    <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                      {submissionText.length} chars
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8]">
                    Include your reasoning, structured steps, calculations/arguments/design choices,
                    and final recommendation so the evaluator can verify each tested skill.
                  </p>

                  <textarea
                    rows={10}
                    value={submissionText}
                    onChange={(e) => setSubmissionText(e.target.value)}
                    placeholder="Write your complete practical solution, methodology, evidence, and final deliverables here…"
                    className="sp-input w-full px-3.5 py-3 text-sm leading-relaxed"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#94A3B8]">
                      Score ≥ 72% promotes tested skills to Verified status.
                    </span>
                    <button
                      type="submit"
                      disabled={isEvaluating || submissionText.trim().length < 30}
                      className="sp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {isEvaluating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>{isEvaluating ? 'Grading Against Rubric…' : 'Submit for Verification'}</span>
                    </button>
                  </div>
                </form>

                {evaluation && (
                  <div className="sp-card p-6 space-y-4 border-[#14B8A6]/45">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
                      <div>
                        <p className="text-xs font-semibold flex items-center gap-1.5 text-[#F5B942]">
                          <Award className="w-4 h-4" />
                          <span>
                            {evaluation.passedVerificationBar
                              ? 'Verification Bar Passed · Skills Promoted'
                              : 'Needs Deeper Proof · Review Feedback & Retry'}
                          </span>
                        </p>
                        <h3 className="font-display text-lg font-bold text-[#F1F5F9] mt-1">
                          Evaluator Verdict
                        </h3>
                      </div>
                      <span
                        className={`font-mono text-3xl font-bold tabular-nums ${
                          evaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                        }`}
                      >
                        {evaluation.overallScore}%
                      </span>
                    </div>

                    <p className="text-sm text-[#CBD5E1] leading-relaxed">
                      {evaluation.evaluatorFeedback}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] space-y-2">
                        <p className="font-semibold text-[#F5B942]">Strengths Observed</p>
                        <ul className="space-y-1 text-[#CBD5E1]">
                          {evaluation.strengths.map((s) => (
                            <li key={s}>• {s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] space-y-2">
                        <p className="font-semibold text-[#22D3EE]">Areas to Improve</p>
                        <ul className="space-y-1 text-[#CBD5E1]">
                          {evaluation.improvementAreas.map((s) => (
                            <li key={s}>• {s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#1E3A5F] text-xs">
                      <div className="text-[#94A3B8]">
                        <strong className="text-[#F5B942]">Verified Skills Earned:</strong>{' '}
                        {evaluation.verifiedSkillsEarned.length > 0
                          ? evaluation.verifiedSkillsEarned
                              .map((item) => `${item.skill} (${item.score}%)`)
                              .join(', ')
                          : 'Keep refining to cross the 72% verification bar'}
                        {evaluation.nextRecommendedChallenge && (
                          <span className="block mt-1 text-[#CBD5E1]">
                            <strong className="text-[#22D3EE]">Next Challenge:</strong>{' '}
                            {evaluation.nextRecommendedChallenge}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('skills')}
                        className="font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
                      >
                        View Updated Skill Ledger →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
