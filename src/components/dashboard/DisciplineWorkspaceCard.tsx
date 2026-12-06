import { ArrowRight, BookOpen, Compass, GraduationCap, Sparkles, Wrench } from 'lucide-react';
import type { AcademicCategoryId, PageId, StudentProfile } from '../../types';
import {
  ACADEMIC_CATEGORY_LIST,
  getAcademicCategoryDef,
  getUniversalDisciplineLabel,
} from '../../data/academicDisciplines';

interface DisciplineWorkspaceCardProps {
  profile: StudentProfile;
  onNavigate: (page: PageId) => void;
  onQuickSwitchCategory?: (category: AcademicCategoryId) => void;
}

export function DisciplineWorkspaceCard({
  profile,
  onNavigate,
  onQuickSwitchCategory,
}: DisciplineWorkspaceCardProps) {
  const categoryDef = getAcademicCategoryDef(profile.academicCategory);
  const disciplineLabel = getUniversalDisciplineLabel(profile);

  return (
    <section className="sp-card p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#1E3A5F]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#14B8A6]">
              <GraduationCap className="w-4 h-4 text-[#22D3EE]" />
              <span>{categoryDef.name}</span>
            </span>
            <span className="text-[#1E3A5F]">·</span>
            <span className="text-[#F5B942] font-semibold">{disciplineLabel}</span>
            {profile.graduationStatus && (
              <>
                <span className="text-[#1E3A5F]">·</span>
                <span className="text-[#94A3B8]">{profile.graduationStatus}</span>
              </>
            )}
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F5F9]">
            {categoryDef.dashboardHeadline}
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8] max-w-3xl leading-relaxed">
            {categoryDef.dashboardSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onQuickSwitchCategory && (
            <label className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <span className="hidden sm:inline">Discipline View</span>
              <select
                value={profile.academicCategory ?? 'engineering'}
                onChange={(e) => onQuickSwitchCategory(e.target.value as AcademicCategoryId)}
                className="sp-input text-xs font-medium px-2.5 py-1.5 cursor-pointer"
                aria-label="Preview academic discipline dashboard"
              >
                {ACADEMIC_CATEGORY_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id} className="bg-[#0B1A2E] text-[#F1F5F9]">
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => onNavigate('onboarding')}
            className="sp-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F5B942]" />
            <span>{profile.onboardingCompleted ? 'Update Onboarding' : 'Complete Onboarding'}</span>
          </button>
        </div>
      </div>

      {/* Discipline-Specific Focus Modules */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {categoryDef.dashboardFocusModules.map((mod) => (
          <article
            key={mod.id}
            className="p-4 rounded-[14px] bg-[#0B1A2E]/80 border border-[#1E3A5F] hover:border-[#14B8A6]/55 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="text-[#22D3EE]">{mod.category}</span>
                {mod.category === 'Practical Exercise' ? (
                  <Wrench className="w-3.5 h-3.5 text-[#14B8A6]" />
                ) : mod.category === 'Tool Mastery' ? (
                  <BookOpen className="w-3.5 h-3.5 text-[#22D3EE]" />
                ) : (
                  <Compass className="w-3.5 h-3.5 text-[#F5B942]" />
                )}
              </div>
              <h3 className="mt-2 font-display text-sm font-bold text-[#F1F5F9]">{mod.title}</h3>
              <p className="mt-1.5 text-xs text-[#94A3B8] leading-relaxed">{mod.subtitle}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {mod.skills.map((sk) => (
                  <span
                    key={sk}
                    className="px-2 py-0.5 rounded-md bg-[#132741] border border-[#1E3A5F] text-[11px] text-[#CBD5E1]"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(mod.targetPage)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors self-start cursor-pointer"
            >
              <span>{mod.actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        ))}
      </div>

      {/* Discipline Core Tools Strip */}
      <div className="pt-3 border-t border-[#1E3A5F] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-[#94A3B8]">
          <span className="font-semibold text-[#CBD5E1]">Core Industry Tools:</span>
          {categoryDef.typicalTools.map((tool) => (
            <span
              key={tool}
              className="px-2 py-0.5 rounded-md bg-[#0B1A2E] border border-[#1E3A5F] text-[11px] text-[#CBD5E1]"
            >
              {tool}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('challenges')}
          className="text-xs font-semibold text-[#F5B942] hover:underline cursor-pointer whitespace-nowrap"
        >
          Launch {categoryDef.shortName} Challenge →
        </button>
      </div>
    </section>
  );
}
