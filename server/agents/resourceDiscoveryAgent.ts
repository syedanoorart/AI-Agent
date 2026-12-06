import { Type } from '@google/genai';
import { z } from 'zod';
import {
  createGeminiClient,
  generateContentWithFallback,
  safeParseJsonResponse,
} from '../lib/geminiClient.ts';
import {
  type EngineeringBranchId,
  type LearningResourceItem,
  LearningResourceItemSchema,
  type StudentProfileRecord,
} from '../lib/schemas.ts';
import { resolveBranchContext } from '../lib/engineeringBranches.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';
import {
  buildDifficultyGuidanceBlock,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import { runOlostepLearningResourceSearch } from '../services/olostepClient.ts';

/**
 * Universal Learning Resource Discovery Agent
 *
 * Recommends high-quality, accessible learning resources (official docs,
 * open university courses, tutorials, handbooks, case guides, papers)
 * tailored to ANY of the 13 academic disciplines, learning level, and verified skill gaps.
 */

function sanitizeSafeHttpsUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // fallback handled below
  }
  return 'https://ocw.mit.edu/';
}

const ResourceDiscoveryResponseSchema = z.object({
  summary: z.string(),
  resources: z.array(
    z.object({
      title: z.string(),
      provider: z.string(),
      resourceType: z.enum([
        'Official Docs',
        'Free Course',
        'Technical Tutorial',
        'Research Paper',
        'Engineering Reference',
      ]),
      url: z.string(),
      targetSkill: z.string(),
      difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
      whyRecommended: z.string(),
      groundedInOlostep: z.boolean().optional(),
    })
  ),
});

export interface DiscoverResourcesOutput {
  summary: string;
  olostepStatus: 'live' | 'unconfigured' | 'error';
  olostepMessage: string;
  retrievedAt: string;
  resources: LearningResourceItem[];
}

export async function discoverLearningResourcesAgent(params: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  academicProfile?: Partial<StudentProfileRecord> | null;
  targetSkills: string[];
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
  careerGoals?: string;
}): Promise<DiscoverResourcesOutput> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Gemini API is not configured on the server (GEMINI_API_KEY missing).');
  }

  const retrievedAt = new Date().toISOString();
  const branchCtx = resolveBranchContext(params.engineeringBranch, params.customBranchName);
  const academicCtx = params.academicProfile
    ? resolveUniversalAcademicContext(params.academicProfile)
    : null;
  const isEngineering = academicCtx ? academicCtx.isEngineering : true;
  const domainLabel =
    academicCtx && !isEngineering
      ? `${academicCtx.categoryName} — ${academicCtx.displayLabel}`
      : branchCtx.displayName;
  const fallbackSkills =
    academicCtx && !isEngineering ? academicCtx.skillCategories : branchCtx.skillCategories;
  const typicalTools =
    academicCtx && !isEngineering ? academicCtx.typicalTools : branchCtx.typicalToolsAndHardware;

  const effectiveSkillLevel = resolveEffectiveSkillLevel(params.academicProfile);
  const targetDifficulty = params.difficulty ?? skillLevelToLabDifficulty(effectiveSkillLevel);
  const difficultyBlock = buildDifficultyGuidanceBlock(targetDifficulty, 'roadmap');

  const skills =
    params.targetSkills.length > 0 ? params.targetSkills.slice(0, 4) : fallbackSkills.slice(0, 3);
  const primaryTopic = skills[0] || domainLabel;

  // Attempt live Olostep retrieval for open courseware references
  const olostepSearch = await runOlostepLearningResourceSearch(primaryTopic, domainLabel);

  const canonicalUrlExamples = isEngineering
    ? 'https://ocw.mit.edu/..., https://nptel.ac.in/..., https://www.khanacademy.org/..., https://www.allaboutcircuits.com/..., https://developer.mozilla.org/..., https://docs.python.org/..., https://www.engineeringtoolbox.com/...'
    : 'https://ocw.mit.edu/..., https://www.khanacademy.org/..., https://www.coursera.org/..., https://www.edx.org/..., https://www.investopedia.com/..., https://www.accountingcoach.com/..., https://corporatefinanceinstitute.com/..., https://www.law.cornell.edu/..., https://www.nngroup.com/..., https://help.figma.com/..., https://scholar.google.com/..., https://nptel.ac.in/...';

  const prompt = [
    `Curate 5–6 high-value, free or officially published learning resources strictly tailored to a student in ${domainLabel}.`,
    `Priority Target Skill Gaps: ${skills.join(', ')}`,
    `Selected Learning Level: ${effectiveSkillLevel} (${targetDifficulty})`,
    difficultyBlock,
    `Career Aspirations: ${academicCtx?.careerGoalsSummary || params.careerGoals || 'Exploring career pathways in this discipline'}`,
    `Typical Discipline Tools & Frameworks: ${typicalTools.join(', ')}`,
    '',
    olostepSearch.status === 'live' && olostepSearch.rawSnippet
      ? `LIVE OLOSTEP RETRIEVAL (${olostepSearch.sourceUrl}):\n${olostepSearch.rawSnippet.slice(0, 4000)}\n\nUse genuine courses found in the Olostep snippet where relevant (mark groundedInOlostep: true for those, false for other well-known canonical sources).`
      : 'No live Olostep snippet was available for this query; set groundedInOlostep: false for every item.',
    '',
    'Strict Quality & Safety Rules:',
    `- Provide ONLY real, stable, well-known root or canonical HTTPS URLs relevant to ${domainLabel} (e.g., ${canonicalUrlExamples}).`,
    targetDifficulty === 'Foundational'
      ? '- Keep ALL recommended resources beginner-friendly and introductory (step-by-step tutorials, introductory open courses, foundational guides). Avoid graduate research papers or advanced VLSI/FPGA/buck-converter specifications.'
      : !isEngineering
        ? `- Do NOT recommend engineering/programming resources unless the student explicitly listed programming or technical skills.`
        : '- Cover a balanced mix of Official Docs, Free Course, Technical Tutorial, Research Paper, and Engineering Reference.',
    `- Set \`difficulty\` to "${targetDifficulty}" for the core recommended items.`,
    '- Explain specifically why each resource closes one of the student’s target skill gaps.',
  ].join('\n');

  const { response } = await generateContentWithFallback({
    ai,
    contents: prompt,
    config: {
      systemInstruction:
        'You are SkillPilot Universal Learning Resource Curator. Recommend accurate, canonical, accessible courses, official guides, handbooks, tutorials, and references strictly matched to the student’s academic discipline and learning level without inventing dead URLs or false citations.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          resources: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                provider: { type: Type.STRING },
                resourceType: {
                  type: Type.STRING,
                  enum: [
                    'Official Docs',
                    'Free Course',
                    'Technical Tutorial',
                    'Research Paper',
                    'Engineering Reference',
                  ],
                },
                url: { type: Type.STRING },
                targetSkill: { type: Type.STRING },
                difficulty: {
                  type: Type.STRING,
                  enum: ['Foundational', 'Intermediate', 'Advanced'],
                },
                whyRecommended: { type: Type.STRING },
                groundedInOlostep: { type: Type.BOOLEAN },
              },
              required: [
                'title',
                'provider',
                'resourceType',
                'url',
                'targetSkill',
                'difficulty',
                'whyRecommended',
              ],
            },
          },
        },
        required: ['summary', 'resources'],
      },
    },
  });

  const parsed = ResourceDiscoveryResponseSchema.parse(safeParseJsonResponse(response.text));

  const resources: LearningResourceItem[] = parsed.resources.slice(0, 6).map((item, idx) => {
    const safeUrl = sanitizeSafeHttpsUrl(item.url);
    const key = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}::${safeUrl.slice(0, 80)}`;
    return LearningResourceItemSchema.parse({
      id: `res-${Date.now()}-${idx}`,
      resourceKey: key,
      title: item.title.trim(),
      provider: item.provider.trim(),
      resourceType: item.resourceType,
      url: safeUrl,
      targetSkill: item.targetSkill.trim(),
      engineeringBranch: domainLabel,
      difficulty: targetDifficulty === 'Foundational' ? 'Foundational' : item.difficulty,
      whyRecommended: item.whyRecommended.trim(),
      sourceMode:
        olostepSearch.status === 'live' && item.groundedInOlostep
          ? 'olostep_live'
          : 'curated_gemini',
    });
  });

  return {
    summary: parsed.summary,
    olostepStatus: olostepSearch.status,
    olostepMessage: olostepSearch.message,
    retrievedAt,
    resources,
  };
}
