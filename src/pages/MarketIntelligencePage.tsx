import { useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Briefcase,
  Building2,
  ArrowRight,
  Layers,
  Loader2,
  ExternalLink,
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
import { AgentSessionState, AssessmentResult, CareerRoleId, PageId, StudentProfile } from '../types';
import {
  fetchMarketIntelligenceSnapshot,
  getOlostepIntegrationMeta,
} from '../services/olostepService';
import { queryMarketOlostepViaBackend } from '../services/agentApiClient';
import { useStudentProfile } from '../context/StudentProfileContext';
import { deriveLegacyRoleBucket } from '../utils/academicProfileResolver';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { SearchableCareerRoleSelect } from '../components/SearchableCareerRoleSelect';
import { JourneyBar } from '../components/JourneyBar';

interface MarketIntelligencePageProps {
  roleId: CareerRoleId;
  profile?: StudentProfile;
  onRoleChange: (roleId: CareerRoleId) => void;
  assessment: AssessmentResult | null;
  liveMarketResult?: AgentSessionState['memory']['marketResearch'];
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

export function MarketIntelligencePage({
  roleId,
  profile,
  onRoleChange,
  assessment,
  liveMarketResult,
  onSyncAgentSession,
  onNavigate,
}: MarketIntelligencePageProps) {
  const { profile: ctxProfile, identity, updateTargetCareerRole } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const [skillFilter, setSkillFilter] = useState<'All' | 'Technical' | 'Soft'>('All');
  const [workModeFilter, setWorkModeFilter] = useState<'All' | 'Hybrid' | 'Remote' | 'On-site'>(
    'All'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isQueryingOlostep, setIsQueryingOlostep] = useState(false);
  const [olostepError, setOlostepError] = useState<string | null>(null);
  const [showCrossDisciplinary, setShowCrossDisciplinary] = useState(false);

  const resolvedTargetCareer = identity.targetCareerRole || identity.displayDiscipline;
  const quickRoles = useMemo(() => {
    const list: string[] = [];
    if (identity.targetCareerRole) list.push(identity.targetCareerRole);
    for (const r of identity.matchedRoles) {
      if (!list.some((x) => x.toLowerCase() === r.toLowerCase())) list.push(r);
      if (list.length >= 4) break;
    }
    return list;
  }, [identity.targetCareerRole, identity.matchedRoles]);

  const handleSelectRoleTitle = async (roleTitle: string) => {
    if (!roleTitle.trim()) return;
    onRoleChange(deriveLegacyRoleBucket(roleTitle));
    await updateTargetCareerRole(roleTitle);
    setShowCrossDisciplinary(false);
  };

  const snapshot = useMemo(
    () => fetchMarketIntelligenceSnapshot(roleId, activeProfile),
    [roleId, activeProfile]
  );
  const olostepMeta = useMemo(() => getOlostepIntegrationMeta(), []);

  const matchingLiveMarket = useMemo(() => {
    if (!liveMarketResult) return undefined;
    if (
      liveMarketResult.roleTitle &&
      resolvedTargetCareer &&
      liveMarketResult.roleTitle.trim().toLowerCase() !==
        resolvedTargetCareer.trim().toLowerCase()
    ) {
      return undefined;
    }
    return liveMarketResult;
  }, [liveMarketResult, resolvedTargetCareer]);

  const displaySkills = useMemo(() => {
    if (matchingLiveMarket?.status === 'live' && matchingLiveMarket.extractedSkills?.length > 0) {
      return matchingLiveMarket.extractedSkills.map((item) => ({
        skill: item.skill,
        type: item.type,
        demandFrequency:
          item.demandCategory === 'Core Requirement'
            ? 90
            : item.demandCategory === 'High Frequency'
              ? 78
              : 62,
        trendDelta: item.demandCategory === 'Emerging' ? 'Emerging' : 'Live',
      }));
    }
    return snapshot.skills;
  }, [matchingLiveMarket, snapshot.skills]);

  const sanitizedOlostepMessage = useMemo(() => {
    const raw = matchingLiveMarket?.message ?? snapshot.integrationNote;
    if (!raw) return snapshot.integrationNote;
    // Never render ugly raw JSON payloads from cached errors on the student UI
    if (raw.includes('{"error"') || raw.length > 260) {
      return 'Live AI skill extraction hit a temporary quota limit. Benchmark data for your target discipline is shown above — click "Query Live Olostep" to retry.';
    }
    return raw;
  }, [matchingLiveMarket?.message, snapshot.integrationNote]);

  const filteredSkills = useMemo(() => {
    if (skillFilter === 'All') return displaySkills;
    return displaySkills.filter((s) => s.type === skillFilter);
  }, [displaySkills, skillFilter]);

  const chartData = useMemo(
    () =>
      filteredSkills.slice(0, 8).map((s) => ({
        name: s.skill.length > 18 ? `${s.skill.slice(0, 17)}…` : s.skill,
        fullName: s.skill,
        Demand: s.demandFrequency,
        type: s.type,
      })),
    [filteredSkills]
  );

  const combinedPostings = useMemo(() => {
    const liveJobs =
      matchingLiveMarket?.status === 'live' && Array.isArray(matchingLiveMarket.jobSummaries)
        ? matchingLiveMarket.jobSummaries.map((j, idx) => ({
            id: `live-job-${idx}-${j.company.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            roleId,
            title: j.title,
            company: j.company,
            location: j.location || 'See Listing',
            workMode: (/remote/i.test(j.location)
              ? 'Remote'
              : /hybrid/i.test(j.location)
                ? 'Hybrid'
                : 'On-site') as 'Remote' | 'Hybrid' | 'On-site',
            compensationRange: 'Live Listing',
            postedLabel: 'Live via Olostep',
            summary: `Live role retrieved via Olostep web intelligence for ${resolvedTargetCareer}.`,
            requiredSkills:
              j.requiredSkills && j.requiredSkills.length > 0
                ? j.requiredSkills
                : displaySkills.slice(0, 4).map((s) => s.skill),
            liveSourceUrl: j.sourceUrl,
          }))
        : [];
    return [...liveJobs, ...snapshot.postings];
  }, [matchingLiveMarket, roleId, resolvedTargetCareer, displaySkills, snapshot.postings]);

  const filteredPostings = useMemo(() => {
    return combinedPostings.filter((post) => {
      const matchesMode = workModeFilter === 'All' || post.workMode === workModeFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.company.toLowerCase().includes(q) ||
        post.requiredSkills.some((s) => s.toLowerCase().includes(q));
      return matchesMode && matchesQuery;
    });
  }, [combinedPostings, workModeFilter, searchQuery]);

  const demonstratedMap = assessment?.demonstratedBySkill ?? {};

  return (
    <div className="space-y-8">
      {/* Header & Role Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Pillar 03 · Market Intelligence
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Industry Requirements & Role Demand
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
            Understand what hiring teams request most frequently for your target career track.
            Market frequencies power Column C of your Three-Way Skill Gap Analysis.
          </p>
        </div>

        {identity.hasCompleteAcademicIdentity && (
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]"
              role="tablist"
              aria-label="Degree-matched target role market filter"
            >
              {quickRoles.map((rTitle) => {
                const active = rTitle.toLowerCase() === resolvedTargetCareer.toLowerCase();
                return (
                  <button
                    key={rTitle}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => void handleSelectRoleTitle(rTitle)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#14B8A6] text-[#061A26]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {rTitle}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowCrossDisciplinary((v) => !v)}
              className="sp-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
            >
              {showCrossDisciplinary ? 'Hide Explorer' : 'Explore Cross-Disciplinary'}
            </button>
          </div>
        )}
      </div>

      {!identity.hasCompleteAcademicIdentity && (
        <MissingProfileInlinePrompt pageName="Market Intelligence" />
      )}

      {showCrossDisciplinary && identity.hasCompleteAcademicIdentity && (
        <div className="sp-card p-4">
          <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
            Switch to any non-medical career role across disciplines
          </label>
          <SearchableCareerRoleSelect
            value={resolvedTargetCareer}
            onChange={(next) => void handleSelectRoleTitle(next)}
            matchedRoles={identity.matchedRoles}
            disciplineLabel={identity.displayDiscipline}
            placeholder="Search any non-medical role..."
          />
        </div>
      )}

      {/* Role Demand Indicators Strip */}
      <section className="sp-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1E3A5F] overflow-hidden">
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Current Target Role</p>
          <p className="mt-1.5 font-display text-base font-bold text-[#F1F5F9]">
            {resolvedTargetCareer}
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">{identity.displayDiscipline}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Tracked Market Skills</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">
            {displaySkills.length}
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">Core &amp; emerging domain competencies</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Academic Field</p>
          <p className="mt-1.5 font-display text-base font-bold text-[#F1F5F9]">
            {identity.academicCategoryLabel}
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">{identity.degree || 'Degree Profile'}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#94A3B8]">Data Source Status</p>
          <p className="mt-1.5 font-display text-sm font-bold text-[#14B8A6]">
            {matchingLiveMarket?.status === 'live' ? 'Live Olostep Sync' : snapshot.sourceStatus}
          </p>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {matchingLiveMarket?.status === 'live'
              ? `${matchingLiveMarket.sources?.length ?? 0} live web source(s) synced`
              : `Connected to ${olostepMeta.provider} live search`}
          </p>
        </div>
      </section>

      {/* Frequently Requested Skills Chart & Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 sp-card-hover p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                Frequently Requested Skills (% of Benchmark Postings)
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Technical and soft skill mention rates across {resolvedTargetCareer} specifications
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px] self-start">
              {(['All', 'Technical', 'Soft'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSkillFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                    skillFilter === tab
                      ? 'bg-[#14B8A6] text-[#061A26]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 16, bottom: 4 }}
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
                  dataKey="name"
                  type="category"
                  width={132}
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
                  formatter={(value) => [`${value}% of listings`, 'Mention Frequency']}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ''}
                />
                <Bar dataKey="Demand" fill="#14B8A6" radius={[0, 4, 4, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Industry Requirements Summary + Olostep Integration Card */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="sp-card-hover p-6 flex-1">
            <h2 className="font-display text-base font-bold text-[#F1F5F9]">
              Technical & Soft Skill Benchmarks
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E3A5F] text-xs text-[#94A3B8]">
                    <th className="py-2 pr-2 font-medium">Skill</th>
                    <th className="py-2 px-2 font-medium">Category</th>
                    <th className="py-2 px-2 text-right font-medium">Demand</th>
                    <th className="py-2 pl-2 text-right font-medium">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A5F] text-xs">
                  {filteredSkills.slice(0, 7).map((item) => (
                    <tr key={item.skill} className="hover:bg-[#183252]/50 transition-colors">
                      <td className="py-2.5 pr-2 font-semibold text-[#F1F5F9]">{item.skill}</td>
                      <td className="py-2.5 px-2 text-[#94A3B8]">{item.type}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-[#F1F5F9] tabular-nums">
                        {item.demandFrequency}%
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-[#22D3EE] tabular-nums">
                        {item.trendDelta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Dedicated Olostep Integration Boundary */}
          <div className="sp-card border-[#14B8A6]/35 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#22D3EE]" />
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Agent 03 · Olostep Backend Connector
                </h3>
              </div>
              <span
                className={`font-mono text-[11px] font-semibold ${
                  matchingLiveMarket?.status === 'live' ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                }`}
              >
                {matchingLiveMarket?.status === 'live' ? 'Live Retrieved' : 'Ready · Live Sync'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">{sanitizedOlostepMessage}</p>
            {olostepError && <p className="text-xs text-red-300">{olostepError}</p>}
            {matchingLiveMarket?.sources && matchingLiveMarket.sources.length > 0 && (
              <div className="space-y-1">
                {matchingLiveMarket.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3EE] hover:underline"
                  >
                    <span>{src.title}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] font-mono text-[#94A3B8]">
                POST /api/agent/market/research
              </span>
              <button
                type="button"
                disabled={isQueryingOlostep}
                onClick={async () => {
                  setOlostepError(null);
                  setIsQueryingOlostep(true);
                  try {
                    const { session } = await queryMarketOlostepViaBackend(resolvedTargetCareer);
                    onSyncAgentSession(session);
                  } catch (err) {
                    setOlostepError(err instanceof Error ? err.message : 'Olostep query failed');
                  } finally {
                    setIsQueryingOlostep(false);
                  }
                }}
                className="sp-btn-primary px-3 py-1.5 text-xs disabled:opacity-50 cursor-pointer"
              >
                {isQueryingOlostep && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Query Live Olostep</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Job Posting Benchmark Cards */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Representative Job Postings ({filteredPostings.length})
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Sample role specifications used to benchmark required skills and employer expectations
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by title, company, or skill"
                className="sp-input pl-9 pr-3 py-2 text-sm w-64"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]">
              {(['All', 'Hybrid', 'Remote'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWorkModeFilter(mode)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                    workModeFilter === mode
                      ? 'bg-[#14B8A6] text-[#061A26]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredPostings.length === 0 ? (
          <div className="sp-card p-8 text-center">
            <p className="text-sm font-medium text-[#CBD5E1]">
              No benchmark postings match your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setWorkModeFilter('All');
              }}
              className="mt-3 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredPostings.map((job) => {
              const verifiedMatches = job.requiredSkills.filter(
                (sk) => (demonstratedMap[sk] ?? 0) >= 72
              ).length;
              const matchPct = Math.round((verifiedMatches / job.requiredSkills.length) * 100);

              return (
                <article
                  key={job.id}
                  className="sp-card-hover p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold text-[#22D3EE]">{job.company}</p>
                        <h3 className="mt-1 font-display text-base font-bold text-[#F1F5F9]">
                          {job.title}
                        </h3>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono text-sm font-bold tabular-nums ${
                            matchPct >= 70 ? 'text-[#F5B942]' : 'text-[#F1F5F9]'
                          }`}
                        >
                          {matchPct}%
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">Verified Match</p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#14B8A6]" />
                        {job.location}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-[#14B8A6]" />
                        {job.workMode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-[#CBD5E1]">
                        {job.compensationRange}
                      </span>
                    </div>

                    <p className="mt-3.5 text-sm text-[#94A3B8] leading-relaxed">{job.summary}</p>

                    <div className="mt-4 pt-3.5 border-t border-[#1E3A5F]">
                      <p className="text-xs font-medium text-[#94A3B8]">Required Skills</p>
                      <p className="mt-1 text-xs text-[#CBD5E1] leading-relaxed">
                        {job.requiredSkills.map((sk, idx) => {
                          const proven = (demonstratedMap[sk] ?? 0) >= 72;
                          return (
                            <span key={sk}>
                              <span
                                className={
                                  proven ? 'font-semibold text-[#F5B942]' : 'text-[#CBD5E1]'
                                }
                              >
                                {sk}
                              </span>
                              {idx < job.requiredSkills.length - 1 ? ' · ' : ''}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-[#1E3A5F] flex items-center justify-between text-xs gap-2">
                    <span className="text-[#94A3B8]">{job.postedLabel}</span>
                    <div className="flex items-center gap-3">
                      {'liveSourceUrl' in job && job.liveSourceUrl && (
                        <a
                          href={job.liveSourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#F5B942] hover:underline"
                        >
                          <span>View Source</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate('employer')}
                        className="inline-flex items-center gap-1 font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors cursor-pointer"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Company Intelligence</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <JourneyBar currentPage="market" onNavigate={onNavigate} />
    </div>
  );
}
