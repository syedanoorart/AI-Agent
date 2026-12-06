import { useEffect, useState } from 'react';
import {
  Database,
  Server,
  Layers,
  Building2,
  RotateCcw,
  Check,
  Bot,
  Webhook,
  RefreshCw,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Play,
  ShieldCheck,
  Activity,
  UserCheck,
  FlaskConical,
  Save,
} from 'lucide-react';
import {
  AcademicCategoryId,
  BackendHealthReport,
  N8nConnectivityTestResult,
  N8nDetailedStatusReport,
  N8nTriggerResult,
  N8nWorkflowType,
  PageId,
  PersistenceVerificationReport,
  SkillLevel,
  StudentProfile,
  SupabaseTableParityReport,
  UserPreferences,
} from '../types';
import {
  ACADEMIC_CATEGORIES,
  ACADEMIC_CATEGORY_LIST,
  mapDisciplineToEngineeringBranch,
} from '../data/academicDisciplines';
import { getMatchedCareerRolesForProfile } from '../data/careerRolesCatalog';
import { SearchableCareerRoleSelect } from '../components/SearchableCareerRoleSelect';
import type { ActiveSupabaseUser } from '../services/supabaseClient';
import {
  fetchN8nDetailedStatus,
  fetchSupabaseDiagnostics,
  testN8nConnectionViaApi,
  triggerN8nWorkflowViaApi,
  verifySupabasePersistenceViaAgent,
} from '../services/agentApiClient';

interface SettingsPageProps {
  profile: StudentProfile;
  authUser: ActiveSupabaseUser | null;
  preferences: UserPreferences;
  health: BackendHealthReport | null;
  onRefreshHealth: () => Promise<void>;
  onUpdateProfile: (updated: StudentProfile) => Promise<void>;
  onUpdatePreferences: (updated: UserPreferences) => void;
  onResetDemoData: () => void;
  onNavigate?: (page: PageId) => void;
}

export function SettingsPage({
  profile,
  authUser,
  preferences,
  health,
  onRefreshHealth,
  onUpdateProfile,
  onUpdatePreferences,
  onResetDemoData,
  onNavigate,
}: SettingsPageProps) {
  const [savedToast, setSavedToast] = useState(false);
  const [resetConfirmed, setResetConfirmed] = useState(false);

  // Permanent Student Profile Editor state (synced from authoritative profile prop)
  const [fullName, setFullName] = useState(profile.fullName || '');
  const [university, setUniversity] = useState(profile.university || '');
  const [academicCategory, setAcademicCategory] = useState<AcademicCategoryId>(
    profile.academicCategory ?? 'engineering'
  );
  const [degree, setDegree] = useState(profile.degree || '');
  const [discipline, setDiscipline] = useState(profile.discipline || '');
  const [specialisation, setSpecialisation] = useState(profile.specialisation || '');
  const [academicYear, setAcademicYear] = useState(profile.academicYear || '');
  const [semester, setSemester] = useState(profile.semester || '');
  const [targetCareerRole, setTargetCareerRole] = useState(
    profile.targetCareerRole || profile.careerAspirations?.desiredJobRoles?.[0] || ''
  );
  const [learningLevel, setLearningLevel] = useState<SkillLevel>(
    profile.learningLevelPreference ?? profile.currentSkillLevel ?? 'Beginner'
  );
  const [skillsCsv, setSkillsCsv] = useState((profile.existingSkills ?? []).join(', '));
  const [interestsCsv, setInterestsCsv] = useState((profile.learningInterests ?? []).join(', '));
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveMsg, setProfileSaveMsg] = useState<string | null>(null);
  const [profileSaveErr, setProfileSaveErr] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile.fullName || '');
    setUniversity(profile.university || '');
    setAcademicCategory(profile.academicCategory ?? 'engineering');
    setDegree(profile.degree || '');
    setDiscipline(profile.discipline || '');
    setSpecialisation(profile.specialisation || '');
    setAcademicYear(profile.academicYear || '');
    setSemester(profile.semester || '');
    setTargetCareerRole(
      profile.targetCareerRole || profile.careerAspirations?.desiredJobRoles?.[0] || ''
    );
    setLearningLevel(profile.learningLevelPreference ?? profile.currentSkillLevel ?? 'Beginner');
    setSkillsCsv((profile.existingSkills ?? []).join(', '));
    setInterestsCsv((profile.learningInterests ?? []).join(', '));
  }, [profile]);

  const handleSaveProfileSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setProfileSaveErr('Full name cannot be empty.');
      return;
    }
    setIsSavingProfile(true);
    setProfileSaveErr(null);
    setProfileSaveMsg(null);
    try {
      const parsedSkills = skillsCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedInterests = interestsCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const mappedBranch =
        academicCategory === 'engineering'
          ? mapDisciplineToEngineeringBranch(academicCategory, discipline)
          : undefined;
      const updated: StudentProfile = {
        ...profile,
        fullName: fullName.trim(),
        email: authUser?.email || profile.email,
        university: university.trim(),
        academicCategory,
        degree: degree.trim(),
        discipline: discipline.trim(),
        specialisation: specialisation.trim(),
        academicYear: academicYear.trim(),
        semester: semester.trim(),
        targetCareerRole: targetCareerRole.trim() || undefined,
        learningLevelPreference: learningLevel,
        currentSkillLevel: learningLevel,
        existingSkills: parsedSkills,
        learningInterests: parsedInterests,
        technicalInterests: parsedInterests.slice(0, 12),
        engineeringBranch: mappedBranch,
        onboardingCompleted: true,
        careerAspirations: {
          ...(profile.careerAspirations ?? {
            preferredCareerField: ACADEMIC_CATEGORIES[academicCategory]?.name || '',
            desiredJobRoles: [],
            interestedInInternships: true,
            interestedInEmployment: true,
            interestedInFreelancing: false,
            interestedInEntrepreneurship: false,
            interestedInHigherEducation: false,
          }),
          desiredJobRoles: targetCareerRole.trim()
            ? [
                targetCareerRole.trim(),
                ...(profile.careerAspirations?.desiredJobRoles ?? []).filter(
                  (r) => r.trim() && r.toLowerCase() !== targetCareerRole.trim().toLowerCase()
                ),
              ]
            : (profile.careerAspirations?.desiredJobRoles ?? []),
        },
      };
      await onUpdateProfile(updated);
      setProfileSaveMsg(
        'Saved to Supabase. Your degree, specialization, and target career role now power personalized Labs recommendations while preserving all prior lab submissions.'
      );
    } catch (err) {
      setProfileSaveErr(
        err instanceof Error ? err.message : 'Unable to save profile changes right now.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCheckingTables, setIsCheckingTables] = useState(false);
  const [tableParity, setTableParity] = useState<SupabaseTableParityReport | null>(null);
  const [persistenceReport, setPersistenceReport] = useState<PersistenceVerificationReport | null>(
    null
  );
  const [parityError, setParityError] = useState<string | null>(null);
  const [n8nStatus, setN8nStatus] = useState<N8nDetailedStatusReport | null>(null);
  const [isLoadingN8n, setIsLoadingN8n] = useState(false);
  const [n8nError, setN8nError] = useState<string | null>(null);
  const [isTestingN8n, setIsTestingN8n] = useState(false);
  const [n8nTestResult, setN8nTestResult] = useState<N8nConnectivityTestResult | null>(null);
  const [runningWorkflow, setRunningWorkflow] = useState<N8nWorkflowType | null>(null);
  const [lastWorkflowFeedback, setLastWorkflowFeedback] = useState<{
    workflowType: N8nWorkflowType;
    result: N8nTriggerResult;
  } | null>(null);

  const loadN8nStatus = async () => {
    setIsLoadingN8n(true);
    setN8nError(null);
    try {
      const report = await fetchN8nDetailedStatus();
      setN8nStatus(report);
    } catch (err) {
      setN8nError(
        err instanceof Error ? err.message : 'Unable to load n8n workflow automation status.'
      );
    } finally {
      setIsLoadingN8n(false);
    }
  };

  useEffect(() => {
    void loadN8nStatus();
  }, []);

  const handleTestN8nConnection = async () => {
    setIsTestingN8n(true);
    setN8nError(null);
    try {
      const result = await testN8nConnectionViaApi();
      setN8nTestResult(result);
      await loadN8nStatus();
    } catch (err) {
      setN8nError(err instanceof Error ? err.message : 'Unable to test n8n connectivity.');
    } finally {
      setIsTestingN8n(false);
    }
  };

  const handleTestTriggerWorkflow = async (workflowType: N8nWorkflowType) => {
    setRunningWorkflow(workflowType);
    setN8nError(null);
    try {
      const resp = await triggerN8nWorkflowViaApi({
        workflowType,
        eventType: `${workflowType}_manual_test`,
        force: true,
      });
      setLastWorkflowFeedback({ workflowType, result: resp.result });
      setN8nStatus(resp.statusReport);
    } catch (err) {
      setN8nError(
        err instanceof Error ? err.message : `Unable to test "${workflowType}" workflow.`
      );
    } finally {
      setRunningWorkflow(null);
    }
  };

  const handleCheckSupabaseTables = async () => {
    setIsCheckingTables(true);
    setParityError(null);
    try {
      const [parity, persistence] = await Promise.all([
        fetchSupabaseDiagnostics(),
        verifySupabasePersistenceViaAgent(),
      ]);
      setTableParity(parity);
      setPersistenceReport(persistence);
    } catch (err) {
      setParityError(
        err instanceof Error ? err.message : 'Unable to verify Supabase table parity.'
      );
    } finally {
      setIsCheckingTables(false);
    }
  };

  const handlePrefChange = (patch: Partial<UserPreferences>) => {
    onUpdatePreferences({ ...preferences, ...patch });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const handleReset = () => {
    onResetDemoData();
    setResetConfirmed(true);
    setTimeout(() => setResetConfirmed(false), 2600);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([onRefreshHealth(), loadN8nStatus()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
          Workspace & Agent Backend Architecture
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
          Settings & Server-Side Integration Status
        </h1>
        <p className="mt-1.5 text-sm text-[#94A3B8] max-w-3xl leading-relaxed">
          Configure study cadence preferences and verify live server-side configuration for Gemini
          Agent execution, Supabase persistence, Olostep, Crustdata, and n8n webhooks. All secrets
          are restricted to server environment variables.
        </p>
      </div>

      {/* Permanent Student Academic Profile Editor (Supabase-Backed) */}
      <section className="sp-card p-6 max-w-4xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#14B8A6]" />
              <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                Permanent Student Academic Profile
              </h2>
            </div>
            <p className="text-xs text-[#94A3B8]">
              Updates save permanently to Supabase linked to your authenticated account, automatically
              refresh personalized Labs recommendations, and preserve all previous lab submissions.
            </p>
          </div>
          <span className="font-mono text-[11px] font-semibold text-[#22D3EE] shrink-0">
            {authUser ? `Supabase Account · ${authUser.email}` : 'Demo Workspace'}
          </span>
        </div>

        <form onSubmit={(e) => void handleSaveProfileSettings(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                College / University
              </label>
              <input
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="e.g., Delhi University, VTU, Anna University"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Academic Category
              </label>
              <select
                value={academicCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as AcademicCategoryId;
                  setAcademicCategory(nextCat);
                  const def = ACADEMIC_CATEGORIES[nextCat];
                  const nextDeg = def ? def.degrees[0] || '' : degree;
                  const nextDisc = def ? def.disciplines[0] || '' : discipline;
                  if (def) {
                    setDegree(nextDeg);
                    setDiscipline(nextDisc);
                  }
                  const nextMatched = getMatchedCareerRolesForProfile({
                    academicCategory: nextCat,
                    degree: nextDeg,
                    discipline: nextDisc,
                    specialisation,
                    engineeringBranch:
                      nextCat === 'engineering'
                        ? mapDisciplineToEngineeringBranch(nextCat, nextDisc)
                        : undefined,
                  });
                  if (
                    nextMatched[0] &&
                    !nextMatched.some((r) => r.toLowerCase() === targetCareerRole.trim().toLowerCase())
                  ) {
                    setTargetCareerRole(nextMatched[0]);
                  }
                }}
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              >
                {ACADEMIC_CATEGORY_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Degree Programme
              </label>
              <input
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="e.g., B.Tech, B.Com, BBA, LLB, B.Sc, B.Ed, BCA"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Main Discipline
              </label>
              <input
                type="text"
                value={discipline}
                onChange={(e) => {
                  const nextDisc = e.target.value;
                  setDiscipline(nextDisc);
                  const nextMatched = getMatchedCareerRolesForProfile({
                    academicCategory,
                    degree,
                    discipline: nextDisc,
                    specialisation,
                    engineeringBranch:
                      academicCategory === 'engineering'
                        ? mapDisciplineToEngineeringBranch(academicCategory, nextDisc)
                        : undefined,
                  });
                  if (
                    nextMatched[0] &&
                    !nextMatched.some((r) => r.toLowerCase() === targetCareerRole.trim().toLowerCase())
                  ) {
                    setTargetCareerRole(nextMatched[0]);
                  }
                }}
                placeholder="e.g., Computer Science, Accounting, Electronics, Law"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Specialization
              </label>
              <input
                type="text"
                value={specialisation}
                onChange={(e) => setSpecialisation(e.target.value)}
                placeholder="e.g., AI & ML, Taxation, UI/UX Design, Corporate Law"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Academic Year
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="e.g., 2nd Year, 3rd Year, Final Year"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Semester
              </label>
              <input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                placeholder="e.g., Semester 4, Semester 6"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Target Career Role
              </label>
              <SearchableCareerRoleSelect
                value={targetCareerRole}
                onChange={setTargetCareerRole}
                matchedRoles={getMatchedCareerRolesForProfile({
                  academicCategory,
                  degree,
                  discipline,
                  specialisation,
                  engineeringBranch:
                    academicCategory === 'engineering'
                      ? mapDisciplineToEngineeringBranch(academicCategory, discipline)
                      : undefined,
                })}
                disciplineLabel={discipline || ACADEMIC_CATEGORIES[academicCategory]?.shortName}
                placeholder="Select a degree-matched career role or explore cross-disciplinary roles..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Learning Level
              </label>
              <select
                value={learningLevel}
                onChange={(e) => setLearningLevel(e.target.value as SkillLevel)}
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skillsCsv}
                onChange={(e) => setSkillsCsv(e.target.value)}
                placeholder="e.g., Excel, Tally, Python, Legal Drafting"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Learning Interests (comma-separated)
              </label>
              <input
                type="text"
                value={interestsCsv}
                onChange={(e) => setInterestsCsv(e.target.value)}
                placeholder="e.g., Financial Modeling, Auditing, Embedded C"
                className="w-full px-3 py-2 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>
          </div>

          {profileSaveErr && (
            <div className="p-3 rounded-[10px] bg-red-950/35 border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{profileSaveErr}</span>
            </div>
          )}

          {profileSaveMsg && (
            <div className="p-3 rounded-[10px] bg-[#14B8A6]/12 border border-[#14B8A6]/40 text-xs text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                <span>{profileSaveMsg}</span>
              </span>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('labs')}
                  className="sp-btn-secondary px-3 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>Open Personalized Labs</span>
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-[11px] text-[#94A3B8]">
              Existing lab submissions, assessments, and roadmap completions are always preserved.
            </p>
            <button
              type="submit"
              disabled={isSavingProfile}
              className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {isSavingProfile ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{isSavingProfile ? 'Saving to Supabase…' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Learning & Workspace Preferences */}
      <section className="sp-card p-6 max-w-4xl space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#1E3A5F]">
          <div>
            <h2 className="font-display text-base font-bold text-[#F1F5F9]">
              Coaching & Roadmap Preferences
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Personalize your 90-day study pace used by Agent 07 when adapting milestones
            </p>
          </div>
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5B942]">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-2">
              Weekly Study Commitment (Hours / Week)
            </label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={5}
                max={25}
                step={1}
                value={preferences.weeklyStudyHours}
                onChange={(e) => handlePrefChange({ weeklyStudyHours: Number(e.target.value) })}
                className="flex-1 accent-[#14B8A6] cursor-pointer"
              />
              <span className="font-mono text-sm font-bold text-[#22D3EE] tabular-nums w-16 text-right">
                {preferences.weeklyStudyHours} hrs
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-2">
              Progress Summary Cadence
            </label>
            <div className="inline-flex items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]">
              {(['Weekly', 'Biweekly', 'Off'] as const).map((freq) => (
                <button
                  key={freq}
                  type="button"
                  onClick={() => handlePrefChange({ emailDigestFrequency: freq })}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                    preferences.emailDigestFrequency === freq
                      ? 'bg-[#14B8A6] text-[#061A26]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {freq}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Live Server-Side Integration Architecture Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Live Backend Service Readiness
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Queried directly from <span className="font-mono text-[#CBD5E1]">GET /api/agent/health</span>.
              Unconfigured external providers fail transparently instead of fabricating live data.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="sp-btn-secondary px-3 py-1.5 text-xs cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#22D3EE] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Gemini Central Agent */}
          <div className="sp-card-hover p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-[#22D3EE]" />
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Gemini Central Career Agent
                </h3>
              </div>
              <span
                className={`font-mono text-xs font-semibold ${
                  health?.gemini.configured ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                }`}
              >
                {health ? (health.gemini.configured ? 'Connected' : 'Unconfigured') : 'Checking...'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Server-side orchestrator in{' '}
              <span className="font-mono text-[#CBD5E1]">server/agents/orchestrator.ts</span>{' '}
              handling function calling, structured Zod-validated outputs, and multimodal PDF
              resume auditing.
            </p>
            <p className="text-[11px] font-mono text-[#94A3B8]">
              Primary: {health?.gemini.model ?? 'Checking...'}
              {health?.gemini.fallbackModel ? ` · Fallback: ${health.gemini.fallbackModel}` : ''}
              {health?.gemini.crossProviderFallback?.configured
                ? ` · Auto-Failover: ${health.gemini.crossProviderFallback.provider?.toUpperCase()} (${health.gemini.crossProviderFallback.model})`
                : ' · Server env: GEMINI_API_KEY (+ optional GROQ_API_KEY)'}
            </p>
          </div>

          {/* Supabase */}
          <div className="sp-card-hover p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4 text-[#22D3EE]" />
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Supabase Persistence Layer
                </h3>
              </div>
              <span
                className={`font-mono text-xs font-semibold ${
                  health?.supabase.configured ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                }`}
              >
                {health?.supabase.mode ?? 'Checking...'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Persists workflow stage states, activity logs, human approval requests, and agent
              memory. Falls back to server-side file storage when Supabase env vars are not set.
            </p>
            <p className="text-[11px] font-mono text-[#94A3B8]">
              Required env:{' '}
              {health?.supabase.requiredEnvVars.join(', ') ??
                'SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY'}{' '}
              · Schema: {health?.supabase.schemaPath ?? 'supabase/schema.sql'}
            </p>
            <div className="pt-2 border-t border-[#1E3A5F] space-y-2.5">
              <button
                type="button"
                disabled={isCheckingTables}
                onClick={() => void handleCheckSupabaseTables()}
                className="sp-btn-secondary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
              >
                {isCheckingTables ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#22D3EE]" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-[#22D3EE]" />
                )}
                <span>
                  {isCheckingTables
                    ? 'Verifying Tables & Persistence...'
                    : 'Verify Live Tables & Persistence'}
                </span>
              </button>

              {parityError && (
                <p className="text-xs text-red-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{parityError}</span>
                </p>
              )}

              {tableParity && (
                <div className="p-3 rounded-[10px] bg-[#0B1A2E]/85 border border-[#1E3A5F] text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F1F5F9] inline-flex items-center gap-1.5">
                      {tableParity.connected && tableParity.missingTables.length === 0 ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B942]" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-[#22D3EE]" />
                      )}
                      Table Parity:{' '}
                      <span className="font-mono tabular-nums">
                        {tableParity.tablesReady.length}/
                        {tableParity.tablesReady.length + tableParity.missingTables.length}
                      </span>{' '}
                      ready
                    </span>
                    <span className="font-mono text-[11px] text-[#22D3EE]">
                      {tableParity.browserAuthReady ? 'RLS Auth Ready' : 'Server Mode'}
                    </span>
                  </div>
                  {persistenceReport && (
                    <div className="pt-1.5 border-t border-[#1E3A5F] space-y-1 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#F1F5F9]">
                          Cross-Session Persistence Round-Trip:
                        </span>
                        <span
                          className={`font-mono font-semibold ${
                            persistenceReport.verified &&
                            persistenceReport.persistenceMode === 'supabase'
                              ? 'text-[#F5B942]'
                              : 'text-[#22D3EE]'
                          }`}
                        >
                          {persistenceReport.verified
                            ? persistenceReport.persistenceMode === 'supabase'
                              ? persistenceReport.rlsEnforced
                                ? 'Verified · Supabase RLS'
                                : 'Verified · Supabase DB'
                              : 'Verified · Local Fallback'
                            : 'Check Failed'}
                        </span>
                      </div>
                      <p className="text-[#94A3B8] leading-relaxed">
                        {persistenceReport.diagnosticNote}
                      </p>
                      <p className="font-mono text-[#CBD5E1]">
                        Profile: {persistenceReport.checks.profilePersisted ? 'Saved' : 'Default'} ·
                        Assessments:{' '}
                        {persistenceReport.checks.assessmentHistoryPersisted ? 'Saved' : 'None yet'}{' '}
                        · Roadmap:{' '}
                        {persistenceReport.checks.roadmapProgressPersisted ? 'Saved' : 'Default'}
                      </p>
                    </div>
                  )}
                  {tableParity.permissionDeniedTables && tableParity.permissionDeniedTables.length > 0 && (
                    <div className="pt-1 text-[11px] text-[#F5B942] space-y-1">
                      <p>
                        <strong>Permission denied (GRANTs needed):</strong>{' '}
                        {tableParity.permissionDeniedTables.join(', ')}
                      </p>
                      <p className="font-mono text-[#94A3B8]">
                        Run supabase/migrations/20261204_permanent_profiles_and_grants.sql in
                        Supabase SQL Editor (service key type: {tableParity.serviceKeyType ?? 'unknown'}).
                      </p>
                    </div>
                  )}
                  {tableParity.missingTables.length > 0 && (
                    <div className="pt-1 text-[11px] text-[#F5B942] space-y-1">
                      <p>
                        <strong>Unavailable / missing tables:</strong>{' '}
                        {tableParity.missingTables.join(', ')}
                      </p>
                      {tableParity.migrationFiles.length > 0 && (
                        <p className="font-mono text-[#94A3B8]">
                          Apply migrations: {tableParity.migrationFiles.join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Olostep */}
          <div className="sp-card-hover p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-[#14B8A6]" />
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Olostep — Market Intelligence (Agent 03)
                </h3>
              </div>
              <span
                className={`font-mono text-xs font-semibold ${
                  health?.olostep.configured ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                }`}
              >
                {health?.olostep.mode ?? 'Checking...'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Dedicated server-side service in{' '}
              <span className="font-mono text-[#CBD5E1]">server/services/olostepClient.ts</span> for
              live job board retrieval with source URLs and retrieval timestamps.
            </p>
            <p className="text-[11px] font-mono text-[#94A3B8]">
              Required env: {health?.olostep.requiredEnvVars.join(', ') ?? 'OLOSTEP_API_KEY'} · Route:{' '}
              {health?.olostep.endpoint ?? '/api/agent/market/research'}
            </p>
          </div>

          {/* Crustdata */}
          <div className="sp-card-hover p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-4 h-4 text-[#14B8A6]" />
                <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                  Crustdata — Employer Intelligence (Agent 04)
                </h3>
              </div>
              <span
                className={`font-mono text-xs font-semibold ${
                  health?.crustdata.configured ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                }`}
              >
                {health?.crustdata.mode ?? 'Checking...'}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Dedicated server-side service in{' '}
              <span className="font-mono text-[#CBD5E1]">server/services/crustdataClient.ts</span>{' '}
              for verified employer headcount, hiring velocity, and stack signals.
            </p>
            <p className="text-[11px] font-mono text-[#94A3B8]">
              Required env: {health?.crustdata.requiredEnvVars.join(', ') ?? 'CRUSTDATA_API_KEY'} · Route:{' '}
              {health?.crustdata.endpoint ?? '/api/agent/employer/research'}
            </p>
          </div>

          {/* n8n Workflow Automation Status & Live Monitor */}
          <div className="sp-card-hover p-6 space-y-5 md:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <Webhook className="w-4 h-4 text-[#22D3EE]" />
                  <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                    n8n Workflow Automation & Background Orchestration
                  </h3>
                </div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Automatically dispatches background workflows for AI Companion, Market Trends,
                  Practical Skills Assessment, Adaptive AI Tests, and Student Notifications using
                  each student&apos;s actual profile, learning level, and target career role.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                <span
                  className={`font-mono text-xs font-semibold ${
                    n8nStatus?.configured || health?.n8n.configured
                      ? 'text-[#F5B942]'
                      : 'text-[#94A3B8]'
                  }`}
                >
                  {n8nStatus?.mode ?? health?.n8n.mode ?? 'Checking...'}
                </span>
                <button
                  type="button"
                  disabled={isTestingN8n}
                  onClick={() => void handleTestN8nConnection()}
                  className="sp-btn-secondary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
                >
                  {isTestingN8n ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#22D3EE]" />
                  ) : (
                    <Activity className="w-3.5 h-3.5 text-[#22D3EE]" />
                  )}
                  <span>{isTestingN8n ? 'Testing...' : 'Test Connectivity'}</span>
                </button>
              </div>
            </div>

            {/* Active Student Context & Security Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-[10px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  Active Target Career
                </span>
                <p className="font-semibold text-[#F1F5F9] truncate">
                  {n8nStatus?.activeStudentContext?.targetCareerRole ?? 'Loading...'}
                </p>
                <p className="font-mono text-[11px] text-[#22D3EE]">
                  Level: {n8nStatus?.activeStudentContext?.learningLevel ?? 'Beginner'}
                </p>
              </div>

              <div className="p-3 rounded-[10px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  Webhook Security
                </span>
                <p className="font-semibold text-[#F1F5F9] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#14B8A6]" />
                  {n8nStatus?.webhookSecretConfigured ? 'HMAC Secret Active' : 'Secret Not Set'}
                </p>
                <p className="font-mono text-[11px] text-[#94A3B8]">
                  Dedup window: {n8nStatus?.dedupWindowSeconds ?? 45}s
                </p>
              </div>

              <div className="p-3 rounded-[10px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  Inbound Callback
                </span>
                <p className="font-mono text-[11px] font-semibold text-[#22D3EE] truncate">
                  POST {n8nStatus?.inboundCallbackPath ?? '/api/n8n/callback'}
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  REST API: {n8nStatus?.restApiConfigured ? 'Connected' : 'Optional / Standby'}
                </p>
              </div>

              <div className="p-3 rounded-[10px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-[#94A3B8]">
                  Session Totals
                </span>
                <p className="font-mono text-xs font-semibold text-[#F1F5F9] tabular-nums">
                  {n8nStatus?.totals.delivered ?? 0} delivered · {n8nStatus?.totals.deduplicated ?? 0}{' '}
                  deduped
                </p>
                <p className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                  {n8nStatus?.totals.totalTriggered ?? 0} triggered · {n8nStatus?.totals.failed ?? 0}{' '}
                  failed
                </p>
              </div>
            </div>

            {/* Loading / Error / Connectivity Test Feedback Banners */}
            {isLoadingN8n && !n8nStatus && (
              <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#94A3B8] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#22D3EE]" />
                <span>Loading n8n workflow status and execution history...</span>
              </div>
            )}

            {n8nError && (
              <div className="p-3 rounded-[10px] bg-red-950/35 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{n8nError}</span>
              </div>
            )}

            {n8nTestResult && (
              <div
                className={`p-3.5 rounded-[10px] border text-xs space-y-1.5 ${
                  n8nTestResult.overallStatus === 'connected'
                    ? 'bg-[#0B1A2E] border-[#14B8A6]/50 text-[#CBD5E1]'
                    : n8nTestResult.overallStatus === 'error'
                      ? 'bg-red-950/30 border-red-500/45 text-red-200'
                      : 'bg-[#0B1A2E] border-[#F5B942]/45 text-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F1F5F9] inline-flex items-center gap-1.5">
                    {n8nTestResult.overallStatus === 'connected' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#14B8A6]" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-[#F5B942]" />
                    )}
                    Connectivity Check:{' '}
                    <span className="uppercase font-mono">{n8nTestResult.overallStatus}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {new Date(n8nTestResult.checkedAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-[#94A3B8]">
                  <strong className="text-[#CBD5E1]">Webhook:</strong>{' '}
                  {n8nTestResult.webhookTest.message}
                </p>
                <p className="text-[#94A3B8]">
                  <strong className="text-[#CBD5E1]">REST API:</strong>{' '}
                  {n8nTestResult.restApiTest.message}
                </p>
                {n8nTestResult.missingEnvVars.length > 0 && (
                  <p className="font-mono text-[11px] text-[#F5B942]">
                    Missing server env: {n8nTestResult.missingEnvVars.join(', ')}
                  </p>
                )}
              </div>
            )}

            {lastWorkflowFeedback && (
              <div
                className={`p-3 rounded-[10px] border text-xs flex items-start justify-between gap-3 ${
                  lastWorkflowFeedback.result.status === 'delivered'
                    ? 'bg-[#0B1A2E] border-[#14B8A6]/50 text-[#CBD5E1]'
                    : lastWorkflowFeedback.result.status === 'error' ||
                        lastWorkflowFeedback.result.status === 'blocked_invalid_url'
                      ? 'bg-red-950/30 border-red-500/45 text-red-200'
                      : 'bg-[#0B1A2E] border-[#F5B942]/45 text-[#CBD5E1]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {lastWorkflowFeedback.result.status === 'delivered' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-semibold text-[#F1F5F9]">
                      Test Trigger ({lastWorkflowFeedback.workflowType}):{' '}
                      <span className="font-mono uppercase">
                        {lastWorkflowFeedback.result.status}
                      </span>
                    </p>
                    <p className="text-[#94A3B8] mt-0.5">{lastWorkflowFeedback.result.message}</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#94A3B8] whitespace-nowrap">
                  {lastWorkflowFeedback.result.executionId}
                </span>
              </div>
            )}

            {/* 5-Workflow Automation Matrix */}
            {n8nStatus && n8nStatus.workflows.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#CBD5E1]">
                    Automated Workflows ({n8nStatus.configuredWorkflowCount}/{n8nStatus.totalWorkflows}{' '}
                    Configured)
                  </h4>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    Auto-triggered in background · Deduplicated
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {n8nStatus.workflows.map((wf) => {
                    const isRunning = runningWorkflow === wf.workflowType;
                    return (
                      <div
                        key={wf.workflowType}
                        className="p-3.5 rounded-[10px] bg-[#0B1A2E]/85 border border-[#1E3A5F] space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#F1F5F9]">{wf.label}</p>
                            <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-relaxed">
                              {wf.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(runningWorkflow)}
                            onClick={() => void handleTestTriggerWorkflow(wf.workflowType)}
                            className="sp-btn-secondary px-2.5 py-1 text-[11px] shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            {isRunning ? (
                              <Loader2 className="w-3 h-3 animate-spin text-[#22D3EE]" />
                            ) : (
                              <Play className="w-3 h-3 text-[#22D3EE]" />
                            )}
                            <span>{isRunning ? 'Running' : 'Test Run'}</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#1E3A5F]/70 text-[11px]">
                          <span
                            className={`font-mono font-semibold ${
                              wf.configured ? 'text-[#14B8A6]' : 'text-[#94A3B8]'
                            }`}
                          >
                            {wf.routingMode === 'dedicated_webhook'
                              ? 'Dedicated Webhook'
                              : wf.routingMode === 'unified_router_webhook'
                                ? 'Unified Router'
                                : 'Standby (Env Needed)'}
                          </span>
                          <span className="font-mono text-[#94A3B8] tabular-nums">
                            Runs: {wf.metrics.totalTriggered} · Delivered: {wf.metrics.delivered} ·
                            Deduped: {wf.metrics.deduplicated}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#94A3B8]">
                          <span className="text-[#CBD5E1]">Auto events:</span>{' '}
                          {wf.autoTriggerEvents.join(', ')}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent Workflow Execution History */}
            {n8nStatus && n8nStatus.recentExecutions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#CBD5E1]">
                  Recent Workflow Executions
                </h4>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {n8nStatus.recentExecutions.slice(0, 8).map((exec) => (
                    <div
                      key={`${exec.executionId}-${exec.triggeredAt}`}
                      className="p-2.5 rounded-[8px] bg-[#0B1A2E]/70 border border-[#1E3A5F]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-[#22D3EE]">
                            {exec.workflowType}
                          </span>
                          <span className="text-[#CBD5E1] font-medium truncate">
                            {exec.targetCareerRole} · {exec.learningLevel}
                          </span>
                        </div>
                        <p className="text-[#94A3B8] truncate">{exec.summary}</p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0 font-mono">
                        <span
                          className={`uppercase font-semibold ${
                            exec.status === 'delivered' || exec.status === 'callback_received'
                              ? 'text-[#14B8A6]'
                              : exec.status === 'deduplicated'
                                ? 'text-[#22D3EE]'
                                : exec.status === 'unconfigured'
                                  ? 'text-[#F5B942]'
                                  : 'text-red-400'
                          }`}
                        >
                          {exec.status}
                        </span>
                        {typeof exec.latencyMs === 'number' && (
                          <span className="text-[#94A3B8] tabular-nums">{exec.latencyMs}ms</span>
                        )}
                        <span className="text-[#64748B]">
                          {new Date(exec.triggeredAt).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Required & Optional Environment Configuration Guide */}
            <div className="p-3.5 rounded-[10px] bg-[#0B1A2E]/90 border border-[#1E3A5F] text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#F1F5F9]">
                  Server Environment Configuration (Secrets Never Exposed in Frontend)
                </p>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#22D3EE]">
                  <Server className="w-3.5 h-3.5" />
                  Runtime: Express + Vite
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                <strong className="text-[#CBD5E1]">Required for live delivery:</strong>{' '}
                <span className="font-mono text-[#F5B942]">N8N_WEBHOOK_URL</span> (unified router
                webhook) and{' '}
                <span className="font-mono text-[#F5B942]">N8N_WEBHOOK_SECRET</span> (HMAC-SHA256
                signing + inbound <span className="font-mono">/api/n8n/callback</span> verification).
              </p>
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                <strong className="text-[#CBD5E1]">Optional REST API & dedicated webhooks:</strong>{' '}
                <span className="font-mono text-[#CBD5E1]">
                  N8N_API_BASE_URL, N8N_API_KEY, N8N_WEBHOOK_AI_COMPANION_URL,
                  N8N_WEBHOOK_MARKET_TRENDS_URL, N8N_WEBHOOK_ASSESSMENT_URL,
                  N8N_WEBHOOK_ADAPTIVE_TEST_URL, N8N_WEBHOOK_NOTIFICATIONS_URL
                </span>
                .
              </p>
            </div>

            {health?.n8n.validationReason && (
              <div className="p-3 rounded-[10px] bg-[#0B1A2E] border border-[#F5B942]/45 text-xs text-[#CBD5E1] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#F1F5F9]">n8n Webhook Configuration Note</p>
                  <p className="mt-0.5 leading-relaxed text-[#94A3B8]">
                    {health.n8n.validationReason}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Hardware Simulation Adapters */}
          {health?.simulationAdapters && health.simulationAdapters.adapters.length > 0 && (
            <div className="sp-card-hover p-6 space-y-3 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-4 h-4 text-[#22D3EE]" />
                  <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
                    Hardware & Circuit Simulation Adapters
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#94A3B8]">
                  {health.simulationAdapters.mode}
                </span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                SkillPilot never fabricates SPICE waveforms or simulation runs. Connect an external
                simulation runner to upgrade from analytical Gemini circuit audits to executed
                hardware verification.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                {health.simulationAdapters.adapters.map((adapter) => (
                  <div
                    key={adapter.id}
                    className="p-3 rounded-[10px] bg-[#0B1A2E]/80 border border-[#1E3A5F] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F1F5F9]">{adapter.name}</span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          adapter.configured ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {adapter.configured ? 'Connected' : 'Standby'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8]">{adapter.domain}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Prototype Reset Action */}
      <section className="sp-card p-6 max-w-4xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#F1F5F9]">
            Reset Workspace & Agent Memory
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5 leading-relaxed">
            Restore Maya Patel’s default resume, assessment baseline, project milestones, 90-day
            roadmap, and server-side agent workflow state.
          </p>
          {resetConfirmed && (
            <p className="mt-2 text-xs font-semibold text-[#F5B942]">
              Workspace and backend agent session restored to initial state.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="sp-btn-secondary px-4 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-[#22D3EE]" />
          <span>Reset Demo & Agent State</span>
        </button>
      </section>
    </div>
  );
}
