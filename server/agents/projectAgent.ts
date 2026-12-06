import { Type } from '@google/genai';
import { createGeminiClient, generateValidatedJson } from '../lib/geminiClient.ts';
import { type EngineeringBranchId, resolveBranchContext } from '../lib/engineeringBranches.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';
import {
  buildDifficultyGuidanceBlock,
  detectForbiddenFoundationHardwareTerms,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import {
  type ProjectRecommendationOutput,
  ProjectRecommendationOutputSchema,
  type ProjectSubmissionEvaluation,
  ProjectSubmissionEvaluationSchema,
  type SkillLevel,
  type StudentProfileRecord,
} from '../lib/schemas.ts';

/**
 * Agent 6: Universal Multi-Disciplinary Practical Project Recommendation & Evaluation Engine
 *
 * 1) Prescribes ONE discipline-relevant practical project or applied portfolio activity targeting
 *    the student's real verified weaknesses across ANY of the 13 supported academic categories.
 * 2) Evaluates submitted project work against measurable rubric criteria and promotes proven
 *    skills to Verified status in the student's persistent profile.
 */
export async function runProjectRecommendationAgent(params: {
  roleTitle: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  currentSkillLevel?: SkillLevel;
  technicalInterests?: string[];
  careerGoals?: string;
  academicProfile?: Partial<StudentProfileRecord> | null;
  completedProjectTitles?: string[];
  topGaps: Array<{
    skill: string;
    category: string;
    gapScore: number;
    claimedScore: number;
    demonstratedScore: number;
    marketDemandScore: number;
  }>;
  provenSkills: string[];
}): Promise<ProjectRecommendationOutput> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to generate personalized project recommendations.'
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
  const domainLabel =
    academicCtx && !isEngineering
      ? `${academicCtx.categoryName} — ${academicCtx.displayLabel}`
      : branch.displayName;
  const domainSkills =
    academicCtx && !isEngineering ? academicCtx.skillCategories : branch.skillCategories;
  const domainTools =
    academicCtx && !isEngineering ? academicCtx.typicalTools : branch.typicalToolsAndHardware;

  const effectiveSkillLevel = resolveEffectiveSkillLevel(
    params.academicProfile,
    params.currentSkillLevel
  );
  const targetDifficulty = skillLevelToLabDifficulty(effectiveSkillLevel);
  const difficultyBlock = buildDifficultyGuidanceBlock(targetDifficulty, 'project');

  const branchGuidance = !isEngineering
    ? `CRITICAL UNIVERSAL-DISCIPLINE RULE: This student is in ${academicCtx?.categoryName} (${academicCtx?.displayLabel}), NOT engineering. Design a realistic real-world project authentic to their discipline and matched to ${targetDifficulty} level. Do NOT prescribe software/hardware engineering projects unless explicitly requested.`
    : targetDifficulty === 'Foundational'
      ? branch.id === 'ece' || branch.id === 'eee'
        ? 'For Foundation ECE/EEE students, design a guided, beginner-friendly DC circuit, breadboard LED/resistor/sensor build, voltage divider, or introductory digital logic gate project with simple step-by-step instructions and basic components only (DC battery/5V supply, resistors, potentiometer, LEDs, switches, buzzer, LDR/LM35, breadboard, multimeter). NEVER recommend VLSI, FPGA, Verilog, 4-layer PCB impedance, switching buck/boost converters, ESP32/STM32 RTOS, or senior university capstones.'
        : branch.id === 'mech'
          ? 'For Foundation Mechanical Engineering students, design a guided introductory mechanics, simple mechanism, basic CAD sketching, or basic heat/fluid fundamentals project with step-by-step instructions. NEVER recommend multi-DOF FEA, fatigue fracture mechanics, or advanced CFD.'
          : branch.id === 'civil'
            ? 'For Foundation Civil Engineering students, design an introductory statics, simple beam/truss load study, basic surveying measurement, or beginner concrete/material property lab project. NEVER recommend seismic limit-state or pre-stressed concrete design.'
            : `For Foundation ${branch.displayName} students, design an approachable, guided introductory project with step-by-step instructions that teaches core fundamentals without advanced production complexity.`
      : branch.id === 'ece'
        ? targetDifficulty === 'Intermediate'
          ? 'For Intermediate Electronics & Communication (ECE) students, design a practical circuit, sensor-interfacing, op-amp/555 timer, or Arduino microcontroller project with clear schematics and verification steps.'
          : 'For Advanced Electronics & Communication (ECE) students, design a complex hands-on embedded systems, VLSI/FPGA, high-speed PCB, signal processing, or communication systems project with real hardware components and simulation software.'
        : branch.id === 'eee'
          ? targetDifficulty === 'Intermediate'
            ? 'For Intermediate EEE students, design a practical linear power supply, motor control basics, sensor instrumentation, or single-phase circuit simulation project.'
            : 'For Advanced EEE students, design a complex power electronics, switching converter, control systems, electrical machines, or renewable energy simulation/hardware project.'
          : branch.id === 'mech'
            ? 'Design a practical Mechanical Engineering CAD, mechanics, thermodynamics, robotics, or manufacturing project calibrated strictly to the student learning level.'
            : branch.id === 'civil'
              ? 'Design a practical Civil Engineering structural analysis, BIM/CAD, surveying, or construction engineering project calibrated strictly to the student learning level.'
              : 'Design a practical engineering project strictly calibrated to the student’s discipline and learning level.';

  const systemInstruction = [
    'You are Agent 6 (Universal Multi-Disciplinary Practical Project Architect) inside SkillPilot AI.',
    `Design ONE practical project or applied work sample tailored strictly to the student's academic discipline (${domainLabel}) and selected learning level (${effectiveSkillLevel} / ${targetDifficulty}).`,
    difficultyBlock,
    branchGuidance,
    'NEVER repeat any project in `completedProjectTitles`.',
    `Set the \`engineeringBranch\` output field to "${domainLabel}".`,
    `Set \`difficulty\` strictly to "${targetDifficulty}".`,
    'Include an explicit `problemStatement`, `componentsToolsSoftware` (exact discipline tools, datasets, frameworks, templates, or level-appropriate hardware parts), `expectedOutcome`, 4 step-by-step `milestones`, and 4 measurable `evaluationCriteria` whose weights sum to 100%.',
    'Connect `whyRecommended` explicitly to the student’s actual gap evidence, learning level, and career aspirations.',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      academicCategory: academicCtx?.categoryName ?? 'Engineering & Technology',
      discipline: domainLabel,
      degree: academicCtx?.degree ?? 'Undergraduate',
      domainSkillCategories: domainSkills,
      typicalTools:
        targetDifficulty === 'Foundational' && isEngineering && (branch.id === 'ece' || branch.id === 'eee')
          ? ['Breadboard', '5V DC Supply / 9V Battery', 'Resistors & Potentiometer', 'LEDs & Push-Buttons', 'LDR / LM35 Sensor', 'Digital Multimeter']
          : domainTools,
      engineeringExamples:
        isEngineering && targetDifficulty !== 'Foundational' ? branch.projectDomainExamples : undefined,
      targetFocus: params.roleTitle,
      currentSkillLevel: effectiveSkillLevel,
      targetDifficulty,
      learningInterests:
        academicCtx?.learningInterests.length
          ? academicCtx.learningInterests
          : params.technicalInterests ?? [],
      careerGoals: academicCtx?.careerGoalsSummary || params.careerGoals || '',
      completedProjectTitlesToAvoidRepeating: params.completedProjectTitles ?? [],
      highestPriorityGaps: params.topGaps.slice(0, 4),
      provenStrengthsToLeverage: params.provenSkills,
    },
    null,
    2
  );

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      targetGapSkill: { type: Type.STRING },
      engineeringBranch: { type: Type.STRING },
      title: { type: Type.STRING },
      subtitle: { type: Type.STRING },
      problemStatement: { type: Type.STRING },
      whyRecommended: { type: Type.STRING },
      skillsDeveloped: { type: Type.ARRAY, items: { type: Type.STRING } },
      difficulty: {
        type: Type.STRING,
        enum: ['Foundational', 'Intermediate', 'Upper-Intermediate', 'Advanced'],
      },
      duration: { type: Type.STRING },
      estimatedHours: { type: Type.STRING },
      technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
      componentsToolsSoftware: { type: Type.ARRAY, items: { type: Type.STRING } },
      objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
      deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
      expectedOutcome: { type: Type.STRING },
      milestones: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            weekRange: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ['id', 'title', 'weekRange', 'description'],
        },
      },
      evaluationCriteria: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            criterion: { type: Type.STRING },
            weight: { type: Type.STRING },
            benchmark: { type: Type.STRING },
          },
          required: ['criterion', 'weight', 'benchmark'],
        },
      },
    },
    required: [
      'targetGapSkill',
      'engineeringBranch',
      'title',
      'subtitle',
      'problemStatement',
      'whyRecommended',
      'skillsDeveloped',
      'difficulty',
      'duration',
      'estimatedHours',
      'technologies',
      'componentsToolsSoftware',
      'objectives',
      'deliverables',
      'expectedOutcome',
      'milestones',
      'evaluationCriteria',
    ],
  };

  let project = await generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Prescribe a tailored ${targetDifficulty} practical project for this student:\n${prompt}`,
    responseSchema,
    zodSchema: ProjectRecommendationOutputSchema,
  });

  // Enforce difficulty match and Foundation safety check with 1-pass strict regeneration if violated
  if (targetDifficulty === 'Foundational') {
    const combined = [
      project.title,
      project.subtitle,
      project.problemStatement,
      ...project.technologies,
      ...(project.componentsToolsSoftware ?? []),
    ].join(' ');
    const forbidden = detectForbiddenFoundationHardwareTerms(combined);
    if (forbidden.length > 0) {
      project = await generateValidatedJson({
        ai,
        systemInstruction: `${systemInstruction}\n\nSTRICT CORRECTION REQUIRED: Your previous draft included forbidden advanced terms (${forbidden.join(', ')}) for a Foundation / Beginner student. Replace the project completely with a simple, guided beginner-friendly ${domainLabel} fundamentals project using ONLY basic introductory concepts and beginner components.`,
        contents: `Regenerate a strictly Foundational / Beginner practical project for this student:\n${prompt}`,
        responseSchema,
        zodSchema: ProjectRecommendationOutputSchema,
      });
    }
    project = { ...project, difficulty: 'Foundational' };
  }

  return project;
}

export async function evaluateProjectSubmissionAgent(params: {
  projectTitle: string;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  academicProfile?: Partial<StudentProfileRecord> | null;
  targetSkills: string[];
  evaluationCriteria: Array<{ criterion: string; weight: string; benchmark: string }>;
  completedMilestones: string[];
  submissionSummary: string;
  artifactUrl?: string;
}): Promise<ProjectSubmissionEvaluation> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to evaluate project submissions.'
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

  const systemInstruction = [
    'You are Agent 6 (Universal Practical Project Evaluator) inside SkillPilot AI.',
    `Audit the student's actual submitted practical work for ${domainLabel} strictly against the provided evaluation criteria.`,
    'CRITICAL INTEGRITY RULES:',
    '1. Base every rubric score ONLY on concrete domain evidence present in `submissionSummary` and `completedMilestones`.',
    '2. Set `passedVerificationBar = true` ONLY when `overallScore >= 72` and the student provided genuine discipline-appropriate proof (calculations, financial/case analysis, legal citations, design rationale, measurements, tests, architecture, simulation results, or implementation details).',
    '3. In `verifiedSkillsEarned`, include ONLY skills clearly demonstrated in the student’s submission with honest scores (0-100). If evidence is thin or missing, score conservatively and list exact gaps in `improvementAreas`.',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      discipline: domainLabel,
      academicCategory: academicCtx?.categoryName ?? 'Engineering & Technology',
      projectTitle: params.projectTitle,
      targetSkills: params.targetSkills,
      evaluationCriteria: params.evaluationCriteria,
      completedMilestones: params.completedMilestones,
      artifactUrl: params.artifactUrl ?? 'Not provided',
      submissionSummary: params.submissionSummary,
    },
    null,
    2
  );

  return generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Evaluate this student's practical project submission:\n${prompt}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        overallScore: { type: Type.INTEGER },
        passedVerificationBar: { type: Type.BOOLEAN },
        rubricScores: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              criterion: { type: Type.STRING },
              score: { type: Type.INTEGER },
              notes: { type: Type.STRING },
            },
            required: ['criterion', 'score', 'notes'],
          },
        },
        verifiedSkillsEarned: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              verifiedScore: { type: Type.INTEGER },
              evidence: { type: Type.STRING },
            },
            required: ['skill', 'verifiedScore', 'evidence'],
          },
        },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        improvementAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
        evaluatorFeedback: { type: Type.STRING },
        nextRecommendedStep: { type: Type.STRING },
      },
      required: [
        'overallScore',
        'passedVerificationBar',
        'rubricScores',
        'verifiedSkillsEarned',
        'strengths',
        'improvementAreas',
        'evaluatorFeedback',
        'nextRecommendedStep',
      ],
    },
    zodSchema: ProjectSubmissionEvaluationSchema,
  });
}
