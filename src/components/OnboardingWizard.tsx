import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Compass,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  Target,
  Upload,
  User,
  X,
} from 'lucide-react';
import type {
  AcademicCategoryId,
  AgentSessionState,
  CareerAspirations,
  GraduationStatus,
  OnboardingPersonalisationPlan,
  SkillLevel,
  StudentProfile,
} from '../types';
import {
  ACADEMIC_CATEGORIES,
  ACADEMIC_CATEGORY_LIST,
  CUSTOM_QUALIFICATION_OPTION,
  OTHER_DEGREE_OPTION,
  mapDisciplineToEngineeringBranch,
} from '../data/academicDisciplines';
import {
  patchStudentProfileViaAgent,
  personalizeOnboardingViaAgent,
} from '../services/agentApiClient';
import { upsertStudentProfileDirectlyViaRls } from '../services/supabaseClient';
import { isDemoStockAvatarUrl } from '../data/demoData';
import { getMatchedCareerRolesForProfile } from '../data/careerRolesCatalog';
import { deriveLegacyRoleBucket } from '../utils/academicProfileResolver';
import { SkillPilotLogoMark } from './AgentMascotArt';
import { StudentAvatar } from './StudentAvatar';
import { SearchableCareerRoleSelect } from './SearchableCareerRoleSelect';

interface OnboardingWizardProps {
  initialProfile: StudentProfile;
  authEmail?: string;
  isResumingIncomplete?: boolean;
  onComplete: (
    updatedProfile: StudentProfile,
    session: AgentSessionState,
    plan: OnboardingPersonalisationPlan
  ) => void;
  onCancel?: () => void;
}

const STEPS = [
  { id: 1, label: 'Personal Info', icon: User },
  { id: 2, label: 'Academic Profile', icon: GraduationCap },
  { id: 3, label: 'Existing Skills', icon: CheckCircle2 },
  { id: 4, label: 'Learning Interests', icon: Compass },
  { id: 5, label: 'Career Aspirations', icon: Briefcase },
  { id: 6, label: 'AI Personalisation', icon: Sparkles },
] as const;

const GRADUATION_STATUSES: GraduationStatus[] = [
  'Studying',
  'Final Year',
  'Fresh Graduate',
  'Job Seeker',
  'Working Professional',
  'Career Switcher',
];

const ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Final Year',
  'Postgraduate Year 1',
  'Postgraduate Year 2',
  'Diploma Year 1',
  'Diploma Year 2',
  'Graduated',
];

function detectFirstIncompleteStep(
  initialProfile: StudentProfile,
  authEmail?: string
): number {
  const hasName = Boolean(initialProfile.fullName?.trim());
  const hasEmail = Boolean((authEmail || initialProfile.email || '').trim());
  if (!hasName || !hasEmail) return 1;

  const hasDegree = Boolean(initialProfile.degree?.trim());
  const hasDiscipline = Boolean(initialProfile.discipline?.trim());
  if (!hasDegree || !hasDiscipline) return 2;

  const hasExistingSkills = Boolean(initialProfile.existingSkills?.length);
  const hasInterests = Boolean(
    initialProfile.learningInterests?.length || initialProfile.technicalInterests?.length
  );
  if (!hasExistingSkills && !hasInterests) return 3;
  if (!hasInterests) return 4;

  return 5;
}

export function OnboardingWizard({
  initialProfile,
  authEmail,
  isResumingIncomplete = false,
  onComplete,
  onCancel,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<number>(() =>
    isResumingIncomplete ? detectFirstIncompleteStep(initialProfile, authEmail) : 1
  );

  // Step 1: Personal Info (never pre-fill demo stock avatar for real users)
  const initialCleanAvatar = (() => {
    const raw = (initialProfile.profileImageUrl || initialProfile.avatarUrl || '').trim();
    return isDemoStockAvatarUrl(raw) ? '' : raw;
  })();
  const [fullName, setFullName] = useState(initialProfile.fullName || '');
  const [email, setEmail] = useState(authEmail || initialProfile.email || '');
  const [profileImageUrl, setProfileImageUrl] = useState(initialCleanAvatar);

  // Step 2: Academic Information (17 Universal Categories)
  const [academicCategory, setAcademicCategory] = useState<AcademicCategoryId>(
    initialProfile.academicCategory ?? 'engineering'
  );
  const categoryDef = ACADEMIC_CATEGORIES[academicCategory];
  const [degree, setDegree] = useState(initialProfile.degree || categoryDef.degrees[0] || '');
  const [degreeMode, setDegreeMode] = useState<'preset' | 'other' | 'custom'>(() => {
    const initialDeg = initialProfile.degree || categoryDef.degrees[0] || '';
    return categoryDef.degrees.includes(initialDeg) ? 'preset' : 'custom';
  });
  const [discipline, setDiscipline] = useState(
    initialProfile.discipline || categoryDef.disciplines[0] || ''
  );
  const [specialisation, setSpecialisation] = useState(initialProfile.specialisation || '');
  const [university, setUniversity] = useState(initialProfile.university || '');
  const [country, setCountry] = useState(initialProfile.country || '');
  const [academicYear, setAcademicYear] = useState(initialProfile.academicYear || '3rd Year');
  const [semester, setSemester] = useState(initialProfile.semester || '');
  const [graduationStatus, setGraduationStatus] = useState<GraduationStatus>(
    initialProfile.graduationStatus ?? 'Studying'
  );
  const [graduationYear, setGraduationYear] = useState(initialProfile.graduationYear || '2027');

  // Step 3: Existing Skills (Self-Reported ONLY)
  const [existingSkills, setExistingSkills] = useState<string[]>(
    initialProfile.existingSkills?.length ? initialProfile.existingSkills : []
  );
  const [customExistingInput, setCustomExistingInput] = useState('');

  // Step 4: Learning Interests
  const [learningInterests, setLearningInterests] = useState<string[]>(
    initialProfile.learningInterests?.length
      ? initialProfile.learningInterests
      : initialProfile.technicalInterests ?? []
  );
  const [customInterestInput, setCustomInterestInput] = useState('');
  const [learningLevelPreference, setLearningLevelPreference] = useState<SkillLevel>(
    initialProfile.learningLevelPreference ?? initialProfile.currentSkillLevel ?? 'Beginner'
  );

  // Step 5: Dynamic Target Career Role + Career Aspirations
  const [targetCareerRole, setTargetCareerRole] = useState<string>(
    initialProfile.targetCareerRole ||
      initialProfile.careerAspirations?.desiredJobRoles?.[0] ||
      ''
  );
  const [aspirations, setAspirations] = useState<CareerAspirations>(() => ({
    freeTextGoals:
      initialProfile.careerAspirations?.freeTextGoals ?? initialProfile.careerGoals ?? '',
    desiredJobRoles: initialProfile.careerAspirations?.desiredJobRoles ?? [],
    interestedInInternships: initialProfile.careerAspirations?.interestedInInternships ?? true,
    interestedInEmployment: initialProfile.careerAspirations?.interestedInEmployment ?? false,
    interestedInFreelancing: initialProfile.careerAspirations?.interestedInFreelancing ?? false,
    interestedInEntrepreneurship:
      initialProfile.careerAspirations?.interestedInEntrepreneurship ?? false,
    interestedInHigherEducation:
      initialProfile.careerAspirations?.interestedInHigherEducation ?? false,
    interestedInResearch: initialProfile.careerAspirations?.interestedInResearch ?? false,
    notSureYet: initialProfile.careerAspirations?.notSureYet ?? false,
  }));

  const matchedRolesForOnboarding = useMemo(() => {
    const branch =
      academicCategory === 'engineering'
        ? mapDisciplineToEngineeringBranch(academicCategory, discipline)
        : undefined;
    return getMatchedCareerRolesForProfile({
      academicCategory,
      degree,
      discipline,
      specialisation,
      engineeringBranch: branch,
    });
  }, [academicCategory, degree, discipline, specialisation]);

  // Step 6: Personalisation Result
  const [isPersonalising, setIsPersonalising] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<OnboardingPersonalisationPlan | null>(null);
  const [savedSession, setSavedSession] = useState<AgentSessionState | null>(null);
  const [finalizedProfile, setFinalizedProfile] = useState<StudentProfile | null>(null);

  const handleSelectCategory = (nextCatId: AcademicCategoryId) => {
    setAcademicCategory(nextCatId);
    const def = ACADEMIC_CATEGORIES[nextCatId];
    setDegree(nextCatId === 'custom' ? '' : def.degrees[0] || '');
    setDegreeMode(nextCatId === 'custom' ? 'custom' : 'preset');
    setDiscipline(def.disciplines[0] || '');
  };

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else if (list.length < 20) {
      setter([...list, value]);
    }
  };

  const addCustomItem = (
    input: string,
    list: string[],
    setter: (next: string[]) => void,
    clearInput: () => void
  ) => {
    const cleaned = input.trim();
    if (!cleaned) return;
    if (!list.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setter([...list, cleaned]);
    }
    clearInput();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1_200_000) {
      setErrorMsg('Please select a PNG, JPG, or WebP image under 1.2 MB.');
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfileImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const stepValidationError = useMemo(() => {
    if (step === 1) {
      if (!fullName.trim()) return 'Please enter your full name.';
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'Please provide a valid email address.';
      }
    }
    if (step === 2) {
      if (!degree.trim()) return 'Please choose or enter your degree / qualification.';
      if (!discipline.trim()) return 'Please choose or enter your main discipline.';
    }
    if (step === 4 && learningInterests.length === 0) {
      return 'Select or add at least one skill or topic you want to learn or improve.';
    }
    return null;
  }, [step, fullName, email, degree, discipline, learningInterests]);

  const handleRunPersonalisation = async () => {
    setIsPersonalising(true);
    setErrorMsg(null);
    const mappedBranch =
      academicCategory === 'engineering'
        ? mapDisciplineToEngineeringBranch(academicCategory, discipline)
        : undefined;
    const cleanedTargetRole = targetCareerRole.trim();
    const syncedAspirations: CareerAspirations = {
      ...aspirations,
      desiredJobRoles: cleanedTargetRole
        ? [
            cleanedTargetRole,
            ...(aspirations.desiredJobRoles ?? []).filter(
              (r) => r.trim() && r.toLowerCase() !== cleanedTargetRole.toLowerCase()
            ),
          ]
        : aspirations.desiredJobRoles ?? [],
    };
    const selectedOpportunities = [
      aspirations.interestedInInternships ? 'Internships' : '',
      aspirations.interestedInEmployment ? 'Full-time employment' : '',
      aspirations.interestedInFreelancing ? 'Freelancing' : '',
      aspirations.interestedInEntrepreneurship ? 'Entrepreneurship' : '',
      aspirations.interestedInHigherEducation ? 'Higher studies' : '',
      aspirations.interestedInResearch ? 'Research' : '',
      aspirations.notSureYet ? 'Not sure yet' : '',
    ].filter(Boolean);

    const combinedCareerGoals = [
      aspirations.freeTextGoals?.trim() || '',
      selectedOpportunities.length
        ? `Preferred opportunities: ${selectedOpportunities.join(', ')}.`
        : '',
    ]
      .filter(Boolean)
      .join(' ');

    const cleanAvatar = profileImageUrl.trim();
    const updatedProfile: StudentProfile = {
      ...initialProfile,
      fullName: fullName.trim(),
      email: email.trim(),
      avatarUrl: cleanAvatar,
      profileImageUrl: cleanAvatar,
      university: university.trim(),
      country: country.trim(),
      academicCategory,
      degree: degree.trim(),
      discipline: discipline.trim(),
      specialisation: specialisation.trim(),
      academicYear,
      semester: semester.trim(),
      graduationStatus,
      graduationYear: graduationYear.trim() || '2027',
      existingSkills,
      learningInterests,
      learningLevelPreference,
      currentSkillLevel: learningLevelPreference,
      technicalInterests: learningInterests.slice(0, 12),
      careerAspirations: syncedAspirations,
      targetCareerRole: cleanedTargetRole || undefined,
      targetRoleId: deriveLegacyRoleBucket(cleanedTargetRole),
      careerGoals: combinedCareerGoals,
      engineeringBranch: mappedBranch,
      customBranchName:
        academicCategory === 'custom' || mappedBranch === 'other'
          ? specialisation.trim() || discipline.trim()
          : initialProfile.customBranchName,
      onboardingCompleted: true,
    };

    try {
      const res = await personalizeOnboardingViaAgent({
        fullName: updatedProfile.fullName,
        email: updatedProfile.email,
        university: updatedProfile.university,
        degree: updatedProfile.degree,
        graduationYear: updatedProfile.graduationYear,
        semester: updatedProfile.semester,
        country: updatedProfile.country,
        academicCategory,
        discipline: updatedProfile.discipline || categoryDef.name,
        specialisation: updatedProfile.specialisation,
        academicYear: updatedProfile.academicYear,
        graduationStatus,
        existingSkills,
        learningInterests,
        learningLevelPreference,
        careerAspirations: syncedAspirations,
        onboardingCompleted: true,
        profileImageUrl: cleanAvatar,
        targetRoleId: updatedProfile.targetRoleId,
        targetCareerRole: cleanedTargetRole || undefined,
        engineeringBranch: mappedBranch,
        customBranchName: updatedProfile.customBranchName,
        customSkillCategories: updatedProfile.customSkillCategories ?? [],
        technicalInterests: learningInterests.slice(0, 12),
        careerGoals: combinedCareerGoals,
        currentSkillLevel: learningLevelPreference,
        weeklyStudyHours: 12,
        openToRecruiters: updatedProfile.openToRecruiters,
      });

      setFinalizedProfile(updatedProfile);
      setGeneratedPlan(res.plan);
      setSavedSession(res.session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to personalise your workspace right now. Please try again.'
      );
    } finally {
      setIsPersonalising(false);
    }
  };

  const persistDraftProgress = () => {
    const mappedBranch =
      academicCategory === 'engineering'
        ? mapDisciplineToEngineeringBranch(academicCategory, discipline)
        : undefined;
    const cleanedTargetRole = targetCareerRole.trim();
    const draftPatch: Partial<StudentProfile> = {
      fullName: fullName.trim(),
      email: email.trim(),
      university: university.trim(),
      country: country.trim(),
      academicCategory,
      degree: degree.trim(),
      discipline: discipline.trim(),
      specialisation: specialisation.trim(),
      academicYear,
      semester: semester.trim(),
      graduationStatus,
      graduationYear: graduationYear.trim() || '2027',
      existingSkills,
      learningInterests,
      learningLevelPreference,
      currentSkillLevel: learningLevelPreference,
      careerAspirations: aspirations,
      targetCareerRole: cleanedTargetRole || undefined,
      engineeringBranch: mappedBranch,
      onboardingCompleted: false,
    };
    // Save partial draft so returning mid-onboarding restores already-saved fields from Supabase
    void patchStudentProfileViaAgent(draftPatch as Record<string, unknown>).catch(() => null);
    void upsertStudentProfileDirectlyViaRls(draftPatch).catch(() => null);
  };

  const handleNext = () => {
    if (stepValidationError) {
      setErrorMsg(stepValidationError);
      return;
    }
    setErrorMsg(null);
    if (step === 5) {
      setStep(6);
      void handleRunPersonalisation();
    } else if (step < 6) {
      persistDraftProgress();
      setStep((s) => s + 1);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1A2E] text-[#F1F5F9] py-8 px-4 sm:px-6 lg:px-8 sp-hero-grid">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Brand + Exit */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SkillPilotLogoMark className="w-9 h-9 shrink-0" />
            <div>
              <p className="font-display font-bold text-base text-[#F1F5F9]">
                SkillPilot <span className="text-[#22D3EE]">AI</span> · Guided Student Onboarding
              </p>
              <p className="text-xs text-[#94A3B8]">
                Step {step} of 6 — Tailoring your cockpit to your discipline and career goals
              </p>
            </div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Skip for now
            </button>
          )}
        </div>

        {isResumingIncomplete && (
          <div className="p-3.5 rounded-[12px] bg-[#14B8A6]/12 border border-[#14B8A6]/40 text-xs text-[#CBD5E1] flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <span>
              Welcome back! We restored your previously saved profile fields from Supabase. Complete
              only the remaining steps below to finish setup.
            </span>
          </div>
        )}

        {/* 6-Step Progress Bar */}
        <div className="sp-card p-4">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isCompleted = step > s.id || (s.id === 6 && Boolean(generatedPlan));
              const isActive = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={s.id > step && !generatedPlan}
                  onClick={() => {
                    if (s.id < step) {
                      setErrorMsg(null);
                      setStep(s.id);
                    }
                  }}
                  className={`flex flex-col items-center text-center gap-1.5 p-2 rounded-[10px] border transition-all duration-200 ${
                    isActive
                      ? 'border-[#14B8A6] bg-[#14B8A6]/15 text-[#F1F5F9]'
                      : isCompleted
                        ? 'border-[#F5B942]/45 bg-[#F5B942]/10 text-[#F5B942] cursor-pointer'
                        : 'border-[#1E3A5F] bg-[#0B1A2E]/60 text-[#94A3B8] opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    {isCompleted ? (
                      <Check className="w-3.5 h-3.5 text-[#F5B942]" />
                    ) : (
                      <Icon className="w-3.5 h-3.5" />
                    )}
                    <span className="font-mono text-[11px] font-bold">0{s.id}</span>
                  </div>
                  <span className="text-[11px] font-semibold leading-tight">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Step Card */}
        <div className="sp-card p-6 sm:p-8 space-y-6">
          {/* STEP 1: PERSONAL INFORMATION */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#14B8A6] uppercase tracking-wider">
                  Step 1 · Personal Information
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F9]">
                  Let&apos;s set up your SkillPilot profile
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Your identity anchors your verified skill portfolio, assessments, and career
                  roadmap.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Rohan Kulkarni"
                    className="sp-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rohan@university.edu"
                    className="sp-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-3">
                <p className="text-xs font-semibold text-[#CBD5E1]">
                  Profile Image (Optional)
                </p>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <StudentAvatar
                    src={profileImageUrl}
                    fullName={fullName}
                    email={email}
                    sizeClass="w-16 h-16"
                    textClass="text-lg"
                    borderClass="border-2 border-[#14B8A6]/60"
                  />
                  <div className="flex-1 w-full space-y-2">
                    <input
                      type="url"
                      value={profileImageUrl.startsWith('data:') ? '' : profileImageUrl}
                      onChange={(e) => setProfileImageUrl(e.target.value)}
                      placeholder="Paste an HTTPS profile image URL (optional)"
                      className="sp-input w-full px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload a photo (PNG/JPG, max 1.2 MB)</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>
                      {profileImageUrl && (
                        <button
                          type="button"
                          onClick={() => setProfileImageUrl('')}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-red-300 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Remove photo</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: ACADEMIC INFORMATION */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#14B8A6] uppercase tracking-wider">
                  Step 2 · Universal Academic Information
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F9]">
                  What are you studying or trained in?
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Choose from 17 academic categories—or enter any custom or interdisciplinary
                  qualification manually.
                </p>
              </div>

              {/* 17 Category Cards */}
              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-2">
                  Education Category *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {ACADEMIC_CATEGORY_LIST.map((cat) => {
                    const active = academicCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategory(cat.id)}
                        className={`text-left p-3 rounded-[12px] border transition-all duration-200 cursor-pointer ${
                          active
                            ? 'border-[#14B8A6] bg-[#14B8A6]/15 shadow-sm'
                            : 'border-[#1E3A5F] bg-[#0B1A2E]/70 hover:bg-[#183252]'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#F1F5F9]">{cat.name}</p>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5 line-clamp-2">
                          {cat.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Degree, Discipline, Specialisation (with Manual Entry Allowed) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Degree / Qualification *
                  </label>
                  <select
                    value={
                      degreeMode === 'other'
                        ? OTHER_DEGREE_OPTION
                        : degreeMode === 'custom'
                          ? CUSTOM_QUALIFICATION_OPTION
                          : categoryDef.degrees.includes(degree)
                            ? degree
                            : CUSTOM_QUALIFICATION_OPTION
                    }
                    onChange={(e) => {
                      const selected = e.target.value;
                      if (selected === OTHER_DEGREE_OPTION) {
                        setDegreeMode('other');
                        if (categoryDef.degrees.includes(degree)) setDegree('');
                      } else if (selected === CUSTOM_QUALIFICATION_OPTION) {
                        setDegreeMode('custom');
                        if (categoryDef.degrees.includes(degree)) setDegree('');
                      } else {
                        setDegreeMode('preset');
                        setDegree(selected);
                      }
                    }}
                    className="sp-input w-full px-3 py-2 text-sm"
                  >
                    {categoryDef.degrees.map((d) => (
                      <option key={d} value={d} className="bg-[#0B1A2E] text-[#F1F5F9]">
                        {d}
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
                    !categoryDef.degrees.includes(degree)) && (
                    <input
                      type="text"
                      value={degree}
                      onChange={(e) => setDegree(e.target.value)}
                      placeholder="Enter your degree or qualification (e.g., BCom, BA Economics, Diploma)"
                      className="sp-input w-full px-3 py-2 text-sm"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Main Discipline * (choose or type custom)
                  </label>
                  <input
                    type="text"
                    list="onboarding-discipline-suggestions"
                    value={discipline}
                    onChange={(e) => setDiscipline(e.target.value)}
                    placeholder="e.g., Accounting & Finance, Marketing, UI/UX, ECE"
                    className="sp-input w-full px-3 py-2 text-sm"
                  />
                  <datalist id="onboarding-discipline-suggestions">
                    {categoryDef.disciplines.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Specialisation / Interdisciplinary Focus (Optional)
                  </label>
                  <input
                    type="text"
                    value={specialisation}
                    onChange={(e) => setSpecialisation(e.target.value)}
                    placeholder="e.g., Financial Modelling, Corporate Law, Embedded IoT"
                    className="sp-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Institution / University (Optional)
                  </label>
                  <input
                    type="text"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="e.g., Delhi University, State Polytechnic, MIT"
                    className="sp-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Country (Optional)
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g., India, United States, UK, Canada"
                    className="sp-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Current Academic Year
                  </label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="sp-input w-full px-3 py-2 text-sm"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y} className="bg-[#0B1A2E]">
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                    Semester (Where Applicable)
                  </label>
                  <input
                    type="text"
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="e.g., 5th Semester (optional)"
                    className="sp-input w-full px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                      Graduation Status
                    </label>
                    <select
                      value={graduationStatus}
                      onChange={(e) => setGraduationStatus(e.target.value as GraduationStatus)}
                      className="sp-input w-full px-2.5 py-2 text-xs"
                    >
                      {GRADUATION_STATUSES.map((st) => (
                        <option key={st} value={st} className="bg-[#0B1A2E]">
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
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      placeholder="e.g., 2027"
                      className="sp-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: EXISTING SKILLS (SELF-REPORTED) */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#14B8A6] uppercase tracking-wider">
                  Step 3 · Existing Strengths
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F9]">
                  What are you already good at?
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Select skills suggested for{' '}
                  <span className="text-[#22D3EE] font-semibold">{categoryDef.name}</span> or add
                  any cross-disciplinary strengths you already practice.
                </p>
              </div>

              <div className="p-3.5 rounded-[12px] bg-[#F5B942]/10 border border-[#F5B942]/35 text-xs text-[#F1F5F9] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#F5B942]">Honest Skill Verification:</strong> Skills you
                  select here are initially stored as <strong>Self-Reported</strong>—never
                  automatically marked Verified until you prove them via practical assessments,
                  challenges, or evaluated projects.
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {categoryDef.suggestedExistingSkills.map((skill) => {
                  const selected = existingSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => toggleItem(existingSkills, skill, setExistingSkills)}
                      className={`px-3 py-2 text-xs font-semibold rounded-[10px] border transition-all duration-200 cursor-pointer ${
                        selected
                          ? 'bg-[#14B8A6] text-[#061A26] border-[#14B8A6]'
                          : 'bg-[#0B1A2E] text-[#CBD5E1] border-[#1E3A5F] hover:border-[#14B8A6]/60'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {skill}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customExistingInput}
                  onChange={(e) => setCustomExistingInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomItem(
                        customExistingInput,
                        existingSkills,
                        setExistingSkills,
                        () => setCustomExistingInput('')
                      );
                    }
                  }}
                  placeholder="Add a custom skill (e.g., Public Speaking, Tally Prime, Python, Legal Drafting)"
                  className="sp-input flex-1 px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomItem(
                      customExistingInput,
                      existingSkills,
                      setExistingSkills,
                      () => setCustomExistingInput('')
                    )
                  }
                  className="sp-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Skill</span>
                </button>
              </div>

              {existingSkills.length > 0 && (
                <div className="pt-3 border-t border-[#1E3A5F] space-y-2">
                  <p className="text-xs font-semibold text-[#94A3B8]">
                    Selected Self-Reported Skills ({existingSkills.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {existingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#0B1A2E] border border-[#14B8A6]/45 text-xs text-[#F1F5F9]"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() =>
                            setExistingSkills(existingSkills.filter((item) => item !== skill))
                          }
                          className="text-[#94A3B8] hover:text-red-300 cursor-pointer"
                          aria-label={`Remove ${skill}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: LEARNING INTERESTS */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#14B8A6] uppercase tracking-wider">
                  Step 4 · Learning Interests
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F9]">
                  What would you like to learn or improve?
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Pick discipline recommendations or add interdisciplinary skills from any other
                  field.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {categoryDef.suggestedLearningInterests.map((interest) => {
                  const selected = learningInterests.includes(interest);
                  return (
                    <button
                      key={interest}
                      type="button"
                      onClick={() => toggleItem(learningInterests, interest, setLearningInterests)}
                      className={`px-3 py-2 text-xs font-semibold rounded-[10px] border transition-all duration-200 cursor-pointer ${
                        selected
                          ? 'bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] text-[#061A26] border-transparent'
                          : 'bg-[#0B1A2E] text-[#CBD5E1] border-[#1E3A5F] hover:border-[#22D3EE]/60'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {interest}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customInterestInput}
                  onChange={(e) => setCustomInterestInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomItem(
                        customInterestInput,
                        learningInterests,
                        setLearningInterests,
                        () => setCustomInterestInput('')
                      );
                    }
                  }}
                  placeholder="Add any custom learning goal (e.g., Financial Modelling, UI/UX, AI Literacy)"
                  className="sp-input flex-1 px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() =>
                    addCustomItem(
                      customInterestInput,
                      learningInterests,
                      setLearningInterests,
                      () => setCustomInterestInput('')
                    )
                  }
                  className="sp-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Goal</span>
                </button>
              </div>

              {/* Learning Level Preference */}
              <div className="pt-3 border-t border-[#1E3A5F] space-y-2.5">
                <label className="block text-xs font-semibold text-[#CBD5E1]">
                  Preferred Learning Rigor
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        level: 'Beginner' as SkillLevel,
                        desc: 'Foundational concepts, guided drills, and step-by-step exercises',
                      },
                      {
                        level: 'Intermediate' as SkillLevel,
                        desc: 'Applied real-world cases, tool fluency, and portfolio builds',
                      },
                      {
                        level: 'Advanced' as SkillLevel,
                        desc: 'Complex diagnostics, executive-level critiques, and capstone rigor',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = learningLevelPreference === opt.level;
                    return (
                      <button
                        key={opt.level}
                        type="button"
                        onClick={() => setLearningLevelPreference(opt.level)}
                        className={`text-left p-3.5 rounded-[12px] border transition-all duration-200 cursor-pointer ${
                          active
                            ? 'border-[#14B8A6] bg-[#14B8A6]/15'
                            : 'border-[#1E3A5F] bg-[#0B1A2E]/70 hover:bg-[#183252]'
                        }`}
                      >
                        <p className="text-sm font-bold text-[#F1F5F9]">{opt.level}</p>
                        <p className="text-[11px] text-[#94A3B8] mt-1">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: CAREER ASPIRATIONS & PREFERRED OPPORTUNITIES */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#14B8A6] uppercase tracking-wider">
                  Step 5 · Career Aspirations &amp; Opportunities
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#F1F5F9]">
                  Where do you want your skills to take you?
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Share your goals in your own words—no need to lock into a job title right now.
                  SkillPilot AI will interpret your background and help you explore matching career
                  directions as you build verified evidence.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                  Target Career Role{' '}
                  <span className="font-normal text-[#94A3B8]">
                    (Matched to {discipline || categoryDef.shortName} · Cross-disciplinary toggle included)
                  </span>
                </label>
                <SearchableCareerRoleSelect
                  value={targetCareerRole}
                  onChange={setTargetCareerRole}
                  matchedRoles={matchedRolesForOnboarding}
                  disciplineLabel={discipline || categoryDef.shortName}
                  placeholder="Select your target career role (or explore cross-disciplinary roles)..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
                  What kind of career, opportunities or professional goals are you looking for?{' '}
                  <span className="font-normal text-[#94A3B8]">(Optional)</span>
                </label>
                <textarea
                  rows={4}
                  value={aspirations.freeTextGoals ?? ''}
                  onChange={(e) =>
                    setAspirations({ ...aspirations, freeTextGoals: e.target.value })
                  }
                  placeholder="Describe your interests in your own words—for example, solving real-world financial problems, designing user-friendly products, building embedded prototypes, pursuing graduate research, launching a venture, or still exploring what fits best..."
                  className="sp-input w-full px-3.5 py-3 text-sm leading-relaxed"
                />
                <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                  Leave blank or write freely—our Gemini career agent adapts recommendations as your
                  skills and interests evolve.
                </p>
              </div>

              {/* 7 Preferred Opportunities */}
              <div>
                <p className="text-xs font-semibold text-[#CBD5E1] mb-2.5">
                  Preferred Opportunities
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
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
                  ).map((item) => (
                    <label
                      key={item.key}
                      className={`flex items-center gap-2.5 p-3 rounded-[10px] border cursor-pointer transition-colors ${
                        aspirations[item.key]
                          ? 'bg-[#14B8A6]/15 border-[#14B8A6] text-[#F1F5F9]'
                          : 'bg-[#0B1A2E]/75 border-[#1E3A5F] text-[#CBD5E1] hover:border-[#14B8A6]/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(aspirations[item.key])}
                        onChange={(e) =>
                          setAspirations({ ...aspirations, [item.key]: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#14B8A6]"
                      />
                      <span className="font-medium">{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: AI PERSONALISATION */}
          {step === 6 && (
            <div className="space-y-6">
              {isPersonalising ? (
                <div className="py-12 text-center space-y-4">
                  <Loader2 className="w-10 h-10 text-[#22D3EE] animate-spin mx-auto" />
                  <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                    Personalising Your {categoryDef.name} Cockpit…
                  </h2>
                  <p className="text-sm text-[#94A3B8] max-w-md mx-auto">
                    Our AI Career Agent is analysing your academic background, self-reported skills,
                    learning interests, and career goals to build your initial flight plan.
                  </p>
                </div>
              ) : generatedPlan && savedSession && finalizedProfile ? (
                <div className="space-y-5">
                  <div className="p-5 rounded-[14px] bg-[#0B1A2E] border border-[#14B8A6]/45 space-y-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5B942]">
                      <Sparkles className="w-4 h-4" />
                      <span>Personalisation Ready · Saved to Your Workspace</span>
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
                      {generatedPlan.welcomeHeadline}
                    </h2>
                    <p className="text-sm text-[#CBD5E1] leading-relaxed">
                      {generatedPlan.disciplineSummary}
                    </p>
                  </div>

                  {/* Learning Priorities */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {generatedPlan.learningPriorities.slice(0, 3).map((lp) => (
                      <div
                        key={lp.skill}
                        className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#F1F5F9]">{lp.skill}</span>
                          <span className="font-mono text-[10px] font-bold text-[#22D3EE]">
                            {lp.priority}
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8] leading-relaxed">{lp.rationale}</p>
                      </div>
                    ))}
                  </div>

                  {/* Suggested Capstone + Skill Gap Overview */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-2">
                      <p className="text-xs font-semibold text-[#14B8A6] flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5" />
                        <span>Suggested Practical Capstone</span>
                      </p>
                      <p className="text-sm font-bold text-[#F1F5F9]">
                        {generatedPlan.suggestedPracticalProject.title}
                      </p>
                      <p className="text-xs text-[#94A3B8] leading-relaxed">
                        {generatedPlan.suggestedPracticalProject.summary}
                      </p>
                      <p className="text-[11px] text-[#F5B942]">
                        Deliverable: {generatedPlan.suggestedPracticalProject.deliverable}
                      </p>
                    </div>

                    <div className="p-4 rounded-[12px] bg-[#0B1A2E]/80 border border-[#1E3A5F] space-y-2">
                      <p className="text-xs font-semibold text-[#22D3EE]">
                        30 / 60 / 90-Day Flight Plan
                      </p>
                      <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                        <li>
                          <strong className="text-[#14B8A6]">Days 1–30:</strong>{' '}
                          {generatedPlan.roadmapFocus306090.days1to30}
                        </li>
                        <li>
                          <strong className="text-[#22D3EE]">Days 31–60:</strong>{' '}
                          {generatedPlan.roadmapFocus306090.days31to60}
                        </li>
                        <li>
                          <strong className="text-[#F5B942]">Days 61–90:</strong>{' '}
                          {generatedPlan.roadmapFocus306090.days61to90}
                        </li>
                      </ul>
                    </div>
                  </div>

                  <p className="text-xs text-[#94A3B8]">{generatedPlan.initialSkillGapOverview}</p>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onComplete(finalizedProfile, savedSession, generatedPlan)}
                      className="sp-btn-primary px-6 py-3 text-sm cursor-pointer"
                    >
                      <span>Launch My Personalised Dashboard</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-[#94A3B8]">
                    Ready to generate your personalised SkillPilot cockpit.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleRunPersonalisation()}
                    className="sp-btn-primary px-5 py-2.5 text-sm cursor-pointer"
                  >
                    Generate My Personalised Plan
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3 rounded-[10px] bg-red-950/60 border border-red-400/40 flex items-center gap-2 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer Navigation Controls (Steps 1–5) */}
          {step < 6 && (
            <div className="pt-5 border-t border-[#1E3A5F] flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => {
                  setErrorMsg(null);
                  setStep((s) => Math.max(1, s - 1));
                }}
                className="sp-btn-secondary px-4 py-2.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="sp-btn-primary px-5 py-2.5 text-xs cursor-pointer"
              >
                <span>
                  {step === 5 ? 'Generate AI Personalised Cockpit' : 'Continue'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
