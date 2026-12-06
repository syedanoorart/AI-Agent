import {
  AcademicCategoryId,
  CareerRoleId,
  EngineeringBranchId,
  SkillLevel,
  StudentProfile,
} from '../types';
import {
  CAREER_ROLE_GROUPS,
  CareerRoleGroup,
  getMatchedCareerRolesForProfile,
} from '../data/careerRolesCatalog';
import { ENGINEERING_BRANCHES } from '../data/engineeringBranches';
import { ACADEMIC_CATEGORIES } from '../data/academicDisciplines';

export type MissingProfileField = 'degree' | 'discipline' | 'targetCareerRole';

export interface ResolvedAcademicIdentity {
  academicCategory: AcademicCategoryId | null;
  academicCategoryLabel: string;
  isEngineering: boolean;
  degree: string;
  discipline: string;
  specialisation: string;
  engineeringBranch: EngineeringBranchId | null;
  engineeringBranchLabel: string | null;
  /** Authoritative human-readable discipline/branch label (never defaults to CSE) */
  displayDiscipline: string;
  /** Compact header/badge label */
  displayShortLabel: string;
  /** Student's actual chosen target career role (never defaults to Full-Stack Engineer) */
  targetCareerRole: string | null;
  /** Legacy compatibility bucket for backend APIs only — never shown as UI label unless chosen */
  legacyRoleBucket: CareerRoleId;
  skillLevel: SkillLevel;
  hasDegreeOrDiscipline: boolean;
  hasTargetCareerRole: boolean;
  hasCompleteAcademicIdentity: boolean;
  missingFields: MissingProfileField[];
  /** Deterministic domain signature for cache invalidation on profile edits */
  academicSignature: string;
  /** Degree- and branch-matched career roles */
  matchedRoles: string[];
  /** Full non-medical catalog for cross-disciplinary exploration */
  crossDisciplinaryGroups: CareerRoleGroup[];
}

const MEDICAL_EXCLUSION_REGEX =
  /\b(mbbs|md|bds|bams|bhms|nursing|b\.?sc\s*nursing|pharmacy|b\.?pharm|m\.?pharm|pharm\.?d|clinical|medicine|medical|doctor|physician|surgeon|hospital|healthcare|patient care|triage|dentist|physiotherapy)\b/i;

export function isMedicalOrClinicalTerm(text?: string | null): boolean {
  if (!text?.trim()) return false;
  return MEDICAL_EXCLUSION_REGEX.test(text);
}

/**
 * Infers the engineering branch strictly from explicit branch + discipline + degree + specialisation.
 * Never defaults to 'cse' when branch is missing or when profile is non-engineering.
 */
export function resolveEngineeringBranchFromText(
  text: string
): { branchId: EngineeringBranchId; displayLabel: string } | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  if (
    /\b(eee|e\.e\.e)\b/.test(normalized) ||
    /electrical\s*(&|and)?\s*electronics/.test(normalized) ||
    /electrical\s*engineering|power\s*systems|high\s*voltage|power\s*electronics/.test(normalized)
  ) {
    return {
      branchId: 'eee',
      displayLabel: 'Electrical and Electronics Engineering',
    };
  }

  if (
    /\b(ece|e\.c\.e)\b/.test(normalized) ||
    /electronics\s*(&|and)?\s*comm/.test(normalized) ||
    /electronics\s*engineering/.test(normalized) ||
    /telecommunication|vlsi|embedded\s*systems|microelectronics/.test(normalized)
  ) {
    return {
      branchId: 'ece',
      displayLabel: 'Electronics and Communication Engineering',
    };
  }

  if (/instrumentation/.test(normalized)) {
    return {
      branchId: 'inst',
      displayLabel: 'Instrumentation Engineering',
    };
  }

  if (/robotics|mechatronics|automation\s*engineering/.test(normalized)) {
    return {
      branchId: 'mechatronics',
      displayLabel: /robotics/.test(normalized)
        ? 'Robotics and Automation Engineering'
        : 'Mechatronics Engineering',
    };
  }

  if (/automobile|automotive/.test(normalized)) {
    return {
      branchId: 'mech',
      displayLabel: 'Automobile Engineering',
    };
  }

  if (/mechanical|thermal|manufacturing|production\s*engineering/.test(normalized)) {
    return {
      branchId: 'mech',
      displayLabel: 'Mechanical Engineering',
    };
  }

  if (/civil|structural|geotechnical|construction\s*engineering/.test(normalized)) {
    return {
      branchId: 'civil',
      displayLabel: 'Civil Engineering',
    };
  }

  if (/aerospace|aeronautical|avionics/.test(normalized)) {
    return {
      branchId: 'aero',
      displayLabel: 'Aerospace Engineering',
    };
  }

  if (/chemical\s*engineering|process\s*engineering/.test(normalized)) {
    return {
      branchId: 'chem',
      displayLabel: 'Chemical Engineering',
    };
  }

  if (/biotech|biotechnology/.test(normalized)) {
    return {
      branchId: 'biotech',
      displayLabel: 'Biotechnology Engineering',
    };
  }

  if (
    /artificial\s*intelligence|ai\s*(&|and)?\s*ml|machine\s*learning/.test(normalized)
  ) {
    return {
      branchId: 'cse',
      displayLabel: 'Artificial Intelligence and Machine Learning',
    };
  }

  if (/data\s*science/.test(normalized)) {
    return {
      branchId: 'ise',
      displayLabel: 'Data Science Engineering',
    };
  }

  if (
    /\b(ise|i\.s\.e)\b/.test(normalized) ||
    /information\s*science|information\s*technology/.test(normalized)
  ) {
    return {
      branchId: 'ise',
      displayLabel: 'Information Science Engineering',
    };
  }

  if (
    /\b(cse|c\.s\.e)\b/.test(normalized) ||
    /computer\s*science/.test(normalized)
  ) {
    return {
      branchId: 'cse',
      displayLabel: 'Computer Science Engineering',
    };
  }

  return null;
}

export function inferAcademicCategoryFromProfile(
  profile?: Partial<StudentProfile> | null
): AcademicCategoryId | null {
  if (!profile) return null;

  const combined = `${profile.degree ?? ''} ${profile.discipline ?? ''} ${profile.specialisation ?? ''}`.toLowerCase();

  const rawCat = (profile.academicCategory as string | undefined)?.trim().toLowerCase();
  const CATEGORY_ALIASES: Record<string, AcademicCategoryId> = {
    commerce: 'commerce_finance',
    finance: 'commerce_finance',
    business: 'business_management',
    management: 'business_management',
    arts: 'arts_humanities',
    humanities: 'arts_humanities',
    law: 'law_legal',
    legal: 'law_legal',
    computer_science: 'computer_it',
    cs: 'computer_it',
    it: 'computer_it',
    science: 'science_research',
    design: 'design_creative',
    architecture: 'architecture_planning',
    agriculture: 'agriculture_environment',
    hospitality: 'hospitality_tourism',
    media: 'media_communication',
  };
  const normalizedCat = rawCat
    ? (CATEGORY_ALIASES[rawCat] ?? (rawCat in ACADEMIC_CATEGORIES ? (rawCat as AcademicCategoryId) : undefined))
    : undefined;

  // If explicit valid canonical category is set and not contradicted by clearly non-engineering degree text
  if (normalizedCat && normalizedCat !== 'engineering') {
    return normalizedCat;
  }

  // Detect non-engineering degrees even if legacy row had academic_category = 'engineering'
  if (/\b(b\.?com|m\.?com|chartered accountant|cma|accounting|taxation|auditing|banking)\b/.test(combined)) {
    return 'commerce_finance';
  }
  if (/\b(bba|mba|bbm|pgdm|human resource|marketing management|operations management|entrepreneurship)\b/.test(combined)) {
    return 'business_management';
  }
  if (/\b(bca|mca|computer applications)\b/.test(combined)) {
    return 'computer_it';
  }
  if (/\b(ll\.?b|ll\.?m|ba\s*llb|bba\s*llb|corporate law|legal research|litigation)\b/.test(combined)) {
    return 'law_legal';
  }
  if (/\b(b\.?a\b|m\.?a\b|english|history|sociology|psychology|political science|journalism|public relations|content writing|social work)\b/.test(combined)) {
    return 'arts_humanities';
  }
  if (/\b(b\.?sc|m\.?sc|physics|chemistry|mathematics|statistics|environmental science)\b/.test(combined) && !/\b(b\.?tech|b\.?e\b|engineering)\b/.test(combined)) {
    return 'science_research';
  }
  if (/\b(b\.?des|m\.?des|fashion design|graphic design|interior design|product design|ui\/ux)\b/.test(combined)) {
    return 'design_creative';
  }
  if (/\b(b\.?arch|m\.?arch|architecture|urban planning)\b/.test(combined)) {
    return 'architecture_planning';
  }
  if (/\b(b\.?ed|m\.?ed|education|teaching)\b/.test(combined)) {
    return 'education';
  }
  if (/\b(b\.?sc\s*agri|agriculture|agronomy|horticulture|forestry)\b/.test(combined)) {
    return 'agriculture_environment';
  }
  if (/\b(bhm|hotel management|hospitality|tourism|culinary)\b/.test(combined)) {
    return 'hospitality_tourism';
  }
  if (/\b(bjmc|mass communication|media|journalism|broadcast)\b/.test(combined)) {
    return 'media_communication';
  }

  if (
    profile.academicCategory === 'engineering' &&
    (profile.degree?.trim() || profile.discipline?.trim() || profile.specialisation?.trim() || profile.engineeringBranch)
  ) {
    return 'engineering';
  }

  if (/\b(b\.?e\b|b\.?tech|m\.?tech|m\.?e\b|engineering)\b/.test(combined)) {
    return 'engineering';
  }

  return profile.academicCategory ?? null;
}

export function deriveLegacyRoleBucket(targetCareerRole?: string | null): CareerRoleId {
  const lower = (targetCareerRole ?? '').toLowerCase();
  if (/data|analytics|statistic|sql|bi\b|warehouse|etl|quant/.test(lower)) {
    return 'data-eng';
  }
  if (/ai|ml|machine learning|backend|cloud|devops|security|embedded|vlsi|firmware|fpga|pcb|mechanical|civil|electrical|robotics/.test(lower)) {
    return 'backend-ai';
  }
  return 'fullstack';
}

/**
 * Single authoritative academic identity resolver used across EVERY SkillPilot page.
 * Guarantees:
 * - Never substitutes 'Computer Science Engineering' for missing or non-CSE profiles.
 * - Never substitutes 'Full-Stack Software Engineer' for missing or non-fullstack profiles.
 * - Resolves ECE / Mechanical / Civil / EEE / B.Com / BA / BCA / Law / Science faithfully.
 */
export function resolveAcademicIdentity(
  profile?: Partial<StudentProfile> | null
): ResolvedAcademicIdentity {
  const degree = (profile?.degree ?? '').trim();
  const discipline = (profile?.discipline ?? '').trim();
  const specialisation = (profile?.specialisation ?? '').trim();
  const customBranchName = (profile?.customBranchName ?? '').trim();
  const academicCategory = inferAcademicCategoryFromProfile(profile);
  const categoryDef = academicCategory ? ACADEMIC_CATEGORIES[academicCategory] : undefined;
  const isEngineering = academicCategory === 'engineering';

  const rawTargetCareer =
    (profile?.targetCareerRole ?? '').trim() ||
    (profile?.careerAspirations?.desiredJobRoles?.[0] ?? '').trim();

  const targetCareerRole =
    rawTargetCareer &&
    rawTargetCareer.toLowerCase() !== 'not sure yet' &&
    !isMedicalOrClinicalTerm(rawTargetCareer)
      ? rawTargetCareer
      : null;

  let engineeringBranch: EngineeringBranchId | null = null;
  let engineeringBranchLabel: string | null = null;

  if (isEngineering) {
    // 1. Always prioritize explicit discipline / specialisation / degree text first
    //    so a stale legacy `engineering_branch = 'cse'` NEVER overrides saved ECE / Mechanical / Civil!
    const textCombined = [discipline, specialisation, customBranchName, degree]
      .filter(Boolean)
      .join(' ');
    const textMatch = resolveEngineeringBranchFromText(textCombined);

    if (textMatch) {
      engineeringBranch = textMatch.branchId;
      engineeringBranchLabel = textMatch.displayLabel;
    } else if (profile?.engineeringBranch) {
      // Only trust stored engineeringBranch when discipline text did not contradict it
      // and the profile actually has engineering info saved (not an empty default shell).
      const hasExplicitEngineeringSignal = Boolean(
        degree || discipline || specialisation || customBranchName || profile.onboardingCompleted
      );
      if (hasExplicitEngineeringSignal) {
        engineeringBranch = profile.engineeringBranch;
        if (profile.engineeringBranch === 'other' && customBranchName) {
          engineeringBranchLabel = customBranchName;
        } else {
          engineeringBranchLabel =
            ENGINEERING_BRANCHES[profile.engineeringBranch]?.name ?? null;
        }
      }
    }
  }

  let displayDiscipline = '';
  let displayShortLabel = '';

  if (isEngineering) {
    displayDiscipline =
      engineeringBranchLabel ||
      discipline ||
      specialisation ||
      customBranchName ||
      degree ||
      '';
    displayShortLabel =
      (engineeringBranch && ENGINEERING_BRANCHES[engineeringBranch]?.shortName) ||
      displayDiscipline;
    // Keep accurate specific labels like AI & ML or Automobile Engineering
    if (
      engineeringBranchLabel &&
      (engineeringBranchLabel.includes('Artificial Intelligence') ||
        engineeringBranchLabel.includes('Automobile') ||
        engineeringBranchLabel.includes('Data Science') ||
        engineeringBranchLabel.includes('Robotics'))
    ) {
      displayShortLabel = engineeringBranchLabel;
    }
  } else if (academicCategory) {
    const parts = [degree, discipline || specialisation].filter(Boolean);
    const dedupedParts = parts.filter(
      (part, index) =>
        parts.findIndex((p) => p.toLowerCase() === part.toLowerCase()) === index
    );
    displayDiscipline = dedupedParts.join(' · ') || categoryDef?.name || '';
    displayShortLabel =
      discipline || degree || categoryDef?.shortName || '';
  }

  const hasDegreeOrDiscipline = Boolean(degree || discipline || engineeringBranchLabel);
  const hasTargetCareerRole = Boolean(targetCareerRole);
  const missingFields: MissingProfileField[] = [];
  if (!degree) missingFields.push('degree');
  if (!discipline && !engineeringBranchLabel) missingFields.push('discipline');
  if (!targetCareerRole) missingFields.push('targetCareerRole');

  const skillLevel: SkillLevel =
    profile?.learningLevelPreference || profile?.currentSkillLevel || 'Beginner';

  const matchedRoles = getMatchedCareerRolesForProfile({
    academicCategory: academicCategory ?? undefined,
    degree,
    discipline: engineeringBranchLabel || discipline,
    specialisation,
    engineeringBranch: engineeringBranch ?? undefined,
  });

  const academicSignature = [
    academicCategory ?? 'unset',
    degree.toLowerCase(),
    (engineeringBranchLabel || discipline).toLowerCase(),
    engineeringBranch ?? 'none',
    (targetCareerRole ?? 'unset').toLowerCase(),
    skillLevel.toLowerCase(),
  ].join('|');

  return {
    academicCategory,
    academicCategoryLabel: categoryDef?.name ?? 'Academic Program Not Set',
    isEngineering,
    degree,
    discipline: engineeringBranchLabel || discipline,
    specialisation,
    engineeringBranch,
    engineeringBranchLabel,
    displayDiscipline: displayDiscipline || 'Academic Profile Not Set',
    displayShortLabel: displayShortLabel || 'Set Academic Profile',
    targetCareerRole,
    legacyRoleBucket: deriveLegacyRoleBucket(targetCareerRole),
    skillLevel,
    hasDegreeOrDiscipline,
    hasTargetCareerRole,
    hasCompleteAcademicIdentity: hasDegreeOrDiscipline && hasTargetCareerRole,
    missingFields,
    academicSignature,
    matchedRoles,
    crossDisciplinaryGroups: CAREER_ROLE_GROUPS,
  };
}
