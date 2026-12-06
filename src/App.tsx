/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AcademicCategoryId,
  ActivityEntry,
  AgentApprovalRequest,
  AgentSessionState,
  AppNotification,
  AssessmentResult,
  BackendHealthReport,
  CareerRoleId,
  NextActionPlan,
  OnboardingPersonalisationPlan,
  PageId,
  RecommendedProject,
  ResumeData,
  RoadmapPhase,
  StudentProfile,
  UserPreferences,
} from './types';
import {
  CAREER_ROLES,
  createFreshProjectsByRole,
  createFreshRoadmapPhases,
  EMPTY_RESUME_DATA,
  EMPTY_STUDENT_PROFILE,
  INITIAL_ACTIVITIES,
  INITIAL_ASSESSMENT_RESULT,
  INITIAL_PREFERENCES,
  INITIAL_RESUME_DATA,
  INITIAL_ROADMAP_PHASES,
  INITIAL_STUDENT_PROFILE,
  isDemoStockAvatarUrl,
  PROJECTS_BY_ROLE,
} from './data/demoData';
import {
  getAcademicCategoryDef,
  mapDisciplineToEngineeringBranch,
  resolveStudentTargetCareer,
} from './data/academicDisciplines';
import {
  deriveLegacyRoleBucket,
  resolveAcademicIdentity,
} from './utils/academicProfileResolver';
import {
  getDomainStarterProjectForProfile,
  getDomainStarterRoadmapForProfile,
} from './data/domainAssessmentsCatalog';
import { StudentProfileProvider } from './context/StudentProfileContext';
import {
  ActiveSupabaseUser,
  clearAllPersistedState,
  DEFAULT_DEMO_STUDENT_ID,
  fetchStudentProfileDirectlyViaRls,
  getActiveStudentSessionId,
  getCurrentSupabaseUser,
  initializeSupabaseBrowserClient,
  isDemoModeSessionActive,
  loadPersistedStateForStudent,
  savePersistedStateForStudent,
  setActiveStudentSessionId,
  setDemoModeSessionActive,
  signOutSupabase,
  subscribeToSupabaseAuth,
  upsertStudentProfileDirectlyViaRls,
} from './services/supabaseClient';
import {
  computeCareerReadinessScore,
  computeThreeWaySkillGap,
} from './services/fastApiClient';
import { fetchMarketIntelligenceSnapshot } from './services/olostepService';
import {
  fetchAgentSession,
  fetchBackendHealth,
  fetchPermanentStudentProfileViaAgent,
  formatApiErrorMessage,
  resetAgentSession,
  runCareerWorkflow,
  saveRoadmapProgressViaAgent,
  saveStudentProfileViaAgent,
  sendCareerAgentMessage,
  submitApprovalDecision,
  syncProjectMilestoneViaAgent,
  updateLearningTaskStatusViaAgent,
  WorkspaceSnapshotPayload,
} from './services/agentApiClient';
import { AppShell } from './components/AppShell';
import { AuthAccountModal } from './components/AuthAccountModal';
import { OnboardingWizard } from './components/OnboardingWizard';
import { AuthLandingPage } from './pages/AuthLandingPage';
import { LandingPage } from './pages/LandingPage';
import { AgentWorkspacePage } from './pages/AgentWorkspacePage';
import { DashboardPage } from './pages/DashboardPage';
import { MySkillsPage } from './pages/MySkillsPage';
import { LearningHubPage } from './pages/LearningHubPage';
import { LabsPage } from './pages/LabsPage';
import { ChallengesPage } from './pages/ChallengesPage';
import { CareerReadinessPage } from './pages/CareerReadinessPage';
import { ResumePage } from './pages/ResumePage';
import { AssessmentPage } from './pages/AssessmentPage';
import { MarketIntelligencePage } from './pages/MarketIntelligencePage';
import { SkillGapPage } from './pages/SkillGapPage';
import { EmployerIntelligencePage } from './pages/EmployerIntelligencePage';
import { ProjectRecommendationPage } from './pages/ProjectRecommendationPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

const VALID_PAGES = new Set<PageId>([
  'landing',
  'onboarding',
  'dashboard',
  'agent',
  'skills',
  'learning-hub',
  'labs',
  'challenges',
  'readiness',
  'resume',
  'assessment',
  'market',
  'skill-gap',
  'employer',
  'projects',
  'roadmap',
  'portfolio',
  'profile',
  'settings',
]);

function parsePageFromHash(): PageId | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').trim() as PageId;
  return VALID_PAGES.has(raw) ? raw : null;
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>(() => {
    const fromHash = parsePageFromHash();
    return fromHash && fromHash !== 'landing' ? fromHash : 'dashboard';
  });
  const [authChecked, setAuthChecked] = useState(false);
  const [isRestoringProfile, setIsRestoringProfile] = useState(false);
  const [isResumingIncompleteProfile, setIsResumingIncompleteProfile] = useState(false);
  const [demoModeEntered, setDemoModeEntered] = useState<boolean>(() =>
    isDemoModeSessionActive()
  );

  const [profile, setProfile] = useState<StudentProfile>(EMPTY_STUDENT_PROFILE);
  const [resume, setResume] = useState<ResumeData>(EMPTY_RESUME_DATA);
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);
  const [projectsByRole, setProjectsByRole] = useState<
    Record<CareerRoleId, RecommendedProject>
  >(() => createFreshProjectsByRole());
  const [roadmapPhases, setRoadmapPhases] = useState<RoadmapPhase[]>(() =>
    createFreshRoadmapPhases()
  );
  const [roadmapAdaptationReason, setRoadmapAdaptationReason] = useState<string | undefined>(
    undefined
  );
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(INITIAL_PREFERENCES);

  // Server-side Agentic State, Auth & Health
  const [agentSession, setAgentSession] = useState<AgentSessionState | null>(null);
  const [agentNextAction, setAgentNextAction] = useState<NextActionPlan | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthReport | null>(null);
  const [agentBusyLabel, setAgentBusyLabel] = useState<string | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentErrorRetryLabel, setAgentErrorRetryLabel] = useState<string | null>(null);
  const [isWorkflowRunning, setIsWorkflowRunning] = useState(false);
  const agentRetryActionRef = useRef<(() => Promise<void>) | null>(null);
  const workflowCancelRef = useRef(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [activeStudentId, setActiveStudentId] = useState<string>(() => getActiveStudentSessionId());
  const [authUser, setAuthUser] = useState<ActiveSupabaseUser | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);
  const [profileVersion, setProfileVersion] = useState(0);
  const toastTimerRef = useRef<number | null>(null);

  const clearAgentError = useCallback(() => {
    setAgentError(null);
    setAgentErrorRetryLabel(null);
    agentRetryActionRef.current = null;
  }, []);

  const setAgentErrorWithRetry = useCallback(
    (err: unknown, fallback: string, retryLabel: string, retryFn: () => Promise<void>) => {
      setAgentError(formatApiErrorMessage(err, fallback));
      setAgentErrorRetryLabel(retryLabel);
      agentRetryActionRef.current = retryFn;
    },
    []
  );

  const pushNotification = useCallback(
    (
      title: string,
      message: string,
      kind: AppNotification['kind'] = 'info',
      targetPage?: PageId
    ) => {
      const entry: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        message,
        kind,
        createdAt: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        read: false,
        targetPage,
      };
      setNotifications((prev) => [entry, ...prev].slice(0, 30));
      setActiveToast(entry);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setActiveToast((current) => (current?.id === entry.id ? null : current));
      }, 4500);
    },
    []
  );

  // Prevent overwriting a student's saved localStorage before hydration for that student finishes
  const hydratedStudentIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    // Only cache profile locally in unauthenticated demo mode; authenticated profiles are restored from Supabase
    if (authUser) return;
    savePersistedStateForStudent(activeStudentId, 'profile', profile);
  }, [activeStudentId, authUser, profile]);
  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    // Do not serialize ephemeral blob object URLs into localStorage
    savePersistedStateForStudent(activeStudentId, 'resume', { ...resume, previewObjectUrl: null });
  }, [activeStudentId, resume]);
  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    savePersistedStateForStudent(activeStudentId, 'assessment', assessment);
  }, [activeStudentId, assessment]);
  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    savePersistedStateForStudent(activeStudentId, 'projectsByRole', projectsByRole);
  }, [activeStudentId, projectsByRole]);
  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    savePersistedStateForStudent(activeStudentId, 'roadmapPhases', roadmapPhases);
  }, [activeStudentId, roadmapPhases]);
  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    savePersistedStateForStudent(activeStudentId, 'roadmapAdaptationReason', roadmapAdaptationReason);
  }, [activeStudentId, roadmapAdaptationReason]);
  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    savePersistedStateForStudent(activeStudentId, 'activities', activities);
  }, [activeStudentId, activities]);
  useEffect(() => {
    if (hydratedStudentIdRef.current !== activeStudentId) return;
    savePersistedStateForStudent(activeStudentId, 'preferences', preferences);
  }, [activeStudentId, preferences]);

  const refreshHealth = useCallback(async () => {
    try {
      const report = await fetchBackendHealth();
      setBackendHealth(report);
    } catch {
      // Surface gracefully in UI if backend is temporarily unreachable
    }
  }, []);

  const hydrateSession = useCallback(
    async (options: {
      studentId: string;
      isDemo: boolean;
      signedInUserEmail?: string;
      routeAfterHydrate?: boolean;
    }) => {
      const { studentId, isDemo, signedInUserEmail, routeAfterHydrate } = options;
      hydratedStudentIdRef.current = null;
      if (!isDemo) {
        setIsRestoringProfile(true);
      }

      try {
        // Local storage cache is used ONLY for unauthenticated Demo Mode (never as source of truth for signed-in users)
        const localProfile = isDemo
          ? loadPersistedStateForStudent<StudentProfile | null>(studentId, 'profile', null)
          : null;
        const localResume = isDemo
          ? loadPersistedStateForStudent<ResumeData | null>(studentId, 'resume', null)
          : null;
        const localAssessment = isDemo
          ? loadPersistedStateForStudent<AssessmentResult | null>(studentId, 'assessment', null)
          : null;
        const localProjects = isDemo
          ? loadPersistedStateForStudent<Record<CareerRoleId, RecommendedProject> | null>(
              studentId,
              'projectsByRole',
              null
            )
          : null;
        const localRoadmap = isDemo
          ? loadPersistedStateForStudent<RoadmapPhase[] | null>(studentId, 'roadmapPhases', null)
          : null;
        const localAdaptation = isDemo
          ? loadPersistedStateForStudent<string | undefined>(
              studentId,
              'roadmapAdaptationReason',
              undefined
            )
          : undefined;
        const localActivities = isDemo
          ? loadPersistedStateForStudent<ActivityEntry[] | null>(studentId, 'activities', null)
          : null;
        const localPrefs = loadPersistedStateForStudent<UserPreferences>(
          studentId,
          'preferences',
          INITIAL_PREFERENCES
        );

        setPreferences(localPrefs);

        let resolvedProfile: StudentProfile = isDemo
          ? (localProfile ?? INITIAL_STUDENT_PROFILE)
          : {
              ...EMPTY_STUDENT_PROFILE,
              email: signedInUserEmail || '',
            };

        let resolvedResume: ResumeData = isDemo
          ? (localResume ?? INITIAL_RESUME_DATA)
          : EMPTY_RESUME_DATA;

        let resolvedAssessment: AssessmentResult | null = isDemo
          ? (localAssessment ?? INITIAL_ASSESSMENT_RESULT)
          : null;

        let resolvedRoadmap: RoadmapPhase[] = isDemo
          ? (localRoadmap ?? INITIAL_ROADMAP_PHASES)
          : createFreshRoadmapPhases();

        let resolvedAdaptation: string | undefined = localAdaptation;

        let resolvedProjects: Record<CareerRoleId, RecommendedProject> = isDemo
          ? (localProjects ?? PROJECTS_BY_ROLE)
          : createFreshProjectsByRole();

        let resolvedActivities: ActivityEntry[] = isDemo
          ? (localActivities ?? INITIAL_ACTIVITIES)
          : [];

        let serverProfileStatus: 'completed' | 'incomplete' | 'new' = 'new';

        const applyAuthoritativeProfileOverlay = (
          base: StudentProfile,
          incoming: Partial<StudentProfile> | null | undefined
        ): StudentProfile => {
          if (!incoming) return base;
          const pickText = (a?: string, b?: string) => (a && a.trim() ? a.trim() : b || '');
          const pickList = (a?: string[], b?: string[]) =>
            a && a.length > 0 ? a : b && b.length > 0 ? b : [];
          const rawImg = (incoming.profileImageUrl ?? incoming.avatarUrl ?? '').trim();
          const safeImg = !isDemo && isDemoStockAvatarUrl(rawImg) ? '' : rawImg;
          const prevImg =
            !isDemo && isDemoStockAvatarUrl(base.profileImageUrl || base.avatarUrl)
              ? ''
              : (base.profileImageUrl || base.avatarUrl || '');
          const finalImg = safeImg || prevImg;
          const syncedLevel =
            incoming.learningLevelPreference ??
            incoming.currentSkillLevel ??
            base.learningLevelPreference ??
            base.currentSkillLevel ??
            'Beginner';
          const resolvedCareer = pickText(
            incoming.targetCareerRole || incoming.careerAspirations?.desiredJobRoles?.[0],
            base.targetCareerRole || base.careerAspirations?.desiredJobRoles?.[0]
          );

          const resolvedCategory = incoming.academicCategory ?? base.academicCategory;
          const resolvedBranch =
            resolvedCategory && resolvedCategory !== 'engineering'
              ? undefined
              : incoming.engineeringBranch ?? base.engineeringBranch;

          return {
            ...base,
            fullName: pickText(incoming.fullName, base.fullName),
            email: pickText(incoming.email, signedInUserEmail || base.email),
            university: pickText(incoming.university, base.university),
            degree: pickText(incoming.degree, base.degree),
            graduationYear: pickText(incoming.graduationYear, base.graduationYear),
            semester: pickText(incoming.semester, base.semester),
            country: pickText(incoming.country, base.country),
            academicCategory: resolvedCategory,
            discipline: pickText(incoming.discipline, base.discipline),
            specialisation: pickText(incoming.specialisation, base.specialisation),
            academicYear: pickText(incoming.academicYear, base.academicYear),
            graduationStatus: incoming.graduationStatus ?? base.graduationStatus ?? 'Studying',
            existingSkills: pickList(incoming.existingSkills, base.existingSkills),
            learningInterests: pickList(incoming.learningInterests, base.learningInterests),
            learningLevelPreference: syncedLevel,
            currentSkillLevel: syncedLevel,
            careerAspirations: incoming.careerAspirations ?? base.careerAspirations,
            targetCareerRole: resolvedCareer || undefined,
            onboardingCompleted: Boolean(
              incoming.onboardingCompleted || base.onboardingCompleted
            ),
            profileImageUrl: finalImg,
            avatarUrl: finalImg,
            bio: pickText(incoming.bio, base.bio),
            gpa: pickText(incoming.gpa, base.gpa),
            location: pickText(incoming.location, base.location),
            githubUrl: pickText(incoming.githubUrl, base.githubUrl),
            linkedinUrl: pickText(incoming.linkedinUrl, base.linkedinUrl),
            portfolioUrl: pickText(incoming.portfolioUrl, base.portfolioUrl),
            targetRoleId:
              incoming.targetRoleId ||
              (resolvedCareer ? deriveLegacyRoleBucket(resolvedCareer) : base.targetRoleId) ||
              'fullstack',
            engineeringBranch: resolvedBranch,
            customBranchName: pickText(incoming.customBranchName, base.customBranchName),
            customSkillCategories: pickList(
              incoming.customSkillCategories,
              base.customSkillCategories
            ),
            technicalInterests: pickList(incoming.technicalInterests, base.technicalInterests),
            careerGoals: pickText(incoming.careerGoals, base.careerGoals),
            openToRecruiters:
              typeof incoming.openToRecruiters === 'boolean'
                ? incoming.openToRecruiters
                : base.openToRecruiters,
          };
        };

        try {
          // For signed-in students, fetch direct RLS Supabase profile + backend permanent profile + unified agent session in parallel
          const [sessionRes, permProfileRes, directRlsRes] = await Promise.all([
            fetchAgentSession(studentId).catch(() => null),
            !isDemo
              ? fetchPermanentStudentProfileViaAgent(studentId).catch(() => null)
              : Promise.resolve(null),
            !isDemo ? fetchStudentProfileDirectlyViaRls().catch(() => null) : Promise.resolve(null),
          ]);

          if (sessionRes) {
            setAgentSession(sessionRes.session);
            if (sessionRes.nextAction) setAgentNextAction(sessionRes.nextAction);

            const persistedProf = sessionRes.session.studentIntelligence?.profile;
            if (persistedProf) {
              resolvedProfile = applyAuthoritativeProfileOverlay(
                resolvedProfile,
                persistedProf as Partial<StudentProfile>
              );
            }

            // Hydrate persisted assessment history from server
            const latestPersistedAsmt = sessionRes.session.studentIntelligence?.assessmentHistory?.[0];
            if (latestPersistedAsmt) {
              const demoMap: Record<string, number> = {};
              latestPersistedAsmt.demonstratedSkills.forEach((d) => {
                demoMap[d.skill] = d.score;
              });
              resolvedAssessment = {
                roleId: latestPersistedAsmt.roleId,
                completedAt: new Date(latestPersistedAsmt.completedAt).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }),
                totalScore: latestPersistedAsmt.totalScore,
                maxScore: latestPersistedAsmt.maxScore,
                percentage: latestPersistedAsmt.percentage,
                dimensionScores: latestPersistedAsmt.dimensionScores,
                strengths: latestPersistedAsmt.strengths,
                weaknesses: latestPersistedAsmt.weaknesses,
                demonstratedBySkill: demoMap,
                answers: [],
                nextAdaptationSuggestion: latestPersistedAsmt.nextAdaptationSuggestion,
              };
            }

            // Hydrate persisted 90-day roadmap progress from server
            const persistedRoadmap = sessionRes.session.studentIntelligence?.roadmapProgress;
            if (persistedRoadmap) {
              const completedSet = new Set(persistedRoadmap.completedTaskIds ?? []);
              if (persistedRoadmap.phases && persistedRoadmap.phases.length > 0) {
                resolvedRoadmap = persistedRoadmap.phases.map((phase) => ({
                  ...phase,
                  tasks: phase.tasks.map((task) => ({
                    ...task,
                    completed: completedSet.has(task.id) || Boolean(task.completed),
                  })),
                }));
              } else {
                const basePhases = isDemo ? INITIAL_ROADMAP_PHASES : createFreshRoadmapPhases();
                resolvedRoadmap = basePhases.map((phase) => ({
                  ...phase,
                  tasks: phase.tasks.map((task) => ({
                    ...task,
                    completed: completedSet.has(task.id),
                  })),
                }));
              }
              if (persistedRoadmap.adaptationReason !== undefined) {
                resolvedAdaptation = persistedRoadmap.adaptationReason;
              }
            }

            // Hydrate persisted project milestone checkboxes from server
            const milestoneMap = sessionRes.session.studentIntelligence?.activeProjectMilestones;
            if (milestoneMap && Object.keys(milestoneMap).length > 0) {
              const updatedProjects: Record<CareerRoleId, RecommendedProject> = {
                ...resolvedProjects,
              };
              (Object.keys(updatedProjects) as CareerRoleId[]).forEach((rId) => {
                const proj = updatedProjects[rId];
                let touched = false;
                const nextMilestones = proj.milestones.map((m) => {
                  if (typeof milestoneMap[m.id] === 'boolean') {
                    touched = true;
                    return { ...m, completed: milestoneMap[m.id] };
                  }
                  return m;
                });
                if (touched) {
                  const allDone = nextMilestones.every((m) => m.completed);
                  const anyDone = nextMilestones.some((m) => m.completed);
                  updatedProjects[rId] = {
                    ...proj,
                    status: allDone ? 'Completed' : anyDone ? 'In Progress' : proj.status,
                    milestones: nextMilestones,
                  };
                }
              });
              resolvedProjects = updatedProjects;
            }

            // Hydrate server resume analysis when user has analyzed a resume previously
            const serverResumeAnalysis = sessionRes.session.memory?.resumeAnalysis;
            if (
              !isDemo &&
              resolvedResume.status === 'Not Uploaded' &&
              serverResumeAnalysis &&
              (serverResumeAnalysis.claimedTechnicalSkills?.length || serverResumeAnalysis.fileName)
            ) {
              const demoScores = resolvedAssessment?.demonstratedBySkill ?? {};
              resolvedResume = {
                ...EMPTY_RESUME_DATA,
                fileName: serverResumeAnalysis.fileName || 'Uploaded_Resume.pdf',
                uploadedAt: serverResumeAnalysis.analyzedAt
                  ? new Date(serverResumeAnalysis.analyzedAt).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : '',
                status: 'Analyzed',
                education: serverResumeAnalysis.education ?? [],
                experience: serverResumeAnalysis.experience ?? [],
                claimedSkills: (serverResumeAnalysis.claimedTechnicalSkills ?? []).map((s) => ({
                  name: s.name,
                  category: s.category,
                  claimedConfidence: s.claimedConfidence,
                  sourceSection: s.sourceSection,
                  verified: (demoScores[s.name] ?? 0) >= 72,
                })),
                claimedSoftSkills: serverResumeAnalysis.claimedSoftSkills ?? [],
                missingEvidence: serverResumeAnalysis.missingEvidenceAndAmbiguities,
                recommendedAssessmentFocus: serverResumeAnalysis.recommendedAssessmentFocus,
                extractionNotes: serverResumeAnalysis.extractionSummary || '',
              };
            }
          }

          if (permProfileRes?.profile) {
            resolvedProfile = applyAuthoritativeProfileOverlay(
              resolvedProfile,
              permProfileRes.profile as Partial<StudentProfile>
            );
            serverProfileStatus = permProfileRes.profileStatus;
          }

          // Highest authority for authenticated users: direct Supabase RLS student_profiles row linked to auth.uid()
          if (directRlsRes?.found && directRlsRes.profile) {
            resolvedProfile = applyAuthoritativeProfileOverlay(
              resolvedProfile,
              directRlsRes.profile
            );
          }
        } catch {
          // Gracefully preserve already-resolved profile state if a transient network error occurred
        }

        // Compute authoritative 3-way returning vs incomplete vs new status
        const hasAnySavedProfileFields = Boolean(
          resolvedProfile.fullName?.trim() ||
            resolvedProfile.degree?.trim() ||
            resolvedProfile.discipline?.trim() ||
            resolvedProfile.specialisation?.trim() ||
            resolvedProfile.university?.trim() ||
            resolvedProfile.targetCareerRole?.trim() ||
            (resolvedProfile.existingSkills && resolvedProfile.existingSkills.length > 0) ||
            (resolvedProfile.learningInterests && resolvedProfile.learningInterests.length > 0)
        );
        const computedStatus: 'completed' | 'incomplete' | 'new' =
          resolvedProfile.onboardingCompleted || serverProfileStatus === 'completed'
            ? 'completed'
            : hasAnySavedProfileFields || serverProfileStatus === 'incomplete'
              ? 'incomplete'
              : 'new';

        const hydratedIdentity = resolveAcademicIdentity(resolvedProfile);
        const hasVerifiedRoadmapWork = resolvedRoadmap.some((p) =>
          p.tasks.some((t) => t.completed || t.status === 'verified')
        );
        if (!isDemo && !hasVerifiedRoadmapWork && hydratedIdentity.hasDegreeOrDiscipline) {
          resolvedRoadmap = getDomainStarterRoadmapForProfile(hydratedIdentity);
        }

        setIsResumingIncompleteProfile(computedStatus === 'incomplete');
        setProfile(resolvedProfile);
        setProfileVersion((v) => v + 1);
        setResume(resolvedResume);
        setAssessment(resolvedAssessment);
        setRoadmapPhases(resolvedRoadmap);
        setRoadmapAdaptationReason(resolvedAdaptation);
        setProjectsByRole(resolvedProjects);
        setActivities(resolvedActivities);

        // Unlock persistence ONLY after authoritative hydration finishes for this studentId
        hydratedStudentIdRef.current = studentId;

        if (routeAfterHydrate && !isDemo) {
          const requestedHashPage = parsePageFromHash();
          let targetPage: PageId;
          if (computedStatus === 'completed') {
            // Returning student with completed profile: NEVER show onboarding again; go straight to dashboard (or requested deep link)
            targetPage =
              requestedHashPage &&
              requestedHashPage !== 'onboarding' &&
              requestedHashPage !== 'landing'
                ? requestedHashPage
                : 'dashboard';
          } else {
            // Either incomplete profile (restored saved fields) OR brand new student -> open OnboardingWizard
            targetPage = 'onboarding';
          }
          setCurrentPage(targetPage);
          if (typeof window !== 'undefined') {
            window.history.replaceState({ page: targetPage }, '', `#${targetPage}`);
          }
        }
      } finally {
        setIsRestoringProfile(false);
      }
    },
    []
  );

  // Sync browser/mobile Back & Forward buttons cleanly across internal SPA pages without logging out
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.history.state?.page) {
      window.history.replaceState({ page: currentPage }, '', `#${currentPage}`);
    }
    const handlePopState = (event: PopStateEvent) => {
      const statePage = event.state?.page as PageId | undefined;
      const hashPage = parsePageFromHash();
      const next = (statePage && VALID_PAGES.has(statePage) ? statePage : null) || hashPage || 'dashboard';
      setCurrentPage(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    void refreshHealth();
    let unsubscribe = () => {};
    let cancelled = false;
    void initializeSupabaseBrowserClient().then(async () => {
      if (cancelled) return;
      const user = await getCurrentSupabaseUser();
      if (!cancelled && user) {
        setAuthUser(user);
        setActiveStudentId(user.id);
        setActiveStudentSessionId(user.id);
        setDemoModeEntered(false);
        setDemoModeSessionActive(false);
        await hydrateSession({
          studentId: user.id,
          isDemo: false,
          signedInUserEmail: user.email,
          routeAfterHydrate: true,
        });
      } else if (!cancelled && isDemoModeSessionActive()) {
        const demoId = getActiveStudentSessionId() || DEFAULT_DEMO_STUDENT_ID;
        setActiveStudentId(demoId);
        await hydrateSession({
          studentId: demoId,
          isDemo: true,
        });
      }
      if (!cancelled) {
        setAuthChecked(true);
        unsubscribe = subscribeToSupabaseAuth((nextUser, event) => {
          if (nextUser) {
            setAuthUser(nextUser);
            setActiveStudentId(nextUser.id);
            setActiveStudentSessionId(nextUser.id);
            setDemoModeEntered(false);
            setDemoModeSessionActive(false);
            // Silent JWT token refresh or duplicate INITIAL_SESSION / SIGNED_IN for same hydrated user: never interrupt active session
            if (
              event === 'TOKEN_REFRESHED' ||
              event === 'USER_UPDATED' ||
              hydratedStudentIdRef.current === nextUser.id
            ) {
              return;
            }
            void hydrateSession({
              studentId: nextUser.id,
              isDemo: false,
              signedInUserEmail: nextUser.email,
              routeAfterHydrate: true,
            });
          } else if (event === 'SIGNED_OUT') {
            hydratedStudentIdRef.current = null;
            setAuthUser(null);
            setIsResumingIncompleteProfile(false);
            setProfile(EMPTY_STUDENT_PROFILE);
            setAgentSession(null);
            const fallbackId = setActiveStudentSessionId(DEFAULT_DEMO_STUDENT_ID);
            setActiveStudentId(fallbackId);
          }
        });
      }
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [refreshHealth, hydrateSession]);

  const handleSessionChanged = useCallback(
    (nextStudentId: string, nextAuthUser: ActiveSupabaseUser | null) => {
      workflowCancelRef.current = true;
      setActiveStudentId(nextStudentId);
      setActiveStudentSessionId(nextStudentId);
      setAuthUser(nextAuthUser);
      clearAgentError();
      void hydrateSession({
        studentId: nextStudentId,
        isDemo: !nextAuthUser,
        signedInUserEmail: nextAuthUser?.email,
        routeAfterHydrate: Boolean(nextAuthUser),
      });
    },
    [hydrateSession, clearAgentError]
  );

  const syncAgentWorkspaceOnEntry = useCallback(async () => {
    clearAgentError();
    void refreshHealth();
    try {
      const stateRes = await fetchAgentSession(activeStudentId);
      if (stateRes?.session) {
        setAgentSession(stateRes.session);
        if (stateRes.nextAction) setAgentNextAction(stateRes.nextAction);
      }
    } catch (err) {
      // Only surface a banner if we still have no persisted session loaded
      if (!agentSession) {
        setAgentErrorWithRetry(
          err,
          'Could not sync your Agent workspace right now. Tap Reconnect & Sync to retry.',
          'Reconnect & Sync',
          async () => {
            await syncAgentWorkspaceOnEntry();
          }
        );
      }
    }
  }, [activeStudentId, agentSession, clearAgentError, refreshHealth, setAgentErrorWithRetry]);

  // Clear stale network notices and quietly verify session/health whenever entering Agent Mode
  useEffect(() => {
    if (currentPage !== 'agent') {
      return;
    }
    if (!isWorkflowRunning) {
      clearAgentError();
    }
    void refreshHealth();
    if (!agentSession && activeStudentId) {
      void syncAgentWorkspaceOnEntry();
    }
  }, [currentPage, isWorkflowRunning, agentSession, activeStudentId, clearAgentError, refreshHealth, syncAgentWorkspaceOnEntry]);

  const appendActivity = useCallback(
    (category: ActivityEntry['category'], title: string, detail: string) => {
      const newEntry: ActivityEntry = {
        id: `act-${Date.now()}`,
        category,
        title,
        detail,
        timestamp: 'Just now',
      };
      setActivities((prev) => [newEntry, ...prev].slice(0, 12));
    },
    []
  );

  // Real-time Branch-Aware Three-Way Skill Gap Calculation (grounded in persisted agent evidence)
  const persistedSkillProfile = agentSession?.studentIntelligence?.skillProfile ?? [];
  const verifiedProjectsCount = useMemo(() => {
    const verifiedProj = (agentSession?.studentIntelligence?.projectSubmissions ?? []).filter(
      (p) => p.evaluation.passedVerificationBar
    ).length;
    const verifiedCircuits = (agentSession?.studentIntelligence?.circuitSubmissions ?? []).filter(
      (c) => c.evaluation.passedVerificationBar
    ).length;
    const verifiedCoreLabs = (agentSession?.studentIntelligence?.coreLabSubmissions ?? []).filter(
      (l) => l.evaluation.passedVerificationBar
    ).length;
    return verifiedProj + verifiedCircuits + verifiedCoreLabs;
  }, [agentSession]);

  const resolvedIdentity = useMemo(() => resolveAcademicIdentity(profile), [profile]);

  const gapItems = useMemo(
    () =>
      computeThreeWaySkillGap(
        profile.targetRoleId,
        resume,
        assessment,
        resolvedIdentity.engineeringBranch ?? undefined,
        persistedSkillProfile,
        resolvedIdentity.academicCategory ?? undefined
      ),
    [
      profile.targetRoleId,
      resolvedIdentity.engineeringBranch,
      resolvedIdentity.academicCategory,
      resume,
      assessment,
      persistedSkillProfile,
    ]
  );

  // Roadmap Completion % — counts ONLY Verified tasks (never unverified checkbox clicks)
  const roadmapCompletionPct = useMemo(() => {
    const total = roadmapPhases.reduce((acc, p) => acc + p.tasks.length, 0);
    const done = roadmapPhases.reduce(
      (acc, p) =>
        acc +
        p.tasks.filter((t) =>
          t.status ? t.status === 'verified' : Boolean(t.completed)
        ).length,
      0
    );
    return total > 0 ? Math.round((done / total) * 100) : 0;
  }, [roadmapPhases]);

  // Dynamic Career Readiness Score (prefers persisted Step 6 Career Readiness Report when available)
  const readinessScore = useMemo(() => {
    const calculated = computeCareerReadinessScore(
      gapItems,
      resume.status === 'Analyzed',
      roadmapCompletionPct,
      verifiedProjectsCount
    );
    const reportScore = agentSession?.studentIntelligence?.careerReadinessReport?.overallReadinessScore;
    return typeof reportScore === 'number' && reportScore > 0 ? Math.round(reportScore) : calculated;
  }, [gapItems, resume.status, roadmapCompletionPct, verifiedProjectsCount, agentSession]);

  const activeProject = useMemo(() => {
    const LEGACY_CSE_STARTER_IDS = new Set([
      'proj-pg-cache-api',
      'proj-ai-eval-service',
      'proj-dbt-quality-lake',
    ]);
    const isCseOrDemoSoftware =
      (!authUser && demoModeEntered) ||
      (resolvedIdentity.isEngineering &&
        (resolvedIdentity.engineeringBranch === 'cse' || resolvedIdentity.engineeringBranch === 'ise') &&
        (!resolvedIdentity.targetCareerRole ||
          /full-stack|backend|frontend|software|data|ai|ml|cloud|devops/i.test(
            resolvedIdentity.targetCareerRole
          )));

    const stored = projectsByRole[profile.targetRoleId];
    const isLegacyCseStarter = Boolean(stored && LEGACY_CSE_STARTER_IDS.has(stored.id));
    const isCustomizedOrStarted = Boolean(
      stored &&
        (stored.id.startsWith('ai-proj-') ||
          (stored.status !== 'Recommended' && (!isLegacyCseStarter || isCseOrDemoSoftware)))
    );
    if (isCustomizedOrStarted && stored) {
      return stored;
    }
    if (isCseOrDemoSoftware && stored) {
      return stored;
    }
    return getDomainStarterProjectForProfile(resolvedIdentity);
  }, [projectsByRole, profile.targetRoleId, authUser, demoModeEntered, resolvedIdentity]);

  const pendingApprovalsCount = useMemo(
    () => (agentSession?.pendingApprovals ?? []).filter((a) => a.status === 'pending').length,
    [agentSession]
  );

  const workspaceSnapshot = useMemo<WorkspaceSnapshotPayload>(() => {
    const marketSnap = fetchMarketIntelligenceSnapshot(profile.targetRoleId, profile);
    const resumeTextExcerpt = [
      `Candidate: ${profile.fullName} (${profile.university}, ${profile.degree}, Class of ${profile.graduationYear})`,
      `Education: ${resume.education.map((e) => `${e.degree} at ${e.institution} (${e.period})`).join('; ')}`,
      `Experience: ${resume.experience.map((e) => `${e.role} at ${e.organization} (${e.period}): ${e.summary} [${e.technologies.join(', ')}]`).join(' | ')}`,
      `Claimed Technical Skills: ${resume.claimedSkills.map((s) => `${s.name} (${s.sourceSection})`).join(', ')}`,
      `Claimed Soft Skills: ${(resume.claimedSoftSkills ?? []).join(', ')}`,
    ].join('\n');

    const resolvedTargetCareer =
      resolvedIdentity.targetCareerRole || resolveStudentTargetCareer(profile);
    return {
      roleId: profile.targetRoleId,
      roleTitle: resolvedTargetCareer || resolvedIdentity.displayDiscipline || 'General Career Track',
      academicCategory: resolvedIdentity.academicCategory ?? 'custom',
      degree: profile.degree,
      discipline: resolvedIdentity.discipline || profile.discipline,
      specialisation: profile.specialisation,
      existingSkills: profile.existingSkills,
      learningInterests: profile.learningInterests,
      careerAspirations: profile.careerAspirations,
      engineeringBranch: resolvedIdentity.engineeringBranch ?? undefined,
      semester: profile.semester,
      customBranchName: profile.customBranchName,
      customSkillCategories: profile.customSkillCategories,
      technicalInterests: profile.technicalInterests,
      careerGoals: profile.careerAspirations?.freeTextGoals || profile.careerGoals,
      currentSkillLevel: resolvedIdentity.skillLevel,
      studentName: profile.fullName,
      university: profile.university,
      weeklyStudyHours: preferences.weeklyStudyHours,
      resumeFileName: resume.fileName,
      resumeTextExcerpt,
      claimedSkills: resume.claimedSkills.map((s) => ({
        name: s.name,
        claimedConfidence: s.claimedConfidence,
        sourceSection: s.sourceSection,
      })),
      demonstratedBySkill: assessment?.demonstratedBySkill ?? {},
      marketBenchmarkSkills: marketSnap.skills.map((m) => ({
        skill: m.skill,
        demandFrequency: m.demandFrequency,
        type: m.type,
      })),
      completedRoadmapTasks: roadmapPhases.flatMap((p) =>
        p.tasks
          .filter((t) => (t.status ? t.status === 'verified' : Boolean(t.completed)))
          .map((t) => t.title)
      ),
      activeProjectTitle: activeProject.title,
    };
  }, [
    profile,
    resolvedIdentity,
    resume,
    assessment,
    preferences.weeklyStudyHours,
    roadmapPhases,
    activeProject.title,
  ]);

  const handleSyncAgentSession = useCallback((session: AgentSessionState) => {
    setAgentSession(session);
  }, []);

  const handleSendAgentMessage = async (message: string, actionLabel?: string) => {
    const busyText = actionLabel
      ? `Running ${actionLabel}...`
      : 'SkillPilot Career Agent is reasoning and invoking tools...';
    const retryBtnLabel = actionLabel ? `Retry ${actionLabel}` : 'Retry Agent Message';
    setAgentBusyLabel(busyText);
    clearAgentError();
    try {
      const res = await sendCareerAgentMessage(message, workspaceSnapshot);
      setAgentSession(res.session);
      if (res.nextAction) setAgentNextAction(res.nextAction);

      if (res.session.memory.resumeAnalysis?.missingEvidenceAndAmbiguities) {
        setResume((prev) => ({
          ...prev,
          missingEvidence: res.session.memory.resumeAnalysis?.missingEvidenceAndAmbiguities,
          recommendedAssessmentFocus: res.session.memory.resumeAnalysis?.recommendedAssessmentFocus,
        }));
      }
    } catch (err) {
      setAgentErrorWithRetry(
        err,
        'Career Agent request could not complete. Tap Retry to run this action again.',
        retryBtnLabel,
        () => handleSendAgentMessage(message, actionLabel)
      );
    } finally {
      setAgentBusyLabel(null);
    }
  };

  const STAGE_DISPLAY_LABELS: Record<string, string> = {
    resume_intelligence: 'Resume Analysis',
    practical_assessment: 'Assessment',
    market_intelligence: 'Market Research',
    employer_intelligence: 'Employer Signals',
    skill_gap_reasoning: 'Skill Gap Report',
    project_recommendation: 'Project Plan',
    learning_roadmap: '90-Day Roadmap',
  };

  const handleStopWorkflow = useCallback(() => {
    workflowCancelRef.current = true;
    setAgentBusyLabel('Pausing after current stage finishes...');
  }, []);

  const handleRunAgentWorkflow = async (forceRestart = false) => {
    workflowCancelRef.current = false;
    setIsWorkflowRunning(true);
    clearAgentError();

    const totalExecuted: string[] = [];
    const totalSkipped: string[] = [];
    let currentSession = agentSession;
    const totalStages = 7;

    const getCompletedCount = (sess: AgentSessionState | null) => {
      if (!sess?.stageStatuses) return 0;
      return Object.values(sess.stageStatuses).filter(
        (st) => st === 'completed' || st === 'awaiting_approval' || st === 'blocked_unconfigured'
      ).length;
    };

    const getNextPendingStageLabel = (sess: AgentSessionState | null) => {
      const order = [
        'resume_intelligence',
        'practical_assessment',
        'market_intelligence',
        'employer_intelligence',
        'skill_gap_reasoning',
        'project_recommendation',
        'learning_roadmap',
      ] as const;
      if (!sess?.stageStatuses || forceRestart) {
        return STAGE_DISPLAY_LABELS[order[0]];
      }
      const next = order.find((id) => {
        const st = sess.stageStatuses[id];
        return st !== 'completed' && st !== 'awaiting_approval' && st !== 'blocked_unconfigured';
      });
      return next ? STAGE_DISPLAY_LABELS[next] : 'Remaining Stages';
    };

    try {
      for (let stepIdx = 0; stepIdx < totalStages; stepIdx++) {
        if (workflowCancelRef.current) {
          break;
        }
        const isFirstRestartStep = forceRestart && stepIdx === 0;
        const doneBefore = isFirstRestartStep ? 0 : getCompletedCount(currentSession);
        const stepNumber = Math.min(totalStages, doneBefore + 1);
        const stageLabel = isFirstRestartStep
          ? STAGE_DISPLAY_LABELS.resume_intelligence
          : getNextPendingStageLabel(currentSession);

        setAgentBusyLabel(`Stage ${stepNumber}/${totalStages} · Running ${stageLabel}...`);

        const res = await runCareerWorkflow(workspaceSnapshot, isFirstRestartStep, {
          maxStages: 1,
        });
        currentSession = res.session;
        setAgentSession(res.session);
        if (res.nextAction) setAgentNextAction(res.nextAction);

        if (res.session.memory.resumeAnalysis?.missingEvidenceAndAmbiguities) {
          setResume((prev) => ({
            ...prev,
            missingEvidence: res.session.memory.resumeAnalysis?.missingEvidenceAndAmbiguities,
            recommendedAssessmentFocus:
              res.session.memory.resumeAnalysis?.recommendedAssessmentFocus,
          }));
        }

        totalExecuted.push(...res.executedStages);
        totalSkipped.push(...res.skippedStages);

        if (res.failedStages && res.failedStages.length > 0) {
          const failedId = res.failedStages[0];
          const failedName = STAGE_DISPLAY_LABELS[failedId] ?? failedId;
          const errMsg = `${failedName} stage was interrupted (${totalExecuted.length} stage${
            totalExecuted.length === 1 ? '' : 's'
          } already saved). Tap Retry to continue from ${failedName}.`;
          setAgentErrorWithRetry(
            new Error(errMsg),
            errMsg,
            `Retry ${failedName}`,
            () => handleRunAgentWorkflow(false)
          );
          pushNotification('Agent Stage Paused', errMsg, 'warning', 'agent');
          return;
        }

        if (!res.hasMoreStages) {
          break;
        }
      }

      if (workflowCancelRef.current) {
        pushNotification(
          'Workflow Paused',
          `Saved ${totalExecuted.length} completed stage(s). Tap Resume Workflow anytime to continue.`,
          'info',
          'agent'
        );
      } else {
        appendActivity(
          'Skill Gap',
          'Executed Structured Agent Workflow',
          `Ran ${totalExecuted.length} stage(s), skipped ${new Set(totalSkipped).size} completed stage(s).`
        );
        pushNotification(
          'Agent Workflow Complete',
          `Completed ${totalExecuted.length} stage(s) and updated your career workspace.`,
          'success',
          'agent'
        );
      }
    } catch (err) {
      const nextStageName = getNextPendingStageLabel(currentSession);
      const savedPrefix =
        totalExecuted.length > 0
          ? `${totalExecuted.length} stage${totalExecuted.length === 1 ? '' : 's'} already saved. `
          : '';
      const friendly = `${savedPrefix}${formatApiErrorMessage(
        err,
        `Could not finish ${nextStageName}. Tap Retry to resume from this stage.`
      )}`;
      setAgentErrorWithRetry(
        new Error(friendly),
        friendly,
        `Retry ${nextStageName}`,
        () => handleRunAgentWorkflow(false)
      );
      pushNotification('Agent Workflow Notice', friendly, 'error', 'agent');
    } finally {
      setIsWorkflowRunning(false);
      setAgentBusyLabel(null);
      workflowCancelRef.current = false;
    }
  };

  const handleRetryLastAgentAction = useCallback(async () => {
    const fn = agentRetryActionRef.current;
    if (fn) {
      await fn();
      return;
    }
    await syncAgentWorkspaceOnEntry();
  }, [syncAgentWorkspaceOnEntry]);

  const handleDecideApproval = async (
    approval: AgentApprovalRequest,
    decision: 'approved' | 'declined'
  ) => {
    setAgentBusyLabel(
      decision === 'approved' ? 'Applying approved agent action...' : 'Recording decision...'
    );
    clearAgentError();
    try {
      const res = await submitApprovalDecision(approval.id, decision);
      setAgentSession(res.session);
      if (res.nextAction) setAgentNextAction(res.nextAction);

      if (decision === 'approved') {
        if (approval.actionType === 'apply_project_recommendation') {
          const proposal =
            (approval.payload.project as AgentSessionState['memory']['recommendedProject']) ??
            res.session.memory.recommendedProject;

          if (proposal) {
            const roleId = profile.targetRoleId;
            setProjectsByRole((prev) => {
              const existingImg =
                prev[roleId]?.imageUrl ?? PROJECTS_BY_ROLE[roleId].imageUrl;
              const nextProject: RecommendedProject = {
                id: `ai-proj-${Date.now()}`,
                roleId,
                engineeringBranch: proposal.engineeringBranch,
                title: proposal.title,
                subtitle: proposal.subtitle,
                problemStatement: proposal.problemStatement,
                whyRecommended: proposal.whyRecommended,
                targetGapSkill: proposal.targetGapSkill,
                skillsDeveloped: proposal.skillsDeveloped,
                difficulty: proposal.difficulty,
                duration: proposal.duration,
                estimatedHours: proposal.estimatedHours,
                technologies: proposal.technologies,
                componentsToolsSoftware: proposal.componentsToolsSoftware,
                objectives: proposal.objectives,
                deliverables: proposal.deliverables,
                expectedOutcome: proposal.expectedOutcome,
                milestones: proposal.milestones.map((m) => ({ ...m, completed: false })),
                evaluationCriteria: proposal.evaluationCriteria,
                imageUrl: existingImg,
                status: 'Recommended',
              };
              return { ...prev, [roleId]: nextProject };
            });

            appendActivity(
              'Project',
              'Approved AI Capstone Recommendation',
              `Applied "${proposal.title}" targeting ${proposal.targetGapSkill}.`
            );
            pushNotification(
              'Capstone Project Applied',
              `"${proposal.title}" is now your active recommended project.`,
              'success',
              'projects'
            );
          }
        }

        if (approval.actionType === 'apply_roadmap_adaptation') {
          const adapted =
            (approval.payload.roadmap as AgentSessionState['memory']['adaptiveRoadmap']) ??
            res.session.memory.adaptiveRoadmap;

          if (adapted && Array.isArray(adapted.phases) && adapted.phases.length > 0) {
            const completedTitles = new Set(
              roadmapPhases.flatMap((p) =>
                p.tasks.filter((t) => t.completed).map((t) => t.title.toLowerCase())
              )
            );
            const nextPhases: RoadmapPhase[] = adapted.phases.map((phase) => ({
              ...phase,
              tasks: phase.tasks.map((task) => ({
                ...task,
                completed: completedTitles.has(task.title.toLowerCase()),
              })),
            }));
            const reasonText = Array.isArray(adapted.whyChangesWereMade)
              ? adapted.whyChangesWereMade.join(' · ')
              : adapted.whyChangesWereMade;
            setRoadmapPhases(nextPhases);
            setRoadmapAdaptationReason(reasonText);
            const completedIds = nextPhases.flatMap((p) =>
              p.tasks.filter((t) => t.completed).map((t) => t.id)
            );
            void saveRoadmapProgressViaAgent({
              completedTaskIds: completedIds,
              engineeringBranch: resolvedIdentity.engineeringBranch ?? undefined,
              adaptationReason: reasonText,
              phases: nextPhases,
            })
              .then((savedRes) => setAgentSession(savedRes.session))
              .catch(() => {
                // Non-blocking persistence sync
              });
            appendActivity(
              'Roadmap',
              'Approved Adaptive 90-Day Roadmap',
              adapted.adaptationSummary
            );
            pushNotification(
              '90-Day Roadmap Updated',
              adapted.adaptationSummary,
              'success',
              'roadmap'
            );
          }
        }
      } else {
        pushNotification(
          'Proposal Declined',
          `Declined "${approval.title}". Your existing workspace plan was preserved.`,
          'info',
          'agent'
        );
      }
    } catch (err) {
      setAgentErrorWithRetry(
        err,
        'Unable to process your approval decision right now. Tap Retry to save it.',
        decision === 'approved' ? 'Retry Approval' : 'Retry Decline',
        () => handleDecideApproval(approval, decision)
      );
    } finally {
      setAgentBusyLabel(null);
    }
  };

  const handleNavigate = useCallback((page: PageId) => {
    setCurrentPage((prev) => {
      if (typeof window !== 'undefined' && prev !== page) {
        window.history.pushState({ page }, '', `#${page}`);
      }
      return page;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRoleChange = (roleId: CareerRoleId) => {
    setProfile((prev) => ({ ...prev, targetRoleId: roleId }));
  };

  const handleUpdateResume = (updated: ResumeData, logMessage?: string) => {
    const demoMap = assessment?.demonstratedBySkill ?? {};
    const syncedSkills = updated.claimedSkills.map((s) => ({
      ...s,
      verified: (demoMap[s.name] ?? 0) >= 72,
    }));
    setResume({ ...updated, claimedSkills: syncedSkills });
    if (logMessage) {
      appendActivity('Resume', 'Resume Profile Updated', logMessage);
    }
  };

  const handleSubmitAssessment = (result: AssessmentResult) => {
    setAssessment(result);
    setResume((prev) => ({
      ...prev,
      claimedSkills: prev.claimedSkills.map((s) => ({
        ...s,
        verified: (result.demonstratedBySkill[s.name] ?? 0) >= 72,
      })),
    }));
    appendActivity(
      'Assessment',
      `Completed Practical Assessment (${result.percentage}%)`,
      `Scored ${result.totalScore}/${result.maxScore} pts across ${Object.keys(result.demonstratedBySkill).length} skills. Updated Three-Way Skill Gap Analysis.`
    );
    pushNotification(
      `Assessment Graded (${result.percentage}%)`,
      `Evaluated ${Object.keys(result.demonstratedBySkill).length} skill(s) and refreshed your Skill Ledger.`,
      result.percentage >= 70 ? 'success' : 'warning',
      'skills'
    );
  };

  const handleStartProject = () => {
    const roleId = profile.targetRoleId;
    const startedDate = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    setProjectsByRole((prev) => ({
      ...prev,
      [roleId]: {
        ...activeProject,
        status: 'In Progress',
        startedAt: startedDate,
      },
    }));
    appendActivity(
      'Project',
      'Started Recommended Capstone Project',
      `Activated "${activeProject.title}" targeting ${activeProject.targetGapSkill}.`
    );
  };

  const handleUpdateProfile = async (
    updated: StudentProfile,
    options?: { syncRemote?: boolean; notify?: boolean; toastMessage?: string }
  ) => {
    const prevSignature = resolvedIdentity.academicSignature;
    const cleanImg = (updated.profileImageUrl ?? updated.avatarUrl ?? '').trim();
    const resolvedCareer = resolveStudentTargetCareer(updated);
    const existingDesired = (updated.careerAspirations?.desiredJobRoles ?? []).filter((r) => r.trim());
    const syncedDesiredRoles = resolvedCareer
      ? [resolvedCareer, ...existingDesired.filter((r) => r.toLowerCase() !== resolvedCareer.toLowerCase())]
      : existingDesired;

    const syncedLevel =
      updated.currentSkillLevel ?? updated.learningLevelPreference ?? profile.learningLevelPreference ?? 'Beginner';

    const nextCandidate: StudentProfile = {
      ...profile,
      ...updated,
      learningLevelPreference: syncedLevel,
      currentSkillLevel: syncedLevel,
      targetCareerRole: resolvedCareer || updated.targetCareerRole || undefined,
      targetRoleId: resolvedCareer
        ? deriveLegacyRoleBucket(resolvedCareer)
        : updated.targetRoleId || profile.targetRoleId,
      // Never accidentally downgrade an already completed onboarding flag during profile updates
      onboardingCompleted: Boolean(profile.onboardingCompleted || updated.onboardingCompleted),
      careerAspirations: {
        preferredCareerField: updated.careerAspirations?.preferredCareerField ?? profile.careerAspirations?.preferredCareerField ?? '',
        desiredJobRoles: syncedDesiredRoles,
        interestedInInternships: updated.careerAspirations?.interestedInInternships ?? true,
        interestedInEmployment: updated.careerAspirations?.interestedInEmployment ?? true,
        interestedInFreelancing: updated.careerAspirations?.interestedInFreelancing ?? false,
        interestedInEntrepreneurship: updated.careerAspirations?.interestedInEntrepreneurship ?? false,
        interestedInHigherEducation: updated.careerAspirations?.interestedInHigherEducation ?? false,
        shortTermGoal: updated.careerAspirations?.shortTermGoal ?? profile.careerAspirations?.shortTermGoal ?? '',
        longTermGoal: updated.careerAspirations?.longTermGoal ?? profile.careerAspirations?.longTermGoal ?? '',
        freeTextGoals: updated.careerAspirations?.freeTextGoals ?? updated.careerGoals ?? profile.careerGoals ?? '',
      },
      avatarUrl: cleanImg,
      profileImageUrl: cleanImg,
    };

    const nextIdentity = resolveAcademicIdentity(nextCandidate);
    const normalizedProfile: StudentProfile = {
      ...nextCandidate,
      academicCategory: nextIdentity.academicCategory ?? nextCandidate.academicCategory,
      engineeringBranch: nextIdentity.isEngineering
        ? (nextIdentity.engineeringBranch ?? undefined)
        : undefined,
    };

    setProfile(normalizedProfile);
    setProfileVersion((v) => v + 1);

    // When academic identity (degree / branch / target career / level) changes:
    // Refresh unstarted starter Roadmap & Project drafts to match the new domain
    // while strictly preserving all prior completed assessments, submissions, and verified tasks!
    if (nextIdentity.academicSignature !== prevSignature) {
      const hasVerifiedRoadmapTasks = roadmapPhases.some((p) =>
        p.tasks.some((t) => t.completed || t.status === 'verified')
      );
      if (!hasVerifiedRoadmapTasks && nextIdentity.hasDegreeOrDiscipline) {
        setRoadmapPhases(getDomainStarterRoadmapForProfile(nextIdentity));
        setRoadmapAdaptationReason(undefined);
      }
    }

    if (options?.syncRemote === false) return;

    const [res] = await Promise.all([
      saveStudentProfileViaAgent({
        fullName: normalizedProfile.fullName,
        email: normalizedProfile.email,
        university: normalizedProfile.university,
        degree: normalizedProfile.degree,
        graduationYear: normalizedProfile.graduationYear,
        semester: normalizedProfile.semester ?? '',
        country: normalizedProfile.country ?? '',
        academicCategory: normalizedProfile.academicCategory ?? 'custom',
        discipline: nextIdentity.discipline || normalizedProfile.discipline || '',
        specialisation: normalizedProfile.specialisation ?? '',
        academicYear: normalizedProfile.academicYear ?? '',
        graduationStatus: normalizedProfile.graduationStatus ?? 'Studying',
        existingSkills: normalizedProfile.existingSkills ?? [],
        learningInterests: normalizedProfile.learningInterests ?? [],
        learningLevelPreference: syncedLevel,
        careerAspirations: normalizedProfile.careerAspirations,
        onboardingCompleted: Boolean(normalizedProfile.onboardingCompleted),
        profileImageUrl: cleanImg,
        bio: normalizedProfile.bio ?? '',
        gpa: normalizedProfile.gpa ?? '',
        location: normalizedProfile.location ?? '',
        githubUrl: normalizedProfile.githubUrl ?? '',
        linkedinUrl: normalizedProfile.linkedinUrl ?? '',
        portfolioUrl: normalizedProfile.portfolioUrl ?? '',
        targetRoleId: normalizedProfile.targetRoleId,
        targetCareerRole: normalizedProfile.targetCareerRole ?? '',
        engineeringBranch: normalizedProfile.engineeringBranch,
        customBranchName: normalizedProfile.customBranchName ?? '',
        customSkillCategories: normalizedProfile.customSkillCategories ?? [],
        technicalInterests: normalizedProfile.technicalInterests ?? [],
        careerGoals: normalizedProfile.careerGoals ?? '',
        currentSkillLevel: syncedLevel,
        weeklyStudyHours: preferences.weeklyStudyHours,
        openToRecruiters: normalizedProfile.openToRecruiters,
        explicitEdit: true,
      }),
      authUser ? upsertStudentProfileDirectlyViaRls(normalizedProfile).catch(() => null) : Promise.resolve(null),
    ]);
    setAgentSession(res.session);
    if (res.nextAction) setAgentNextAction(res.nextAction);
    if (options?.notify !== false) {
      pushNotification(
        'Profile Synchronized',
        options?.toastMessage ||
          `Updated ${nextIdentity.displayDiscipline}${nextIdentity.targetCareerRole ? ` · ${nextIdentity.targetCareerRole}` : ''} across Dashboard, Assessments, Roadmap, Skill Gap, Projects & Labs.`,
        'success'
      );
    }
  };

  const handleUpdateTargetCareerRole = async (nextRole: string) => {
    const cleaned = nextRole.trim();
    if (!cleaned) return;
    await handleUpdateProfile(
      {
        ...profile,
        targetCareerRole: cleaned,
        targetRoleId: deriveLegacyRoleBucket(cleaned),
        careerAspirations: {
          ...(profile.careerAspirations ?? {
            preferredCareerField: resolvedIdentity.academicCategoryLabel,
            desiredJobRoles: [],
            interestedInInternships: true,
            interestedInEmployment: true,
            interestedInFreelancing: false,
            interestedInEntrepreneurship: false,
            interestedInHigherEducation: false,
          }),
          desiredJobRoles: [
            cleaned,
            ...(profile.careerAspirations?.desiredJobRoles ?? []).filter(
              (r) => r.trim() && r.toLowerCase() !== cleaned.toLowerCase()
            ),
          ],
        },
      },
      {
        toastMessage: `Switched Target Career Role to "${cleaned}". Dependent modules refreshed while preserving your completed history.`,
      }
    );
  };

  const handleUpdateMissingProfileFields = async (patch: Partial<StudentProfile>) => {
    await handleUpdateProfile({
      ...profile,
      ...patch,
    });
  };

  const handleQuickSwitchCategory = (nextCategory: AcademicCategoryId) => {
    const def = getAcademicCategoryDef(nextCategory);
    const nextDiscipline = def.disciplines[0] || def.name;
    const nextDegree = def.degrees[0] || profile.degree;
    const nextBranch = mapDisciplineToEngineeringBranch(nextCategory, nextDiscipline);
    const updated: StudentProfile = {
      ...profile,
      academicCategory: nextCategory,
      discipline: nextDiscipline,
      degree: nextDegree,
      engineeringBranch: nextBranch,
      careerAspirations: {
        ...(profile.careerAspirations ?? {
          preferredCareerField: def.careerFields[0] || def.name,
          desiredJobRoles: def.sampleJobRoles.slice(0, 2),
          interestedInInternships: true,
          interestedInEmployment: true,
          interestedInFreelancing: false,
          interestedInEntrepreneurship: false,
          interestedInHigherEducation: false,
          shortTermGoal: `Build verified ${nextDiscipline} project proof`,
          longTermGoal: `Launch career in ${def.careerFields[0] || def.name}`,
        }),
        preferredCareerField: def.careerFields[0] || def.name,
        desiredJobRoles: def.sampleJobRoles.slice(0, 2),
      },
    };
    void handleUpdateProfile(updated).catch(() => {
      // Local state already updated immediately for responsive preview
    });
  };

  const handleAuthenticated = (user: ActiveSupabaseUser, _isNewRegistration: boolean) => {
    hydratedStudentIdRef.current = null;
    setIsRestoringProfile(true);
    setAuthUser(user);
    setActiveStudentId(user.id);
    setActiveStudentSessionId(user.id);
    setDemoModeEntered(false);
    setDemoModeSessionActive(false);

    // Clear any prior demo/user state immediately before hydrating this user's authoritative Supabase profile
    setProfile({
      ...EMPTY_STUDENT_PROFILE,
      email: user.email || '',
    });
    setResume(EMPTY_RESUME_DATA);
    setAssessment(null);
    setRoadmapPhases(createFreshRoadmapPhases());
    setRoadmapAdaptationReason(undefined);
    setProjectsByRole(createFreshProjectsByRole());
    setActivities([]);
    setAgentSession(null);

    // Let hydrateSession read Supabase `student_profiles` by auth.uid() and decide 3-way routing
    // (completed -> dashboard, incomplete -> resume onboarding, new -> start onboarding)
    void hydrateSession({
      studentId: user.id,
      isDemo: false,
      signedInUserEmail: user.email,
      routeAfterHydrate: true,
    });
  };

  const handleEnterDemoMode = (launchOnboarding = false) => {
    const demoId = setActiveStudentSessionId(DEFAULT_DEMO_STUDENT_ID);
    setActiveStudentId(demoId);
    setDemoModeSessionActive(true);
    setDemoModeEntered(true);
    setCurrentPage(launchOnboarding ? 'onboarding' : 'dashboard');
    void hydrateSession({
      studentId: demoId,
      isDemo: true,
    });
  };

  const handleSignOut = async () => {
    hydratedStudentIdRef.current = null;
    if (authUser) {
      await signOutSupabase();
    }
    setDemoModeSessionActive(false);
    setDemoModeEntered(false);
    setAuthUser(null);
    setIsResumingIncompleteProfile(false);
    setAccountModalOpen(false);
    setProfile(EMPTY_STUDENT_PROFILE);
    setResume(EMPTY_RESUME_DATA);
    setAssessment(null);
    setRoadmapPhases(createFreshRoadmapPhases());
    setRoadmapAdaptationReason(undefined);
    setProjectsByRole(createFreshProjectsByRole());
    setActivities([]);
    setNotifications([]);
    setActiveToast(null);
    setAgentSession(null);
    setCurrentPage('dashboard');
  };

  const handleOnboardingComplete = (
    updatedProfile: StudentProfile,
    session: AgentSessionState,
    plan: OnboardingPersonalisationPlan
  ) => {
    const cleanImg = (updatedProfile.profileImageUrl ?? updatedProfile.avatarUrl ?? '').trim();
    const syncedLevel =
      updatedProfile.learningLevelPreference ?? updatedProfile.currentSkillLevel ?? 'Beginner';
    const nextIdentity = resolveAcademicIdentity(updatedProfile);
    const normalizedProfile: StudentProfile = {
      ...updatedProfile,
      academicCategory: nextIdentity.academicCategory ?? updatedProfile.academicCategory,
      engineeringBranch: nextIdentity.isEngineering
        ? (nextIdentity.engineeringBranch ?? undefined)
        : undefined,
      targetCareerRole: nextIdentity.targetCareerRole ?? updatedProfile.targetCareerRole,
      targetRoleId: nextIdentity.legacyRoleBucket,
      learningLevelPreference: syncedLevel,
      currentSkillLevel: syncedLevel,
      avatarUrl: cleanImg,
      profileImageUrl: cleanImg,
      onboardingCompleted: true,
    };
    hydratedStudentIdRef.current = activeStudentId;
    setIsResumingIncompleteProfile(false);
    setProfile(normalizedProfile);
    setProfileVersion((v) => v + 1);
    setRoadmapPhases(getDomainStarterRoadmapForProfile(nextIdentity));
    setAgentSession(session);
    if (authUser) {
      void upsertStudentProfileDirectlyViaRls(normalizedProfile).catch(() => null);
    }
    appendActivity(
      'Skill Gap',
      'Completed 6-Step Guided Onboarding',
      `${plan.welcomeHeadline} (${nextIdentity.displayDiscipline})`
    );
    pushNotification(
      'Workspace Personalised & Saved',
      `Permanently saved your ${nextIdentity.displayDiscipline}${nextIdentity.targetCareerRole ? ` · ${nextIdentity.targetCareerRole}` : ''} profile (${syncedLevel} level).`,
      'success',
      'dashboard'
    );
    setCurrentPage('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleLearningTask = async (
    taskId: string,
    nextStatus: 'pending' | 'in_progress' | 'completed'
  ) => {
    try {
      const res = await updateLearningTaskStatusViaAgent(taskId, nextStatus);
      setAgentSession(res.session);
    } catch (err) {
      setAgentErrorWithRetry(
        err,
        'Unable to update learning task right now. Tap Retry to save.',
        'Retry Task Update',
        () => handleToggleLearningTask(taskId, nextStatus)
      );
    }
  };

  const handleToggleProjectMilestone = (milestoneId: string) => {
    const roleId = profile.targetRoleId;
    let nextCompleted = false;
    let projectTitle = activeProject.title;
    setProjectsByRole((prev) => {
      const target = prev[roleId]?.id === activeProject.id ? prev[roleId] : activeProject;
      projectTitle = target.title;
      const nextMilestones = target.milestones.map((m) => {
        if (m.id !== milestoneId) return m;
        nextCompleted = !m.completed;
        return { ...m, completed: !m.completed };
      });
      const allDone = nextMilestones.every((m) => m.completed);
      return {
        ...prev,
        [roleId]: {
          ...target,
          status: allDone ? 'Completed' : 'In Progress',
          startedAt:
            target.startedAt ??
            new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
          milestones: nextMilestones,
        },
      };
    });
    void syncProjectMilestoneViaAgent({
      milestoneId,
      completed: nextCompleted,
      projectTitle,
    })
      .then((res) => setAgentSession(res.session))
      .catch(() => {
        // Non-blocking milestone persistence sync
      });
  };

  const handleToggleRoadmapTask = (phaseId: string, taskId: string) => {
    let toggledTitle = '';
    let becameDone = false;
    const nextPhases = roadmapPhases.map((phase) => {
      if (phase.id !== phaseId) return phase;
      return {
        ...phase,
        tasks: phase.tasks.map((task) => {
          if (task.id !== taskId) return task;
          toggledTitle = task.title;
          becameDone = !task.completed;
          return { ...task, completed: !task.completed };
        }),
      };
    });

    setRoadmapPhases(nextPhases);

    const completedTaskIds = nextPhases.flatMap((p) =>
      p.tasks.filter((t) => t.completed).map((t) => t.id)
    );
    void saveRoadmapProgressViaAgent({
      completedTaskIds,
      engineeringBranch: resolvedIdentity.engineeringBranch ?? undefined,
      adaptationReason: roadmapAdaptationReason,
      phases: nextPhases,
    })
      .then((res) => setAgentSession(res.session))
      .catch(() => {
        // Non-blocking server/Supabase roadmap sync
      });

    if (becameDone && toggledTitle) {
      appendActivity('Roadmap', 'Completed Roadmap Task', toggledTitle);
    }
  };

  const handleResetDemoData = () => {
    clearAllPersistedState();
    const isDemo = !authUser && demoModeEntered;
    setProfile(
      isDemo
        ? INITIAL_STUDENT_PROFILE
        : {
            ...EMPTY_STUDENT_PROFILE,
            email: authUser?.email || '',
          }
    );
    setResume(isDemo ? INITIAL_RESUME_DATA : EMPTY_RESUME_DATA);
    setAssessment(isDemo ? INITIAL_ASSESSMENT_RESULT : null);
    setProjectsByRole(isDemo ? PROJECTS_BY_ROLE : createFreshProjectsByRole());
    setRoadmapPhases(isDemo ? INITIAL_ROADMAP_PHASES : createFreshRoadmapPhases());
    setRoadmapAdaptationReason(undefined);
    setActivities(isDemo ? INITIAL_ACTIVITIES : []);
    setPreferences(INITIAL_PREFERENCES);
    resetAgentSession()
      .then((res) => {
        setAgentSession(res.session);
        if (res.nextAction) setAgentNextAction(res.nextAction);
      })
      .catch(() => {
        // Ignore if backend reset is momentarily unreachable
      });
  };

  if (!authChecked || isRestoringProfile) {
    return (
      <div className="min-h-screen bg-[#0B1A2E] text-[#F1F5F9] flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full border-2 border-[#14B8A6] border-t-transparent animate-spin" />
          <p className="text-xs font-semibold tracking-wide text-[#94A3B8]">
            {isRestoringProfile
              ? 'Restoring your permanent student profile & progress from Supabase…'
              : 'Initializing SkillPilot AI Cockpit…'}
          </p>
        </div>
      </div>
    );
  }

  if (!authUser && !demoModeEntered) {
    return (
      <AuthLandingPage
        onAuthenticated={handleAuthenticated}
        onEnterDemoMode={handleEnterDemoMode}
      />
    );
  }

  if (currentPage === 'onboarding') {
    return (
      <OnboardingWizard
        key={`${activeStudentId}-${profile.email || 'student'}-${isResumingIncompleteProfile ? 'resume' : 'fresh'}`}
        initialProfile={profile}
        authEmail={authUser?.email}
        isResumingIncomplete={isResumingIncompleteProfile}
        onComplete={handleOnboardingComplete}
        onCancel={() => handleNavigate('dashboard')}
      />
    );
  }

  if (currentPage === 'landing') {
    return <LandingPage onNavigate={handleNavigate} />;
  }

  return (
    <StudentProfileProvider
      profile={profile}
      profileVersion={profileVersion}
      authUser={authUser}
      activeStudentId={activeStudentId}
      isDemoMode={!authUser && demoModeEntered}
      onUpdateProfile={handleUpdateProfile}
      onUpdateTargetCareerRole={handleUpdateTargetCareerRole}
      onUpdateMissingProfileFields={handleUpdateMissingProfileFields}
    >
      <AppShell
        currentPage={currentPage}
        onNavigate={handleNavigate}
        profile={profile}
        onRoleChange={handleRoleChange}
        onTargetCareerRoleChange={(role) => void handleUpdateTargetCareerRole(role)}
        readinessScore={readinessScore}
        pendingApprovalsCount={pendingApprovalsCount}
        notifications={notifications}
        activeToast={activeToast}
        onMarkNotificationRead={(id) =>
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
        }
        onMarkAllNotificationsRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onDismissToast={() => setActiveToast(null)}
        health={backendHealth}
        authUser={authUser}
        activeStudentId={activeStudentId}
        onOpenAccountModal={() => setAccountModalOpen(true)}
        onSignOut={() => void handleSignOut()}
        onQuickRunWorkflow={() => void handleRunAgentWorkflow(false)}
      >
      {currentPage === 'agent' && (
        <AgentWorkspacePage
          profile={profile}
          resume={resume}
          assessment={assessment}
          gapItems={gapItems}
          project={activeProject}
          session={agentSession}
          nextAction={agentNextAction}
          health={backendHealth}
          readinessScore={readinessScore}
          busyLabel={agentBusyLabel}
          isWorkflowRunning={isWorkflowRunning}
          errorMessage={agentError}
          errorRetryLabel={agentErrorRetryLabel}
          onSendMessage={handleSendAgentMessage}
          onRunWorkflow={handleRunAgentWorkflow}
          onStopWorkflow={handleStopWorkflow}
          onRetryLastAction={handleRetryLastAgentAction}
          onDismissError={clearAgentError}
          onDecideApproval={handleDecideApproval}
          onToggleLearningTask={handleToggleLearningTask}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'dashboard' && (
        <DashboardPage
          profile={profile}
          resume={resume}
          assessment={assessment}
          gapItems={gapItems}
          readinessScore={readinessScore}
          project={activeProject}
          roadmapPhases={roadmapPhases}
          activities={activities}
          agentSession={agentSession}
          onSyncAgentSession={handleSyncAgentSession}
          onQuickSwitchCategory={handleQuickSwitchCategory}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'skills' && (
        <MySkillsPage
          profile={profile}
          resume={resume}
          gapItems={gapItems}
          skillProfile={agentSession?.studentIntelligence?.skillProfile ?? []}
          onUpdateProfile={handleUpdateProfile}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'learning-hub' && (
        <LearningHubPage
          profile={profile}
          gapItems={gapItems}
          savedResources={agentSession?.studentIntelligence?.savedResources ?? []}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'labs' && (
        <LabsPage
          profile={profile}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
          onNotify={pushNotification}
        />
      )}

      {currentPage === 'challenges' && (
        <ChallengesPage
          profile={profile}
          circuitSubmissions={agentSession?.studentIntelligence?.circuitSubmissions ?? []}
          coreLabSubmissions={agentSession?.studentIntelligence?.coreLabSubmissions ?? []}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'readiness' && (
        <CareerReadinessPage
          profile={profile}
          assessment={assessment}
          readinessScore={readinessScore}
          agentSession={agentSession}
          onRoleChange={handleRoleChange}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'resume' && (
        <ResumePage
          resume={resume}
          profile={profile}
          roleId={profile.targetRoleId}
          onUpdateResume={handleUpdateResume}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'assessment' && (
        <AssessmentPage
          selectedRoleId={profile.targetRoleId}
          onRoleChange={handleRoleChange}
          profile={profile}
          resume={resume}
          latestResult={assessment}
          assessmentHistory={agentSession?.studentIntelligence?.assessmentHistory ?? []}
          circuitSubmissions={agentSession?.studentIntelligence?.circuitSubmissions ?? []}
          coreLabSubmissions={agentSession?.studentIntelligence?.coreLabSubmissions ?? []}
          onSubmitAssessment={handleSubmitAssessment}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'market' && (
        <MarketIntelligencePage
          roleId={profile.targetRoleId}
          profile={profile}
          onRoleChange={handleRoleChange}
          assessment={assessment}
          liveMarketResult={agentSession?.memory.marketResearch}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'skill-gap' && (
        <SkillGapPage
          roleId={profile.targetRoleId}
          profile={profile}
          resume={resume}
          assessment={assessment}
          gapItems={gapItems}
          aiGapReport={agentSession?.memory.skillGapReport}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'employer' && (
        <EmployerIntelligencePage
          roleId={profile.targetRoleId}
          profile={profile}
          assessment={assessment}
          liveEmployerResult={agentSession?.memory.employerResearch}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'projects' && (
        <ProjectRecommendationPage
          roleId={profile.targetRoleId}
          profile={profile}
          project={activeProject}
          gapItems={gapItems}
          topGap={gapItems[0]}
          projectSubmissions={agentSession?.studentIntelligence?.projectSubmissions ?? []}
          onStartProject={handleStartProject}
          onToggleMilestone={handleToggleProjectMilestone}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'roadmap' && (
        <RoadmapPage
          roleId={profile.targetRoleId}
          profile={profile}
          phases={roadmapPhases}
          project={activeProject}
          gapItems={gapItems}
          savedResources={agentSession?.studentIntelligence?.savedResources ?? []}
          weeklyStudyHours={preferences.weeklyStudyHours}
          adaptationReason={roadmapAdaptationReason}
          onUpdatePhases={(nextPhases, reason) => {
            setRoadmapPhases(nextPhases);
            if (reason !== undefined) setRoadmapAdaptationReason(reason);
          }}
          onToggleTask={handleToggleRoadmapTask}
          onSyncAgentSession={handleSyncAgentSession}
          onNavigate={handleNavigate}
        />
      )}

      {(currentPage === 'portfolio' || currentPage === 'profile') && (
        <ProfilePage
          profile={profile}
          resume={resume}
          assessment={assessment}
          assessmentHistory={agentSession?.studentIntelligence?.assessmentHistory ?? []}
          projectSubmissions={agentSession?.studentIntelligence?.projectSubmissions ?? []}
          circuitSubmissions={agentSession?.studentIntelligence?.circuitSubmissions ?? []}
          coreLabSubmissions={agentSession?.studentIntelligence?.coreLabSubmissions ?? []}
          careerReadinessReport={agentSession?.studentIntelligence?.careerReadinessReport ?? null}
          savedResources={agentSession?.studentIntelligence?.savedResources ?? []}
          gapItems={gapItems}
          project={activeProject}
          readinessScore={readinessScore}
          skillProfile={agentSession?.studentIntelligence?.skillProfile ?? []}
          initialMode={currentPage === 'portfolio' ? 'recruiter' : 'edit'}
          onLaunchOnboarding={() => handleNavigate('onboarding')}
          onUpdateProfile={handleUpdateProfile}
        />
      )}

      {currentPage === 'settings' && (
        <SettingsPage
          profile={profile}
          authUser={authUser}
          preferences={preferences}
          health={backendHealth}
          onRefreshHealth={refreshHealth}
          onUpdateProfile={handleUpdateProfile}
          onUpdatePreferences={setPreferences}
          onResetDemoData={handleResetDemoData}
          onNavigate={handleNavigate}
        />
      )}
    </AppShell>

    <AuthAccountModal
      open={accountModalOpen}
      onClose={() => setAccountModalOpen(false)}
      activeStudentId={activeStudentId}
      authUser={authUser}
      onSessionChanged={handleSessionChanged}
    />
    </StudentProfileProvider>
  );
}
