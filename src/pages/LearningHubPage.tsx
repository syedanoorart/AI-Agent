import {
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  Map,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  AgentSessionState,
  LearningResourceItem,
  PageId,
  SkillGapItem,
  StudentProfile,
} from '../types';
import {
  getAcademicCategoryDef,
  getUniversalDisciplineLabel,
} from '../data/academicDisciplines';
import { LearningResourcesPanel } from '../components/roadmap/LearningResourcesPanel';

interface LearningHubPageProps {
  profile: StudentProfile;
  gapItems: SkillGapItem[];
  savedResources: LearningResourceItem[];
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

export function LearningHubPage({
  profile,
  gapItems,
  savedResources,
  onSyncAgentSession,
  onNavigate,
}: LearningHubPageProps) {
  const categoryDef = getAcademicCategoryDef(profile.academicCategory);
  const disciplineLabel = getUniversalDisciplineLabel(profile);

  return (
    <div className="space-y-8">
      {/* Discipline-Tailored Header */}
      <section className="sp-card sp-hero-grid p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#22D3EE]" />
              <span>Universal Learning Hub · {categoryDef.name}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
              Guided Learning for {disciplineLabel}
            </h1>
            <p className="text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
              Curated study modules, core industry tools, and live web-grounded learning resources
              aligned with your{' '}
              <span className="text-[#F1F5F9] font-medium">
                {profile.learningLevelPreference ?? profile.currentSkillLevel ?? 'Beginner'}
              </span>{' '}
              learning preference and active skill gaps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Map className="w-4 h-4" />
              <span>Open 90-Day Roadmap</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="sp-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#F5B942]" />
              <span>Apply in Challenges</span>
            </button>
          </div>
        </div>

        {/* Active Learning Interests + Toolkit Strip */}
        <div className="mt-6 pt-5 border-t border-[#1E3A5F] grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <p className="text-xs font-semibold text-[#22D3EE] flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5" />
              <span>Essential {categoryDef.shortName} Tools & Workflows</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {categoryDef.typicalTools.map((tool) => (
                <span
                  key={tool}
                  className="px-2.5 py-1 rounded-[8px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs text-[#CBD5E1]"
                >
                  {tool}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#F5B942] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              <span>Your Active Learning Targets</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(profile.learningInterests && profile.learningInterests.length > 0
                ? profile.learningInterests
                : categoryDef.suggestedLearningInterests.slice(0, 5)
              ).map((interest) => (
                <span
                  key={interest}
                  className="px-2.5 py-1 rounded-[8px] bg-[#0B1A2E] border border-[#14B8A6]/40 text-xs text-[#F1F5F9]"
                >
                  {interest}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Discipline Focus Tracks */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9] flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#14B8A6]" />
              <span>{categoryDef.name} Core Practice Tracks</span>
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Practical pathways tailored to your degree and target career field
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('onboarding')}
            className="text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
          >
            Update learning preferences →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {categoryDef.dashboardFocusModules.map((mod) => (
            <article
              key={mod.title}
              className="sp-card-hover p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#14B8A6]">
                  {mod.category}
                </p>
                <h3 className="font-display text-base font-bold text-[#F1F5F9]">{mod.title}</h3>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{mod.subtitle}</p>
                {mod.skills.length > 0 && (
                  <p className="text-[11px] text-[#CBD5E1] pt-1">
                    Focus: {mod.skills.slice(0, 3).join(' · ')}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigate(mod.targetPage)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] self-start cursor-pointer"
              >
                <span>{mod.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Live Web-Grounded Resource Discovery & Bookmarks */}
      <LearningResourcesPanel
        profile={profile}
        gapItems={gapItems}
        savedResources={savedResources}
        onSyncAgentSession={onSyncAgentSession}
      />
    </div>
  );
}
