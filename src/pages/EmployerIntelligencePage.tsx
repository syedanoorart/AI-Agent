import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Users,
  Briefcase,
  Database,
  ArrowRight,
  CheckCircle2,
  Loader2,
  BookOpen,
  Compass,
  ExternalLink,
} from 'lucide-react';
import { AgentSessionState, AssessmentResult, CareerRoleId, EmployerProfile, PageId, StudentProfile } from '../types';
import { fetchEmployerIntelligenceSnapshot } from '../services/crustdataService';
import { queryEmployersCrustdataViaBackend } from '../services/agentApiClient';
import { deriveLegacyRoleBucket } from '../utils/academicProfileResolver';
import { useStudentProfile } from '../context/StudentProfileContext';
import { MissingProfileInlinePrompt } from '../components/MissingProfileInlinePrompt';
import { SearchableCareerRoleSelect } from '../components/SearchableCareerRoleSelect';
import { JourneyBar } from '../components/JourneyBar';

interface EmployerIntelligencePageProps {
  roleId: CareerRoleId;
  profile?: StudentProfile;
  onRoleChange?: (roleId: CareerRoleId) => void;
  assessment: AssessmentResult | null;
  liveEmployerResult?: AgentSessionState['memory']['employerResearch'];
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

interface ExtendedEmployerProfile extends EmployerProfile {
  isLiveRecord?: boolean;
  liveSourceUrl?: string;
}

const LIVE_ACCENT_COLORS = ['#0F766E', '#0E7490', '#1D4ED8', '#0369A1', '#B45309'];

function makeMonogram(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'CO';
}

export function EmployerIntelligencePage({
  roleId,
  profile: propProfile,
  onRoleChange,
  assessment,
  liveEmployerResult,
  onSyncAgentSession,
  onNavigate,
}: EmployerIntelligencePageProps) {
  const { profile: ctxProfile, identity, updateTargetCareerRole } = useStudentProfile();
  const activeProfile = ctxProfile ?? propProfile;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'All' | EmployerProfile['hiringStatus']
  >('All');
  const [selectedEmployerId, setSelectedEmployerId] = useState<string | null>(null);
  const [isQueryingLive, setIsQueryingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [showCrossDisciplinary, setShowCrossDisciplinary] = useState(false);

  const resolvedTargetCareer =
    identity.targetCareerRole || identity.matchedRoles[0] || identity.displayDiscipline;

  const matchedRoles = useMemo(() => {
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

  const handleSelectRoleTitle = async (roleTitle: string) => {
    if (!roleTitle.trim()) return;
    onRoleChange?.(deriveLegacyRoleBucket(roleTitle));
    await updateTargetCareerRole(roleTitle);
    setShowCrossDisciplinary(false);
  };

  const snapshot = useMemo(
    () => fetchEmployerIntelligenceSnapshot(roleId, activeProfile),
    [roleId, activeProfile]
  );

  // Only show live employer results that match the active career track
  const matchingLiveResult = useMemo(() => {
    if (!liveEmployerResult) return undefined;
    if (
      liveEmployerResult.roleTitle &&
      resolvedTargetCareer &&
      liveEmployerResult.roleTitle.trim().toLowerCase() !==
        resolvedTargetCareer.trim().toLowerCase()
    ) {
      return undefined;
    }
    return liveEmployerResult;
  }, [liveEmployerResult, resolvedTargetCareer]);

  const combinedEmployers: ExtendedEmployerProfile[] = useMemo(() => {
    const base: ExtendedEmployerProfile[] = snapshot.employers;
    if (
      matchingLiveResult?.status === 'live' &&
      Array.isArray(matchingLiveResult.companies) &&
      matchingLiveResult.companies.length > 0
    ) {
      const liveCards: ExtendedEmployerProfile[] = matchingLiveResult.companies.map((c, idx) => ({
        id: `live-emp-${idx}-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: c.name,
        monogram: makeMonogram(c.name),
        accentHex: LIVE_ACCENT_COLORS[idx % LIVE_ACCENT_COLORS.length],
        industry: `${identity.displayDiscipline} · Live Web Intelligence`,
        location: c.headquarters || 'Global / Multi-location',
        headquarters: c.headquarters || 'Global',
        foundedYear: new Date().getFullYear(),
        stage: c.domain || 'Verified Live Employer',
        engineeringHeadcount: c.headcount || 'Active Hiring Team',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          c.hiringSignal || `Live hiring signals detected for ${resolvedTargetCareer}.`,
        companySummary:
          c.hiringSignal ||
          `${c.name} was retrieved via live web intelligence as a hiring employer aligned to ${resolvedTargetCareer}.`,
        relevantRoles: [
          {
            title: resolvedTargetCareer,
            roleId,
            openings: 1,
            level: 'Early Career / Entry Level',
          },
        ],
        requiredSkills:
          c.relevantSkills && c.relevantSkills.length > 0
            ? c.relevantSkills
            : base[0]?.requiredSkills ?? ['Core Domain Fundamentals'],
        interviewFocus: `Focus on verified fundamentals for ${resolvedTargetCareer}, practical problem solving, and portfolio evidence matching ${c.name}'s hiring profile.`,
        isLiveRecord: true,
        liveSourceUrl: c.sourceUrl,
      }));

      const liveNames = new Set(liveCards.map((x) => x.name.toLowerCase()));
      return [...liveCards, ...base.filter((b) => !liveNames.has(b.name.toLowerCase()))];
    }
    return base;
  }, [snapshot.employers, matchingLiveResult, identity.displayDiscipline, resolvedTargetCareer, roleId]);

  const statusMessage = useMemo(() => {
    if (matchingLiveResult?.status === 'live') {
      return matchingLiveResult.message;
    }
    if (
      matchingLiveResult?.message &&
      !matchingLiveResult.message.includes('HTTP 403') &&
      !matchingLiveResult.message.includes('CRUSTDATA_API_KEY')
    ) {
      return matchingLiveResult.message;
    }
    return `Live employer lookup powered by Olostep & Crustdata for ${resolvedTargetCareer} (${identity.displayDiscipline}). Click "Query Live Employers" to pull real-time hiring records.`;
  }, [matchingLiveResult, resolvedTargetCareer, identity.displayDiscipline]);

  useEffect(() => {
    setSelectedEmployerId(null);
  }, [identity.academicSignature, identity.targetCareerRole]);

  const demonstratedMap = assessment?.demonstratedBySkill ?? {};

  const filteredEmployers = useMemo(() => {
    return combinedEmployers.filter((emp) => {
      const matchesStatus = statusFilter === 'All' || emp.hiringStatus === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.industry.toLowerCase().includes(q) ||
        emp.location.toLowerCase().includes(q) ||
        emp.relevantRoles.some((r) => r.title.toLowerCase().includes(q)) ||
        emp.requiredSkills.some((s) => s.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [combinedEmployers, statusFilter, searchQuery]);

  const activeEmployer =
    filteredEmployers.find((e) => e.id === selectedEmployerId) ?? filteredEmployers[0] ?? null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Employer Intelligence · {identity.displayDiscipline}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Hiring Companies & Role Alignment
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
            Inspect actively hiring teams for{' '}
            <span className="text-[#F1F5F9] font-medium">{identity.displayDiscipline}</span>,
            relevant early-career roles, interview expectations, and how your verified skills match
            each employer.
          </p>
        </div>

        {/* Dedicated Live Employer Intelligence Connector (Olostep + Crustdata) */}
        <div className="sp-card border-[#14B8A6]/35 px-4 py-3 text-xs text-[#94A3B8] max-w-md space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold text-[#F1F5F9] inline-flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#22D3EE]" />
              Agent 04 · Live Employer Intelligence
            </span>
            <button
              type="button"
              disabled={isQueryingLive}
              onClick={async () => {
                setLiveError(null);
                setIsQueryingLive(true);
                try {
                  const { session } = await queryEmployersCrustdataViaBackend(
                    resolvedTargetCareer,
                    Object.keys(demonstratedMap)
                  );
                  onSyncAgentSession(session);
                } catch (err) {
                  setLiveError(
                    err instanceof Error ? err.message : 'Live employer query failed'
                  );
                } finally {
                  setIsQueryingLive(false);
                }
              }}
              className="sp-btn-primary px-2.5 py-1 text-[11px] disabled:opacity-50 cursor-pointer"
            >
              {isQueryingLive && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>Query Live Employers</span>
            </button>
          </div>
          <p className="text-[11px] text-[#94A3B8] leading-relaxed">{statusMessage}</p>
          {liveError && <p className="text-[11px] text-red-300">{liveError}</p>}
        </div>
      </div>

      {!identity.hasCompleteAcademicIdentity && (
        <MissingProfileInlinePrompt pageName="Hiring Companies" />
      )}

      {identity.hasCompleteAcademicIdentity && matchedRoles.length > 0 && (
        <div className="sp-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <BookOpen className="w-3.5 h-3.5 text-[#14B8A6]" />
              <span>
                Degree-Matched Roles for{' '}
                <strong className="text-[#F1F5F9]">{identity.displayDiscipline}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCrossDisciplinary((v) => !v)}
              className="sp-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{showCrossDisciplinary ? 'Hide Switcher' : 'Explore Cross-Disciplinary'}</span>
            </button>
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Degree-matched roles for Hiring Companies"
          >
            {matchedRoles.map((rTitle) => {
              const active = rTitle.toLowerCase() === resolvedTargetCareer.toLowerCase();
              return (
                <button
                  key={rTitle}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => void handleSelectRoleTitle(rTitle)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#14B8A6] text-[#061A26] border-[#14B8A6]'
                      : 'bg-[#0B1A2E] text-[#CBD5E1] border-[#1E3A5F] hover:border-[#14B8A6]/60 hover:text-[#F1F5F9]'
                  }`}
                >
                  {rTitle}
                </button>
              );
            })}
          </div>

          {showCrossDisciplinary && (
            <div className="pt-3 border-t border-[#1E3A5F]">
              <SearchableCareerRoleSelect
                value={resolvedTargetCareer}
                onChange={(nextRole) => {
                  void handleSelectRoleTitle(nextRole);
                }}
                matchedRoles={identity.matchedRoles}
                disciplineLabel={identity.displayDiscipline}
                placeholder="Search any non-medical career role…"
              />
            </div>
          )}
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sp-card p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search company, location, industry, or required skill"
            className="sp-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px] self-start md:self-auto">
          {(['All', 'Actively Hiring', 'Selective Hiring', 'Upcoming Cohort'] as const).map(
            (status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {status}
              </button>
            )
          )}
        </div>
      </div>

      {/* Master-Detail Employer Directory */}
      {filteredEmployers.length === 0 ? (
        <div className="sp-card p-8 text-center">
          <p className="text-sm font-medium text-[#CBD5E1]">
            No sample employers match your search criteria.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('All');
            }}
            className="mt-3 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
          >
            Reset search & filters
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Employer Cards */}
          <div className="lg:col-span-7 space-y-4">
            {filteredEmployers.map((emp) => {
              const verifiedCount = emp.requiredSkills.filter(
                (sk) => (demonstratedMap[sk] ?? 0) >= 72
              ).length;
              const matchPct = Math.round((verifiedCount / emp.requiredSkills.length) * 100);
              const isSelected = activeEmployer?.id === emp.id;

              return (
                <article
                  key={emp.id}
                  onClick={() => setSelectedEmployerId(emp.id)}
                  className={`sp-card-hover p-5 cursor-pointer ${
                    isSelected ? '!border-[#14B8A6] ring-1 ring-[#14B8A6]/35' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-[10px] flex items-center justify-center font-display font-bold text-sm text-white shrink-0 border border-white/10"
                        style={{ backgroundColor: emp.accentHex }}
                        aria-hidden="true"
                      >
                        {emp.monogram}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-base font-bold text-[#F1F5F9] truncate">
                            {emp.name}
                          </h2>
                          {emp.isLiveRecord && (
                            <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#14B8A6]/15 text-[#22D3EE] border border-[#14B8A6]/40 shrink-0">
                              Live
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#94A3B8] mt-0.5">{emp.industry}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94A3B8]">
                          <span
                            className={`font-semibold ${
                              emp.hiringStatus === 'Actively Hiring'
                                ? 'text-[#F5B942]'
                                : emp.hiringStatus === 'Selective Hiring'
                                  ? 'text-[#22D3EE]'
                                  : 'text-[#14B8A6]'
                            }`}
                          >
                            {emp.hiringStatus}
                          </span>
                          <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#14B8A6]" />
                            {emp.location}
                          </span>
                          <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-[#14B8A6]" />
                            {emp.engineeringHeadcount}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-base font-bold tabular-nums ${
                          matchPct >= 70 ? 'text-[#F5B942]' : 'text-[#F1F5F9]'
                        }`}
                      >
                        {matchPct}%
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">Skill Match</p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-[#1E3A5F] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#94A3B8]">
                      Relevant Roles:{' '}
                      <span className="font-medium text-[#CBD5E1]">
                        {emp.relevantRoles.map((r) => `${r.title} (${r.openings})`).join(' · ')}
                      </span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right 5 cols: Selected Company Intelligence Dossier */}
          {activeEmployer && (
            <aside className="lg:col-span-5 sp-card p-6 lg:sticky lg:top-24 space-y-6">
              <div className="flex items-start gap-3.5 pb-5 border-b border-[#1E3A5F]">
                <div
                  className="w-12 h-12 rounded-[10px] flex items-center justify-center font-display font-bold text-base text-white shrink-0 border border-white/10"
                  style={{ backgroundColor: activeEmployer.accentHex }}
                >
                  {activeEmployer.monogram}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                    {activeEmployer.name}
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {activeEmployer.isLiveRecord
                      ? `${activeEmployer.stage} · ${activeEmployer.headquarters}`
                      : `Founded ${activeEmployer.foundedYear} · ${activeEmployer.stage} · HQ ${activeEmployer.headquarters}`}
                  </p>
                  {activeEmployer.liveSourceUrl && (
                    <a
                      href={activeEmployer.liveSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#22D3EE] hover:underline"
                    >
                      <span>View Live Source</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                  Company Overview
                </h3>
                <p className="mt-1.5 text-sm text-[#CBD5E1] leading-relaxed">
                  {activeEmployer.companySummary}
                </p>
                <p className="mt-2.5 text-xs text-[#94A3B8]">
                  {activeEmployer.hiringVelocityNote}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                  Relevant Open Roles
                </h3>
                <ul className="mt-2 space-y-2">
                  {activeEmployer.relevantRoles.map((roleItem) => (
                    <li
                      key={roleItem.title}
                      className="flex items-center justify-between gap-3 py-2 border-b border-[#1E3A5F] last:border-b-0 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Briefcase className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                        <span className="font-semibold text-[#F1F5F9]">{roleItem.title}</span>
                      </div>
                      <span className="font-mono text-[#94A3B8] tabular-nums shrink-0">
                        {roleItem.level} · {roleItem.openings} roles
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                  Required Skills vs Your Verified Ability
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {activeEmployer.requiredSkills.map((sk) => {
                    const demoScore = demonstratedMap[sk] ?? 0;
                    const verified = demoScore >= 72;
                    return (
                      <li
                        key={sk}
                        className="flex items-center justify-between gap-3 text-xs py-1"
                      >
                        <span className="inline-flex items-center gap-2 font-medium text-[#CBD5E1]">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              verified ? 'text-[#F5B942]' : 'text-[#1E3A5F]'
                            }`}
                          />
                          {sk}
                        </span>
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            verified
                              ? 'text-[#F5B942]'
                              : demoScore > 0
                                ? 'text-[#22D3EE]'
                                : 'text-[#94A3B8]'
                          }`}
                        >
                          {demoScore > 0 ? `${demoScore}% Verified` : 'Gap / Untested'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="pt-4 border-t border-[#1E3A5F]">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                  Interview & Evaluation Focus
                </h3>
                <p className="mt-1.5 text-xs text-[#CBD5E1] leading-relaxed">
                  {activeEmployer.interviewFocus}
                </p>

                <button
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="mt-5 w-full sp-btn-primary px-4 py-2.5 text-sm cursor-pointer"
                >
                  <span>Build Project Aligned to {activeEmployer.name.split(' ')[0]}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </aside>
          )}
        </section>
      )}

      <JourneyBar currentPage="employer" onNavigate={onNavigate} />
    </div>
  );
}
