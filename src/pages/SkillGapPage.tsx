import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Compass,
  Layers,
  Bot,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  AgentSessionState,
  AssessmentResult,
  CareerRoleId,
  GapCategory,
  PageId,
  ResumeData,
  SkillGapItem,
  StudentProfile,
} from '../types';
import { fetchMarketIntelligenceSnapshot } from '../services/olostepService';
import { runSkillGapReasoningViaAgent } from '../services/agentApiClient';
import { useStudentProfile } from '../context/StudentProfileContext';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { N8nWorkflowActionCard } from '../components/N8nWorkflowActionCard';
import { JourneyBar } from '../components/JourneyBar';

interface SkillGapPageProps {
  roleId: CareerRoleId;
  profile?: StudentProfile;
  resume: ResumeData;
  assessment: AssessmentResult | null;
  gapItems: SkillGapItem[];
  aiGapReport?: AgentSessionState['memory']['skillGapReport'];
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

const CATEGORY_META: Record<
  GapCategory,
  {
    title: string;
    subtitle: string;
    textAccent: string;
    shortLabel: string;
  }
> = {
  'proven-in-demand': {
    title: 'Proven and In Demand',
    subtitle: 'Skills verified through practical assessments that align directly with current hiring demand.',
    textAccent: 'text-[#F5B942]',
    shortLabel: 'Proven & In Demand',
  },
  'claimed-not-proven': {
    title: 'Claimed but Not Proven',
    subtitle: 'Skills listed on your resume that are untested or scored below threshold—requires practical proof, not assumed weakness.',
    textAccent: 'text-[#22D3EE]',
    shortLabel: 'Claimed, Not Proven',
  },
  'in-demand-not-tested': {
    title: 'In Demand, Not Yet Tested',
    subtitle: 'High-frequency market requirements absent from completed assessments—untested evidence, not confirmed inability.',
    textAccent: 'text-[#14B8A6]',
    shortLabel: 'In Demand, Untested',
  },
  'demonstrated-less-relevant': {
    title: 'Demonstrated, Lower Demand',
    subtitle: 'Verified strengths that appear less frequently in postings for your currently selected target role.',
    textAccent: 'text-[#94A3B8]',
    shortLabel: 'Proven, Lower Demand',
  },
};

export function SkillGapPage({
  roleId,
  profile,
  resume,
  assessment,
  gapItems,
  aiGapReport,
  onSyncAgentSession,
  onNavigate,
}: SkillGapPageProps) {
  const { profile: ctxProfile, identity } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const [selectedCategory, setSelectedCategory] = useState<'all' | GapCategory>('all');
  const [isRunningAgent, setIsRunningAgent] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const targetRoleTitle =
    identity.targetCareerRole || identity.displayDiscipline || 'Target Career Not Set';

  const effectiveGapItems =
    aiGapReport && aiGapReport.items.length > 0 ? aiGapReport.items : gapItems;

  const grouped = useMemo(
    () => ({
      'proven-in-demand': effectiveGapItems.filter((g) => g.category === 'proven-in-demand'),
      'claimed-not-proven': effectiveGapItems.filter((g) => g.category === 'claimed-not-proven'),
      'in-demand-not-tested': effectiveGapItems.filter((g) => g.category === 'in-demand-not-tested'),
      'demonstrated-less-relevant': effectiveGapItems.filter(
        (g) => g.category === 'demonstrated-less-relevant'
      ),
    }),
    [effectiveGapItems]
  );

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'all') return effectiveGapItems;
    return grouped[selectedCategory];
  }, [effectiveGapItems, grouped, selectedCategory]);

  const radarData = useMemo(
    () =>
      effectiveGapItems.slice(0, 7).map((item) => ({
        skill: item.skill.length > 16 ? `${item.skill.slice(0, 15)}…` : item.skill,
        fullSkill: item.skill,
        Claimed: item.claimedScore,
        Demonstrated: item.demonstratedScore,
        Market: item.marketDemandScore,
      })),
    [effectiveGapItems]
  );

  const priorityChartData = useMemo(
    () =>
      effectiveGapItems
        .filter((i) => i.gapScore > 0)
        .slice(0, 6)
        .map((item) => ({
          skill: item.skill.length > 18 ? `${item.skill.slice(0, 17)}…` : item.skill,
          fullSkill: item.skill,
          GapScore: item.gapScore,
        })),
    [effectiveGapItems]
  );

  const topGap = effectiveGapItems[0];

  const handleRunAiReasoning = async () => {
    setIsRunningAgent(true);
    setAgentError(null);
    try {
      const marketSnapshot = fetchMarketIntelligenceSnapshot(roleId, activeProfile);
      const res = await runSkillGapReasoningViaAgent({
        roleTitle: targetRoleTitle,
        academicCategory: identity.academicCategory ?? undefined,
        degree: identity.degree || undefined,
        discipline: identity.discipline || undefined,
        specialisation: identity.specialisation || undefined,
        engineeringBranch: identity.engineeringBranch ?? undefined,
        claimedSkills: resume.claimedSkills.map((s) => ({
          name: s.name,
          claimedConfidence: s.claimedConfidence,
          sourceSection: s.sourceSection,
        })),
        demonstratedBySkill: assessment?.demonstratedBySkill ?? {},
        marketSkills: marketSnapshot.skills.map((m) => ({
          skill: m.skill,
          demandFrequency: m.demandFrequency,
          type: m.type,
        })),
        marketEvidenceLabel: `${identity.displayDiscipline} Benchmark Dataset`,
      });
      onSyncAgentSession(res.session);
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Unable to execute AI Skill Gap Reasoning.'
      );
    } finally {
      setIsRunningAgent(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Agent 05 · Four-Category Skill Gap Reasoning Engine
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Three-Way Skill Gap Analysis
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-3xl leading-relaxed">
            Triangulates <span className="font-semibold text-[#F1F5F9]">A. Claimed Skills</span>{' '}
            (Resume), <span className="font-semibold text-[#F1F5F9]">B. Demonstrated Skills</span>{' '}
            (Practical Assessment), and{' '}
            <span className="font-semibold text-[#F1F5F9]">C. Market-Demanded Skills</span> (
            {targetRoleTitle} · {identity.displayDiscipline}) without confusing untested areas with
            lack of ability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            disabled={isRunningAgent || !identity.hasCompleteAcademicIdentity}
            onClick={handleRunAiReasoning}
            className="sp-btn-secondary px-4 py-2.5 text-sm cursor-pointer disabled:opacity-50"
          >
            {isRunningAgent ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#22D3EE]" />
            ) : (
              <Bot className="w-4 h-4 text-[#22D3EE]" />
            )}
            <span>{isRunningAgent ? 'Running AI Audit...' : 'Run AI Gap Reasoning'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="sp-btn-primary px-4 py-2.5 text-sm cursor-pointer"
          >
            <span>Build Project for Top Gap</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!identity.hasCompleteAcademicIdentity && (
        <MissingProfileInlinePrompt pageName="Three-Way Skill Gap Analysis" />
      )}

      {agentError && (
        <div className="p-4 rounded-[12px] bg-red-950/60 border border-red-400/40 flex items-start gap-2.5 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
          <span>{agentError}</span>
        </div>
      )}

      {aiGapReport && (
        <section className="sp-card p-5 space-y-2.5 border-[#14B8A6]/40">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#F1F5F9]">
              Agent 05 Reasoning Report Active
              {aiGapReport.marketSourceType ? ` · Source: ${aiGapReport.marketSourceType}` : ''}
            </span>
            {aiGapReport.generatedAt && (
              <span className="font-mono text-[#94A3B8] tabular-nums">
                Generated {new Date(aiGapReport.generatedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">{aiGapReport.methodologyNote}</p>
          {aiGapReport.assumptionsAndUncertainty.length > 0 && (
            <div className="pt-2 border-t border-[#1E3A5F]">
              <p className="text-xs font-semibold text-[#F1F5F9]">
                Explicit Assumptions & Evidence Boundaries:
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-[#94A3B8] list-disc pl-4">
                {aiGapReport.assumptionsAndUncertainty.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Four Category Summary Strip */}
      <section className="sp-card grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#1E3A5F] overflow-hidden">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F5B942]">
              01 · Proven and In Demand
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#F5B942]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-[#F1F5F9] tabular-nums">
            {grouped['proven-in-demand'].length}
          </p>
          <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
            {CATEGORY_META['proven-in-demand'].subtitle}
          </p>
          <p className="mt-3 text-xs font-medium text-[#CBD5E1]">
            {grouped['proven-in-demand'].map((i) => i.skill).join(' · ') || 'None yet'}
          </p>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#22D3EE]">
              02 · Claimed but Not Proven
            </span>
            <AlertTriangle className="w-4 h-4 text-[#22D3EE]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-[#F1F5F9] tabular-nums">
            {grouped['claimed-not-proven'].length}
          </p>
          <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
            {CATEGORY_META['claimed-not-proven'].subtitle}
          </p>
          <p className="mt-3 text-xs font-medium text-[#CBD5E1]">
            {grouped['claimed-not-proven'].map((i) => i.skill).join(' · ') || 'None flagged'}
          </p>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#14B8A6]">
              03 · In Demand, Not Yet Tested
            </span>
            <Compass className="w-4 h-4 text-[#14B8A6]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-[#F1F5F9] tabular-nums">
            {grouped['in-demand-not-tested'].length}
          </p>
          <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
            {CATEGORY_META['in-demand-not-tested'].subtitle}
          </p>
          <p className="mt-3 text-xs font-medium text-[#CBD5E1]">
            {grouped['in-demand-not-tested'].map((i) => i.skill).join(' · ') || 'All covered'}
          </p>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#94A3B8]">
              04 · Proven, Lower Demand
            </span>
            <Layers className="w-4 h-4 text-[#94A3B8]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-[#F1F5F9] tabular-nums">
            {grouped['demonstrated-less-relevant'].length}
          </p>
          <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">
            {CATEGORY_META['demonstrated-less-relevant'].subtitle}
          </p>
          <p className="mt-3 text-xs font-medium text-[#CBD5E1]">
            {grouped['demonstrated-less-relevant'].map((i) => i.skill).join(' · ') || 'None'}
          </p>
        </div>
      </section>

      {/* Dual Visual Analytics: Radar Comparison + Gap Priority Score */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Three-Way Radar Comparison */}
        <div className="lg:col-span-7 sp-card-hover p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                A · B · C Triangulation Radar
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Overlapping Claimed (Resume), Demonstrated (Assessment), and Market Demand scores
              </p>
            </div>
          </div>

          <div className="mt-4 h-[330px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
                <PolarGrid stroke="#1E3A5F" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1A2E',
                    border: '1px solid #1E3A5F',
                    borderRadius: '10px',
                    color: '#F1F5F9',
                    fontSize: '12px',
                  }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullSkill ?? ''}
                />
                <Radar
                  name="A. Claimed (Resume)"
                  dataKey="Claimed"
                  stroke="#94A3B8"
                  fill="#64748B"
                  fillOpacity={0.22}
                />
                <Radar
                  name="B. Demonstrated (Assessment)"
                  dataKey="Demonstrated"
                  stroke="#14B8A6"
                  fill="#14B8A6"
                  fillOpacity={0.3}
                />
                <Radar
                  name="C. Market Demand"
                  dataKey="Market"
                  stroke="#22D3EE"
                  fill="#22D3EE"
                  fillOpacity={0.16}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-4 border-t border-[#1E3A5F] flex flex-wrap items-center gap-6 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 bg-[#64748B] inline-block rounded-[2px]" />
              A. Claimed (Resume)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 bg-[#14B8A6] inline-block rounded-[2px]" />
              B. Demonstrated (Assessment)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 bg-[#22D3EE] inline-block rounded-[2px]" />
              C. Market Demand
            </span>
          </div>
        </div>

        {/* Improvement Priority Score Ranking */}
        <div className="lg:col-span-5 sp-card-hover p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Improvement Priority Ranking
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Higher gap scores indicate larger discrepancies between market demand and verified
              performance
            </p>

            <div className="mt-5 h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={priorityChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={{ stroke: '#1E3A5F' }}
                    tickLine={false}
                  />
                  <YAxis
                    dataKey="skill"
                    type="category"
                    width={126}
                    tick={{ fill: '#CBD5E1', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1A2E',
                      border: '1px solid #1E3A5F',
                      borderRadius: '10px',
                      color: '#F1F5F9',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [`${value} / 100`, 'Priority Gap Score']}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullSkill ?? ''}
                  />
                  <Bar dataKey="GapScore" fill="#14B8A6" radius={[0, 4, 4, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {topGap && (
            <div className="mt-5 pt-4 border-t border-[#1E3A5F]">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                Top Recommended Focus
              </p>
              <p className="mt-1 text-sm font-bold text-[#F1F5F9]">
                {topGap.skill} · Gap Index {topGap.gapScore}/100
              </p>
              <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">{topGap.actionNote}</p>
            </div>
          )}
        </div>
      </section>

      {/* Detailed Three-Way Skill Matrix Table */}
      <section className="sp-card p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#1E3A5F]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Complete Three-Way Diagnostic Matrix
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Filter by verification category to plan assessments and portfolio projects
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px] self-start">
            {(
              [
                { id: 'all', label: `All (${effectiveGapItems.length})` },
                {
                  id: 'proven-in-demand',
                  label: `Proven (${grouped['proven-in-demand'].length})`,
                },
                {
                  id: 'claimed-not-proven',
                  label: `Claimed, Unproven (${grouped['claimed-not-proven'].length})`,
                },
                {
                  id: 'in-demand-not-tested',
                  label: `Untested Demand (${grouped['in-demand-not-tested'].length})`,
                },
                {
                  id: 'demonstrated-less-relevant',
                  label: `Lower Demand (${grouped['demonstrated-less-relevant'].length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === tab.id
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E3A5F] text-xs font-medium text-[#94A3B8]">
                <th className="py-3 pr-4">Skill & Evidence</th>
                <th className="py-3 px-3">Classification</th>
                <th className="py-3 px-3 text-right">A. Claimed</th>
                <th className="py-3 px-3 text-right">B. Demonstrated</th>
                <th className="py-3 px-3 text-right">C. Market</th>
                <th className="py-3 px-3 text-right">Gap Score</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 pl-3 text-right">Next Step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F] text-sm">
              {visibleItems.map((item) => {
                const catMeta = CATEGORY_META[item.category];
                return (
                  <tr key={item.skill} className="hover:bg-[#183252]/60 transition-colors align-top">
                    <td className="py-4 pr-4">
                      <p className="font-semibold text-[#F1F5F9]">{item.skill}</p>
                      <p className="mt-0.5 text-xs text-[#94A3B8] max-w-xs leading-relaxed">
                        {item.actionNote}
                      </p>
                      {(item.currentProficiencyEvidence || item.evidenceSource) && (
                        <p className="mt-1 text-[11px] text-[#94A3B8]/80 max-w-xs leading-relaxed">
                          {item.currentProficiencyEvidence
                            ? `Evidence: ${item.currentProficiencyEvidence}`
                            : ''}
                          {item.evidenceSource ? ` · ${item.evidenceSource}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-3">
                      <span className={`text-xs font-semibold ${catMeta.textAccent}`}>
                        {catMeta.shortLabel}
                      </span>
                    </td>
                    <td className="py-4 px-3 text-right font-mono text-xs text-[#CBD5E1] tabular-nums">
                      {item.isClaimed ? 'Self-Reported' : '—'}
                    </td>
                    <td className="py-4 px-3 text-right font-mono text-xs font-semibold text-[#14B8A6] tabular-nums">
                      {item.demonstratedScore > 0 ? `${item.demonstratedScore}%` : 'Not Assessed'}
                    </td>
                    <td className="py-4 px-3 text-right font-mono text-xs text-[#22D3EE] tabular-nums">
                      {item.marketDemandScore}%
                    </td>
                    <td className="py-4 px-3 text-right font-mono text-xs font-bold text-[#F1F5F9] tabular-nums">
                      {item.gapScore}
                    </td>
                    <td className="py-4 px-3 text-xs font-semibold">
                      <span
                        className={
                          item.priority === 'Critical'
                            ? 'text-red-300'
                            : item.priority === 'High'
                              ? 'text-[#22D3EE]'
                              : item.priority === 'Moderate'
                                ? 'text-[#CBD5E1]'
                                : 'text-[#F5B942]'
                        }
                      >
                        {item.priority}
                      </span>
                    </td>
                    <td className="py-4 pl-3 text-right whitespace-nowrap">
                      {item.category === 'proven-in-demand' ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('employer')}
                          className="text-xs font-semibold text-[#F5B942] hover:text-[#FCD34D] transition-colors cursor-pointer"
                        >
                          Match Employers →
                        </button>
                      ) : item.category === 'claimed-not-proven' ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('projects')}
                          className="text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors cursor-pointer"
                        >
                          Close via Project →
                        </button>
                      ) : item.category === 'demonstrated-less-relevant' ? (
                        <button
                          type="button"
                          onClick={() => onNavigate('market')}
                          className="text-xs font-semibold text-[#94A3B8] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                        >
                          Compare Role Fit →
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate('assessment')}
                          className="text-xs font-semibold text-[#14B8A6] hover:text-[#22D3EE] transition-colors cursor-pointer"
                        >
                          Test in Assessment →
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <N8nWorkflowActionCard
        allowedActions={['skill_gap']}
        defaultAction="skill_gap"
        title="n8n AI Skill Gap Deep-Dive"
        subtitle="Send your verified Supabase degree, branch, skills, and target role to your n8n AI workflow for prioritized skill-gap guidance."
        onSyncAgentSession={onSyncAgentSession}
      />

      <JourneyBar currentPage="skill-gap" onNavigate={onNavigate} />
    </div>
  );
}
