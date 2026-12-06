import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Compass, Loader2, Sparkles } from 'lucide-react';
import { AcademicCategoryId, EngineeringBranchId } from '../types';
import {
  ACADEMIC_CATEGORY_LIST,
  getAcademicCategoryDef,
  mapDisciplineToEngineeringBranch,
} from '../data/academicDisciplines';
import { getMatchedCareerRolesForProfile } from '../data/careerRolesCatalog';
import { SearchableCareerRoleSelect } from './SearchableCareerRoleSelect';
import { useStudentProfile } from '../context/StudentProfileContext';

interface MissingProfileInlinePromptProps {
  pageName: string;
  compact?: boolean;
}

/**
 * Rendered inline on personalized pages (Assessment, Skill Gap, Roadmap, Projects, Market Trends)
 * whenever the authenticated student's degree, branch/discipline, or target career role is missing.
 * Prevents silently substituting Computer Science Engineering or Full-Stack Software Engineer.
 */
export function MissingProfileInlinePrompt({
  pageName,
  compact = false,
}: MissingProfileInlinePromptProps) {
  const { profile, identity, updateMissingProfileFields } = useStudentProfile();

  const [category, setCategory] = useState<AcademicCategoryId>(
    identity.academicCategory ?? 'engineering'
  );
  const categoryDef = useMemo(() => getAcademicCategoryDef(category), [category]);

  const [degree, setDegree] = useState<string>(profile.degree || '');
  const [discipline, setDiscipline] = useState<string>(
    profile.discipline || profile.specialisation || ''
  );
  const [targetRole, setTargetRole] = useState<string>(identity.targetCareerRole || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchedRoles = useMemo(() => {
    const inferredBranch: EngineeringBranchId | undefined =
      category === 'engineering' && discipline.trim()
        ? mapDisciplineToEngineeringBranch(category, discipline)
        : undefined;
    return getMatchedCareerRolesForProfile({
      academicCategory: category,
      degree,
      discipline,
      engineeringBranch: inferredBranch,
    });
  }, [category, degree, discipline]);

  const handleCategoryChange = (nextCategory: AcademicCategoryId) => {
    setCategory(nextCategory);
    const nextDef = getAcademicCategoryDef(nextCategory);
    setDegree(nextDef.degrees[0] ?? '');
    setDiscipline('');
    setTargetRole('');
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!degree.trim() || !discipline.trim() || !targetRole.trim()) {
      setError('Please select your degree, branch/discipline, and target career role to personalize this page.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const nextBranch =
        category === 'engineering'
          ? mapDisciplineToEngineeringBranch(category, discipline)
          : undefined;

      await updateMissingProfileFields({
        academicCategory: category,
        degree: degree.trim(),
        discipline: discipline.trim(),
        specialisation: discipline.trim(),
        engineeringBranch: nextBranch,
        targetCareerRole: targetRole.trim(),
        onboardingCompleted: true,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save profile details right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Complete Academic Profile Details"
      className={`sp-card border-[#F5B942]/45 bg-[#132741]/95 ${compact ? 'p-5' : 'p-6 sm:p-7'}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#1E3A5F]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#F5B942]">
            <Compass className="w-4 h-4" />
            <span>Personalize {pageName}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F1F5F9]">
            Select your Degree, Branch &amp; Target Role
          </h2>
          <p className="text-sm text-[#94A3B8] max-w-2xl">
            SkillPilot never guesses your branch or defaults to Computer Science / Full-Stack
            Engineer. Confirm your academic details below to unlock tailored {pageName.toLowerCase()} content across the entire workspace.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] text-xs font-mono text-[#22D3EE] shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Synced to Supabase</span>
        </span>
      </div>

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              Academic Field
            </label>
            <select
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value as AcademicCategoryId)}
              className="sp-input w-full px-3 py-2 text-sm"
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
            <select
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              className="sp-input w-full px-3 py-2 text-sm"
            >
              <option value="">Select degree...</option>
              {categoryDef.degrees.map((deg) => (
                <option key={deg} value={deg}>
                  {deg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
              {category === 'engineering' ? 'Engineering Branch' : 'Discipline / Specialization'}
            </label>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className="sp-input w-full px-3 py-2 text-sm"
            >
              <option value="">
                {category === 'engineering' ? 'Select branch...' : 'Select discipline...'}
              </option>
              {categoryDef.disciplines.map((disc) => (
                <option key={disc} value={disc}>
                  {disc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#CBD5E1] mb-1.5">
            Target Career Role
          </label>
          <SearchableCareerRoleSelect
            value={targetRole}
            onChange={setTargetRole}
            matchedRoles={matchedRoles}
            disciplineLabel={discipline || categoryDef.shortName}
            placeholder="Select a degree-matched career role or explore cross-disciplinary roles..."
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] bg-red-500/10 border border-red-400/30 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#94A3B8]">
            Updating here immediately synchronizes Dashboard, Assessments, Skill Gap, Roadmap,
            Projects, and AI Companion.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="sp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>{saving ? 'Saving & Personalizing...' : `Save & Personalize ${pageName}`}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
