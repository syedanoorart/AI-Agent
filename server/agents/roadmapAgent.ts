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
  type AdaptiveRoadmapOutput,
  AdaptiveRoadmapOutputSchema,
  type SkillLevel,
  type StudentProfileRecord,
} from '../lib/schemas.ts';

/**
 * Agent 7: Universal Multi-Disciplinary Adaptive 30/60/90-Day Learning Roadmap
 *
 * Generates or adapts a milestone-driven roadmap across Days 1–30, Days 31–60,
 * and Days 61–90 grounded in the student's academic discipline, learning level,
 * verified skill gaps, completed tasks, project milestones, and longitudinal progress.
 */
export async function runAdaptiveRoadmapAgent(params: {
  roleTitle: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  currentSkillLevel?: SkillLevel;
  academicProfile?: Partial<StudentProfileRecord> | null;
  careerGoals?: string;
  weeklyStudyHours: number;
  topGaps: Array<{ skill: string; category: string; gapScore: number }>;
  recommendedProjectTitle: string;
  completedTaskTitles: string[];
  completedProjectTitles?: string[];
  recentProgressSummary?: string;
  adaptationReason?: string;
}): Promise<AdaptiveRoadmapOutput> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to generate or adapt the 90-day roadmap.'
    );
  }

  const branch = resolveBranchContext(params.engineeringBranch, params.customBranchName);
  const academicCtx = params.academicProfile
    ? resolveUniversalAcademicContext(params.academicProfile)
    : null;
  const isEngineering = academicCtx ? academicCtx.isEngineering : true;
  const domainLabel =
    academicCtx && !isEngineering
      ? `${academicCtx.categoryName} — ${academicCtx.displayLabel}`
      : branch.displayName;
  const domainTools =
    academicCtx && !isEngineering ? academicCtx.typicalTools : branch.typicalToolsAndHardware;

  const effectiveSkillLevel = resolveEffectiveSkillLevel(
    params.academicProfile,
    params.currentSkillLevel
  );
  const targetDifficulty = skillLevelToLabDifficulty(effectiveSkillLevel);
  const difficultyBlock = buildDifficultyGuidanceBlock(targetDifficulty, 'roadmap');

  const systemInstruction = [
    'You are Agent 7 (Universal Multi-Disciplinary Adaptive Learning Roadmap Planner) inside SkillPilot AI.',
    `Generate a personalized 3-phase learning roadmap strictly tailored to ${domainLabel} at the student's learning level (${effectiveSkillLevel} / ${targetDifficulty}) with EXACTLY 3 phases:`,
    '  1. id: "phase-1", dayRange: "Days 1–30" (Build Foundational Mastery & Close Immediate Gaps)',
    isEngineering
      ? '  2. id: "phase-2", dayRange: "Days 31–60" (Develop Practical Lab / Simulation / Engineering Skills)'
      : `  2. id: "phase-2", dayRange: "Days 31–60" (Develop Practical ${academicCtx?.categoryName ?? 'Domain'} Case & Tool Execution Skills)`,
    '  3. id: "phase-3", dayRange: "Days 61–90" (Complete, Verify & Present Portfolio Project)',
    difficultyBlock,
    targetDifficulty === 'Foundational'
      ? 'PROGRESSION RULE FOR FOUNDATION STUDENTS: Phase 1 MUST teach core fundamentals with simple guided exercises. Phase 2 introduces basic practical labs. Phase 3 builds ONE beginner-friendly guided capstone. NEVER jump straight into advanced VLSI, FPGA, PCB impedance, buck converters, or senior university architectures.'
      : 'Ensure smooth, structured progression across all 3 phases aligned to the student’s current level and verified progress.',
    'Each phase must have 4 concrete, measurable tasks scoped realistically to the student’s `weeklyStudyHours` and relevant tools/methods for their actual discipline (do NOT insert engineering/coding tasks for non-engineering disciplines unless explicitly requested).',
    'Never repeat already-completed tasks or completed projects as blockers—build forward from actual progress and return 2–4 concise, evidence-grounded bullet points in `whyChangesWereMade`.',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      academicCategory: academicCtx?.categoryName ?? 'Engineering & Technology',
      discipline: domainLabel,
      degree: academicCtx?.degree ?? 'Undergraduate',
      currentSkillLevel: effectiveSkillLevel,
      targetDifficulty,
      typicalTools: domainTools,
      careerGoals: academicCtx?.careerGoalsSummary || params.careerGoals || '',
      weeklyStudyHours: params.weeklyStudyHours,
      topGaps: params.topGaps,
      recommendedProjectTitle: params.recommendedProjectTitle,
      completedTaskTitles: params.completedTaskTitles,
      completedProjectTitles: params.completedProjectTitles,
      recentProgressSummary: params.recentProgressSummary,
      adaptationReason: params.adaptationReason,
    },
    null,
    2
  );

  const roadmap = await generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Generate or adapt the student's 30/60/90-day personalised learning roadmap:\n${prompt}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        adaptationSummary: { type: Type.STRING },
        whyChangesWereMade: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        phases: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              dayRange: { type: Type.STRING },
              title: { type: Type.STRING },
              focusSummary: { type: Type.STRING },
              milestoneTitle: { type: Type.STRING },
              milestoneOutcome: { type: Type.STRING },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    type: {
                      type: Type.STRING,
                      enum: ['Concept', 'Lab', 'Project Build', 'Verification'],
                    },
                    estimatedHours: { type: Type.STRING },
                    skillFocus: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'type', 'estimatedHours', 'skillFocus'],
                },
              },
            },
            required: [
              'id',
              'dayRange',
              'title',
              'focusSummary',
              'milestoneTitle',
              'milestoneOutcome',
              'tasks',
            ],
          },
        },
      },
      required: ['adaptationSummary', 'whyChangesWereMade', 'phases'],
    },
    zodSchema: AdaptiveRoadmapOutputSchema,
  });

  return {
    ...roadmap,
    weeklyHoursTarget: params.weeklyStudyHours,
  };
}
