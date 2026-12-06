import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Database,
  Filter,
  FlaskConical,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  AgentSessionState,
  LabAnalyticsReport,
  LabCatalogResponse,
  LabDifficulty,
  LabListResponse,
  LabType,
  PageId,
  StudentProfile,
} from '../types';
import {
  fetchLabsAnalytics,
  fetchLabsCatalog,
  fetchLabsList,
  generateCustomLab,
} from '../services/labsApiClient';
import { LabWorkspaceView } from '../components/labs/LabWorkspaceView';

interface LabsPageProps {
  profile: StudentProfile;
  onSyncAgentSession?: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
  onNotify?: (
    title: string,
    message: string,
    kind?: 'info' | 'success' | 'warning' | 'error',
    targetPage?: PageId
  ) => void;
}

type DiscoveryTab = 'recommended' | 'all' | 'in_progress' | 'completed' | 'recent';

export function LabsPage({
  profile,
  onSyncAgentSession,
  onNavigate,
  onNotify,
}: LabsPageProps) {
  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);

  const [catalog, setCatalog] = useState<LabCatalogResponse | null>(null);
  const [listData, setListData] = useState<LabListResponse | null>(null);
  const [analytics, setAnalytics] = useState<LabAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Discovery tabs & dynamic database-driven filters
  const [activeTab, setActiveTab] = useState<DiscoveryTab>('recommended');
  const [search, setSearch] = useState('');
  const [selectedDegreeId, setSelectedDegreeId] = useState('');
  const [selectedSpecId, setSelectedSpecId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<LabDifficulty | 'all'>('all');
  const [selectedLabType, setSelectedLabType] = useState<LabType | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<
    'all' | 'not_started' | 'in_progress' | 'submitted' | 'completed'
  >('all');
  const [page, setPage] = useState(1);

  const [showAnalyticsBreakdown, setShowAnalyticsBreakdown] = useState(false);

  // AI Lab Generator Modal state
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [genDegreeId, setGenDegreeId] = useState('');
  const [genSpecId, setGenSpecId] = useState('');
  const [genSubjectId, setGenSubjectId] = useState('');
  const [genDifficulty, setGenDifficulty] = useState<LabDifficulty>('Beginner');
  const [genLabType, setGenLabType] = useState<LabType>('interactive_simulation');
  const [genTopicFocus, setGenTopicFocus] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [isRefreshingSupabase, setIsRefreshingSupabase] = useState(false);

  const loadCatalogAndAnalytics = useCallback(async (forceRefresh = false) => {
    try {
      const [catRes, anRes] = await Promise.all([
        fetchLabsCatalog(forceRefresh),
        fetchLabsAnalytics(forceRefresh),
      ]);
      setCatalog(catRes);
      setAnalytics(anRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load labs catalog.');
    }
  }, []);

  const loadLabs = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchLabsList({
          tab: activeTab,
          degreeId: selectedDegreeId || undefined,
          specializationId: selectedSpecId || undefined,
          subjectId: selectedSubjectId || undefined,
          difficulty: selectedDifficulty,
          labType: selectedLabType,
          status: selectedStatus,
          search,
          page,
          pageSize: 12,
          forceRefresh,
        });
        setListData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch laboratories.');
      } finally {
        setLoading(false);
      }
    },
    [
      activeTab,
      selectedDegreeId,
      selectedSpecId,
      selectedSubjectId,
      selectedDifficulty,
      selectedLabType,
      selectedStatus,
      search,
      page,
    ]
  );

  const handleForceRefreshLabs = useCallback(async () => {
    setIsRefreshingSupabase(true);
    try {
      await Promise.all([loadCatalogAndAnalytics(true), loadLabs(true)]);
    } finally {
      setIsRefreshingSupabase(false);
    }
  }, [loadCatalogAndAnalytics, loadLabs]);

  useEffect(() => {
    void loadCatalogAndAnalytics();
  }, [
    loadCatalogAndAnalytics,
    profile.degree,
    profile.specialisation,
    profile.discipline,
    profile.targetCareerRole,
    profile.learningLevelPreference,
  ]);

  useEffect(() => {
    void loadLabs();
  }, [
    loadLabs,
    profile.degree,
    profile.specialisation,
    profile.discipline,
    profile.targetCareerRole,
    profile.learningLevelPreference,
  ]);

  // Keep generator dropdowns pre-populated cleanly when modal opens
  useEffect(() => {
    if (!generatorOpen || !catalog || catalog.degrees.length === 0) return;
    if (!genDegreeId) {
      const preferredDeg =
        listData?.profileContext.matchedDegreeId || catalog.degrees[0]?.id || '';
      setGenDegreeId(preferredDeg);
      const specs = catalog.specializations.filter((s) => s.degreeId === preferredDeg);
      const preferredSpec =
        specs.find((s) => s.id === listData?.profileContext.matchedSpecializationId)?.id ||
        specs[0]?.id ||
        '';
      setGenSpecId(preferredSpec);
      const subs = catalog.subjects.filter((s) => s.specializationId === preferredSpec);
      setGenSubjectId(subs[0]?.id || '');
      setGenDifficulty(listData?.profileContext.detectedLearningLevel || 'Beginner');
    }
  }, [generatorOpen, catalog, genDegreeId, listData]);

  const filteredSpecializations = useMemo(() => {
    if (!catalog) return [];
    if (!selectedDegreeId) return catalog.specializations;
    return catalog.specializations.filter((s) => s.degreeId === selectedDegreeId);
  }, [catalog, selectedDegreeId]);

  const filteredSubjects = useMemo(() => {
    if (!catalog) return [];
    if (selectedSpecId) {
      return catalog.subjects.filter((s) => s.specializationId === selectedSpecId);
    }
    if (selectedDegreeId) {
      const specIds = new Set(filteredSpecializations.map((s) => s.id));
      return catalog.subjects.filter((s) => specIds.has(s.specializationId));
    }
    return catalog.subjects;
  }, [catalog, selectedDegreeId, selectedSpecId, filteredSpecializations]);

  const genSpecializations = useMemo(
    () => (catalog?.specializations ?? []).filter((s) => s.degreeId === genDegreeId),
    [catalog, genDegreeId]
  );

  const genSubjects = useMemo(
    () => (catalog?.subjects ?? []).filter((s) => s.specializationId === genSpecId),
    [catalog, genSpecId]
  );

  const handleResetFilters = () => {
    setSelectedDegreeId('');
    setSelectedSpecId('');
    setSelectedSubjectId('');
    setSelectedDifficulty('all');
    setSelectedLabType('all');
    setSelectedStatus('all');
    setSearch('');
    setPage(1);
  };

  const handleGenerateLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genDegreeId || !genSpecId || !genSubjectId) {
      setGenError('Please select a Degree, Specialization, and Subject.');
      return;
    }
    setGenerating(true);
    setGenError(null);
    try {
      const res = await generateCustomLab({
        degreeId: genDegreeId,
        specializationId: genSpecId,
        subjectId: genSubjectId,
        difficulty: genDifficulty,
        labType: genLabType,
        topicFocus: genTopicFocus.trim() || undefined,
      });
      setGeneratorOpen(false);
      setGenTopicFocus('');
      await Promise.all([loadCatalogAndAnalytics(), loadLabs()]);
      onNotify?.(
        res.deduplicated ? 'Matched Existing Lab' : 'Custom AI Lab Created',
        `"${res.lab.title}" is ready in your laboratory workspace.`,
        'success',
        'labs'
      );
      setSelectedLabId(res.lab.id);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate custom lab right now.');
    } finally {
      setGenerating(false);
    }
  };

  // Active Interactive Lab Workspace View
  if (selectedLabId) {
    return (
      <LabWorkspaceView
        labId={selectedLabId}
        onBack={() => {
          setSelectedLabId(null);
          void Promise.all([loadCatalogAndAnalytics(), loadLabs()]);
        }}
        onSyncAgentSession={onSyncAgentSession}
        onNotify={(title, msg, kind) => onNotify?.(title, msg, kind, 'labs')}
        onLabProgressUpdated={() => {
          void loadCatalogAndAnalytics();
        }}
      />
    );
  }

  const profileCtx = listData?.profileContext;
  const storageStatus = listData?.storageStatus ?? catalog?.storageStatus;

  return (
    <div className="space-y-6">
      {/* Header + Personalized Academic Profile Banner */}
      <div className="sp-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-[#22D3EE]" />
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F1F5F9]">
                Universal Degree-Wise Practical Labs
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#94A3B8] max-w-3xl">
              Hands-on simulations, coding workbenches, double-entry accounting ledgers, legal research,
              scientific experiments, design studios, and domain case labs across all degree programmes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isRefreshingSupabase}
              onClick={() => void handleForceRefreshLabs()}
              className="sp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 text-[#14B8A6] ${isRefreshingSupabase ? 'animate-spin' : ''}`}
              />
              <span>{isRefreshingSupabase ? 'Refreshing…' : 'Refresh Labs'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAnalyticsBreakdown((v) => !v)}
              className="sp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#22D3EE]" />
              <span>{showAnalyticsBreakdown ? 'Hide Analytics' : 'Degree Progress'}</span>
            </button>
            <button
              type="button"
              onClick={() => setGeneratorOpen(true)}
              className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate AI Lab</span>
            </button>
          </div>
        </div>

        {/* Detected Student Academic Profile Strip */}
        <div className="p-3.5 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
              <GraduationCap className="w-4 h-4 text-[#14B8A6]" />
              <strong className="text-[#94A3B8] font-medium">Degree:</strong>
              <span className="font-semibold text-[#F1F5F9]">
                {profileCtx?.detectedDegreeLabel || profile.degree || 'All Programmes'}
              </span>
            </span>
            <span className="text-[#CBD5E1]">
              <strong className="text-[#94A3B8] font-medium">Specialization:</strong>{' '}
              <span className="font-semibold text-[#F1F5F9]">
                {profileCtx?.detectedSpecializationLabel || profile.specialisation || profile.discipline || 'General'}
              </span>
            </span>
            <span className="text-[#CBD5E1]">
              <strong className="text-[#94A3B8] font-medium">Term:</strong>{' '}
              <span className="font-semibold text-[#F1F5F9]">
                {profileCtx?.detectedYearOrSemester || profile.semester || 'Active'}
              </span>
            </span>
            <span className="text-[#CBD5E1]">
              <strong className="text-[#94A3B8] font-medium">Level:</strong>{' '}
              <span className="font-semibold text-[#22D3EE]">
                {profileCtx?.detectedLearningLevel || profile.learningLevelPreference || 'Beginner'}
              </span>
            </span>
            <span className="text-[#CBD5E1]">
              <strong className="text-[#94A3B8] font-medium">Target Career:</strong>{' '}
              <span className="font-semibold text-[#F5B942]">
                {profileCtx?.detectedTargetCareer || profile.targetCareerRole || 'Update in Settings'}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-[11px] font-semibold text-[#22D3EE] hover:underline cursor-pointer"
          >
            Edit Profile in Settings
          </button>
        </div>

        {/* Live Supabase Persistence Status Banner */}
        {storageStatus?.tablesReady && (
          <div className="p-2.5 rounded-[10px] bg-[#14B8A6]/10 border border-[#14B8A6]/35 flex flex-wrap items-center justify-between gap-2 text-xs text-[#CCFBF1]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
              <span>
                <strong>Live Supabase PostgreSQL + RLS Active:</strong> Catalog, enrollments, step
                progress, submissions, and assessment grades are synced directly to your Supabase database.
              </span>
            </div>
          </div>
        )}
        {storageStatus && !storageStatus.tablesReady && (
          <div className="p-3 rounded-[10px] bg-[#F5B942]/10 border border-[#F5B942]/35 flex flex-wrap items-center justify-between gap-3 text-xs text-[#FEF3C7]">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Database className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>
                  <strong>Supabase Connected — Grants / SQL Setup Needed:</strong> Run{' '}
                  <code className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#0B1A2E] text-[#22D3EE]">
                    {storageStatus.migrationPath}
                  </code>{' '}
                  in your Supabase SQL Editor, then click <strong>Refresh Labs</strong>.
                </p>
                {storageStatus.error && (
                  <p className="text-[11px] font-mono text-[#FDE68A]/90">{storageStatus.error}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={isRefreshingSupabase}
              onClick={() => void handleForceRefreshLabs()}
              className="sp-btn-secondary px-3 py-1.5 text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#F5B942] ${isRefreshingSupabase ? 'animate-spin' : ''}`}
              />
              <span>Re-check Supabase</span>
            </button>
          </div>
        )}
      </div>

      {/* Real Database-Backed Analytics KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="sp-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Available Labs
          </p>
          <p className="font-mono text-2xl font-bold text-[#F1F5F9] mt-1 tabular-nums">
            {analytics?.totalAvailableLabs ?? catalog?.totalPublishedLabs ?? 0}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            {catalog?.degrees.length ?? 0} degree tracks
          </p>
        </div>

        <div className="sp-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Labs Started
          </p>
          <p className="font-mono text-2xl font-bold text-[#22D3EE] mt-1 tabular-nums">
            {analytics?.labsStarted ?? 0}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            {analytics?.labsInProgress ?? 0} currently active
          </p>
        </div>

        <div className="sp-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Labs Completed
          </p>
          <p className="font-mono text-2xl font-bold text-[#14B8A6] mt-1 tabular-nums">
            {analytics?.labsCompleted ?? 0}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">Verified via assessment</p>
        </div>

        <div className="sp-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Average Score
          </p>
          <p className="font-mono text-2xl font-bold text-[#F5B942] mt-1 tabular-nums">
            {analytics?.averageAssessmentScore !== null && analytics?.averageAssessmentScore !== undefined
              ? `${analytics.averageAssessmentScore}%`
              : '—'}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">
            {analytics?.totalSubmissions ?? 0} graded attempt
            {(analytics?.totalSubmissions ?? 0) === 1 ? '' : 's'}
          </p>
        </div>

        <div className="sp-card p-4 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Skills Practised
          </p>
          <p className="font-mono text-2xl font-bold text-[#F1F5F9] mt-1 tabular-nums">
            {analytics?.skillsPractised.length ?? 0}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
            {analytics?.skillsPractised[0]?.skill || 'Start a lab to begin'}
          </p>
        </div>
      </div>

      {/* Expandable Degree-Wise Analytics & Recent Achievements */}
      {showAnalyticsBreakdown && analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 sp-card p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#F1F5F9] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#14B8A6]" />
              Degree-Wise Lab Progress
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {analytics.degreeWiseProgress.map((row) => {
                const pct =
                  row.totalLabs > 0 ? Math.round((row.completedLabs / row.totalLabs) * 100) : 0;
                return (
                  <button
                    key={row.degreeId}
                    type="button"
                    onClick={() => {
                      setActiveTab('all');
                      setSelectedDegreeId(row.degreeId);
                      setSelectedSpecId('');
                      setSelectedSubjectId('');
                      setPage(1);
                    }}
                    className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] hover:border-[#14B8A6]/60 text-left space-y-1.5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#F1F5F9] truncate">{row.category}</span>
                      <span className="font-mono text-[11px] text-[#22D3EE] shrink-0">
                        {row.completedLabs}/{row.totalLabs} done
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#132741] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#94A3B8]">
                      <span>{row.startedLabs} started</span>
                      <span>{row.averageScore !== null ? `Avg ${row.averageScore}%` : 'No grades yet'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 sp-card p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#F1F5F9] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#F5B942]" />
              Recent Verified Achievements
            </h2>
            {analytics.recentAchievements.length === 0 ? (
              <p className="text-xs text-[#94A3B8] py-4">
                Pass a practical lab assessment to unlock verified achievements here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {analytics.recentAchievements.map((ach) => (
                  <button
                    key={ach.labId}
                    type="button"
                    onClick={() => setSelectedLabId(ach.labId)}
                    className="w-full p-3 rounded-[10px] bg-[#0B1A2E] border border-[#14B8A6]/35 hover:border-[#14B8A6] text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F1F5F9] truncate">
                        {ach.labTitle}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] truncate">
                        {ach.degreeCategory} · {ach.subjectName}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#14B8A6] shrink-0">
                      {ach.score}%
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Database-Driven Degree Category Selector */}
      {catalog && catalog.degrees.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#22D3EE]" />
            Browse by Degree Category (Database-Driven)
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedDegreeId('');
                setSelectedSpecId('');
                setSelectedSubjectId('');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer ${
                selectedDegreeId === ''
                  ? 'bg-[#14B8A6] text-[#061A26] border-[#14B8A6]'
                  : 'bg-[#132741] text-[#CBD5E1] border-[#1E3A5F] hover:border-[#22D3EE]/50'
              }`}
            >
              All Degrees ({catalog.degrees.length})
            </button>
            {catalog.degrees.map((deg) => {
              const active = selectedDegreeId === deg.id;
              return (
                <button
                  key={deg.id}
                  type="button"
                  onClick={() => {
                    setActiveTab('all');
                    setSelectedDegreeId(deg.id);
                    setSelectedSpecId('');
                    setSelectedSubjectId('');
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14B8A6] text-[#061A26] border-[#14B8A6]'
                      : 'bg-[#132741] text-[#CBD5E1] border-[#1E3A5F] hover:border-[#22D3EE]/50'
                  }`}
                >
                  {deg.category}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Discovery View Tabs + Search & Facet Filter Panel */}
      <div className="sp-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E3A5F] pb-3.5">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'recommended', label: 'Recommended for You', icon: Compass },
                { id: 'all', label: 'All Labs', icon: BookOpen },
                { id: 'in_progress', label: 'In Progress', icon: Play },
                { id: 'completed', label: 'Completed', icon: CheckCircle2 },
                { id: 'recent', label: 'Recently Accessed', icon: Clock },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] text-[#061A26]'
                      : 'bg-[#0B1A2E] text-[#94A3B8] hover:text-[#F1F5F9] border border-[#1E3A5F]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>

        {/* Multi-Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search labs, subjects, topics..."
              className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] pl-9 pr-3 py-2 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#14B8A6]"
            />
          </div>

          <select
            aria-label="Filter by Specialization"
            value={selectedSpecId}
            onChange={(e) => {
              setSelectedSpecId(e.target.value);
              setSelectedSubjectId('');
              setPage(1);
            }}
            className="rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
          >
            <option value="">All Specializations</option>
            {filteredSpecializations.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Subject"
            value={selectedSubjectId}
            onChange={(e) => {
              setSelectedSubjectId(e.target.value);
              setPage(1);
            }}
            className="rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
          >
            <option value="">All Subjects</option>
            {filteredSubjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Difficulty"
            value={selectedDifficulty}
            onChange={(e) => {
              setSelectedDifficulty(e.target.value as LabDifficulty | 'all');
              setPage(1);
            }}
            className="rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
          >
            <option value="all">All Difficulties</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>

          <select
            aria-label="Filter by Lab Type"
            value={selectedLabType}
            onChange={(e) => {
              setSelectedLabType(e.target.value as LabType | 'all');
              setPage(1);
            }}
            className="rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
          >
            <option value="all">All 12 Lab Formats</option>
            {catalog &&
              (Object.entries(catalog.labTypes) as Array<[LabType, string]>).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#22D3EE]" />
            <span>Status:</span>
            {(['all', 'not_started', 'in_progress', 'submitted', 'completed'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setSelectedStatus(st);
                    setPage(1);
                  }}
                  className={`px-2 py-0.5 rounded-[6px] text-[11px] font-medium cursor-pointer ${
                    selectedStatus === st
                      ? 'bg-[#22D3EE]/20 text-[#22D3EE] border border-[#22D3EE]/40'
                      : 'hover:text-[#F1F5F9]'
                  }`}
                >
                  {st === 'all'
                    ? 'Any'
                    : st === 'not_started'
                      ? 'Not Started'
                      : st === 'in_progress'
                        ? 'In Progress'
                        : st === 'submitted'
                          ? 'Submitted'
                          : 'Completed'}
                </button>
              )
            )}
          </div>
          <span className="font-mono text-[11px]">
            Showing {listData?.labs.length ?? 0} of {listData?.totalCount ?? 0} labs
          </span>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-[12px] bg-red-500/10 border border-red-400/40 text-xs text-red-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadLabs()}
            className="underline font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Labs Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="sp-card p-5 h-64 animate-pulse space-y-3">
              <div className="h-3 w-1/3 bg-[#1E3A5F] rounded" />
              <div className="h-5 w-4/5 bg-[#1E3A5F] rounded" />
              <div className="h-12 w-full bg-[#1E3A5F]/60 rounded" />
              <div className="h-8 w-1/2 bg-[#1E3A5F]/60 rounded mt-auto" />
            </div>
          ))}
        </div>
      ) : (listData?.labs.length ?? 0) === 0 ? (
        <div className="sp-card p-10 text-center space-y-3">
          <FlaskConical className="w-9 h-9 text-[#22D3EE] mx-auto opacity-75" />
          <h3 className="font-display text-base font-bold text-[#F1F5F9]">
            No laboratories match these filters yet
          </h3>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Reset your filters to explore all degree programmes, or generate a custom interactive lab
            tailored to your exact degree, specialization, and subject with Gemini AI.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="sp-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Show All Labs
            </button>
            <button
              type="button"
              onClick={() => setGeneratorOpen(true)}
              className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Generate Custom AI Lab</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {listData!.labs.map((lab) => {
            const ctaLabel =
              lab.enrollmentStatus === 'completed'
                ? 'Review Completed'
                : lab.enrollmentStatus === 'in_progress' || lab.enrollmentStatus === 'submitted'
                  ? 'Continue Lab'
                  : 'Start Lab';

            return (
              <div
                key={lab.id}
                className="sp-card sp-card-hover p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-[#14B8A6] truncate max-w-[65%]">
                      {lab.degreeCategory} · {lab.specializationName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold border ${
                        lab.difficulty === 'Beginner'
                          ? 'bg-[#14B8A6]/12 text-[#14B8A6] border-[#14B8A6]/35'
                          : lab.difficulty === 'Intermediate'
                            ? 'bg-[#22D3EE]/12 text-[#22D3EE] border-[#22D3EE]/35'
                            : 'bg-[#F5B942]/12 text-[#F5B942] border-[#F5B942]/35'
                      }`}
                    >
                      {lab.difficulty}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#F1F5F9] leading-snug">
                      {lab.title}
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2 leading-relaxed">
                      {lab.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1]">
                    <span className="px-2 py-0.5 rounded bg-[#0B1A2E] border border-[#1E3A5F]">
                      {lab.subjectName}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0B1A2E] border border-[#1E3A5F]">
                      {lab.labTypeLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B1A2E] border border-[#1E3A5F] text-[#94A3B8]">
                      <Clock className="w-3 h-3" />
                      {lab.estimatedDuration}
                    </span>
                  </div>

                  {lab.recommendationReason && (
                    <p className="text-[11px] text-[#22D3EE] font-medium flex items-center gap-1">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span className="truncate">{lab.recommendationReason}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-3 pt-3 border-t border-[#1E3A5F]">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#94A3B8]">
                        {lab.enrollmentStatus === 'completed'
                          ? 'Verified Complete'
                          : lab.enrollmentStatus === 'submitted'
                            ? 'Submitted · Revision Open'
                            : lab.enrollmentStatus === 'in_progress'
                              ? 'In Progress'
                              : 'Not Started'}
                      </span>
                      <span className="font-mono font-bold text-[#22D3EE] tabular-nums">
                        {lab.bestScore !== null
                          ? `Score ${lab.bestScore}%`
                          : `${lab.progressPercentage}%`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#0B1A2E] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          lab.enrollmentStatus === 'completed'
                            ? 'bg-[#14B8A6]'
                            : 'bg-gradient-to-r from-[#14B8A6] to-[#22D3EE]'
                        }`}
                        style={{ width: `${lab.progressPercentage}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedLabId(lab.id)}
                    className={`w-full py-2 px-3 rounded-[10px] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      lab.enrollmentStatus === 'completed'
                        ? 'sp-btn-secondary text-[#14B8A6]'
                        : 'sp-btn-primary'
                    }`}
                  >
                    {lab.enrollmentStatus === 'completed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>{ctaLabel}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {listData && listData.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="sp-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
          <span className="text-xs font-mono text-[#94A3B8]">
            Page {listData.page} of {listData.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= listData.totalPages}
            onClick={() => setPage((p) => Math.min(listData.totalPages, p + 1))}
            className="sp-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Generate Custom AI Lab Modal */}
      {generatorOpen && catalog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040B16]/80 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-[16px] bg-[#0F2138] border border-[#1E3A5F] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1E3A5F] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#22D3EE]" />
                <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                  Generate Custom Degree-Wise Practical Lab
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGeneratorOpen(false)}
                aria-label="Close modal"
                className="p-1 text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleGenerateLab(e)} className="p-5 space-y-4">
              <p className="text-xs text-[#94A3B8]">
                Gemini AI creates a structured, interactive practical laboratory (steps, workspace,
                deterministic MCQs, and evaluation rubric) validated with Zod and saved to your lab catalog.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#CBD5E1]">Degree Category</label>
                  <select
                    value={genDegreeId}
                    onChange={(e) => {
                      const nextDeg = e.target.value;
                      setGenDegreeId(nextDeg);
                      const specs = catalog.specializations.filter((s) => s.degreeId === nextDeg);
                      const nextSpec = specs[0]?.id ?? '';
                      setGenSpecId(nextSpec);
                      const subs = catalog.subjects.filter((s) => s.specializationId === nextSpec);
                      setGenSubjectId(subs[0]?.id ?? '');
                    }}
                    className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9]"
                  >
                    {catalog.degrees.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.category} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#CBD5E1]">Specialization</label>
                  <select
                    value={genSpecId}
                    onChange={(e) => {
                      const nextSpec = e.target.value;
                      setGenSpecId(nextSpec);
                      const subs = catalog.subjects.filter((s) => s.specializationId === nextSpec);
                      setGenSubjectId(subs[0]?.id ?? '');
                    }}
                    className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9]"
                  >
                    {genSpecializations.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#CBD5E1]">Subject</label>
                  <select
                    value={genSubjectId}
                    onChange={(e) => setGenSubjectId(e.target.value)}
                    className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9]"
                  >
                    {genSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#CBD5E1]">Difficulty</label>
                  <select
                    value={genDifficulty}
                    onChange={(e) => setGenDifficulty(e.target.value as LabDifficulty)}
                    className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9]"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#CBD5E1]">Practical Lab Format</label>
                <select
                  value={genLabType}
                  onChange={(e) => setGenLabType(e.target.value as LabType)}
                  className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9]"
                >
                  {(Object.entries(catalog.labTypes) as Array<[LabType, string]>).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Optional Topic Focus
                </label>
                <input
                  type="text"
                  value={genTopicFocus}
                  onChange={(e) => setGenTopicFocus(e.target.value)}
                  placeholder="e.g., GST Input Tax Credit, Constitutional Writ Drafting, Organic Titration..."
                  className="w-full rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#64748B]"
                />
              </div>

              {genError && (
                <div className="p-3 rounded-[10px] bg-red-500/10 border border-red-400/40 text-xs text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{genError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGeneratorOpen(false)}
                  className="sp-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating with Gemini AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate & Open Lab</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
