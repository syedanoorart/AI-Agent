import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Play,
  ArrowRight,
  Clock,
  BarChart,
  Target,
  FileCheck2,
  Bot,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import {
  AgentSessionState,
  CareerRoleId,
  PageId,
  ProjectSubmissionRecord,
  RecommendedProject,
  SkillGapItem,
  StudentProfile,
} from '../types';
import {
  evaluateProjectSubmissionViaAgent,
  recommendProjectViaAgent,
} from '../services/agentApiClient';
import { useStudentProfile } from '../context/StudentProfileContext';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { JourneyBar } from '../components/JourneyBar';

interface ProjectRecommendationPageProps {
  roleId: CareerRoleId;
  profile?: StudentProfile;
  project: RecommendedProject;
  gapItems: SkillGapItem[];
  topGap: SkillGapItem | undefined;
  projectSubmissions?: ProjectSubmissionRecord[];
  onStartProject: () => void;
  onToggleMilestone: (milestoneId: string) => void;
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

export function ProjectRecommendationPage({
  roleId,
  profile,
  project,
  gapItems,
  topGap,
  projectSubmissions = [],
  onStartProject,
  onToggleMilestone,
  onSyncAgentSession,
  onNavigate,
}: ProjectRecommendationPageProps) {
  const { profile: ctxProfile, identity } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const [isGenerating, setIsGenerating] = useState(false);
  const [proposalTitle, setProposalTitle] = useState<string | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [submissionSummary, setSubmissionSummary] = useState('');
  const [artifactUrl, setArtifactUrl] = useState('');
  const [confirmEvalSubmit, setConfirmEvalSubmit] = useState(false);
  const [isEvaluatingProject, setIsEvaluatingProject] = useState(false);
  const [projectEvalMessage, setProjectEvalMessage] = useState<string | null>(null);
  const branchLabel = identity.displayDiscipline;

  const completedMilestones = project.milestones.filter((m) => m.completed).length;
  const milestonePct =
    project.milestones.length > 0
      ? Math.round((completedMilestones / project.milestones.length) * 100)
      : 0;

  const handleGenerateProposal = async () => {
    setIsGenerating(true);
    setAgentError(null);
    setProposalTitle(null);
    try {
      const savedTargetCareer = identity.targetCareerRole || identity.displayDiscipline;
      const topGaps = gapItems
        .filter((g) => g.category !== 'proven-in-demand')
        .slice(0, 4)
        .map((g) => ({
          skill: g.skill,
          category: g.category,
          gapScore: g.gapScore,
          claimedScore: g.claimedScore,
          demonstratedScore: g.demonstratedScore,
          marketDemandScore: g.marketDemandScore,
        }));
      const provenSkills = gapItems
        .filter((g) => g.category === 'proven-in-demand')
        .map((g) => g.skill);

      const res = await recommendProjectViaAgent({
        roleTitle: savedTargetCareer,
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
        topGaps:
          topGaps.length > 0
            ? topGaps
            : gapItems.slice(0, 3).map((g) => ({
                skill: g.skill,
                category: g.category,
                gapScore: g.gapScore,
                claimedScore: g.claimedScore,
                demonstratedScore: g.demonstratedScore,
                marketDemandScore: g.marketDemandScore,
              })),
        provenSkills,
      });
      onSyncAgentSession(res.session);
      setProposalTitle(res.recommendation.title);
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Unable to generate AI capstone proposal.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEvaluateProjectSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmEvalSubmit || submissionSummary.trim().length < 20) return;
    setIsEvaluatingProject(true);
    setAgentError(null);
    setProjectEvalMessage(null);
    try {
      const res = await evaluateProjectSubmissionViaAgent({
        projectTitle: project.title,
        engineeringBranch: identity.engineeringBranch ?? undefined,
        customBranchName: activeProfile?.customBranchName,
        targetSkills: project.skillsDeveloped,
        evaluationCriteria: project.evaluationCriteria,
        completedMilestones: project.milestones.filter((m) => m.completed).map((m) => m.title),
        submissionSummary: submissionSummary.trim(),
        artifactUrl: artifactUrl.trim() || undefined,
      });
      onSyncAgentSession(res.session);
      setProjectEvalMessage(
        `Evaluated "${project.title}": ${res.evaluation.overallScore}/100 (${
          res.evaluation.passedVerificationBar
            ? 'Verified & skills promoted to Verified status'
            : 'Feedback saved — address improvement areas to verify'
        }).`
      );
      setSubmissionSummary('');
      setArtifactUrl('');
      setConfirmEvalSubmit(false);
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Project submission evaluation failed.');
    } finally {
      setIsEvaluatingProject(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Agent 06 · AI Project Recommendation & Gap-Driven Capstone
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9] text-balance">
            {project.title}
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-3xl leading-relaxed">
            {project.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateProposal}
            className="sp-btn-secondary px-4 py-2.5 text-sm whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#22D3EE]" />
            ) : (
              <Bot className="w-4 h-4 text-[#22D3EE]" />
            )}
            <span>{isGenerating ? 'Drafting AI Capstone...' : 'Generate AI Capstone Proposal'}</span>
          </button>

          {project.status === 'Recommended' ? (
            <button
              type="button"
              onClick={onStartProject}
              className="sp-btn-primary px-5 py-2.5 text-sm whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Start Project</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="sp-btn-primary px-5 py-2.5 text-sm whitespace-nowrap cursor-pointer"
            >
              <span>Open in 90-Day Roadmap</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {!identity.hasCompleteAcademicIdentity && (
        <MissingProfileInlinePrompt pageName="Project Recommendations" />
      )}

      {agentError && (
        <div className="p-4 rounded-[12px] bg-red-950/60 border border-red-400/40 flex flex-wrap items-center justify-between gap-3 text-xs text-red-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
            <span>{agentError}</span>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => void handleGenerateProposal()}
            className="px-3 py-1.5 rounded-[8px] bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-xs font-semibold text-red-100 cursor-pointer disabled:opacity-50"
          >
            Retry Proposal
          </button>
        </div>
      )}

      {proposalTitle && (
        <div className="p-4 rounded-[14px] bg-[#132741] border border-[#F5B942]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[#CBD5E1]">
            <ShieldCheck className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#F1F5F9]">
                Human Approval Requested: &ldquo;{proposalTitle}&rdquo;
              </p>
              <p className="text-[#94A3B8] mt-0.5">
                Agent 06 generated a gap-grounded capstone proposal. Review and approve it in the AI
                Career Agent workspace before replacing your active project.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('agent')}
            className="sp-btn-primary px-3.5 py-2 text-xs whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            <span>Review & Approve</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Hero Split: Visual Architecture + Why Recommended + Specs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-[16px] overflow-hidden border border-[#1E3A5F] bg-[#0B1A2E] min-h-[260px]">
          <img
            src={project.imageUrl}
            alt={project.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-7 sp-card-hover p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1E3A5F] text-xs">
              <span className="font-semibold text-[#22D3EE]">
                Target Priority Gap: {topGap?.skill ?? project.targetGapSkill}
                {topGap ? ` (Gap Index ${topGap.gapScore}/100)` : ''}
              </span>
              <span
                className={`font-semibold ${
                  project.status === 'Completed'
                    ? 'text-[#F5B942]'
                    : project.status === 'In Progress'
                      ? 'text-[#14B8A6]'
                      : 'text-[#94A3B8]'
                }`}
              >
                Status: {project.status}
                {project.startedAt ? ` · Started ${project.startedAt}` : ''}
              </span>
            </div>

            {project.problemStatement && (
              <div className="mt-4">
                <h2 className="font-display text-sm font-bold text-[#F1F5F9]">Problem Statement</h2>
                <p className="mt-1 text-sm text-[#CBD5E1] leading-relaxed">
                  {project.problemStatement}
                </p>
              </div>
            )}

            <h2 className="mt-4 font-display text-base font-bold text-[#F1F5F9]">
              Why This Project Was Recommended ({project.engineeringBranch ?? branchLabel})
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
              {project.whyRecommended}
            </p>
          </div>

          {/* Key Specifications Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#1E3A5F] text-xs">
            <div>
              <p className="text-[#94A3B8] flex items-center gap-1">
                <BarChart className="w-3.5 h-3.5 text-[#14B8A6]" />
                Difficulty
              </p>
              <p className="mt-1 font-semibold text-[#F1F5F9]">{project.difficulty}</p>
            </div>
            <div>
              <p className="text-[#94A3B8] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#14B8A6]" />
                Duration
              </p>
              <p className="mt-1 font-mono font-semibold text-[#F1F5F9] tabular-nums">
                {project.duration}
              </p>
            </div>
            <div>
              <p className="text-[#94A3B8] flex items-center gap-1">
                <Target className="w-3.5 h-3.5 text-[#14B8A6]" />
                Effort
              </p>
              <p className="mt-1 font-mono font-semibold text-[#F1F5F9] tabular-nums">
                {project.estimatedHours}
              </p>
            </div>
            <div>
              <p className="text-[#94A3B8] flex items-center gap-1">
                <FileCheck2 className="w-3.5 h-3.5 text-[#22D3EE]" />
                Progress
              </p>
              <p className="mt-1 font-mono font-semibold text-[#22D3EE] tabular-nums">
                {completedMilestones}/{project.milestones.length} ({milestonePct}%)
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#1E3A5F] space-y-2 text-xs">
            <p className="text-[#94A3B8]">
              <span className="font-semibold text-[#F1F5F9]">Skills Developed: </span>
              {project.skillsDeveloped.join(' · ')}
            </p>
            <p className="text-[#94A3B8]">
              <span className="font-semibold text-[#F1F5F9]">
                Components, Tools &amp; Software:{' '}
              </span>
              <span className="font-mono text-[#22D3EE]">
                {(project.componentsToolsSoftware && project.componentsToolsSoftware.length > 0
                  ? project.componentsToolsSoftware
                  : project.technologies
                ).join(' · ')}
              </span>
            </p>
            {project.expectedOutcome && (
              <p className="text-[#94A3B8]">
                <span className="font-semibold text-[#F1F5F9]">Expected Outcome: </span>
                <span className="text-[#CBD5E1]">{project.expectedOutcome}</span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Objectives & Deliverables Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="sp-card-hover p-6">
          <h2 className="font-display text-base font-bold text-[#F1F5F9]">Technical Objectives</h2>
          <ol className="mt-4 space-y-3 text-sm text-[#CBD5E1]">
            {project.objectives.map((obj, idx) => (
              <li key={obj} className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-[#22D3EE] mt-0.5 tabular-nums">
                  0{idx + 1}
                </span>
                <span className="leading-relaxed">{obj}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="sp-card-hover p-6">
          <h2 className="font-display text-base font-bold text-[#F1F5F9]">
            Portfolio Deliverables (Recruiter Evidence)
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-[#CBD5E1]">
            {project.deliverables.map((del) => (
              <li key={del} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#F5B942] mt-0.5 shrink-0" />
                <span className="leading-relaxed">{del}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Interactive Milestones Checklist */}
      <section className="sp-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Project Execution Milestones
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Mark milestones complete as you build to track portfolio readiness
            </p>
          </div>
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              milestonePct === 100 ? 'text-[#F5B942]' : 'text-[#22D3EE]'
            }`}
          >
            {completedMilestones} of {project.milestones.length} complete ({milestonePct}%)
          </span>
        </div>

        <div className="mt-4 h-2 w-full bg-[#0B1A2E] rounded-full overflow-hidden border border-[#1E3A5F]">
          <div
            className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
            style={{ width: `${milestonePct}%` }}
          />
        </div>

        <div className="mt-5 divide-y divide-[#1E3A5F]">
          {project.milestones.map((ms) => (
            <button
              key={ms.id}
              type="button"
              onClick={() => onToggleMilestone(ms.id)}
              className="w-full text-left py-4 flex items-start gap-3.5 hover:bg-[#183252]/60 transition-colors rounded-[10px] px-2 cursor-pointer"
            >
              {ms.completed ? (
                <CheckCircle2 className="w-5 h-5 text-[#F5B942] mt-0.5 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p
                    className={`text-sm font-semibold ${
                      ms.completed ? 'text-[#94A3B8] line-through' : 'text-[#F1F5F9]'
                    }`}
                  >
                    {ms.title}
                  </p>
                  <span className="font-mono text-xs text-[#22D3EE] tabular-nums shrink-0">
                    {ms.weekRange}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">{ms.description}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Evaluation Criteria Rubric Table */}
      <section className="sp-card p-6">
        <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
          Evaluation Criteria & Hiring Bar
        </h2>
        <p className="text-xs text-[#94A3B8] mt-0.5">
          How your finished capstone is audited before being promoted to Verified Portfolio Proof
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E3A5F] text-xs font-medium text-[#94A3B8]">
                <th className="py-3 pr-4">Criterion</th>
                <th className="py-3 px-4 text-right">Weight</th>
                <th className="py-3 pl-4">Verification Benchmark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F] text-sm">
              {project.evaluationCriteria.map((row) => (
                <tr key={row.criterion} className="hover:bg-[#183252]/50 transition-colors">
                  <td className="py-3.5 pr-4 font-semibold text-[#F1F5F9] whitespace-nowrap">
                    {row.criterion}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-[#22D3EE] tabular-nums">
                    {row.weight}
                  </td>
                  <td className="py-3.5 pl-4 text-xs text-[#94A3B8] leading-relaxed">
                    {row.benchmark}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Submit Practical Project Work for AI Rubric Evaluation & Skill Verification */}
      <section className="sp-card p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
            Submit Project Evidence for AI Verification
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
            Describe your implementation, simulation results, measurements, or test benchmarks.
            Passing the rubric promotes demonstrated skills to Verified status in your persistent
            student profile.
          </p>
        </div>

        {projectEvalMessage && (
          <div className="p-3.5 rounded-[12px] bg-[#0B1A2E] border border-[#F5B942]/45 text-xs font-medium text-[#F5B942]">
            {projectEvalMessage}
          </div>
        )}

        <form onSubmit={handleEvaluateProjectSubmission} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Technical Implementation &amp; Verification Summary
            </label>
            <textarea
              rows={4}
              required
              minLength={20}
              placeholder="Summarize your architecture, schematics/simulations, hardware measurements, test coverage, and benchmark results..."
              value={submissionSummary}
              onChange={(e) => setSubmissionSummary(e.target.value)}
              className="sp-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Repository, Simulation, or Documentation URL (optional, https://)
            </label>
            <input
              type="url"
              placeholder="https://github.com/..."
              value={artifactUrl}
              onChange={(e) => setArtifactUrl(e.target.value)}
              className="sp-input w-full px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={confirmEvalSubmit}
              onChange={(e) => setConfirmEvalSubmit(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-[#1E3A5F] bg-[#0B1A2E] accent-[#14B8A6]"
            />
            <span>
              I confirm this submission represents my completed engineering work and authorize
              SkillPilot AI to record the evaluation and update my verified skill profile.
            </span>
          </label>

          <button
            type="submit"
            disabled={isEvaluatingProject || !confirmEvalSubmit || submissionSummary.trim().length < 20}
            className="sp-btn-primary px-4 py-2.5 text-sm disabled:opacity-40 cursor-pointer"
          >
            {isEvaluatingProject ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>
              {isEvaluatingProject
                ? 'Evaluating Project Submission...'
                : 'Submit & Evaluate with AI'}
            </span>
          </button>
        </form>

        {projectSubmissions.length > 0 && (
          <div className="pt-4 border-t border-[#1E3A5F] space-y-3">
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              Evaluated Project History ({projectSubmissions.length})
            </h3>
            <div className="space-y-3">
              {projectSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#F1F5F9]">{sub.projectTitle}</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        sub.evaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                      }`}
                    >
                      {sub.evaluation.overallScore}/100 ·{' '}
                      {sub.evaluation.passedVerificationBar ? 'Verified' : 'Needs Revision'}
                    </span>
                  </div>
                  <p className="text-[#CBD5E1] leading-relaxed">{sub.evaluation.evaluatorFeedback}</p>
                  {sub.evaluation.verifiedSkillsEarned.length > 0 && (
                    <p className="text-[#94A3B8]">
                      <span className="font-semibold text-[#F1F5F9]">Skills Evaluated: </span>
                      {sub.evaluation.verifiedSkillsEarned
                        .map((s) => `${s.skill} (${s.verifiedScore}%)`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <JourneyBar currentPage="projects" onNavigate={onNavigate} />
    </div>
  );
}
