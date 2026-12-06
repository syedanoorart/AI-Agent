import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Edit3,
  Globe,
  MapPin,
  GraduationCap,
  Save,
  Loader2,
  AlertCircle,
  Cpu,
  Printer,
  Wrench,
  FolderKanban,
  TrendingUp,
  BookOpen,
  ExternalLink,
  Award,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AcademicCategoryId,
  AssessmentHistoryRecord,
  AssessmentResult,
  CareerReadinessReport,
  CareerRoleId,
  CircuitSubmissionRecord,
  CoreLabSubmissionRecord,
  EngineeringBranchId,
  GraduationStatus,
  LearningResourceItem,
  ProjectSubmissionRecord,
  RecommendedProject,
  ResumeData,
  SkillGapItem,
  SkillLevel,
  StudentProfile,
  StudentSkillRecord,
} from '../types';
import { ENGINEERING_BRANCHES } from '../data/engineeringBranches';
import {
  ACADEMIC_CATEGORY_LIST,
  CUSTOM_QUALIFICATION_OPTION,
  OTHER_DEGREE_OPTION,
  getAcademicCategoryDef,
  getUniversalDisciplineLabel,
  mapDisciplineToEngineeringBranch,
  resolveStudentTargetCareer,
} from '../data/academicDisciplines';
import { getMatchedCareerRolesForProfile } from '../data/careerRolesCatalog';
import { useStudentProfile } from '../context/StudentProfileContext';
import { SearchableCareerRoleSelect } from '../components/SearchableCareerRoleSelect';
import { StudentAvatar } from '../components/StudentAvatar';

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface ProfilePageProps {
  profile: StudentProfile;
  resume: ResumeData;
  assessment: AssessmentResult | null;
  assessmentHistory?: AssessmentHistoryRecord[];
  projectSubmissions?: ProjectSubmissionRecord[];
  circuitSubmissions?: CircuitSubmissionRecord[];
  coreLabSubmissions?: CoreLabSubmissionRecord[];
  careerReadinessReport?: CareerReadinessReport | null;
  savedResources?: LearningResourceItem[];
  gapItems: SkillGapItem[];
  project: RecommendedProject;
  readinessScore: number;
  skillProfile?: StudentSkillRecord[];
  initialMode?: 'recruiter' | 'edit';
  onLaunchOnboarding?: () => void;
  onUpdateProfile: (updated: StudentProfile) => Promise<void> | void;
}

export function ProfilePage({
  profile,
  resume,
  assessment,
  assessmentHistory = [],
  projectSubmissions = [],
  circuitSubmissions = [],
  coreLabSubmissions = [],
  careerReadinessReport = null,
  savedResources = [],
  gapItems,
  project,
  readinessScore,
  skillProfile = [],
  initialMode = 'recruiter',
  onLaunchOnboarding,
  onUpdateProfile,
}: ProfilePageProps) {
  const [viewMode, setViewMode] = useState<'recruiter' | 'edit'>(initialMode);
  const [draft, setDraft] = useState<StudentProfile>(profile);
  const [interestsText, setInterestsText] = useState<string>(
    (profile.technicalInterests ?? []).join(', ')
  );
  const [customCategoriesText, setCustomCategoriesText] = useState<string>(
    (profile.customSkillCategories ?? []).join(', ')
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [degreeMode, setDegreeMode] = useState<'preset' | 'other' | 'custom'>(() => {
    const def = getAcademicCategoryDef(profile.academicCategory);
    if (!profile.degree) return 'preset';
    return def.degrees.includes(profile.degree) ? 'preset' : 'custom';
  });

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setDraft(profile);
    setInterestsText((profile.technicalInterests ?? []).join(', '));
    setCustomCategoriesText((profile.customSkillCategories ?? []).join(', '));
    const def = getAcademicCategoryDef(profile.academicCategory);
    if (!profile.degree || def.degrees.includes(profile.degree)) {
      setDegreeMode('preset');
    } else {
      setDegreeMode('custom');
    }
  }, [profile]);

  const { identity } = useStudentProfile();
  const provenSkills = gapItems.filter((g) => g.category === 'proven-in-demand');
  const developingSkills = gapItems.filter((g) => g.category !== 'proven-in-demand');
  const categoryDef = getAcademicCategoryDef(identity.academicCategory ?? profile.academicCategory);
  const draftCategoryDef = getAcademicCategoryDef(draft.academicCategory);
  const branchName = identity.displayDiscipline;
  const draftMatchedRoles = useMemo(
    () =>
      getMatchedCareerRolesForProfile({
        academicCategory: draft.academicCategory,
        degree: draft.degree,
        discipline: draft.discipline,
        specialisation: draft.specialisation,
        engineeringBranch: draft.engineeringBranch,
      }),
    [draft.academicCategory, draft.degree, draft.discipline, draft.specialisation, draft.engineeringBranch]
  );

  const progressionData = useMemo(() => {
    return [...assessmentHistory]
      .reverse()
      .map((attempt, idx) => ({
        attempt: `#${idx + 1}`,
        date: new Date(attempt.completedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        score: attempt.percentage,
        role: attempt.roleTitle,
      }));
  }, [assessmentHistory]);

  const totalPracticalSubmissions =
    projectSubmissions.length + circuitSubmissions.length + coreLabSubmissions.length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSavedNotice(false);
    try {
      const technicalInterests = interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const customSkillCategories = customCategoriesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanPhoto = (draft.profileImageUrl ?? draft.avatarUrl ?? '').trim();
      const syncedLevel: SkillLevel =
        draft.currentSkillLevel ?? draft.learningLevelPreference ?? 'Beginner';
      await onUpdateProfile({
        ...draft,
        avatarUrl: cleanPhoto,
        profileImageUrl: cleanPhoto,
        engineeringBranch:
          draft.academicCategory === 'engineering' ? draft.engineeringBranch : undefined,
        currentSkillLevel: syncedLevel,
        learningLevelPreference: syncedLevel,
        technicalInterests,
        customSkillCategories,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save student profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1_200_000) {
      setSaveError('Please select a PNG, JPG, or WebP image under 1.2 MB.');
      return;
    }
    setSaveError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({
          ...prev,
          avatarUrl: reader.result as string,
          profileImageUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-8">
      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Candidate & Recruiter View
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Verified Career Profile
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
            Inspect how technical recruiters review your verified skills and capstone proof, or
            update your student profile details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start print:hidden">
          {onLaunchOnboarding && (
            <button
              type="button"
              onClick={onLaunchOnboarding}
              className="sp-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5B942]" />
              <span>6-Step Onboarding</span>
            </button>
          )}
          {viewMode === 'recruiter' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="sp-btn-primary px-3.5 py-2 text-xs whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Export Portfolio Dossier</span>
            </button>
          )}
          <div className="inline-flex items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px]">
            <button
              type="button"
              onClick={() => setViewMode('recruiter')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'recruiter'
                  ? 'bg-[#14B8A6] text-[#061A26]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Recruiter Dossier</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(profile);
                setInterestsText((profile.technicalInterests ?? []).join(', '));
                setCustomCategoriesText((profile.customSkillCategories ?? []).join(', '));
                setSaveError(null);
                setViewMode('edit');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-[#14B8A6] text-[#061A26]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'recruiter' ? (
        <div className="space-y-6">
          {/* Recruiter Summary Banner */}
          <section className="sp-card sp-hero-grid p-6 sm:p-8 print:bg-white print:text-slate-900 print:border-slate-300">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
              <div className="flex items-start gap-5">
                <StudentAvatar
                  src={profile.profileImageUrl || profile.avatarUrl}
                  fullName={profile.fullName}
                  email={profile.email}
                  sizeClass="w-20 h-20"
                  textClass="text-2xl"
                  borderClass="border-2 border-[#14B8A6]/60"
                />
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F1F5F9] print:text-slate-900">
                    {profile.fullName?.trim() || profile.email || 'Student Profile'}
                  </h2>
                  <p className="text-sm font-medium text-[#22D3EE] mt-0.5 print:text-slate-700">
                    {categoryDef.name} · {branchName} · Target:{' '}
                    {resolveStudentTargetCareer(profile) || 'Not Set (Edit Profile)'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94A3B8]">
                    {(profile.degree || profile.university) && (
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap className="w-3.5 h-3.5 text-[#14B8A6]" />
                        {[profile.degree, profile.university].filter(Boolean).join(', ')}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="w-3.5 h-3.5 text-[#14B8A6]" />
                      Level: {profile.learningLevelPreference ?? profile.currentSkillLevel ?? 'Beginner'}
                    </span>
                    {profile.semester && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{profile.semester}</span>
                      </>
                    )}
                    {profile.gpa?.trim() && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>GPA {profile.gpa}</span>
                      </>
                    )}
                    {(profile.location?.trim() || profile.country?.trim()) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#14B8A6]" />
                          {profile.location?.trim() || profile.country?.trim()}
                        </span>
                      </>
                    )}
                  </div>
                  {(profile.technicalInterests?.length || profile.careerGoals) && (
                    <div className="mt-2 text-xs text-[#94A3B8] space-y-1">
                      {profile.technicalInterests && profile.technicalInterests.length > 0 && (
                        <p>
                          <span className="font-semibold text-[#F1F5F9]">Learning Interests: </span>
                          {profile.technicalInterests.join(' · ')}
                        </p>
                      )}
                      {profile.careerGoals && (
                        <p>
                          <span className="font-semibold text-[#F1F5F9]">Career Goal: </span>
                          {profile.careerGoals}
                        </p>
                      )}
                    </div>
                  )}
                  {profile.bio?.trim() && (
                    <p className="mt-3 text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
                      {profile.bio}
                    </p>
                  )}
                  {(profile.portfolioUrl?.trim() ||
                    profile.githubUrl?.trim() ||
                    profile.linkedinUrl?.trim()) && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[#94A3B8]">
                      {profile.portfolioUrl?.trim() && (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5 text-[#14B8A6]" />
                          {profile.portfolioUrl}
                        </span>
                      )}
                      {profile.githubUrl?.trim() && <span>{profile.githubUrl}</span>}
                      {profile.linkedinUrl?.trim() && <span>{profile.linkedinUrl}</span>}
                    </div>
                  )}
                </div>
              </div>

              <div className="md:text-right shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-[#1E3A5F]">
                <p className="text-xs text-[#94A3B8]">Verified Readiness Score</p>
                <p className="font-mono text-3xl font-bold text-[#22D3EE] tabular-nums mt-0.5">
                  {readinessScore}/100
                </p>
                <p
                  className={`text-xs font-semibold mt-1 ${
                    profile.openToRecruiters ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                  }`}
                >
                  {profile.openToRecruiters ? 'Open to Recruiter Outreach' : 'Private Profile'}
                </p>
              </div>
            </div>
          </section>

          {/* Verified vs Developing Capabilities for Recruiters */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="sp-card-hover p-6">
              <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                Practically Verified Strengths
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Backed by timed SkillPilot practical coding, debugging, and architecture evaluation
              </p>

              <div className="mt-4 divide-y divide-[#1E3A5F]">
                {provenSkills.length > 0 ? (
                  provenSkills.map((item) => (
                    <div key={item.skill} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#F5B942] shrink-0" />
                        <span className="text-sm font-semibold text-[#F1F5F9]">{item.skill}</span>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#F5B942] tabular-nums">
                        {item.demonstratedScore}% Verified
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-xs text-[#94A3B8] leading-relaxed">
                    No practically verified skills yet. Complete a practical assessment or project
                    challenge to earn verified proof here.
                  </p>
                )}
              </div>
            </div>

            <div className="sp-card-hover p-6">
              <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                Active Growth Focus & Capstone Evidence
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Transparent coaching areas currently being closed through practical project delivery
              </p>

              <div className="mt-4 pb-4 border-b border-[#1E3A5F]">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                  Active Capstone
                </p>
                <p className="mt-1 text-sm font-bold text-[#F1F5F9]">{project.title}</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Status: {project.status} · Stack: {project.technologies.slice(0, 5).join(', ')}
                </p>
              </div>

              <div className="mt-4 space-y-2.5">
                {developingSkills.slice(0, 3).map((item) => (
                  <div key={item.skill} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#CBD5E1]">{item.skill}</span>
                    <span className="font-mono text-[#94A3B8] tabular-nums">
                      {item.demonstratedScore > 0
                        ? `Assessed ${item.demonstratedScore}%`
                        : item.isClaimed
                          ? 'Self-Reported · Not Assessed'
                          : 'Not Assessed'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Experience & Assessment Snapshot */}
          <section className="sp-card p-6">
            <h3 className="font-display text-base font-bold text-[#F1F5F9]">
              Extracted Experience & Verification Record
            </h3>
            {resume.experience.length > 0 ? (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                {resume.experience.map((exp) => (
                  <div key={`${exp.organization}-${exp.role}`} className="border-t border-[#1E3A5F] pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-[#F1F5F9]">{exp.role}</p>
                      <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                        {exp.period}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#22D3EE] mt-0.5">
                      {exp.organization} · {exp.location}
                    </p>
                    <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">{exp.summary}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] text-xs text-[#94A3B8]">
                No resume uploaded yet. Upload your resume in My Resume to extract and display your
                experience here.
              </div>
            )}
            {assessment && (
              <p className="mt-5 pt-4 border-t border-[#1E3A5F] text-xs text-[#94A3B8] tabular-nums">
                Latest Practical Assessment: {assessment.percentage}% overall ({assessment.totalScore}
                /{assessment.maxScore} pts) · Completed {assessment.completedAt}
              </p>
            )}
            {skillProfile.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#1E3A5F]">
                <p className="text-xs font-semibold text-[#F1F5F9]">
                  Persistent 4-Tier Skill Evidence Record ({skillProfile.length} tracked)
                </p>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {(['verified', 'demonstrated', 'self_reported', 'developing'] as const).map(
                    (tier) => {
                      const items = skillProfile.filter((s) => s.status === tier);
                      const labelMap = {
                        verified: 'Verified (Project Proof)',
                        demonstrated: 'Demonstrated (Assessed)',
                        self_reported: 'Self-Reported Only',
                        developing: 'Developing / Priority Gap',
                      };
                      return (
                        <div
                          key={tier}
                          className="p-3 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F]"
                        >
                          <p className="font-semibold text-[#F1F5F9]">{labelMap[tier]}</p>
                          <p
                            className={`mt-1 font-mono text-base font-bold tabular-nums ${
                              tier === 'verified' ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                            }`}
                          >
                            {items.length}
                          </p>
                          <p className="mt-1 text-[11px] text-[#94A3B8] truncate">
                            {items.length > 0
                              ? items.slice(0, 3).map((i) => i.skillName).join(', ')
                              : 'None recorded yet'}
                          </p>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Longitudinal Assessment Progression & Step 6 Career Readiness Summary */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 sp-card-hover p-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#22D3EE]" />
                    Longitudinal Assessment Progression
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Verified score trajectory across persisted SkillPilot assessment attempts
                  </p>
                </div>
                <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                  {assessmentHistory.length} attempt{assessmentHistory.length === 1 ? '' : 's'}
                </span>
              </div>

              {progressionData.length >= 2 ? (
                <div className="mt-4 h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={progressionData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A5F" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                      <Tooltip
                        formatter={(value) => [`${value ?? 0}%`, 'Verified Score']}
                        contentStyle={{
                          backgroundColor: '#0B1A2E',
                          borderRadius: '10px',
                          borderColor: '#1E3A5F',
                          color: '#F1F5F9',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="#14B8A6"
                        strokeWidth={2.5}
                        fill="#14B8A6"
                        fillOpacity={0.22}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : progressionData.length === 1 ? (
                <div className="mt-4 p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#F1F5F9]">
                      Baseline Attempt Recorded ({progressionData[0].date})
                    </p>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Complete a second adaptive assessment to chart longitudinal growth.
                    </p>
                  </div>
                  <span className="font-mono text-xl font-bold text-[#22D3EE] tabular-nums">
                    {progressionData[0].score}%
                  </span>
                </div>
              ) : (
                <div className="mt-4 p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] text-xs text-[#94A3B8]">
                  No persisted assessments recorded yet. Complete an adaptive assessment in the
                  Assessments workspace to begin building your verified progression timeline.
                </div>
              )}
            </div>

            <div className="lg:col-span-5 sp-card-hover p-6">
              <h3 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#F5B942]" />
                Step 6 Career Readiness Evidence
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Evidence-weighted hiring band generated by SkillPilot Career Readiness Agent
              </p>

              {careerReadinessReport ? (
                <div className="mt-4 space-y-3">
                  <div className="p-3.5 rounded-[12px] bg-[#0B1A2E] border border-[#14B8A6]/45 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-[#22D3EE] font-medium">Readiness Band</p>
                      <p className="font-display text-base font-bold text-[#F1F5F9] mt-0.5">
                        {careerReadinessReport.readinessBand}
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-bold text-[#F5B942] tabular-nums">
                      {careerReadinessReport.overallReadinessScore}/100
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    {careerReadinessReport.executiveSummary}
                  </p>
                  {careerReadinessReport.targetRoleMatches.length > 0 && (
                    <div className="pt-2 border-t border-[#1E3A5F] space-y-1.5">
                      <p className="text-[11px] font-semibold text-[#F1F5F9]">Top Role Matches</p>
                      {careerReadinessReport.targetRoleMatches.slice(0, 3).map((r) => (
                        <div key={r.roleTitle} className="flex items-center justify-between text-xs">
                          <span className="text-[#CBD5E1] font-medium">{r.roleTitle}</span>
                          <span className="font-mono text-[#22D3EE] font-semibold tabular-nums">
                            {r.fitPercentage}% fit
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] text-xs text-[#94A3B8] leading-relaxed">
                  No Step 6 Career Readiness Report has been generated yet. Run the Step 6 Readiness
                  audit from the Dashboard to attach a verified hiring readiness dossier here.
                </div>
              )}
            </div>
          </section>

          {/* Verified Practical Proofs */}
          <section className="sp-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#F1F5F9]">
                  Verified Practical Engineering Proofs ({totalPracticalSubmissions})
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Evaluated software capstones, hardware & circuit lab audits, and mechanical/civil/core design labs
                </p>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
                <span>Projects: {projectSubmissions.length}</span>
                <span>Circuit Labs: {circuitSubmissions.length}</span>
                <span>Core Labs: {coreLabSubmissions.length}</span>
              </div>
            </div>

            {totalPracticalSubmissions === 0 ? (
              <div className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] text-xs text-[#94A3B8]">
                No evaluated project or lab submissions recorded yet. Submit a project in Projects,
                or complete a practical lab in Assessments to populate verified engineering proofs.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projectSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 rounded-[12px] border border-[#1E3A5F] bg-[#0B1A2E]/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#22D3EE]">
                        <FolderKanban className="w-3.5 h-3.5" />
                        Capstone Project
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          sub.evaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                        }`}
                      >
                        {sub.evaluation.overallScore}% ·{' '}
                        {sub.evaluation.passedVerificationBar ? 'Verified' : 'Revision'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#F1F5F9]">{sub.projectTitle}</p>
                    <p className="text-xs text-[#94A3B8] line-clamp-2">
                      {sub.evaluation.evaluatorFeedback}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[#94A3B8] pt-1">
                      <span>{new Date(sub.evaluatedAt).toLocaleDateString()}</span>
                      {isSafeExternalUrl(sub.artifactUrl) && (
                        <a
                          href={sub.artifactUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline font-medium"
                        >
                          <span>Artifact</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}

                {circuitSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 rounded-[12px] border border-[#1E3A5F] bg-[#0B1A2E]/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#14B8A6]">
                        <Cpu className="w-3.5 h-3.5" />
                        Hardware & Circuit Lab
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          sub.evaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                        }`}
                      >
                        {sub.evaluation.overallScore}% ·{' '}
                        {sub.evaluation.passedVerificationBar ? 'Verified' : 'Needs Fix'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#F1F5F9]">{sub.exerciseTitle}</p>
                    <p className="text-xs text-[#94A3B8] line-clamp-2">
                      {sub.evaluation.evaluatorFeedback}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] pt-1">
                      {sub.engineeringBranch.toUpperCase()} ·{' '}
                      {new Date(sub.evaluatedAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}

                {coreLabSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 rounded-[12px] border border-[#1E3A5F] bg-[#0B1A2E]/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#14B8A6]">
                        <Wrench className="w-3.5 h-3.5" />
                        Core Engineering Lab
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          sub.evaluation.passedVerificationBar ? 'text-[#F5B942]' : 'text-[#22D3EE]'
                        }`}
                      >
                        {sub.evaluation.overallScore}% ·{' '}
                        {sub.evaluation.passedVerificationBar ? 'Verified' : 'Needs Revision'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#F1F5F9]">{sub.exerciseTitle}</p>
                    <p className="text-xs text-[#94A3B8] line-clamp-2">
                      {sub.evaluation.evaluatorFeedback}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] pt-1">
                      {sub.labCategory} · {new Date(sub.evaluatedAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Saved Engineering References */}
          {savedResources.length > 0 && (
            <section className="sp-card p-6 space-y-3">
              <h3 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#22D3EE]" />
                Saved Engineering References ({savedResources.length})
              </h3>
              <div className="divide-y divide-[#1E3A5F]">
                {savedResources.map((res) => (
                  <div
                    key={res.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#F1F5F9]">{res.title}</p>
                      <p className="text-[#94A3B8]">
                        {res.provider} · {res.resourceType} · Skill: {res.targetSkill}
                      </p>
                    </div>
                    {isSafeExternalUrl(res.url) && (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#22D3EE] hover:underline"
                      >
                        <span>Open Resource</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Editable Student Profile Form */
        <form onSubmit={handleSave} className="sp-card p-6 sm:p-8 max-w-3xl space-y-5">
          {/* Optional Profile Photo Upload */}
          <div className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <StudentAvatar
              src={draft.profileImageUrl || draft.avatarUrl}
              fullName={draft.fullName}
              email={draft.email}
              sizeClass="w-16 h-16"
              textClass="text-lg"
              borderClass="border-2 border-[#14B8A6]/60"
            />
            <div className="flex-1 w-full space-y-2">
              <p className="text-xs font-semibold text-[#CBD5E1]">Profile Photo (Optional)</p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload photo (PNG/JPG, max 1.2 MB)</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {(draft.profileImageUrl || draft.avatarUrl) && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, avatarUrl: '', profileImageUrl: '' }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-red-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove photo</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Student Name
              </label>
              <input
                type="text"
                value={draft.fullName}
                onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Target Career Role
              </label>
              <SearchableCareerRoleSelect
                value={draft.targetCareerRole ?? ''}
                onChange={(nextCareerRole) => {
                  const cleaned = nextCareerRole.trim();
                  const existingDesired = (draft.careerAspirations?.desiredJobRoles ?? []).filter(
                    (r) => r.trim() && r.toLowerCase() !== cleaned.toLowerCase()
                  );
                  setDraft({
                    ...draft,
                    targetCareerRole: nextCareerRole,
                    careerAspirations: {
                      preferredCareerField: draft.careerAspirations?.preferredCareerField ?? '',
                      desiredJobRoles: cleaned ? [cleaned, ...existingDesired] : existingDesired,
                      interestedInInternships: draft.careerAspirations?.interestedInInternships ?? true,
                      interestedInEmployment: draft.careerAspirations?.interestedInEmployment ?? true,
                      interestedInFreelancing: draft.careerAspirations?.interestedInFreelancing ?? false,
                      interestedInEntrepreneurship: draft.careerAspirations?.interestedInEntrepreneurship ?? false,
                      interestedInHigherEducation: draft.careerAspirations?.interestedInHigherEducation ?? false,
                      shortTermGoal: draft.careerAspirations?.shortTermGoal ?? '',
                      longTermGoal: draft.careerAspirations?.longTermGoal ?? '',
                      freeTextGoals: draft.careerAspirations?.freeTextGoals ?? draft.careerGoals ?? '',
                    },
                  });
                }}
                placeholder="Search or select a degree-matched target career role..."
                matchedRoles={draftMatchedRoles}
                disciplineLabel={draft.discipline || draftCategoryDef.shortName}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Academic Category (All Non-Medical Disciplines)
              </label>
              <select
                value={draft.academicCategory ?? 'engineering'}
                onChange={(e) => {
                  const nextCat = e.target.value as AcademicCategoryId;
                  const nextDef = getAcademicCategoryDef(nextCat);
                  const nextDiscipline = nextDef.disciplines[0] || draft.discipline || '';
                  const nextDegree = nextDef.degrees[0] || '';
                  setDegreeMode(nextCat === 'custom' ? 'custom' : 'preset');
                  const nextBranch =
                    nextCat === 'engineering'
                      ? mapDisciplineToEngineeringBranch(nextCat, nextDiscipline)
                      : undefined;
                  const nextMatched = getMatchedCareerRolesForProfile({
                    academicCategory: nextCat,
                    degree: nextCat === 'custom' ? draft.degree : nextDegree,
                    discipline: nextDiscipline,
                    specialisation: draft.specialisation,
                    engineeringBranch: nextBranch,
                  });
                  const currentRoleMatches =
                    draft.targetCareerRole &&
                    nextMatched.some(
                      (r) => r.toLowerCase() === draft.targetCareerRole?.toLowerCase()
                    );
                  setDraft({
                    ...draft,
                    academicCategory: nextCat,
                    degree: nextCat === 'custom' ? draft.degree : nextDegree,
                    discipline: nextDiscipline,
                    engineeringBranch: nextBranch,
                    targetCareerRole: currentRoleMatches
                      ? draft.targetCareerRole
                      : nextMatched[0] || '',
                  });
                }}
                className="sp-input w-full px-3 py-2 text-sm"
              >
                {ACADEMIC_CATEGORY_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id} className="bg-[#0B1A2E] text-[#F1F5F9]">
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Degree / Qualification
              </label>
              <select
                value={
                  degreeMode === 'other'
                    ? OTHER_DEGREE_OPTION
                    : degreeMode === 'custom'
                      ? CUSTOM_QUALIFICATION_OPTION
                      : draftCategoryDef.degrees.includes(draft.degree)
                        ? draft.degree
                        : CUSTOM_QUALIFICATION_OPTION
                }
                onChange={(e) => {
                  const selected = e.target.value;
                  if (selected === OTHER_DEGREE_OPTION) {
                    setDegreeMode('other');
                    if (draftCategoryDef.degrees.includes(draft.degree)) {
                      setDraft({ ...draft, degree: '' });
                    }
                  } else if (selected === CUSTOM_QUALIFICATION_OPTION) {
                    setDegreeMode('custom');
                    if (draftCategoryDef.degrees.includes(draft.degree)) {
                      setDraft({ ...draft, degree: '' });
                    }
                  } else {
                    setDegreeMode('preset');
                    setDraft({ ...draft, degree: selected });
                  }
                }}
                className="sp-input w-full px-3 py-2 text-sm"
              >
                {draftCategoryDef.degrees.map((deg) => (
                  <option key={deg} value={deg} className="bg-[#0B1A2E] text-[#F1F5F9]">
                    {deg}
                  </option>
                ))}
                <option value={OTHER_DEGREE_OPTION} className="bg-[#0B1A2E] text-[#F1F5F9]">
                  {OTHER_DEGREE_OPTION}
                </option>
                <option
                  value={CUSTOM_QUALIFICATION_OPTION}
                  className="bg-[#0B1A2E] text-[#F1F5F9]"
                >
                  {CUSTOM_QUALIFICATION_OPTION}
                </option>
              </select>
              {(degreeMode === 'other' ||
                degreeMode === 'custom' ||
                !draftCategoryDef.degrees.includes(draft.degree)) && (
                <input
                  type="text"
                  value={draft.degree}
                  placeholder="Enter your degree or qualification (e.g., BCom, BA Economics, Diploma)"
                  onChange={(e) => setDraft({ ...draft, degree: e.target.value })}
                  className="sp-input w-full px-3 py-2 text-sm"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Specialisation (Optional)
              </label>
              <input
                type="text"
                value={draft.specialisation ?? ''}
                placeholder="e.g., Financial Analysis, AI Systems, Urban Design"
                onChange={(e) => setDraft({ ...draft, specialisation: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Graduation Status
              </label>
              <select
                value={draft.graduationStatus ?? 'Studying'}
                onChange={(e) =>
                  setDraft({ ...draft, graduationStatus: e.target.value as GraduationStatus })
                }
                className="sp-input w-full px-3 py-2 text-sm"
              >
                {(
                  [
                    'Studying',
                    'Final Year',
                    'Fresh Graduate',
                    'Job Seeker',
                    'Working Professional',
                    'Career Switcher',
                  ] as GraduationStatus[]
                ).map((st) => (
                  <option key={st} value={st} className="bg-[#0B1A2E] text-[#F1F5F9]">
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Graduation Year
              </label>
              <input
                type="text"
                value={draft.graduationYear}
                placeholder="e.g., 2027"
                onChange={(e) => setDraft({ ...draft, graduationYear: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Country (Optional)
              </label>
              <input
                type="text"
                value={draft.country ?? ''}
                placeholder="e.g., India, United States, United Kingdom"
                onChange={(e) => setDraft({ ...draft, country: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">Email</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                University / Institution
              </label>
              <input
                type="text"
                value={draft.university}
                onChange={(e) => setDraft({ ...draft, university: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Main Discipline
              </label>
              <input
                type="text"
                value={draft.discipline ?? ''}
                placeholder="e.g., Finance, Computer Science, UI/UX, Corporate Law"
                onChange={(e) => {
                  const nextDisc = e.target.value;
                  const nextBranch =
                    draft.academicCategory === 'engineering'
                      ? mapDisciplineToEngineeringBranch('engineering', nextDisc)
                      : undefined;
                  const nextMatched = getMatchedCareerRolesForProfile({
                    academicCategory: draft.academicCategory,
                    degree: draft.degree,
                    discipline: nextDisc,
                    specialisation: draft.specialisation,
                    engineeringBranch: nextBranch,
                  });
                  const currentRoleMatches =
                    draft.targetCareerRole &&
                    nextMatched.some(
                      (r) => r.toLowerCase() === draft.targetCareerRole?.toLowerCase()
                    );
                  setDraft({
                    ...draft,
                    discipline: nextDisc,
                    engineeringBranch: nextBranch,
                    targetCareerRole:
                      currentRoleMatches || !nextMatched[0]
                        ? draft.targetCareerRole
                        : nextMatched[0],
                  });
                }}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Current Skill Level
              </label>
              <select
                value={draft.currentSkillLevel ?? draft.learningLevelPreference ?? 'Beginner'}
                onChange={(e) => {
                  const nextLevel = e.target.value as SkillLevel;
                  setDraft({
                    ...draft,
                    currentSkillLevel: nextLevel,
                    learningLevelPreference: nextLevel,
                  });
                }}
                className="sp-input w-full px-3 py-2 text-sm"
              >
                <option value="Beginner" className="bg-[#0B1A2E] text-[#F1F5F9]">
                  Beginner (Foundational Assessments)
                </option>
                <option value="Intermediate" className="bg-[#0B1A2E] text-[#F1F5F9]">
                  Intermediate (Applied Practice)
                </option>
                <option value="Advanced" className="bg-[#0B1A2E] text-[#F1F5F9]">
                  Advanced (Systems &amp; Strategy)
                </option>
              </select>
            </div>

            {draft.academicCategory === 'engineering' && (
              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                  Engineering Branch
                </label>
                <select
                  value={draft.engineeringBranch ?? ''}
                  onChange={(e) => {
                    const nextBranch = (e.target.value || undefined) as
                      | EngineeringBranchId
                      | undefined;
                    const nextDisc =
                      nextBranch && nextBranch !== 'other'
                        ? ENGINEERING_BRANCHES[nextBranch].name
                        : draft.discipline;
                    const nextMatched = getMatchedCareerRolesForProfile({
                      academicCategory: 'engineering',
                      degree: draft.degree,
                      discipline: nextDisc,
                      specialisation: draft.specialisation,
                      engineeringBranch: nextBranch,
                    });
                    const currentRoleMatches =
                      draft.targetCareerRole &&
                      nextMatched.some(
                        (r) => r.toLowerCase() === draft.targetCareerRole?.toLowerCase()
                      );
                    setDraft({
                      ...draft,
                      engineeringBranch: nextBranch,
                      discipline: nextDisc,
                      targetCareerRole:
                        currentRoleMatches || !nextMatched[0]
                          ? draft.targetCareerRole
                          : nextMatched[0],
                    });
                  }}
                  className="sp-input w-full px-3 py-2 text-sm"
                >
                  <option value="" className="bg-[#0B1A2E] text-[#94A3B8]">
                    Select engineering branch...
                  </option>
                  {Object.values(ENGINEERING_BRANCHES).map((b) => (
                    <option key={b.id} value={b.id} className="bg-[#0B1A2E] text-[#F1F5F9]">
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Current Semester / Year
              </label>
              <input
                type="text"
                placeholder="e.g., 5th Semester, Final Year"
                value={draft.semester ?? ''}
                onChange={(e) => setDraft({ ...draft, semester: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>

            {draft.academicCategory === 'engineering' && draft.engineeringBranch === 'other' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Custom Engineering Branch Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Aerospace, Materials Science, Chemical Engineering"
                    value={draft.customBranchName ?? ''}
                    onChange={(e) => setDraft({ ...draft, customBranchName: e.target.value })}
                    className="sp-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Custom Skill Categories (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Propulsion, Orbital Mechanics, Composite Materials"
                    value={customCategoriesText}
                    onChange={(e) => setCustomCategoriesText(e.target.value)}
                    className="sp-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                Location
              </label>
              <input
                type="text"
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                className="sp-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Learning Interests &amp; Focus Areas (comma-separated)
            </label>
            <input
              type="text"
              placeholder="e.g., Financial Modelling, UI/UX Research, Embedded Systems, Contract Drafting, Data Analysis"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              className="sp-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              What kind of career, opportunities or professional goals are you looking for? (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Describe your goals in your own words — SkillPilot AI adapts recommendations as your interests evolve."
              value={draft.careerAspirations?.freeTextGoals ?? draft.careerGoals ?? ''}
              onChange={(e) => {
                const text = e.target.value;
                setDraft({
                  ...draft,
                  careerGoals: text,
                  careerAspirations: {
                    interestedInInternships: draft.careerAspirations?.interestedInInternships ?? true,
                    interestedInEmployment: draft.careerAspirations?.interestedInEmployment ?? false,
                    interestedInFreelancing: draft.careerAspirations?.interestedInFreelancing ?? false,
                    interestedInEntrepreneurship:
                      draft.careerAspirations?.interestedInEntrepreneurship ?? false,
                    interestedInHigherEducation:
                      draft.careerAspirations?.interestedInHigherEducation ?? false,
                    interestedInResearch: draft.careerAspirations?.interestedInResearch ?? false,
                    notSureYet: draft.careerAspirations?.notSureYet ?? false,
                    ...draft.careerAspirations,
                    freeTextGoals: text,
                  },
                });
              }}
              className="sp-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-[#CBD5E1] mb-2">Preferred Opportunities</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {(
                [
                  { key: 'interestedInInternships', label: 'Internships' },
                  { key: 'interestedInEmployment', label: 'Full-time employment' },
                  { key: 'interestedInFreelancing', label: 'Freelancing' },
                  { key: 'interestedInEntrepreneurship', label: 'Entrepreneurship' },
                  { key: 'interestedInHigherEducation', label: 'Higher studies' },
                  { key: 'interestedInResearch', label: 'Research' },
                  { key: 'notSureYet', label: 'Not sure yet' },
                ] as const
              ).map((item) => {
                const checked = Boolean(draft.careerAspirations?.[item.key]);
                return (
                  <label
                    key={item.key}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-[10px] border cursor-pointer ${
                      checked
                        ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#F1F5F9]'
                        : 'bg-[#0B1A2E]/70 border-[#1E3A5F] text-[#94A3B8]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          careerAspirations: {
                            interestedInInternships:
                              draft.careerAspirations?.interestedInInternships ?? false,
                            interestedInEmployment:
                              draft.careerAspirations?.interestedInEmployment ?? false,
                            interestedInFreelancing:
                              draft.careerAspirations?.interestedInFreelancing ?? false,
                            interestedInEntrepreneurship:
                              draft.careerAspirations?.interestedInEntrepreneurship ?? false,
                            interestedInHigherEducation:
                              draft.careerAspirations?.interestedInHigherEducation ?? false,
                            interestedInResearch:
                              draft.careerAspirations?.interestedInResearch ?? false,
                            notSureYet: draft.careerAspirations?.notSureYet ?? false,
                            ...draft.careerAspirations,
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      className="w-3.5 h-3.5 accent-[#14B8A6]"
                    />
                    <span className="truncate">{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Professional Summary
            </label>
            <textarea
              rows={3}
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="sp-input w-full px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.openToRecruiters}
              onChange={(e) => setDraft({ ...draft, openToRecruiters: e.target.checked })}
              className="w-4 h-4 rounded border-[#1E3A5F] bg-[#0B1A2E] accent-[#14B8A6]"
            />
            <span>Make verified SkillPilot dossier visible to partner recruiters</span>
          </label>

          {saveError && (
            <div className="p-3 rounded-[10px] bg-red-950/60 border border-red-400/40 flex items-center gap-2 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="pt-4 border-t border-[#1E3A5F] flex flex-wrap items-center justify-between gap-4">
            {savedNotice ? (
              <span className="text-xs font-semibold text-[#F5B942]">
                Profile & engineering branch saved to persistent AI agent memory.
              </span>
            ) : (
              <span className="text-xs text-[#94A3B8]">
                Adapts future assessments, projects, and roadmaps to your engineering branch.
              </span>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="sp-btn-primary px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isSaving ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
