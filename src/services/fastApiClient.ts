import {
  AcademicCategoryId,
  AssessmentAnswer,
  AssessmentQuestion,
  AssessmentResult,
  CareerRoleId,
  ClaimedSkill,
  EngineeringBranchId,
  GapCategory,
  MarketSkillBenchmark,
  ResumeData,
  SkillGapItem,
  StudentSkillRecord,
} from '../types';
import { MARKET_SKILLS_BY_ROLE } from '../data/demoData';
import { ENGINEERING_BRANCHES } from '../data/engineeringBranches';
import { ACADEMIC_CATEGORIES } from '../data/academicDisciplines';

/**
 * Modular FastAPI Backend Orchestration Adapter (Frontend Prototype Mode)
 *
 * Centralizes future calls to FastAPI endpoints:
 * - POST /api/v1/resume/extract
 * - POST /api/v1/assessment/evaluate
 * - POST /api/v1/skill-gap/three-way
 * - POST /api/v1/projects/recommend
 * - POST /api/v1/roadmap/generate
 *
 * Uses deterministic client-side computation during frontend prototyping so all
 * UI flows work end-to-end without fabricating external API connections.
 */

export interface FastApiIntegrationStatus {
  provider: 'FastAPI AI Backend';
  configured: boolean;
  mode: 'Deterministic Frontend Simulation' | 'Connected';
  endpointsPrepared: string[];
  envVarsRequired: string[];
}

export function getFastApiIntegrationStatus(): FastApiIntegrationStatus {
  const baseUrl = import.meta.env.VITE_FASTAPI_BASE_URL as string | undefined;
  const configured = Boolean(baseUrl);
  return {
    provider: 'FastAPI AI Backend',
    configured,
    mode: configured ? 'Connected' : 'Deterministic Frontend Simulation',
    endpointsPrepared: [
      'POST /api/v1/resume/extract',
      'POST /api/v1/assessment/evaluate',
      'POST /api/v1/skill-gap/three-way',
      'POST /api/v1/projects/recommend',
      'POST /api/v1/roadmap/generate',
    ],
    envVarsRequired: ['VITE_FASTAPI_BASE_URL'],
  };
}

const KNOWN_SKILL_KEYWORDS: Array<{
  keyword: RegExp;
  name: string;
  category: ClaimedSkill['category'];
  confidence: number;
}> = [
  { keyword: /typescript|ts\b/i, name: 'TypeScript', category: 'Core Engineering', confidence: 88 },
  { keyword: /react|next\.?js/i, name: 'React Architecture', category: 'Core Engineering', confidence: 86 },
  { keyword: /rest|api|express|graphql/i, name: 'REST API Design', category: 'Backend & Data', confidence: 82 },
  { keyword: /postgres|sql|mysql|database/i, name: 'PostgreSQL & Indexing', category: 'Backend & Data', confidence: 76 },
  { keyword: /python|fastapi|django|flask/i, name: 'Python & FastAPI', category: 'Backend & Data', confidence: 78 },
  { keyword: /docker|kubernetes|container/i, name: 'Docker & Containers', category: 'Infrastructure', confidence: 74 },
  { keyword: /jest|vitest|pytest|playwright|testing|tdd/i, name: 'Automated Testing', category: 'Architecture & Testing', confidence: 70 },
  { keyword: /redis|cache|caching|system design/i, name: 'System Design & Caching', category: 'Architecture & Testing', confidence: 72 },
  { keyword: /github actions|ci\/cd|jenkins|aws|cloud/i, name: 'Cloud CI/CD Pipelines', category: 'Infrastructure', confidence: 71 },
  { keyword: /dbt|snowflake|airflow|etl/i, name: 'Data Modeling & dbt', category: 'Backend & Data', confidence: 75 },
  { keyword: /llm|rag|vector|embedding/i, name: 'LLM Evaluation & Retrieval', category: 'Backend & Data', confidence: 73 },
];

export async function extractResumeFromFile(
  file: File,
  currentResume: ResumeData
): Promise<ResumeData> {
  // Brief realistic processing delay to demonstrate async parsing UI state
  await new Promise((resolve) => setTimeout(resolve, 750));

  let readableText = '';
  try {
    if (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
      readableText = await file.text();
    } else {
      // Attempt lightweight printable-text scan on PDF/DOCX bytes without external binary parsers
      const buffer = await file.arrayBuffer();
      const decoder = new TextDecoder('utf-8', { fatal: false });
      const raw = decoder.decode(buffer.slice(0, 120000));
      readableText = raw.replace(/[^\x20-\x7E\n]/g, ' ').replace(/\s+/g, ' ');
    }
  } catch {
    readableText = '';
  }

  const combinedText = `${file.name} ${readableText}`;
  const matchedSkills: ClaimedSkill[] = [];

  for (const matcher of KNOWN_SKILL_KEYWORDS) {
    if (matcher.keyword.test(combinedText)) {
      matchedSkills.push({
        name: matcher.name,
        category: matcher.category,
        claimedConfidence: 0, // Self-reported from resume — Not Assessed
        sourceSection: 'Experience',
        verified: false,
      });
    }
  }

  // Fallback to structured baseline claims if uploaded PDF uses compressed streams
  const extractedSkills: ClaimedSkill[] =
    matchedSkills.length >= 3 ? matchedSkills : currentResume.claimedSkills;

  const objectUrl =
    file.type === 'application/pdf' ? URL.createObjectURL(file) : null;

  const formattedTime = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    ...currentResume,
    fileName: file.name,
    fileSizeBytes: file.size,
    uploadedAt: formattedTime,
    status: 'Analyzed',
    previewObjectUrl: objectUrl,
    claimedSkills: extractedSkills,
    extractionNotes:
      matchedSkills.length >= 3
        ? `Frontend parser detected ${extractedSkills.length} technical skill mentions directly from "${file.name}". Connect FastAPI PDF layout parser for full OCR and section-level entity extraction.`
        : `Uploaded "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB). Binary PDF stream preview is ready; displaying structured prototype skill extraction until FastAPI AI extraction endpoint is connected.`,
  };
}

export function evaluatePracticalAssessment(
  roleId: CareerRoleId,
  questions: AssessmentQuestion[],
  optionResponses: Record<string, string>,
  codeResponses: Record<string, string>
): AssessmentResult {
  const answers: AssessmentAnswer[] = [];
  const skillTotals: Record<string, { earned: number; max: number }> = {};

  let totalScore = 0;
  let maxScore = 0;

  for (const q of questions) {
    maxScore += q.points;
    let isCorrect = false;
    let scoreAwarded = 0;
    let feedback = q.rubricExplanation;

    if (q.format === 'coding') {
      const code = (codeResponses[q.id] ?? q.starterCode ?? '').trim();
      const tokens = q.expectedCodeTokens ?? [];
      const matchedCount = tokens.filter((tok) => code.includes(tok)).length;
      const ratio = tokens.length > 0 ? matchedCount / tokens.length : 0;
      scoreAwarded = Math.round(q.points * ratio);
      isCorrect = ratio >= 0.75;
      feedback = isCorrect
        ? `Passed ${matchedCount}/${tokens.length} core implementation checks. ${q.rubricExplanation}`
        : `Matched ${matchedCount}/${tokens.length} required patterns. Ensure validation, header assignment, and JSON serialization are present.`;
    } else {
      const selected = optionResponses[q.id];
      isCorrect = Boolean(selected && selected === q.correctOptionId);
      scoreAwarded = isCorrect ? q.points : Math.round(q.points * 0.2);
      feedback = isCorrect
        ? `Correct. ${q.rubricExplanation}`
        : `Needs review. ${q.rubricExplanation}`;
    }

    totalScore += scoreAwarded;

    if (!skillTotals[q.skillTested]) {
      skillTotals[q.skillTested] = { earned: 0, max: 0 };
    }
    skillTotals[q.skillTested].earned += scoreAwarded;
    skillTotals[q.skillTested].max += q.points;

    answers.push({
      questionId: q.id,
      selectedOptionId: optionResponses[q.id],
      codeSubmission: codeResponses[q.id],
      isCorrect,
      scoreAwarded,
      feedback,
    });
  }

  const demonstratedBySkill: Record<string, number> = {};
  for (const [skill, stat] of Object.entries(skillTotals)) {
    // Map raw score ratio onto a realistic 35–95 verified ability scale
    const pct = stat.max > 0 ? stat.earned / stat.max : 0;
    demonstratedBySkill[skill] = Math.round(32 + pct * 62);
  }

  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
  const completedAt = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    roleId,
    completedAt,
    totalScore,
    maxScore,
    percentage,
    demonstratedBySkill,
    answers,
  };
}

/**
 * Core Three-Way Skill Gap Computation
 * Compares:
 *   A. Claimed Skills (Resume)
 *   B. Demonstrated Skills (Practical Assessment)
 *   C. Market-Demanded Skills (Job Market Benchmarks)
 */
export function computeThreeWaySkillGap(
  roleId: CareerRoleId,
  resume: ResumeData,
  assessment: AssessmentResult | null,
  engineeringBranch?: EngineeringBranchId,
  persistedSkills: StudentSkillRecord[] = [],
  academicCategory?: AcademicCategoryId
): SkillGapItem[] {
  const isNonEngineeringCategory = Boolean(academicCategory && academicCategory !== 'engineering');
  const universalCategoryMeta = academicCategory ? ACADEMIC_CATEGORIES[academicCategory] : undefined;
  const isNonCseBranch = Boolean(
    isNonEngineeringCategory || (engineeringBranch && engineeringBranch !== 'cse')
  );
  const branchMeta = engineeringBranch ? ENGINEERING_BRANCHES[engineeringBranch] : undefined;

  const marketBenchmarks: MarketSkillBenchmark[] =
    isNonEngineeringCategory && universalCategoryMeta
      ? universalCategoryMeta.benchmarkSkills.map((b) => ({
          skill: b.skill,
          type: 'Technical' as const,
          demandFrequency: b.demandFrequency,
          trendDelta: '+16% YoY',
          priority: b.demandFrequency >= 88 ? 'Critical' : 'High',
        }))
      : isNonCseBranch && branchMeta && branchMeta.benchmarkSkills.length > 0
        ? branchMeta.benchmarkSkills.map((b) => ({
            skill: b.skill,
            type: 'Technical' as const,
            demandFrequency: b.demandFrequency,
            trendDelta: '+14% YoY',
            priority: b.demandFrequency >= 86 ? 'Critical' : 'High',
          }))
        : MARKET_SKILLS_BY_ROLE[roleId].filter((b) => b.type === 'Technical');

  const claimedSet = new Set<string>();
  if (!isNonCseBranch) {
    resume.claimedSkills.forEach((s) => claimedSet.add(s.name.toLowerCase()));
  } else {
    // Only keep claimed skills that were genuinely extracted from an uploaded student resume
    if (resume.status === 'Analyzed' && resume.fileName) {
      resume.claimedSkills.forEach((s) => claimedSet.add(s.name.toLowerCase()));
    }
  }

  const demonstratedMap: Record<string, number> = {
    ...(assessment?.demonstratedBySkill ?? {}),
  };

  const persistedEvidenceMap = new Map<string, StudentSkillRecord>();

  // Overlay real persisted student skill evidence (assessments, evaluated projects, circuit labs)
  for (const rec of persistedSkills) {
    persistedEvidenceMap.set(rec.skillName, rec);
    if (rec.status === 'self_reported' || rec.claimedScore > 0) {
      claimedSet.add(rec.skillName.toLowerCase());
    }
    const provenScore = Math.max(rec.verifiedScore ?? 0, rec.demonstratedScore ?? 0);
    if (provenScore > 0) {
      demonstratedMap[rec.skillName] = Math.max(demonstratedMap[rec.skillName] ?? 0, provenScore);
    }
  }

  const skillNames = new Set<string>([
    ...marketBenchmarks.map((m) => m.skill),
    ...(!isNonCseBranch || (resume.status === 'Analyzed' && Boolean(resume.fileName))
      ? resume.claimedSkills.map((s) => s.name)
      : []),
    ...Object.keys(demonstratedMap),
    ...persistedSkills.map((s) => s.skillName),
  ]);

  const results: SkillGapItem[] = [];

  for (const skill of skillNames) {
    const isClaimed = claimedSet.has(skill.toLowerCase());
    // Never invent percentages for unassessed self-reported skills
    const claimedScore = 0;
    const demonstratedScore = demonstratedMap[skill] ?? 0;
    const marketEntry = marketBenchmarks.find(
      (m) => m.skill.toLowerCase() === skill.toLowerCase()
    );
    const marketDemandScore = marketEntry?.demandFrequency ?? 58;
    const persistedRec = persistedEvidenceMap.get(skill);

    let category: GapCategory;
    let priority: SkillGapItem['priority'];
    let actionNote: string;
    let currentProficiencyEvidence: string;

    if (demonstratedScore >= 72 && marketDemandScore >= 65) {
      category = 'proven-in-demand';
      priority = 'Aligned';
      currentProficiencyEvidence =
        persistedRec?.status === 'verified'
          ? `Project/Lab Verified at ${demonstratedScore}% (${persistedRec.evidenceSource}).`
          : `Verified at ${demonstratedScore}% through practical assessment.`;
      actionNote =
        'Verified ability aligns with employer demand. Feature prominently in recruiter portfolio.';
    } else if (demonstratedScore >= 72 && marketDemandScore < 65) {
      category = 'demonstrated-less-relevant';
      priority = 'Aligned';
      currentProficiencyEvidence =
        persistedRec?.evidenceSource
          ? `Verified at ${demonstratedScore}% (${persistedRec.evidenceSource}).`
          : `Verified at ${demonstratedScore}% through practical assessment.`;
      actionNote =
        'Strong demonstrated ability, though lower frequency in current target-role benchmarks. Position as a differentiator rather than a primary study target.';
    } else if (isClaimed && demonstratedScore < 72) {
      category = 'claimed-not-proven';
      priority = marketDemandScore >= 82 ? 'Critical' : 'High';
      currentProficiencyEvidence =
        demonstratedScore === 0
          ? 'Self-Reported — Not Assessed yet. Complete a practical assessment or lab to earn a verified score.'
          : `Self-Reported skill scored ${demonstratedScore}% in practical assessment (needs reinforcement to reach >=72% verification).`;
      actionNote =
        demonstratedScore === 0
          ? 'Self-reported without practical verification yet. Complete targeted assessment tasks or labs to verify proficiency.'
          : `Practical score (${demonstratedScore}%) is below verification threshold (72%). Reinforce via targeted lab or capstone work.`;
    } else {
      category = 'in-demand-not-tested';
      priority =
        marketDemandScore >= 82 ? 'Critical' : marketDemandScore >= 72 ? 'High' : 'Moderate';
      currentProficiencyEvidence =
        demonstratedScore > 0
          ? `Developing (${demonstratedScore}%) — requires deeper practical mastery.`
          : 'Not Assessed — absent from verified evidence so far.';
      actionNote =
        'High employer demand in target discipline benchmarks; schedule adaptive diagnostic or hands-on project/lab.';
    }

    const rawGap = Math.max(0, marketDemandScore - demonstratedScore);
    const gapScore =
      category === 'demonstrated-less-relevant'
        ? 0
        : Math.min(100, Math.round(rawGap));

    const evidenceParts = [
      isClaimed ? 'Self-Reported' : null,
      persistedRec?.status === 'verified'
        ? 'Verified Project/Lab'
        : demonstratedScore > 0
          ? 'Practical Assessment'
          : 'Not Assessed',
      marketEntry
        ? isNonCseBranch && branchMeta
          ? `${branchMeta.shortName} Benchmark`
          : 'Market Benchmark'
        : 'Role Secondary',
    ].filter(Boolean);

    results.push({
      skill,
      isClaimed,
      claimedScore,
      demonstratedScore,
      marketDemandScore,
      gapScore,
      category,
      priority,
      evidenceSource: evidenceParts.join(' + '),
      currentProficiencyEvidence,
      marketRelevanceNote: marketEntry
        ? `${marketDemandScore}% frequency in target discipline benchmarks (${marketEntry.priority} demand).`
        : `Secondary skill (${marketDemandScore}% estimated relevance for selected track).`,
      actionNote,
    });
  }

  return results.sort((a, b) => b.gapScore - a.gapScore);
}

export function computeCareerReadinessScore(
  gapItems: SkillGapItem[],
  resumeAnalyzed: boolean,
  roadmapCompletionPct: number,
  verifiedProjectsCount = 0
): number {
  const hasAnyDemonstratedSkill = gapItems.some((item) => item.demonstratedScore > 0);
  if (
    !hasAnyDemonstratedSkill &&
    !resumeAnalyzed &&
    roadmapCompletionPct === 0 &&
    verifiedProjectsCount === 0
  ) {
    return 0;
  }

  const marketWeighted = gapItems.reduce(
    (acc, item) => {
      const weight = item.marketDemandScore;
      const achieved = Math.min(item.demonstratedScore, item.marketDemandScore);
      return {
        earned: acc.earned + achieved,
        total: acc.total + weight,
      };
    },
    { earned: 0, total: 0 }
  );

  const skillAlignment =
    marketWeighted.total > 0 ? (marketWeighted.earned / marketWeighted.total) * 70 : 0;
  const resumeBonus = resumeAnalyzed ? 8 : 0;
  const roadmapBonus = (roadmapCompletionPct / 100) * 12;
  const verifiedProjectBonus = Math.min(10, verifiedProjectsCount * 5);

  return Math.min(
    98,
    Math.max(0, Math.round(skillAlignment + resumeBonus + roadmapBonus + verifiedProjectBonus))
  );
}
