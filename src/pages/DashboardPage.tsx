import { useMemo, useState } from 'react';
import {
  ArrowRight,
  FileText,
  TrendingUp,
  FolderKanban,
  Map,
  Bot,
  Loader2,
  Award,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  Cpu,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  AcademicCategoryId,
  ActivityEntry,
  AgentSessionState,
  AssessmentResult,
  PageId,
  RecommendedProject,
  ResumeData,
  RoadmapPhase,
  SkillGapItem,
  StudentProfile,
} from '../types';
import { generateCareerReadinessReportViaAgent } from '../services/agentApiClient';
import { useStudentProfile } from '../context/StudentProfileContext';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { JourneyBar } from '../components/JourneyBar';
import { DashboardWelcomeHeader } from '../components/dashboard/DashboardWelcomeHeader';
import { DisciplineWorkspaceCard } from '../components/dashboard/DisciplineWorkspaceCard';
import { CareerReadinessCard } from '../components/dashboard/CareerReadinessCard';
import { AssessmentProgressCard } from '../components/dashboard/AssessmentProgressCard';
import { RecentActivitiesCard } from '../components/dashboard/RecentActivitiesCard';

interface DashboardPageProps {
  profile: StudentProfile;
  resume: ResumeData;
  assessment: AssessmentResult | null;
  gapItems: SkillGapItem[];
  readinessScore: number;
  project: RecommendedProject;
  roadmapPhases: RoadmapPhase[];
  activities: ActivityEntry[];
  agentSession?: AgentSessionState | null;
  onSyncAgentSession?: (session: AgentSessionState) => void;
  onQuickSwitchCategory?: (category: AcademicCategoryId) => void;
  onNavigate: (page: PageId) => void;
}

export function DashboardPage({
  profile,
  resume,
  assessment,
  gapItems,
  readinessScore,
  project,
  roadmapPhases,
  activities,
  agentSession,
  onSyncAgentSession,
  onQuickSwitchCategory,
  onNavigate,
}: DashboardPageProps) {
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const { profile: ctxProfile, identity } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const savedTargetCareer = identity.targetCareerRole;
  const disciplineLabel = identity.displayDiscipline;
  const intelligence = agentSession?.studentIntelligence;
  const readinessReport = intelligence?.careerReadinessReport ?? null;
  const persistedSkills = intelligence?.skillProfile ?? [];
  const verifiedSkillsCount = persistedSkills.filter(
    (s) => s.status === 'verified' && s.verifiedScore > 0
  ).length;
  const demonstratedSkillsCount = persistedSkills.filter(
    (s) => s.status === 'demonstrated' && s.demonstratedScore > 0
  ).length;
  const evaluatedProjectsCount = intelligence?.projectSubmissions?.length ?? 0;
  const verifiedProjectsCount = (intelligence?.projectSubmissions ?? []).filter(
    (p) => p.evaluation.passedVerificationBar
  ).length;
  const evaluatedCircuitsCount = intelligence?.circuitSubmissions?.length ?? 0;
  const latestProgress = intelligence?.latestProgress ?? null;

  const mergedActivities = useMemo<ActivityEntry[]>(() => {
    const agentActs: ActivityEntry[] = (agentSession?.activities ?? []).slice(0, 6).map((evt) => {
      const categoryMap: Record<string, ActivityEntry['category']> = {
        resume_intelligence: 'Resume',
        practical_assessment: 'Assessment',
        skill_gap_reasoning: 'Skill Gap',
        project_recommendation: 'Project',
        learning_roadmap: 'Roadmap',
      };
      return {
        id: evt.id,
        category: categoryMap[evt.stage] ?? 'Skill Gap',
        title: evt.label,
        detail: evt.detail,
        timestamp: new Date(evt.timestamp).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
    });
    return agentActs.length > 0 ? [...agentActs, ...activities].slice(0, 8) : activities;
  }, [agentSession?.activities, activities]);

  const handleGenerateReadinessReport = async () => {
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      const res = await generateCareerReadinessReportViaAgent({
        roleTitle: savedTargetCareer || disciplineLabel,
      });
      onSyncAgentSession?.(res.session);
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Unable to generate career readiness report.'
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const provenCount = gapItems.filter((g) => g.category === 'proven-in-demand').length;
  const claimedUnprovenCount = gapItems.filter((g) => g.category === 'claimed-not-proven').length;
  const untestedCount = gapItems.filter((g) => g.category === 'in-demand-not-tested').length;

  const totalTasks = roadmapPhases.reduce((acc, p) => acc + p.tasks.length, 0);
  const completedTasks = roadmapPhases.reduce(
    (acc, p) =>
      acc +
      p.tasks.filter((t) =>
        t.status ? t.status === 'verified' : Boolean(t.completed)
      ).length,
    0
  );
  const roadmapPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const topGap = gapItems[0];

  const chartData = gapItems.slice(0, 6).map((item) => ({
    skill: item.skill.length > 14 ? `${item.skill.slice(0, 13)}…` : item.skill,
    fullSkill: item.skill,
    Claimed: item.claimedScore,
    Demonstrated: item.demonstratedScore,
    Market: item.marketDemandScore,
  }));

  const nextAction =
    resume.status !== 'Analyzed'
      ? {
          title: 'Upload Your Resume for Skill Extraction',
          description: 'Start by mapping your claimed technical skills and engineering history.',
          buttonLabel: 'Open Resume Intelligence',
          target: 'resume' as PageId,
        }
      : !assessment
        ? {
            title: 'Complete Your Practical Role Assessment',
            description: 'Verify claimed skills with coding, debugging, and architecture exercises.',
            buttonLabel: 'Start Practical Assessment',
            target: 'assessment' as PageId,
          }
        : project.status === 'Recommended'
          ? {
              title: `Launch Recommended Project for ${topGap?.skill ?? 'Top Skill Gap'}`,
              description: `Your highest-priority gap (${topGap?.gapScore ?? 45} gap score) can be closed by starting "${project.title}".`,
              buttonLabel: 'Review & Start Project',
              target: 'projects' as PageId,
            }
          : {
              title: 'Continue Your 90-Day Learning Roadmap',
              description: `You have completed ${completedTasks} of ${totalTasks} roadmap milestones. Keep building momentum toward recruiter readiness.`,
              buttonLabel: 'Open Learning Roadmap',
              target: 'roadmap' as PageId,
            };

  return (
    <div className="space-y-8">
      {/* Modular Welcome Header */}
      <DashboardWelcomeHeader
        profile={activeProfile}
        primaryActionLabel={nextAction.buttonLabel}
        primaryActionTarget={nextAction.target}
        onNavigate={onNavigate}
      />

      {!identity.hasCompleteAcademicIdentity && (
        <MissingProfileInlinePrompt pageName="Dashboard" compact />
      )}

      {/* Dynamic Discipline-Specific Workspace */}
      <DisciplineWorkspaceCard
        profile={activeProfile}
        onNavigate={onNavigate}
        onQuickSwitchCategory={onQuickSwitchCategory}
      />

      {/* Primary Modular Dashboard Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 flex flex-col">
          <div className="flex-1 flex flex-col [&>article]:flex-1">
            <CareerReadinessCard
              readinessScore={readinessScore}
              provenCount={provenCount}
              totalTrackedSkills={gapItems.length}
              resumeAnalyzed={resume.status === 'Analyzed'}
              roadmapPct={roadmapPct}
              onNavigate={onNavigate}
            />
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col">
          <div className="flex-1 flex flex-col [&>article]:flex-1">
            <AssessmentProgressCard assessment={assessment} onNavigate={onNavigate} />
          </div>
        </div>

        {/* Resume Analysis Status + Market Demand Stacked Panel */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <article className="sp-card-hover p-6 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#94A3B8]">Resume Analysis Status</span>
              <FileText className="w-4 h-4 text-[#14B8A6]" />
            </div>
            <div className="mt-3">
              <p className="font-display text-xl font-bold text-[#F1F5F9] flex items-center gap-2">
                <span>{resume.status}</span>
                {resume.status === 'Analyzed' && (
                  <CheckCircle2 className="w-4 h-4 text-[#F5B942]" />
                )}
              </p>
              <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                {resume.status === 'Not Uploaded' || !resume.fileName
                  ? 'No resume uploaded yet — upload yours to map claimed skills'
                  : `${resume.claimedSkills.length} technical claims extracted · ${resume.fileName}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('resume')}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors self-start cursor-pointer"
            >
              <span>Manage resume</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          <article className="sp-card-hover p-6 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#94A3B8]">Current Market Demand</span>
              <TrendingUp className="w-4 h-4 text-[#22D3EE]" />
            </div>
            <div className="mt-3">
              <p className="font-mono text-xl font-bold text-[#22D3EE] truncate">
                {savedTargetCareer || 'Select Target Role'}
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {disciplineLabel} · {gapItems.length} domain benchmarks tracked
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('market')}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors self-start cursor-pointer"
            >
              <span>Explore market intelligence</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        </div>
      </section>

      {/* Persisted Student Intelligence & Progress Analytics Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sp-card-hover p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>{identity.isEngineering ? 'Engineering Branch' : 'Academic Discipline'}</span>
            <Cpu className="w-4 h-4 text-[#14B8A6]" />
          </div>
          <p className="mt-1.5 text-sm font-bold text-[#F1F5F9] truncate">{disciplineLabel}</p>
          <p className="mt-0.5 text-xs text-[#94A3B8] truncate">
            {identity.academicCategoryLabel} ·{' '}
            {activeProfile.academicYear ||
              activeProfile.semester ||
              identity.skillLevel}
          </p>
        </div>

        <div className="sp-card-hover p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Verified Skill Evidence</span>
            <CheckCircle2 className="w-4 h-4 text-[#F5B942]" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold text-[#F1F5F9] tabular-nums">
            <span className="text-[#F5B942]">{verifiedSkillsCount}</span> verified ·{' '}
            {demonstratedSkillsCount} assessed
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {persistedSkills.length} total skills tracked in agent memory
          </p>
        </div>

        <div className="sp-card-hover p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Evaluated Projects & Labs</span>
            <FolderKanban className="w-4 h-4 text-[#22D3EE]" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold text-[#F1F5F9] tabular-nums">
            {evaluatedProjectsCount} project{evaluatedProjectsCount === 1 ? '' : 's'} ·{' '}
            {evaluatedCircuitsCount} circuit lab{evaluatedCircuitsCount === 1 ? '' : 's'}
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            <span className="text-[#F5B942] font-semibold">{verifiedProjectsCount}</span> passed
            verification bar
          </p>
        </div>

        <div className="sp-card-hover p-4">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Longitudinal Progress</span>
            <TrendingUp className="w-4 h-4 text-[#14B8A6]" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold text-[#22D3EE] tabular-nums capitalize">
            {latestProgress?.trend ?? 'baseline'}
            {typeof latestProgress?.scoreDelta === 'number'
              ? ` (${latestProgress.scoreDelta >= 0 ? '+' : ''}${latestProgress.scoreDelta}%)`
              : ''}
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {intelligence?.assessmentHistory?.length ?? 0} persisted assessment attempt(s)
          </p>
        </div>
      </section>

      {/* Main Analytics Split: Three-Way Comparison Chart + Recommended Next Action */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 sp-card p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                Three-Way Skill Alignment Snapshot
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Claimed (Resume) vs Demonstrated (Assessment) vs Market Demand ({savedTargetCareer || disciplineLabel})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('skill-gap')}
              className="text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              Full Gap Analysis →
            </button>
          </div>

          <div className="mt-5 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" vertical={false} />
                <XAxis
                  dataKey="skill"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={{ stroke: '#1E3A5F' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(20, 184, 166, 0.08)' }}
                  contentStyle={{
                    backgroundColor: '#0B1A2E',
                    border: '1px solid #1E3A5F',
                    borderRadius: '10px',
                    color: '#F1F5F9',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: '#F1F5F9' }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullSkill ?? ''}
                />
                <Bar dataKey="Claimed" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="Demonstrated" fill="#14B8A6" radius={[4, 4, 0, 0]} maxBarSize={18} />
                <Bar dataKey="Market" fill="#22D3EE" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-4 border-t border-[#1E3A5F] flex flex-wrap items-center gap-6 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 bg-[#64748B] inline-block rounded-[2px]" />
              Claimed (Resume)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 bg-[#14B8A6] inline-block rounded-[2px]" />
              Demonstrated (Assessment)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 bg-[#22D3EE] inline-block rounded-[2px]" />
              Market Demand
            </span>
          </div>
        </div>

        {/* Right 5 cols: Recommended Next Action + Skill Gap Summary */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="sp-card-hover p-6 bg-gradient-to-br from-[#132741] to-[#0E2038]">
            <p className="text-xs font-semibold text-[#14B8A6]">Recommended Next Action</p>
            <h2 className="mt-2 font-display text-lg font-bold text-[#F1F5F9] leading-snug">
              {nextAction.title}
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">{nextAction.description}</p>
            <button
              type="button"
              onClick={() => onNavigate(nextAction.target)}
              className="sp-btn-primary mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm cursor-pointer"
            >
              <span>{nextAction.buttonLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="sp-card p-6 flex-1">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#F1F5F9]">Skill-Gap Summary</h2>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                {gapItems.length} tracked
              </span>
            </div>

            <div className="mt-4 divide-y divide-[#1E3A5F]">
              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#F5B942]">Proven and In Demand</p>
                  <p className="text-xs text-[#94A3B8]">Verified strengths ready for recruiters</p>
                </div>
                <span className="font-mono text-lg font-bold text-[#F5B942] tabular-nums">
                  {provenCount}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#22D3EE]">Claimed but Not Proven</p>
                  <p className="text-xs text-[#94A3B8]">Resume claims scoring below benchmark</p>
                </div>
                <span className="font-mono text-lg font-bold text-[#22D3EE] tabular-nums">
                  {claimedUnprovenCount}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#14B8A6]">In Demand, Not Yet Tested</p>
                  <p className="text-xs text-[#94A3B8]">High-demand market requirements to add</p>
                </div>
                <span className="font-mono text-lg font-bold text-[#14B8A6] tabular-nums">
                  {untestedCount}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Split: Active Project & Roadmap Progress + Modular Recent Activities Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 sp-card-hover p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                Active Project & 90-Day Progress
              </h2>
              <Map className="w-4 h-4 text-[#14B8A6]" />
            </div>

            <div className="mt-5 pb-5 border-b border-[#1E3A5F]">
              <p className="text-xs text-[#94A3B8]">
                Capstone Recommendation ·{' '}
                <span className="text-[#F5B942] font-semibold">{project.status}</span>
              </p>
              <p className="mt-1 font-display text-base font-bold text-[#F1F5F9]">
                {project.title}
              </p>
              <p className="mt-1.5 text-xs text-[#94A3B8]">
                Primary target gap:{' '}
                <span className="font-semibold text-[#F1F5F9]">{project.targetGapSkill}</span> ·{' '}
                {project.duration} · {project.difficulty}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors cursor-pointer"
              >
                <FolderKanban className="w-3.5 h-3.5" />
                <span>Open Project Brief</span>
              </button>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#94A3B8]">90-Day Roadmap Completion</span>
                <span className="font-mono font-semibold text-[#F1F5F9] tabular-nums">
                  {completedTasks}/{totalTasks} tasks ({roadmapPct}%)
                </span>
              </div>
              <div className="mt-2 h-2 w-full bg-[#0B1A2E] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
                  style={{ width: `${roadmapPct}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => onNavigate('roadmap')}
                className="mt-3 text-xs font-semibold text-[#22D3EE] hover:text-[#F1F5F9] transition-colors cursor-pointer"
              >
                Continue 90-Day Roadmap →
              </button>
            </div>
          </div>
        </div>

        {/* Modular Recent Activities Card */}
        <div className="lg:col-span-7 flex flex-col [&>article]:flex-1">
          <RecentActivitiesCard activities={mergedActivities} onNavigate={onNavigate} />
        </div>
      </section>

      {/* Step 6: Evidence-Based Career Readiness Report */}
      <section className="sp-card p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#1E3A5F]">
          <div>
            <p className="text-xs font-semibold text-[#F5B942] flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" />
              <span>Step 6 · Evidence-Based Career Readiness Intelligence</span>
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-[#F1F5F9]">
              {identity.academicCategoryLabel} Role Fit, Missing Competencies & Internships
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Synthesized directly from your persisted skill profile, assessments, evaluated
              projects, and practical challenges for {disciplineLabel}.
            </p>
          </div>
          <button
            type="button"
            disabled={isGeneratingReport}
            onClick={() => void handleGenerateReadinessReport()}
            className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs disabled:opacity-50 self-start md:self-auto cursor-pointer"
          >
            {isGeneratingReport ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Bot className="w-4 h-4" />
            )}
            <span>
              {isGeneratingReport
                ? 'Analyzing Persisted Evidence...'
                : readinessReport
                  ? 'Refresh Readiness Report'
                  : 'Generate Career Readiness Report'}
            </span>
          </button>
        </div>

        {reportError && (
          <div className="p-3.5 rounded-[10px] bg-red-950/60 border border-red-400/40 flex items-center gap-2 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{reportError}</span>
          </div>
        )}

        {readinessReport ? (
          <div className="space-y-5">
            <div className="p-4 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#22D3EE]">
                  {readinessReport.engineeringBranch}
                  {readinessReport.semester ? ` · ${readinessReport.semester}` : ''} ·{' '}
                  <span className="text-[#F5B942]">{readinessReport.readinessBand}</span>
                </p>
                <p className="text-sm text-[#F1F5F9] leading-relaxed">
                  {readinessReport.executiveSummary}
                </p>
                <p className="text-xs text-[#94A3B8]">{readinessReport.evidenceBasisNote}</p>
              </div>
              <div className="shrink-0 lg:text-right">
                <p className="text-xs text-[#94A3B8]">Evidence-Based Score</p>
                <p className="font-mono text-3xl font-bold text-[#22D3EE] tabular-nums">
                  {readinessReport.overallReadinessScore}/100
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {readinessReport.targetRoleMatches.map((m) => (
                <div
                  key={m.roleTitle}
                  className="p-4 rounded-[12px] bg-[#0B1A2E]/70 border border-[#1E3A5F] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#F1F5F9]">{m.roleTitle}</h3>
                    <span className="font-mono text-xs font-bold text-[#22D3EE] tabular-nums">
                      {m.fitPercentage}% fit
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">{m.rationale}</p>
                  <div className="text-[11px] text-[#94A3B8] pt-2 border-t border-[#1E3A5F] space-y-1">
                    <p>
                      <strong className="text-[#F5B942]">Matched:</strong>{' '}
                      {m.matchedSkills.join(', ') || 'Needs initial assessment proof'}
                    </p>
                    <p>
                      <strong className="text-[#22D3EE]">Missing:</strong>{' '}
                      {m.missingCompetencies.join(', ') || 'None critical'}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-4 rounded-[12px] bg-[#0B1A2E]/70 border border-[#1E3A5F] space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9] flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#14B8A6]" />
                  <span>Recommended Internships & Lab Opportunities</span>
                </h3>
                <div className="divide-y divide-[#1E3A5F] text-xs">
                  {readinessReport.recommendedInternshipsAndOpportunities.map((opp) => (
                    <div key={opp.title} className="py-2.5">
                      <p className="font-semibold text-[#F1F5F9]">
                        {opp.title}{' '}
                        <span className="font-normal text-[#22D3EE]">({opp.opportunityType})</span>
                      </p>
                      <p className="text-[#94A3B8] mt-0.5">{opp.whySuitable}</p>
                      <p className="text-[11px] text-[#94A3B8]/80 mt-0.5">
                        Domains: {opp.targetCompaniesOrDomains} · Req: {opp.readinessRequirement}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-[12px] bg-[#0B1A2E]/70 border border-[#1E3A5F] space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9]">
                  Tiered Next Projects & Reassessment Plan
                </h3>
                <div className="divide-y divide-[#1E3A5F] text-xs">
                  {readinessReport.recommendedNextProjects.map((proj) => (
                    <div key={proj.title} className="py-2">
                      <p className="font-semibold text-[#F1F5F9]">
                        {proj.title}{' '}
                        <span className="font-mono text-[11px] text-[#14B8A6]">[{proj.level}]</span>
                      </p>
                      <p className="text-[#94A3B8] mt-0.5">
                        Target: {proj.targetGap} · Proof: {proj.expectedProof}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="pt-2.5 border-t border-[#1E3A5F] text-xs text-[#94A3B8]">
                  <strong className="text-[#F1F5F9]">Reassessment Schedule: </strong>
                  {readinessReport.reassessmentPlan}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-[12px] bg-[#0B1A2E]/70 border border-dashed border-[#1E3A5F] text-xs text-[#94A3B8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              Generate your Step 6 Career Readiness Report to evaluate your persisted skills,
              assessments, and projects against target {disciplineLabel} roles and internship
              tracks.
            </span>
            <button
              type="button"
              onClick={() => onNavigate('assessment')}
              className="text-[#22D3EE] font-semibold hover:text-[#14B8A6] whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              Verify skills first →
            </button>
          </div>
        )}
      </section>

      <JourneyBar currentPage="dashboard" onNavigate={onNavigate} />
    </div>
  );
}
