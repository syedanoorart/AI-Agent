import { Type } from '@google/genai';
import { createGeminiClient, generateValidatedJson } from '../lib/geminiClient.ts';
import { type EngineeringBranchId, resolveBranchContext } from '../lib/engineeringBranches.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';
import {
  buildDifficultyGuidanceBlock,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import {
  type AssessmentEvaluationOutput,
  AssessmentEvaluationOutputSchema,
  type GeneratedAssessment,
  GeneratedAssessmentSchema,
  type SkillLevel,
  type StudentProfileRecord,
} from '../lib/schemas.ts';

/**
 * Agent 2: Universal Multi-Disciplinary Adaptive Practical Assessment Engine
 *
 * 1) Generates discipline-specific adaptive assessments grounded in:
 *    - Any of the 13 supported academic categories & disciplines (Engineering, Computer/IT,
 *      Commerce & Finance, Business & Management, Science & Research, Arts & Humanities, Law,
 *      Design & Creative Arts, Architecture, Education, Agriculture, Vocational, Custom)
 *    - Student's current skill level, learning interests & free-text career aspirations
 *    - Previous assessment performance (automatically raising or lowering difficulty)
 *    - Identified knowledge gaps & unverified self-reported skills
 * 2) Evaluates student submissions across 4 core dimensions:
 *    - Conceptual Understanding
 *    - Practical Application
 *    - Problem-Solving
 *    - Technical / Domain Reasoning
 *    while strictly separating demonstrated ability from untested skills.
 */
export async function generateAdaptiveAssessmentAgent(params: {
  roleTitle: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  currentSkillLevel?: SkillLevel;
  technicalInterests?: string[];
  careerGoals?: string;
  academicProfile?: Partial<StudentProfileRecord> | null;
  targetDifficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
  previousAssessmentScore?: number | null;
  claimedSkills: string[];
  previousWeakSkills?: string[];
  previousStrongSkills?: string[];
}): Promise<GeneratedAssessment> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to generate adaptive assessments.'
    );
  }

  const branch = resolveBranchContext(
    params.engineeringBranch,
    params.customBranchName,
    params.customSkillCategories
  );
  const academicCtx = params.academicProfile
    ? resolveUniversalAcademicContext(params.academicProfile)
    : null;
  const isEngineering = academicCtx ? academicCtx.isEngineering : true;
  const domainLabel = academicCtx && !isEngineering
    ? `${academicCtx.categoryName} — ${academicCtx.displayLabel}`
    : branch.displayName;
  const domainSkillCategories =
    academicCtx && !isEngineering ? academicCtx.skillCategories : branch.skillCategories;
  const domainTools =
    academicCtx && !isEngineering ? academicCtx.typicalTools : branch.typicalToolsAndHardware;

  const effectiveSkillLevel = resolveEffectiveSkillLevel(
    params.academicProfile,
    params.currentSkillLevel
  );
  const baseDifficulty = skillLevelToLabDifficulty(effectiveSkillLevel);

  // Gradual adaptive progression: never jump Foundational directly to Advanced in one quiz
  let adaptiveDifficulty: 'Foundational' | 'Intermediate' | 'Advanced' =
    params.targetDifficulty ?? baseDifficulty;
  if (
    !params.targetDifficulty &&
    params.previousAssessmentScore !== null &&
    params.previousAssessmentScore !== undefined
  ) {
    if (baseDifficulty === 'Foundational') {
      adaptiveDifficulty = params.previousAssessmentScore >= 85 ? 'Intermediate' : 'Foundational';
    } else if (baseDifficulty === 'Intermediate') {
      adaptiveDifficulty =
        params.previousAssessmentScore >= 85
          ? 'Advanced'
          : params.previousAssessmentScore < 55
            ? 'Foundational'
            : 'Intermediate';
    } else {
      adaptiveDifficulty = params.previousAssessmentScore < 55 ? 'Intermediate' : 'Advanced';
    }
  }

  const difficultyBlock = buildDifficultyGuidanceBlock(adaptiveDifficulty, 'assessment');
  const isHardwareOrNonCS = isEngineering && branch.id !== 'cse';

  const systemInstruction = [
    'You are Agent 2 (Universal Multi-Disciplinary Practical Assessment Architect) for SkillPilot AI.',
    `Generate 4 realistic, practical assessment questions tailored strictly to the student's academic discipline: ${domainLabel}.`,
    `Target adaptive difficulty level: ${adaptiveDifficulty} (Student Skill Level: ${effectiveSkillLevel}). Adjust depth and complexity strictly to this level.`,
    difficultyBlock,
    !isEngineering
      ? `CRITICAL UNIVERSAL-DISCIPLINE RULE: This student is in ${academicCtx?.categoryName} (${academicCtx?.displayLabel}), NOT engineering. Do NOT generate programming/circuit/hardware engineering questions unless their learningInterests explicitly include programming. Use realistic ${academicCtx?.categoryName} scenarios (e.g., accounting/financial ratio cases, legal clause/IRAC analysis, marketing/strategy cases, UX critiques, academic writing/research analysis, architectural/site specs).`
      : `Tailor technical depth specifically to ${branch.displayName} at ${adaptiveDifficulty} rigor.`,
    'Include exactly:',
    '  1. format "multiple-choice" — Conceptual Understanding & First-Principles Reasoning.',
    !isEngineering
      ? '  2. format "debugging" — Error-Spotting / Case Audit / Critical Review (include a realistic `codeSnippet` containing an excerpt such as a flawed financial statement, contract clause, research methodology, campaign brief, or design spec with a concrete flaw).'
      : '  2. format "debugging" — Fault Diagnosis / Circuit, Design, Simulation, or Code Debugging (include a realistic `codeSnippet` containing either code, simple circuit description/netlist, schematic excerpt, or engineering specification with a concrete fault matching the difficulty level).',
    !isEngineering
      ? '  3. format "coding" — Practical Applied Execution Task (provide a structured response template in `starterCode`, such as a financial model/calculation worksheet, IRAC brief outline, strategy memo, or rubric checklist, and `expectedCodeTokens` for key domain terms/formulas/concepts).'
      : isHardwareOrNonCS
        ? '  3. format "coding" — Practical Engineering Design / Calculation / Scripting Task (provide realistic `starterCode` matching the student difficulty level and `expectedCodeTokens` for key design terms/formulas).'
        : '  3. format "coding" — Practical Coding Implementation Task (with `starterCode` and `expectedCodeTokens`).',
    '  4. format "problem-solving" — Applied Decision-Making & Trade-Off Analysis.',
    'For multiple-choice, debugging, and problem-solving formats, provide 4 options with ids "a", "b", "c", "d" and set `correctOptionId`.',
    `Set the \`engineeringBranch\` output field to "${domainLabel}".`,
    'Explain clearly in `adaptationRationale` how the student’s discipline, previous assessment score, skill level, and weak areas shaped difficulty and topic selection.',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      academicCategory: academicCtx?.categoryName ?? 'Engineering & Technology',
      discipline: domainLabel,
      degree: academicCtx?.degree ?? 'Undergraduate',
      domainSkillCategories,
      typicalTools: domainTools,
      assessmentFocusExamples: isEngineering ? branch.assessmentFocusExamples : undefined,
      targetRoleOrFocus: params.roleTitle,
      currentSkillLevel: effectiveSkillLevel,
      adaptiveDifficultyTarget: adaptiveDifficulty,
      previousAssessmentScore: params.previousAssessmentScore ?? 'No previous attempt recorded',
      learningInterests:
        academicCtx?.learningInterests.length
          ? academicCtx.learningInterests
          : params.technicalInterests ?? [],
      careerGoals: academicCtx?.careerGoalsSummary || params.careerGoals || '',
      claimedOrSelfReportedSkills: params.claimedSkills.length
        ? params.claimedSkills
        : domainSkillCategories.slice(0, 4),
      previousWeakOrGapSkills: params.previousWeakSkills ?? [],
      previousStrongSkills: params.previousStrongSkills ?? [],
    },
    null,
    2
  );

  return generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Design a 4-question adaptive practical assessment for this student:\n${prompt}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        roleTitle: { type: Type.STRING },
        engineeringBranch: { type: Type.STRING },
        targetDifficulty: {
          type: Type.STRING,
          enum: ['Foundational', 'Intermediate', 'Advanced'],
        },
        adaptationRationale: { type: Type.STRING },
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              skillTested: { type: Type.STRING },
              format: {
                type: Type.STRING,
                enum: ['multiple-choice', 'coding', 'debugging', 'problem-solving'],
              },
              difficulty: {
                type: Type.STRING,
                enum: ['Foundational', 'Intermediate', 'Advanced'],
              },
              title: { type: Type.STRING },
              prompt: { type: Type.STRING },
              codeSnippet: { type: Type.STRING },
              starterCode: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                  required: ['id', 'label', 'detail'],
                },
              },
              correctOptionId: { type: Type.STRING },
              expectedCodeTokens: { type: Type.ARRAY, items: { type: Type.STRING } },
              rubricExplanation: { type: Type.STRING },
              points: { type: Type.INTEGER },
            },
            required: [
              'id',
              'skillTested',
              'format',
              'difficulty',
              'title',
              'prompt',
              'rubricExplanation',
              'points',
            ],
          },
        },
      },
      required: ['roleTitle', 'engineeringBranch', 'targetDifficulty', 'adaptationRationale', 'questions'],
    },
    zodSchema: GeneratedAssessmentSchema,
  });
}

export async function evaluateAssessmentAgent(params: {
  roleTitle: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  academicProfile?: Partial<StudentProfileRecord> | null;
  claimedSkills: string[];
  previousAssessmentScore?: number | null;
  submissions: Array<{
    questionId: string;
    skillTested: string;
    format: string;
    title: string;
    prompt: string;
    points: number;
    expectedAnswerOrTokens: string;
    studentResponse: string;
  }>;
}): Promise<AssessmentEvaluationOutput> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to run AI assessment evaluation.'
    );
  }

  const branch = resolveBranchContext(params.engineeringBranch, params.customBranchName);
  const academicCtx = params.academicProfile
    ? resolveUniversalAcademicContext(params.academicProfile)
    : null;
  const domainLabel =
    academicCtx && !academicCtx.isEngineering
      ? `${academicCtx.categoryName} — ${academicCtx.displayLabel}`
      : branch.displayName;

  const effectiveSkillLevel = resolveEffectiveSkillLevel(params.academicProfile);
  const baseDifficulty = skillLevelToLabDifficulty(effectiveSkillLevel);

  const systemInstruction = [
    'You are Agent 2 (Universal Multi-Disciplinary Practical Assessment Evaluator) for SkillPilot AI.',
    `Evaluate the student's actual submitted answers for ${domainLabel} rigorously and transparently.`,
    'Evaluate across four explicit competency dimensions (0-100 each) in `dimensionScores`:',
    '  - conceptualUnderstanding',
    '  - practicalApplication',
    '  - problemSolving',
    '  - technicalReasoning (domain-specific analytical rigor)',
    `Current student learning level: ${effectiveSkillLevel} (${baseDifficulty}). Identify concrete \`strengths\` and \`weaknesses\` evidenced by the answers, and recommend \`recommendedNextDifficulty\` gradually (never jump Foundational straight to Advanced in a single attempt).`,
    'CRITICAL SAFETY RULES:',
    '1. NEVER invent demonstrated scores for skills that were not actually tested in `submissions`.',
    '2. Explicitly list claimed skills that were NOT tested in `untestedOrNeedsFurtherTesting` (absence of evidence is not lack of ability).',
    '3. Keep feedback constructive, domain-accurate, and tied to concrete evidence in each submission.',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      discipline: domainLabel,
      academicCategory: academicCtx?.categoryName ?? 'Engineering & Technology',
      roleTitle: params.roleTitle,
      currentSkillLevel: effectiveSkillLevel,
      previousAssessmentScore: params.previousAssessmentScore ?? null,
      claimedSkills: params.claimedSkills,
      submissions: params.submissions,
    },
    null,
    2
  );

  const result = await generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Evaluate these practical assessment submissions:\n${prompt}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        totalScore: { type: Type.INTEGER },
        maxScore: { type: Type.INTEGER },
        percentage: { type: Type.INTEGER },
        dimensionScores: {
          type: Type.OBJECT,
          properties: {
            conceptualUnderstanding: { type: Type.INTEGER },
            practicalApplication: { type: Type.INTEGER },
            problemSolving: { type: Type.INTEGER },
            technicalReasoning: { type: Type.INTEGER },
          },
          required: [
            'conceptualUnderstanding',
            'practicalApplication',
            'problemSolving',
            'technicalReasoning',
          ],
        },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
        recommendedNextDifficulty: {
          type: Type.STRING,
          enum: ['Foundational', 'Intermediate', 'Advanced'],
        },
        demonstratedSkills: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              score: { type: Type.INTEGER },
              evidenceSummary: { type: Type.STRING },
            },
            required: ['skill', 'score', 'evidenceSummary'],
          },
        },
        untestedOrNeedsFurtherTesting: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['skill', 'reason'],
          },
        },
        questionFeedback: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              questionId: { type: Type.STRING },
              isCorrect: { type: Type.BOOLEAN },
              scoreAwarded: { type: Type.INTEGER },
              feedback: { type: Type.STRING },
            },
            required: ['questionId', 'isCorrect', 'scoreAwarded', 'feedback'],
          },
        },
        nextAdaptationSuggestion: { type: Type.STRING },
      },
      required: [
        'totalScore',
        'maxScore',
        'percentage',
        'dimensionScores',
        'strengths',
        'weaknesses',
        'recommendedNextDifficulty',
        'demonstratedSkills',
        'untestedOrNeedsFurtherTesting',
        'questionFeedback',
        'nextAdaptationSuggestion',
      ],
    },
    zodSchema: AssessmentEvaluationOutputSchema,
  });

  // Enforce max +1 tier progression: a Foundational student never jumps directly to Advanced
  let clampedNextDifficulty = result.recommendedNextDifficulty;
  if (baseDifficulty === 'Foundational' && clampedNextDifficulty === 'Advanced') {
    clampedNextDifficulty = result.percentage >= 85 ? 'Intermediate' : 'Foundational';
  }
  if (result.percentage < 58 && clampedNextDifficulty === 'Advanced') {
    clampedNextDifficulty = 'Intermediate';
  }

  return {
    ...result,
    recommendedNextDifficulty: clampedNextDifficulty,
  };
}
