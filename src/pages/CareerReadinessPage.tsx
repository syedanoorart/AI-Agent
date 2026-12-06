import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Compass,
  FileText,
  Loader2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type {
  AgentSessionState,
  AssessmentResult,
  CareerRoleId,
  PageId,
  StudentProfile,
} from '../types';
import { generateCareerReadinessReportViaAgent } from '../services/agentApiClient';
import { deriveLegacyRoleBucket } from '../utils/academicProfileResolver';
import { useStudentProfile } from '../context/StudentProfileContext';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { SearchableCareerRoleSelect } from '../components/SearchableCareerRoleSelect';
import { N8nWorkflowActionCard } from '../components/N8nWorkflowActionCard';
import { MarketIntelligencePage } from './MarketIntelligencePage';
import { EmployerIntelligencePage } from './EmployerIntelligencePage';

interface CareerReadinessPageProps {
  profile: StudentProfile;
  assessment: AssessmentResult | null;
  readinessScore: number;
  agentSession: AgentSessionState | null;
  onRoleChange: (roleId: CareerRoleId) => void;
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

type ReadinessTab = 'report' | 'market' | 'employers';

export function CareerReadinessPage({
  profile,
  assessment,
  readinessScore,
  agentSession,
  onRoleChange,
  onSyncAgentSession,
  onNavigate,
}: CareerReadinessPageProps) {
  const { profile: ctxProfile, identity, updateTargetCareerRole } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const [activeTab, setActiveTab] = useState<ReadinessTab>('report');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSwitchingRole, setIsSwitchingRole] = useState(false);
  const [showCrossDisciplinary, setShowCrossDisciplinary] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const disciplineLabel = identity.displayDiscipline;
  const report = agentSession?.studentIntelligence?.careerReadinessReport ?? null;

  const targetRoleDisplay = identity.targetCareerRole || identity.matchedRoles[0] || disciplineLabel;

  // Degree- & discipline-matched target roles directly from the student's updated profile
  const matchedTrackRoles = useMemo(() => {
    const list: string[] = [];
    for (const r of identity.matchedRoles) {
      if (!list.some((x) => x.toLowerCase() === r.toLowerCase())) list.push(r);
      if (list.length >= 5) break;
    }
    const activeRole = identity.targetCareerRole;
    if (
      activeRole &&
      !list.some((x) => x.toLowerCase() === activeRole.toLowerCase())
    ) {
      list.unshift(activeRole);
    }
    return list;
  }, [identity.matchedRoles, identity.targetCareerRole]);

  const handleSelectRole = async (roleTitle: string) => {
    const trimmed = roleTitle.trim();
    if (!trimmed || trimmed.toLowerCase() === targetRoleDisplay.toLowerCase()) return;
    setIsSwitchingRole(true);
    setErrorMsg(null);
    try {
      onRoleChange(deriveLegacyRoleBucket(trimmed));
      await updateTargetCareerRole(trimmed);
      setShowCrossDisciplinary(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to switch target role.');
    } finally {
      setIsSwitchingRole(false);
    }
  };

  const handleGenerateReport = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await generateCareerReadinessReportViaAgent({
        roleTitle: targetRoleDisplay,
        academicCategory: identity.academicCategory ?? undefined,
        degree: identity.degree || undefined,
        discipline: identity.discipline || identity.displayDiscipline || undefined,
        specialisation: identity.specialisation || undefined,
        engineeringBranch: identity.engineeringBranch ?? undefined,
      });
      onSyncAgentSession(res.session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate career readiness report.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="sp-card sp-hero-grid p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F5B942] flex items-center gap-2">
              <Award className="w-4 h-4" />
              <span>Career Readiness Intelligence · {identity.academicCategoryLabel}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
              Prove Your Readiness for {targetRoleDisplay}
            </h1>
            <p className="text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
              Synthesize verified skills, assessments, projects, live market trends, and hiring
              companies for <span className="text-[#F1F5F9] font-medium">{disciplineLabel}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] text-right">
              <p className="text-[11px] text-[#94A3B8]">Current Readiness</p>
              <p className="font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">
                {readinessScore}/100
              </p>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]">
              <button
                type="button"
                onClick={() => setActiveTab('report')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                  activeTab === 'report'
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Readiness Audit</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('market')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                  activeTab === 'market'
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Market Trends</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('employers')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                  activeTab === 'employers'
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Hiring Companies</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {!identity.hasCompleteAcademicIdentity && (
        <MissingProfileInlinePrompt pageName="Career Readiness" />
      )}

      {identity.hasCompleteAcademicIdentity && activeTab === 'report' && matchedTrackRoles.length > 0 && (
        <div className="sp-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <BookOpen className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>
                Roles matched to your profile:{' '}
                <strong className="text-[#F1F5F9]">
                  {identity.degree ? `${identity.degree} · ` : ''}
                  {disciplineLabel}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isSwitchingRole && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Syncing…</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowCrossDisciplinary((v) => !v)}
                className="sp-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{showCrossDisciplinary ? 'Hide Switcher' : 'Explore Other Roles'}</span>
              </button>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Degree-matched target roles for Career Readiness"
          >
            {matchedTrackRoles.map((roleTitle) => {
              const active = roleTitle.toLowerCase() === targetRoleDisplay.toLowerCase();
              return (
                <button
                  key={roleTitle}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={isSwitchingRole}
                  onClick={() => void handleSelectRole(roleTitle)}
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
              <SearchableCareerRoleSelect
                value={targetRoleDisplay}
                onChange={(nextRole) => {
                  void handleSelectRole(nextRole);
                }}
                matchedRoles={identity.matchedRoles}
                disciplineLabel={disciplineLabel}
                placeholder="Search any non-medical career role…"
              />
            </div>
          )}
        </div>
      )}

      {activeTab === 'report' && (
        <section className="sp-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#1E3A5F]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                Step 6 · Evidence-Weighted Career Readiness Report
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                Evaluates your verified proof, practical assessments, and projects against target{' '}
                {disciplineLabel} roles and internship tracks.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('resume')}
                className="sp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#22D3EE]" />
                <span>Resume & PDF Export</span>
              </button>
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerateReport()}
                className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Bot className="w-4 h-4" />
                )}
                <span>
                  {isGenerating
                    ? 'Evaluating Evidence…'
                    : report
                      ? 'Refresh Readiness Audit'
                      : 'Generate Readiness Report'}
                </span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-[10px] bg-red-950/60 border border-red-400/40 flex items-center gap-2 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {report ? (
            <div className="space-y-6">
              <div className="p-5 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#22D3EE]">
                    {report.engineeringBranch}
                    {report.semester ? ` · ${report.semester}` : ''} ·{' '}
                    <span className="text-[#F5B942]">{report.readinessBand}</span>
                  </p>
                  <p className="text-sm text-[#F1F5F9] leading-relaxed">
                    {report.executiveSummary}
                  </p>
                  <p className="text-xs text-[#94A3B8]">{report.evidenceBasisNote}</p>
                </div>
                <div className="shrink-0 lg:text-right">
                  <p className="text-xs text-[#94A3B8]">Evidence Score</p>
                  <p className="font-mono text-3xl font-bold text-[#F5B942] tabular-nums">
                    {report.overallReadinessScore}/100
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {report.targetRoleMatches.map((m) => (
                  <div
                    key={m.roleTitle}
                    className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-2.5"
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
                        {m.matchedSkills.join(', ') || 'Needs initial proof'}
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
                <div className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9] flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[#14B8A6]" />
                    <span>Recommended Internships & Career Tracks</span>
                  </h3>
                  <div className="divide-y divide-[#1E3A5F] text-xs">
                    {report.recommendedInternshipsAndOpportunities.map((opp) => (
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

                <div className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F1F5F9]">
                    Next Portfolio Projects & Reassessment Plan
                  </h3>
                  <div className="divide-y divide-[#1E3A5F] text-xs">
                    {report.recommendedNextProjects.map((proj) => (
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
                    <strong className="text-[#F1F5F9]">Reassessment Plan: </strong>
                    {report.reassessmentPlan}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-[12px] bg-[#0B1A2E]/80 border border-dashed border-[#1E3A5F] text-center space-y-3">
              <p className="text-sm text-[#CBD5E1]">
                Generate your evidence-weighted Career Readiness Audit to benchmark your verified
                skills and practical outputs for <span className="font-semibold text-[#F1F5F9]">{disciplineLabel}</span>.
              </p>
              <button
                type="button"
                onClick={() => void handleGenerateReport()}
                disabled={isGenerating}
                className="sp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>Run Career Readiness Audit</span>
              </button>
            </div>
          )}

          <N8nWorkflowActionCard
            allowedActions={['career_guidance', 'internship_guidance']}
            defaultAction="internship_guidance"
            title="n8n Career & Internship Guidance"
            subtitle="Get real-time Career Guidance or Internship preparation strategy from your connected n8n AI workflow using your saved Supabase profile."
            onSyncAgentSession={onSyncAgentSession}
          />
        </section>
      )}

      {activeTab === 'market' && (
        <MarketIntelligencePage
          roleId={activeProfile.targetRoleId}
          profile={activeProfile}
          onRoleChange={onRoleChange}
          assessment={assessment}
          liveMarketResult={agentSession?.memory.marketResearch}
          onSyncAgentSession={onSyncAgentSession}
          onNavigate={onNavigate}
        />
      )}

      {activeTab === 'employers' && (
        <EmployerIntelligencePage
          roleId={activeProfile.targetRoleId}
          profile={activeProfile}
          onRoleChange={onRoleChange}
          assessment={assessment}
          liveEmployerResult={agentSession?.memory.employerResearch}
          onSyncAgentSession={onSyncAgentSession}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
