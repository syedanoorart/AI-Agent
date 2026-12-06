import { Type } from '@google/genai';
import { createGeminiClient, generateValidatedJson } from '../lib/geminiClient.ts';
import { type SkillGapReasoningOutput, SkillGapReasoningOutputSchema } from '../lib/schemas.ts';

/**
 * Agent 5: Skill Gap Reasoning Engine
 *
 * Compares:
 *   A. Claimed Skills (Resume)
 *   B. Demonstrated Skills (Practical Assessments)
 *   C. Market-Demanded Skills (Job-Market Research)
 *
 * Classifies skills into 4 explicit categories:
 *   - proven-in-demand
 *   - claimed-not-proven
 *   - in-demand-not-tested
 *   - demonstrated-less-relevant
 *
 * Enforces epistemic rigor: never confuses absence of evidence with lack of ability.
 */
export async function runSkillGapReasoningAgent(params: {
  roleTitle: string;
  claimedSkills: Array<{ name: string; claimedConfidence: number; sourceSection?: string }>;
  demonstratedBySkill: Record<string, number>;
  marketSkills: Array<{ skill: string; demandFrequency: number; type?: string }>;
  marketEvidenceLabel: string;
}): Promise<SkillGapReasoningOutput> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to run Skill Gap Reasoning.'
    );
  }

  const systemInstruction = [
    'You are Agent 5 (Skill Gap Reasoning Engine), the central analytical intelligence of SkillPilot AI.',
    'Compare Dataset A (Claimed Resume Skills), Dataset B (Demonstrated Practical Assessment Scores), and Dataset C (Market-Demanded Skills).',
    'Classify every relevant skill into one of EXACTLY FOUR categories:',
    '- "proven-in-demand": demonstratedScore >= 72 AND marketDemandScore >= 65',
    '- "claimed-not-proven": claimedScore > 0 AND (demonstratedScore === 0 OR demonstratedScore < 72)',
    '- "in-demand-not-tested": claimedScore === 0 AND demonstratedScore === 0 AND marketDemandScore >= 65',
    '- "demonstrated-less-relevant": demonstratedScore >= 72 AND marketDemandScore < 65',
    'CRITICAL EPISTEMIC RULES:',
    '1. NEVER confuse absence of evidence (untested = 0) with proven lack of ability. State clearly when a skill is "Not yet tested".',
    '2. NEVER invent assessment scores or market numbers not grounded in the input datasets.',
    '3. Include transparent assumptions and uncertainty notes in `assumptionsAndUncertainty` (especially noting whether market data came from live Olostep extraction or demonstration benchmarks).',
    '4. Sort items descending by `gapScore` so highest-priority actionable gaps appear first.',
  ].join('\n');

  const inputPayload = JSON.stringify(
    {
      targetRole: params.roleTitle,
      marketEvidenceSource: params.marketEvidenceLabel,
      datasetA_claimedSkills: params.claimedSkills,
      datasetB_demonstratedSkills: params.demonstratedBySkill,
      datasetC_marketDemandedSkills: params.marketSkills,
    },
    null,
    2
  );

  return generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Perform three-way skill gap reasoning over these datasets:\n${inputPayload}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        methodologyNote: { type: Type.STRING },
        assumptionsAndUncertainty: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              claimedScore: { type: Type.INTEGER },
              demonstratedScore: { type: Type.INTEGER },
              marketDemandScore: { type: Type.INTEGER },
              gapScore: { type: Type.INTEGER },
              category: {
                type: Type.STRING,
                enum: [
                  'proven-in-demand',
                  'claimed-not-proven',
                  'in-demand-not-tested',
                  'demonstrated-less-relevant',
                ],
              },
              priority: {
                type: Type.STRING,
                enum: ['Critical', 'High', 'Moderate', 'Aligned'],
              },
              evidenceSource: { type: Type.STRING },
              currentProficiencyEvidence: { type: Type.STRING },
              marketRelevanceNote: { type: Type.STRING },
              actionNote: { type: Type.STRING },
            },
            required: [
              'skill',
              'claimedScore',
              'demonstratedScore',
              'marketDemandScore',
              'gapScore',
              'category',
              'priority',
              'evidenceSource',
              'currentProficiencyEvidence',
              'marketRelevanceNote',
              'actionNote',
            ],
          },
        },
      },
      required: ['methodologyNote', 'assumptionsAndUncertainty', 'items'],
    },
    zodSchema: SkillGapReasoningOutputSchema,
  });
}
