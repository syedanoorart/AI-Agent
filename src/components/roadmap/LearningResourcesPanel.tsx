import { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Loader2,
  Search,
  AlertCircle,
} from 'lucide-react';
import {
  AgentSessionState,
  LearningResourceItem,
  SkillGapItem,
  StudentProfile,
} from '../../types';
import { getBranchDisplayName } from '../../data/engineeringBranches';
import {
  discoverLearningResourcesViaAgent,
  toggleResourceBookmarkViaAgent,
} from '../../services/agentApiClient';

interface LearningResourcesPanelProps {
  profile?: StudentProfile;
  gapItems: SkillGapItem[];
  savedResources: LearningResourceItem[];
  onSyncAgentSession: (session: AgentSessionState) => void;
}

const RESOURCE_CATEGORIES = [
  'All',
  'Official Docs',
  'Free Course',
  'Technical Tutorial',
  'Research Paper',
  'Engineering Reference',
  'Saved',
] as const;

export function LearningResourcesPanel({
  profile,
  gapItems,
  savedResources,
  onSyncAgentSession,
}: LearningResourcesPanelProps) {
  const [discovered, setDiscovered] = useState<LearningResourceItem[]>([]);
  const [discoverySummary, setDiscoverySummary] = useState<string | null>(null);
  const [sourceStatus, setSourceStatus] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] =
    useState<(typeof RESOURCE_CATEGORIES)[number]>('All');
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const branchLabel = getBranchDisplayName(profile?.engineeringBranch, profile?.customBranchName);
  const topGapSkills = useMemo(
    () =>
      gapItems
        .filter((g) => g.category !== 'proven-in-demand')
        .slice(0, 4)
        .map((g) => g.skill),
    [gapItems]
  );

  const savedKeys = useMemo(
    () =>
      new Set(
        savedResources.map(
          (r) => r.resourceKey ?? `${r.title.toLowerCase()}::${r.url.toLowerCase()}`
        )
      ),
    [savedResources]
  );

  const isResourceSaved = (r: LearningResourceItem) =>
    savedKeys.has(r.resourceKey ?? `${r.title.toLowerCase()}::${r.url.toLowerCase()}`) ||
    savedResources.some(
      (s) => s.title.toLowerCase() === r.title.toLowerCase() && s.url.toLowerCase() === r.url.toLowerCase()
    );

  const handleDiscover = async () => {
    setErrorMsg(null);
    setIsDiscovering(true);
    try {
      const effectiveLevel =
        profile?.learningLevelPreference ?? profile?.currentSkillLevel ?? 'Beginner';
      const difficulty =
        effectiveLevel === 'Advanced'
          ? 'Advanced'
          : effectiveLevel === 'Intermediate'
            ? 'Intermediate'
            : 'Foundational';
      const res = await discoverLearningResourcesViaAgent({
        engineeringBranch: profile?.engineeringBranch,
        customBranchName: profile?.customBranchName ?? profile?.discipline,
        targetSkills: topGapSkills,
        difficulty,
        careerGoals: profile?.careerGoals ?? profile?.targetCareerRole,
      });
      onSyncAgentSession(res.session);
      setDiscovered(res.discovery.resources);
      setDiscoverySummary(res.discovery.summary);
      setSourceStatus(
        res.discovery.olostepStatus === 'live'
          ? 'Olostep Live Open-Courseware + Gemini Curated'
          : 'Gemini Curated Engineering References'
      );
      setSelectedCategory('All');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to discover learning resources.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleToggleBookmark = async (item: LearningResourceItem) => {
    setErrorMsg(null);
    setTogglingId(item.id);
    try {
      const res = await toggleResourceBookmarkViaAgent(item);
      onSyncAgentSession(res.session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update bookmark.');
    } finally {
      setTogglingId(null);
    }
  };

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'Saved') return savedResources;
    const pool = discovered.length > 0 ? discovered : savedResources;
    if (selectedCategory === 'All') return pool;
    return pool.filter((r) => r.resourceType === selectedCategory);
  }, [discovered, savedResources, selectedCategory]);

  return (
    <section className="sp-card p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#1E3A5F]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Learning Resource Discovery · {branchLabel}
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-[#F1F5F9]">
            Verified Documentation, Open Courses & Technical References
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8] max-w-2xl leading-relaxed">
            Curated specifically for your priority skill gaps (
            {topGapSkills.length > 0 ? topGapSkills.join(', ') : branchLabel}) using Olostep live
            open-courseware retrieval and Gemini engineering curation.
          </p>
        </div>

        <button
          type="button"
          disabled={isDiscovering}
          onClick={() => void handleDiscover()}
          className="sp-btn-primary px-4 py-2 text-xs whitespace-nowrap self-start lg:self-auto cursor-pointer disabled:opacity-50"
        >
          {isDiscovering ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          <span>{isDiscovering ? 'Discovering Resources…' : 'Discover Resources for My Skill Gaps'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-[10px] bg-red-950/60 border border-red-400/40 flex flex-wrap items-center justify-between gap-2 text-xs text-red-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            disabled={isDiscovering}
            onClick={() => void handleDiscover()}
            className="px-2.5 py-1 rounded-[8px] bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-[11px] font-semibold text-red-100 cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {discoverySummary && (
        <div className="p-3.5 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <p className="text-[#CBD5E1] leading-relaxed">{discoverySummary}</p>
          {sourceStatus && (
            <span className="font-mono text-[11px] text-[#22D3EE] shrink-0">{sourceStatus}</span>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {RESOURCE_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          const count = cat === 'Saved' ? savedResources.length : null;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                active
                  ? 'bg-[#14B8A6] text-[#061A26]'
                  : 'bg-[#0B1A2E] border border-[#1E3A5F] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#14B8A6]/50'
              }`}
            >
              {cat}
              {count !== null ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {visibleItems.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-[#1E3A5F] bg-[#0B1A2E]/50 rounded-[14px] px-4">
          <BookOpen className="w-6 h-6 text-[#94A3B8] mx-auto" />
          <p className="mt-2 text-sm font-semibold text-[#F1F5F9]">
            {selectedCategory === 'Saved'
              ? 'No bookmarked resources yet'
              : 'Discover tailored learning resources for your engineering gaps'}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8] max-w-md mx-auto">
            Click &ldquo;Discover Resources for My Skill Gaps&rdquo; above to retrieve free MIT OCW
            courses, official vendor docs, engineering handbooks, and technical tutorials.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleItems.map((res) => {
            const saved = isResourceSaved(res);
            return (
              <article
                key={res.id}
                className="p-4 rounded-[14px] bg-[#0B1A2E]/80 border border-[#1E3A5F] hover:border-[#14B8A6]/55 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#22D3EE]">
                      {res.resourceType} · {res.difficulty}
                    </span>
                    <button
                      type="button"
                      disabled={togglingId === res.id}
                      onClick={() => void handleToggleBookmark(res)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
                        saved ? 'text-[#F5B942]' : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {saved ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                      <span>{saved ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>

                  <h3 className="mt-1.5 font-display text-sm font-bold text-[#F1F5F9]">
                    {res.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    {res.provider} · Targets{' '}
                    <span className="font-medium text-[#CBD5E1]">{res.targetSkill}</span>
                  </p>
                  <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">
                    {res.whyRecommended}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#1E3A5F] flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {res.sourceMode === 'olostep_live' ? 'Olostep Live' : 'Gemini Curated'}
                  </span>
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors"
                  >
                    <span>Open Resource</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
