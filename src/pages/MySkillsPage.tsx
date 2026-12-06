import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileText,
  GitCompare,
  Layers,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type {
  PageId,
  ResumeData,
  SkillGapItem,
  StudentProfile,
  StudentSkillRecord,
} from '../types';
import {
  getAcademicCategoryDef,
  getUniversalDisciplineLabel,
} from '../data/academicDisciplines';

interface MySkillsPageProps {
  profile: StudentProfile;
  resume: ResumeData;
  gapItems: SkillGapItem[];
  skillProfile: StudentSkillRecord[];
  onUpdateProfile: (updated: StudentProfile) => Promise<void> | void;
  onNavigate: (page: PageId) => void;
}

export function MySkillsPage({
  profile,
  resume,
  gapItems,
  skillProfile,
  onUpdateProfile,
  onNavigate,
}: MySkillsPageProps) {
  const categoryDef = getAcademicCategoryDef(profile.academicCategory);
  const disciplineLabel = getUniversalDisciplineLabel(profile);

  const [newExistingSkill, setNewExistingSkill] = useState('');
  const [newInterestSkill, setNewInterestSkill] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const existingSkills = profile.existingSkills ?? [];
  const learningInterests = profile.learningInterests ?? [];

  const groupedTiers = useMemo(() => {
    const verified = skillProfile.filter((s) => s.status === 'verified' && s.verifiedScore > 0);
    const demonstrated = skillProfile.filter(
      (s) => s.status === 'demonstrated' && s.demonstratedScore > 0
    );
    const selfReported = skillProfile.filter(
      (s) => s.status === 'self_reported' || (s.status !== 'verified' && s.status !== 'demonstrated' && s.status !== 'developing')
    );
    const developing = skillProfile.filter((s) => s.status === 'developing');
    return { verified, demonstrated, selfReported, developing };
  }, [skillProfile]);

  const handlePersistSkills = async (
    nextExisting: string[],
    nextInterests: string[],
    label: string
  ) => {
    setSaving(true);
    setSaveMessage(null);
    try {
      await onUpdateProfile({
        ...profile,
        existingSkills: nextExisting,
        learningInterests: nextInterests,
      });
      setSaveMessage(label);
      setTimeout(() => setSaveMessage(null), 2800);
    } finally {
      setSaving(false);
    }
  };

  const addExistingSkill = (skill: string) => {
    const cleaned = skill.trim();
    if (!cleaned) return;
    if (existingSkills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setNewExistingSkill('');
      return;
    }
    const next = [...existingSkills, cleaned];
    setNewExistingSkill('');
    void handlePersistSkills(
      next,
      learningInterests,
      `Added "${cleaned}" as a self-reported skill (requires assessment or challenge to verify).`
    );
  };

  const removeExistingSkill = (skill: string) => {
    const next = existingSkills.filter((s) => s !== skill);
    void handlePersistSkills(next, learningInterests, `Removed "${skill}" from self-reported skills.`);
  };

  const addLearningInterest = (skill: string) => {
    const cleaned = skill.trim();
    if (!cleaned) return;
    if (learningInterests.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setNewInterestSkill('');
      return;
    }
    const next = [...learningInterests, cleaned];
    setNewInterestSkill('');
    void handlePersistSkills(
      existingSkills,
      next,
      `Added "${cleaned}" to your learning targets.`
    );
  };

  const removeLearningInterest = (skill: string) => {
    const next = learningInterests.filter((s) => s !== skill);
    void handlePersistSkills(existingSkills, next, `Removed "${skill}" from learning targets.`);
  };

  const tierCards = [
    {
      key: 'verified',
      title: 'Verified Abilities',
      subtitle: 'Proven via evaluated practical challenges, capstones, or labs',
      items: groupedTiers.verified,
      accent: 'text-[#F5B942]',
      border: 'border-[#F5B942]/35',
      bar: 'bg-[#F5B942]',
      emptyNote: 'Complete an evaluated challenge or capstone project to earn Verified status.',
    },
    {
      key: 'demonstrated',
      title: 'Demonstrated Skills',
      subtitle: 'Validated through timed SkillPilot practical assessments',
      items: groupedTiers.demonstrated,
      accent: 'text-[#22D3EE]',
      border: 'border-[#22D3EE]/35',
      bar: 'bg-[#22D3EE]',
      emptyNote: 'Take a discipline-aligned assessment to move self-reported claims here.',
    },
    {
      key: 'self_reported',
      title: 'Self-Reported Skills',
      subtitle: 'Declared during onboarding or extracted from your resume — not yet verified',
      items: groupedTiers.selfReported,
      accent: 'text-[#14B8A6]',
      border: 'border-[#14B8A6]/35',
      bar: 'bg-[#14B8A6]',
      emptyNote: 'Add skills you already practice below or upload your resume.',
    },
    {
      key: 'developing',
      title: 'Developing & Target Skills',
      subtitle: 'Learning interests and priority gaps on your active roadmap',
      items: groupedTiers.developing,
      accent: 'text-[#CBD5E1]',
      border: 'border-[#1E3A5F]',
      bar: 'bg-[#64748B]',
      emptyNote: 'Add learning interests below to tailor your roadmap and learning hub.',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="sp-card sp-hero-grid p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#22D3EE]" />
              <span>Universal Skill Evidence Matrix · {categoryDef.name}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
              My Skills & Verification Ledger
            </h1>
            <p className="text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
              Track every capability for <span className="text-[#F1F5F9] font-medium">{disciplineLabel}</span>{' '}
              across four honest evidence tiers. Self-reported skills remain clearly marked until you
              prove them in an assessment, practical challenge, or evaluated project.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('assessment')}
              className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Verify via Assessment</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('challenges')}
              className="sp-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#F5B942]" />
              <span>Prove via Challenge</span>
            </button>
          </div>
        </div>

        {/* Epistemic Honesty Notice */}
        <div className="mt-5 p-4 rounded-[12px] bg-[#0B1A2E]/90 border border-[#1E3A5F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#F5B942] shrink-0 mt-0.5" />
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              <strong className="text-[#F1F5F9]">Employer-Grade Honesty Rule:</strong> Skills you
              select during onboarding or list on your resume start as{' '}
              <span className="text-[#14B8A6] font-semibold">Self-Reported</span>. Only timed
              assessments and rubric-graded practical challenges promote skills to{' '}
              <span className="text-[#22D3EE] font-semibold">Demonstrated</span> or{' '}
              <span className="text-[#F5B942] font-semibold">Verified</span>.
            </p>
          </div>
          {saving && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE] shrink-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Saving…
            </span>
          )}
        </div>

        {saveMessage && (
          <div className="mt-3 p-3 rounded-[10px] bg-[#14B8A6]/10 border border-[#14B8A6]/35 text-xs text-[#F1F5F9] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#F5B942] shrink-0" />
            <span>{saveMessage}</span>
          </div>
        )}
      </section>

      {/* 4-Tier Skill Intelligence Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {tierCards.map((tier) => (
          <article key={tier.key} className={`sp-card-hover p-6 border ${tier.border} flex flex-col`}>
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
              <div>
                <h2 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                  {tier.key === 'verified' && <Award className="w-4 h-4 text-[#F5B942]" />}
                  <span>{tier.title}</span>
                </h2>
                <p className="mt-1 text-xs text-[#94A3B8]">{tier.subtitle}</p>
              </div>
              <span className={`font-mono text-2xl font-bold tabular-nums ${tier.accent}`}>
                {tier.items.length}
              </span>
            </div>

            {tier.items.length === 0 ? (
              <p className="mt-4 text-xs text-[#94A3B8] leading-relaxed">{tier.emptyNote}</p>
            ) : (
              <div className="mt-4 space-y-3">
                {tier.items.slice(0, 8).map((skill) => {
                  const assessedScore = Math.max(skill.verifiedScore || 0, skill.demonstratedScore || 0);
                  const isAssessed = assessedScore > 0;
                  return (
                    <div key={`${tier.key}-${skill.skillName}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#F1F5F9] truncate">
                          {skill.skillName}
                        </span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isAssessed ? tier.accent : 'text-[#94A3B8]'
                          }`}
                        >
                          {isAssessed ? `${Math.round(assessedScore)}%` : 'Not Assessed'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#0B1A2E] rounded-full overflow-hidden">
                        {isAssessed ? (
                          <div
                            className={`h-full ${tier.bar} transition-all duration-300`}
                            style={{ width: `${Math.min(100, Math.max(8, assessedScore))}%` }}
                          />
                        ) : (
                          <div className="h-full w-0 bg-[#1E3A5F]" />
                        )}
                      </div>
                      {skill.evidenceSource && (
                        <p className="text-[11px] text-[#94A3B8] truncate">
                          Source: {skill.evidenceSource}
                        </p>
                      )}
                    </div>
                  );
                })}
                {tier.items.length > 8 && (
                  <p className="text-[11px] text-[#94A3B8] pt-1">
                    +{tier.items.length - 8} more tracked in your full skill matrix
                  </p>
                )}
              </div>
            )}
          </article>
        ))}
      </section>

      {/* Manage Self-Reported Existing Skills & Learning Interests */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Existing Skills */}
        <div className="sp-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#14B8A6]" />
                <span>Self-Reported Existing Skills</span>
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Skills you already practice — ready to verify through assessments or challenges
              </p>
            </div>
            <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
              {existingSkills.length} listed
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addExistingSkill(newExistingSkill);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newExistingSkill}
              onChange={(e) => setNewExistingSkill(e.target.value)}
              placeholder={`Add a ${categoryDef.shortName} or cross-disciplinary skill…`}
              className="sp-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!newExistingSkill.trim() || saving}
              className="sp-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          {existingSkills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {existingSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#0B1A2E] border border-[#14B8A6]/40 text-xs font-medium text-[#F1F5F9]"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => removeExistingSkill(skill)}
                    className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                    aria-label={`Remove ${skill}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              No self-reported skills added yet. Pick from suggestions below or enter your own.
            </p>
          )}

          <div className="pt-3 border-t border-[#1E3A5F]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
              Suggested for {categoryDef.name}
            </p>
            <div className="flex flex-wrap gap-2">
              {categoryDef.suggestedExistingSkills
                .filter((s) => !existingSkills.some((e) => e.toLowerCase() === s.toLowerCase()))
                .slice(0, 8)
                .map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => addExistingSkill(suggestion)}
                    className="px-2.5 py-1 rounded-[8px] bg-[#0B1A2E]/60 border border-[#1E3A5F] hover:border-[#14B8A6] text-xs text-[#CBD5E1] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    + {suggestion}
                  </button>
                ))}
            </div>
          </div>
        </div>

        {/* Learning Interests */}
        <div className="sp-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#F1F5F9] flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#22D3EE]" />
                <span>Learning Interests & Growth Goals</span>
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Shapes your Learning Hub recommendations, challenges, and 90-day roadmap
              </p>
            </div>
            <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
              {learningInterests.length} active
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addLearningInterest(newInterestSkill);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newInterestSkill}
              onChange={(e) => setNewInterestSkill(e.target.value)}
              placeholder="Add a skill or tool you want to build next…"
              className="sp-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!newInterestSkill.trim() || saving}
              className="sp-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>

          {learningInterests.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {learningInterests.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#0B1A2E] border border-[#22D3EE]/40 text-xs font-medium text-[#F1F5F9]"
                >
                  <span>{skill}</span>
                  <button
                    type="button"
                    onClick={() => removeLearningInterest(skill)}
                    className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                    aria-label={`Remove ${skill}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              No learning targets added yet. Choose from suggestions below to personalize your track.
            </p>
          )}

          <div className="pt-3 border-t border-[#1E3A5F]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
              Recommended Learning Paths ({categoryDef.shortName})
            </p>
            <div className="flex flex-wrap gap-2">
              {categoryDef.suggestedLearningInterests
                .filter((s) => !learningInterests.some((e) => e.toLowerCase() === s.toLowerCase()))
                .slice(0, 8)
                .map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => addLearningInterest(suggestion)}
                    className="px-2.5 py-1 rounded-[8px] bg-[#0B1A2E]/60 border border-[#1E3A5F] hover:border-[#22D3EE] text-xs text-[#CBD5E1] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    + {suggestion}
                  </button>
                ))}
            </div>
          </div>
        </div>
      </section>

      {/* Connected Skill Tools */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('skill-gap')}
          className="sp-card-hover p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-1.5">
            <GitCompare className="w-5 h-5 text-[#22D3EE]" />
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              Three-Way Skill Gap Matrix
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Compare {gapItems.length} benchmark skills across Claimed, Demonstrated, and Market
              Demand scores.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE]">
            <span>Open Gap Analysis</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('resume')}
          className="sp-card-hover p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-1.5">
            <FileText className="w-5 h-5 text-[#14B8A6]" />
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              Resume Intelligence & PDF Export
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              {resume.claimedSkills.length} skills extracted from {resume.fileName}. Upload a new
              PDF or download your clean resume PDF.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE]">
            <span>Open Resume Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('learning-hub')}
          className="sp-card-hover p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="space-y-1.5">
            <Sparkles className="w-5 h-5 text-[#F5B942]" />
            <h3 className="font-display text-sm font-bold text-[#F1F5F9]">
              Discipline Learning Hub
            </h3>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Discover curated {categoryDef.shortName} courses, guides, and practical tools matched
              to your top skill gaps.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE]">
            <span>Open Learning Hub</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </section>
    </div>
  );
}
