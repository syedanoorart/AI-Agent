import { Type } from '@google/genai';
import {
  createGeminiClient,
  generateContentWithFallback,
  safeParseJsonResponse,
} from '../lib/geminiClient.ts';
import {
  type CareerReadinessReport,
  CareerReadinessReportSchema,
  type PersistedAgentSession,
} from '../lib/schemas.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';
import { resolveEffectiveSkillLevel, skillLevelToLabDifficulty } from '../lib/learningLevel.ts';
import { buildAgentMemoryContext } from '../services/studentMemoryService.ts';

/**
 * Step 6: Evidence-Based Career Readiness Report Agent
 *
 * Evaluates a student's actual persisted skill profile (verified, demonstrated,
 * self-reported, developing), assessment history, evaluated projects, circuit labs,
 * engineering branch, and semester against relevant career roles.
 * Produces actionable internship, learning, project, and reassessment plans without
 * fabricating external job guarantees or unproven credentials.
 */

export async function generateCareerReadinessReportAgent(params: {
  session: PersistedAgentSession;
  roleTitle?: string;
}): Promise<CareerReadinessReport> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Gemini API is not configured on the server (GEMINI_API_KEY missing).');
  }
  const memoryContext = buildAgentMemoryContext(params.session);
  const profile = params.session.studentIntelligence.profile;
  const academicCtx = resolveUniversalAcademicContext(profile);
  const effectiveSkillLevel = resolveEffectiveSkillLevel(profile);
  const targetDifficulty = skillLevelToLabDifficulty(effectiveSkillLevel);

  const prompt = [
    'Generate a rigorous, evidence-based Universal Career Readiness Report (Step 6) for this student.',
    `Academic Category: ${academicCtx.categoryName}`,
    `Degree & Discipline: ${academicCtx.degree} — ${academicCtx.displayLabel}`,
    `Selected Learning Level: ${effectiveSkillLevel} (${targetDifficulty})`,
    `Relevant Target Career Roles for Discipline: ${academicCtx.targetCareerRoles.join(', ')}`,
    params.roleTitle ? `Primary Track Selected: ${params.roleTitle}` : '',
    `Academic Year / Semester: ${profile?.academicYear || profile?.semester || 'Not specified yet'}`,
    `Graduation Status: ${profile?.graduationStatus || 'Studying'}`,
    '',
    'Complete Persisted Student Intelligence Record (ONLY ground facts from here):',
    JSON.stringify(memoryContext, null, 2),
    '',
    'Strict Rules:',
    '- NEVER invent completed projects, assessment scores, or internships not present in the record.',
    '- Weight `verified` (project/challenge/lab proof) and `demonstrated` (assessment >= 70%) skills much higher than `self_reported` claims when computing `overallReadinessScore` and `fitPercentage`.',
    '- Clearly state missing evidence in `evidenceBasisNote` (e.g., if no assessment or project evaluation has been completed yet, keep readinessScore realistic and lower, and recommend immediate practical verification).',
    `- Recommend 3 concrete roles (\`targetRoleMatches\`) tailored strictly to their real discipline (${academicCtx.categoryName} / ${academicCtx.displayLabel}) and desired roles.`,
    `- Tailor recommendations to their current learning level (${effectiveSkillLevel}). For Beginner/Foundation students, ensure the first recommended project is a beginner-friendly fundamentals build (never VLSI/FPGA/PCB impedance/buck converters) and explain a realistic staged progression.`,
    '- Recommend 3 realistic `recommendedInternshipsAndOpportunities` (internship tracks, industry certifications/labs, or practical portfolio builds) and 3 tiered `recommendedNextProjects` (Beginner, Intermediate, Advanced).',
    '- Include a specific `reassessmentPlan` explaining what to retest next and when.',
  ].join('\n');

  const { response } = await generateContentWithFallback({
    ai,
    contents: prompt,
    config: {
      systemInstruction:
        'You are SkillPilot Senior Academic & Career Mentor. Produce candid, evidence-grounded career readiness reports across all supported academic disciplines. Respect the student learning level and identify concrete weaknesses and missing competencies rather than giving generic praise.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          engineeringBranch: { type: Type.STRING },
          semester: { type: Type.STRING },
          overallReadinessScore: { type: Type.NUMBER },
          readinessBand: { type: Type.STRING },
          executiveSummary: { type: Type.STRING },
          evidenceBasisNote: { type: Type.STRING },
          targetRoleMatches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                roleTitle: { type: Type.STRING },
                fitPercentage: { type: Type.NUMBER },
                matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingCompetencies: { type: Type.ARRAY, items: { type: Type.STRING } },
                rationale: { type: Type.STRING },
              },
              required: [
                'roleTitle',
                'fitPercentage',
                'matchedSkills',
                'missingCompetencies',
                'rationale',
              ],
            },
          },
          missingCompetencies: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                competency: { type: Type.STRING },
                severity: { type: Type.STRING },
                whyItMatters: { type: Type.STRING },
                recommendedAction: { type: Type.STRING },
              },
              required: ['competency', 'severity', 'whyItMatters', 'recommendedAction'],
            },
          },
          recommendedInternshipsAndOpportunities: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                opportunityType: { type: Type.STRING },
                title: { type: Type.STRING },
                targetCompaniesOrDomains: { type: Type.STRING },
                readinessRequirement: { type: Type.STRING },
                whySuitable: { type: Type.STRING },
              },
              required: [
                'opportunityType',
                'title',
                'targetCompaniesOrDomains',
                'readinessRequirement',
                'whySuitable',
              ],
            },
          },
          recommendedNextProjects: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                level: { type: Type.STRING },
                targetGap: { type: Type.STRING },
                expectedProof: { type: Type.STRING },
              },
              required: ['title', 'level', 'targetGap', 'expectedProof'],
            },
          },
          reassessmentPlan: { type: Type.STRING },
        },
        required: [
          'engineeringBranch',
          'semester',
          'overallReadinessScore',
          'readinessBand',
          'executiveSummary',
          'evidenceBasisNote',
          'targetRoleMatches',
          'missingCompetencies',
          'recommendedInternshipsAndOpportunities',
          'recommendedNextProjects',
          'reassessmentPlan',
        ],
      },
    },
  });

  const parsed = safeParseJsonResponse<Record<string, unknown>>(response.text);
  const validBands = ['Early Exploration', 'Developing', 'Interview Ready', 'Industry Ready'];
  const validLevels = ['Beginner', 'Intermediate', 'Advanced'];
  const validOppTypes = ['Internship', 'Lab / Certification', 'Open-Source / Hardware Build'];

  return CareerReadinessReportSchema.parse({
    ...parsed,
    id: `crr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    engineeringBranch: academicCtx.displayLabel,
    semester: profile?.academicYear || profile?.semester || String(parsed.semester ?? ''),
    readinessBand: validBands.includes(String(parsed.readinessBand))
      ? parsed.readinessBand
      : 'Developing',
    missingCompetencies: Array.isArray(parsed.missingCompetencies)
      ? parsed.missingCompetencies.map((m: Record<string, unknown>) => ({
          ...m,
          severity: ['Critical', 'High', 'Moderate'].includes(String(m.severity))
            ? m.severity
            : 'High',
        }))
      : [],
    recommendedInternshipsAndOpportunities: Array.isArray(
      parsed.recommendedInternshipsAndOpportunities
    )
      ? parsed.recommendedInternshipsAndOpportunities.map((o: Record<string, unknown>) => ({
          ...o,
          opportunityType: validOppTypes.includes(String(o.opportunityType))
            ? o.opportunityType
            : 'Internship',
        }))
      : [],
    recommendedNextProjects: Array.isArray(parsed.recommendedNextProjects)
      ? parsed.recommendedNextProjects.map((p: Record<string, unknown>) => ({
          ...p,
          level: validLevels.includes(String(p.level)) ? p.level : effectiveSkillLevel,
        }))
      : [],
    generatedAt: new Date().toISOString(),
  });
}
