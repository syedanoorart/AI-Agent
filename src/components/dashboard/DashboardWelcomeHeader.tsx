import { ArrowRight, Compass, Wrench, Trophy } from 'lucide-react';
import { PageId, RoleMetadata, StudentProfile } from '../../types';
import { ASSETS } from '../../data/demoData';
import { useStudentProfile } from '../../context/StudentProfileContext';
import { StudentAvatar } from '../StudentAvatar';

interface DashboardWelcomeHeaderProps {
  profile: StudentProfile;
  role?: RoleMetadata;
  primaryActionLabel: string;
  primaryActionTarget: PageId;
  onNavigate: (page: PageId) => void;
}

export function DashboardWelcomeHeader({
  profile: propProfile,
  primaryActionLabel,
  primaryActionTarget,
  onNavigate,
}: DashboardWelcomeHeaderProps) {
  const { profile: ctxProfile, identity } = useStudentProfile();
  const profile = ctxProfile ?? propProfile;
  const firstName = profile.fullName?.trim().split(/\s+/)[0] || 'there';
  const disciplineLabel = identity.displayDiscipline;
  const primaryCareerGoal = identity.targetCareerRole || 'Select Target Role';

  return (
    <section className="relative overflow-hidden rounded-[16px] border border-[#1E3A5F] sp-hero-grid p-6 sm:p-8 shadow-xl">
      {/* Subtle Flight-Path Cockpit Backdrop Image on Right */}
      <img
        src={ASSETS.heroWorkspace}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-right opacity-30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1A2E] via-[#0B1A2E]/92 to-[#0B1A2E]/55"
      />

      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <StudentAvatar
            src={profile.profileImageUrl || profile.avatarUrl}
            fullName={profile.fullName}
            email={profile.email}
            sizeClass="w-14 h-14"
            textClass="text-lg"
            borderClass="border-2 border-[#14B8A6]/60"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#22D3EE] tracking-wide">
              SkillPilot AI · {identity.academicCategoryLabel} Cockpit
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F1F5F9]">
              Welcome, {firstName}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#94A3B8]">
              {identity.degree && (
                <>
                  <span>{identity.degree}</span>
                  <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                </>
              )}
              <span className="text-[#22D3EE] font-medium">{disciplineLabel}</span>
              {profile.university && (
                <>
                  <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                  <span>{profile.university}</span>
                </>
              )}
              <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
              <span className="text-[#F1F5F9] font-medium">Target: {primaryCareerGoal}</span>
            </div>

            {/* Distinct 3-Line / 3-Pillar Tagline Strip */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#F1F5F9]">
                <Compass className="w-3.5 h-3.5 text-[#14B8A6]" />
                Discover Your Potential
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#22D3EE]">
                <Wrench className="w-3.5 h-3.5 text-[#22D3EE]" />
                Build Your Skills
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#F5B942]">
                <Trophy className="w-3.5 h-3.5 text-[#F5B942]" />
                Prove Your Abilities
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('agent')}
            className="sp-btn-secondary px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            AI Career Companion
          </button>
          <button
            type="button"
            onClick={() => onNavigate('skills')}
            className="sp-btn-secondary px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            My Skills
          </button>
          <button
            type="button"
            onClick={() => onNavigate(primaryActionTarget)}
            className="sp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{primaryActionLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
