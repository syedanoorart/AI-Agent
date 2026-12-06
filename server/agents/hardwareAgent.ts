import { Type } from '@google/genai';
import {
  createGeminiClient,
  generateContentWithFallback,
  safeParseJsonResponse,
} from '../lib/geminiClient.ts';
import {
  buildDifficultyGuidanceBlock,
  detectForbiddenFoundationHardwareTerms,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import {
  type CircuitEvaluationOutput,
  CircuitEvaluationOutputSchema,
  type EngineeringBranchId,
  type HardwareCircuitExercise,
  HardwareCircuitExerciseSchema,
  type SkillLevel,
} from '../lib/schemas.ts';
import { resolveBranchContext } from '../lib/engineeringBranches.ts';
import { getSimulationAdaptersStatus } from '../services/simulationAdapter.ts';

/**
 * Hardware & Circuit Simulation Engineering Agent (ECE / EEE / Instrumentation / Mechatronics)
 *
 * Generates practical circuit design, analysis, and troubleshooting exercises and
 * evaluates submitted component selections, SPICE/netlist designs, simulation outputs,
 * and optional circuit diagram images via server-side Gemini.
 *
 * Strictly honest: Never claims to have run an external SPICE/MCU simulator when
 * no simulation engine adapter is connected.
 */

export async function generateHardwareCircuitExerciseAgent(params: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  discipline?: string;
  specialisation?: string;
  targetCareerRole?: string;
  topicFocus?: string;
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
  currentSkillLevel?: SkillLevel;
  weakSkills?: string[];
}): Promise<HardwareCircuitExercise> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Gemini API is not configured on the server (GEMINI_API_KEY missing).');
  }
  const branchCtx = resolveBranchContext(params.engineeringBranch, params.customBranchName);
  const effectiveLevel = resolveEffectiveSkillLevel(null, params.currentSkillLevel);
  const difficulty = params.difficulty ?? skillLevelToLabDifficulty(effectiveLevel);
  const difficultyGuidance = buildDifficultyGuidanceBlock(difficulty, 'hardware');

  const studentDisciplineLine = [
    params.discipline || branchCtx.displayName,
    params.specialisation ? `Specialisation: ${params.specialisation}` : '',
    params.targetCareerRole ? `Target Career: ${params.targetCareerRole}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const prompt = [
    `Generate ONE realistic practical hardware / circuit troubleshooting or design exercise tailored to this student.`,
    `Student Academic Profile: ${studentDisciplineLine}`,
    `Difficulty: ${difficulty}`,
    difficultyGuidance,
    `Requested Topic Focus: ${params.topicFocus || (difficulty === 'Foundational' ? 'Ohm’s Law, LED Current-Limiting Resistor, Series-Parallel Resistors, Voltage Divider' : branchCtx.skillCategories.slice(0, 4).join(', '))}`,
    `Student Weak Areas to Probe: ${(params.weakSkills ?? []).join(', ') || 'Circuit fundamentals & practical debugging'}`,
    '',
    'Requirements:',
    '- Match the exercise strictly to the requested difficulty level and the student discipline / target career.',
    difficulty === 'Foundational'
      ? '- Include a simple, step-by-step faulty beginner circuit description (e.g., 5V/9V battery, LED, resistor, switch, potentiometer, or voltage divider) with 1–2 clear introductory errors.'
      : '- Include a realistic faulty circuit description, SPICE netlist snippet, wiring pinout, or digital logic block with 1–3 concrete engineering errors appropriate to the chosen difficulty.',
    '- List ONLY the relevant components required (`requiredComponentsHint`) matching the difficulty level.',
    '- State measurable expected circuit behavior (`expectedMeasurementsOrBehavior`, e.g., LED current in mA, divider output voltage, RC cutoff frequency, op-amp gain, or timing margin).',
    '- Provide 3–4 concrete `evaluationChecklist` criteria.',
  ].join('\n');

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      id: { type: Type.STRING },
      engineeringBranch: { type: Type.STRING },
      category: { type: Type.STRING },
      difficulty: { type: Type.STRING },
      title: { type: Type.STRING },
      scenario: { type: Type.STRING },
      faultyCircuitOrNetlist: { type: Type.STRING },
      requiredComponentsHint: { type: Type.ARRAY, items: { type: Type.STRING } },
      expectedMeasurementsOrBehavior: { type: Type.STRING },
      skillsTested: { type: Type.ARRAY, items: { type: Type.STRING } },
      evaluationChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: [
      'id',
      'engineeringBranch',
      'category',
      'difficulty',
      'title',
      'scenario',
      'faultyCircuitOrNetlist',
      'requiredComponentsHint',
      'expectedMeasurementsOrBehavior',
      'skillsTested',
      'evaluationChecklist',
    ],
  };

  const baseSystemInstruction =
    'You are SkillPilot Hardware & Circuit Engineering Mentor. Design physically accurate, strictly difficulty-calibrated circuit exercises grounded in the student profile.';

  const runExerciseGen = async (extraInstruction?: string): Promise<HardwareCircuitExercise> => {
    const response = await generateContentWithFallback(ai, {
      contents: prompt,
      config: {
        systemInstruction: extraInstruction
          ? `${baseSystemInstruction}\n\n${extraInstruction}`
          : baseSystemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
      },
    });

    const parsed = safeParseJsonResponse(response.text ?? '') as Record<string, unknown>;
    return HardwareCircuitExerciseSchema.parse({
      ...parsed,
      id: (typeof parsed.id === 'string' && parsed.id) || `hw-${Date.now()}`,
      engineeringBranch: branchCtx.displayName,
      difficulty,
    });
  };

  let exercise = await runExerciseGen();

  // Strict server-side Foundation safety guard with 1-pass automatic regeneration
  if (difficulty === 'Foundational') {
    const combinedText = [
      exercise.title,
      exercise.category,
      exercise.scenario,
      exercise.faultyCircuitOrNetlist,
      ...exercise.requiredComponentsHint,
      ...exercise.skillsTested,
    ].join(' ');
    const forbidden = detectForbiddenFoundationHardwareTerms(combinedText);
    if (forbidden.length > 0) {
      exercise = await runExerciseGen(
        `STRICT FOUNDATION CORRECTION REQUIRED: Your previous circuit included forbidden advanced terms (${forbidden.join(', ')}). Replace it completely with a simple beginner breadboard circuit using ONLY 5V/9V DC supply, resistors, LEDs, switches, potentiometers, or basic capacitors (e.g., LED current-limiting resistor or simple resistive voltage divider).`
      );
    }
  }

  return exercise;
}

export async function evaluateCircuitDesignAgent(params: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  exerciseTitle: string;
  circuitCategory: string;
  selectedComponents: string[];
  netlistOrDesign: string;
  simulationResultsText?: string;
  diagramImageBase64?: string;
  diagramMimeType?: string;
  skillsTested?: string[];
}): Promise<CircuitEvaluationOutput> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Gemini API is not configured on the server (GEMINI_API_KEY missing).');
  }
  const branchCtx = resolveBranchContext(params.engineeringBranch, params.customBranchName);
  const simStatus = getSimulationAdaptersStatus();

  const textPrompt = [
    `Evaluate this engineering student's practical circuit / hardware design submission (${branchCtx.displayName}).`,
    `Exercise / Circuit Title: ${params.exerciseTitle}`,
    `Category: ${params.circuitCategory}`,
    `Target Skills: ${(params.skillsTested ?? [params.circuitCategory]).join(', ')}`,
    `Selected Components / BOM: ${params.selectedComponents.join(', ') || 'None explicitly selected'}`,
    `External Simulation Engine Status: ${simStatus.mode}`,
    '',
    'Student Circuit Design / Netlist / Wiring / Troubleshooting Solution:',
    params.netlistOrDesign,
    '',
    params.simulationResultsText?.trim()
      ? `Student-Provided Simulation or Bench Measurements:\n${params.simulationResultsText}`
      : 'Student-Provided Simulation or Bench Measurements: None provided (analytical review only).',
    '',
    'Strict Engineering Mentor Evaluation Rules:',
    '- NEVER claim that SkillPilot ran a live SPICE/Wokwi/Verilator simulation if no external simulation engine is connected. State that clearly in `simulationEngineDisclaimer`.',
    '- Check electrical physics & practical safety: voltage limits (e.g., 3.3V ESP32 GPIO vs 5V), current limiting, decoupling capacitors, flyback/freewheeling diodes, op-amp feedback polarity, RC/RLC calculations, PWM/ADC scaling, or Verilog timing.',
    '- Identify specific flaws in `detectedErrors` with clear `rootCause` and `recommendedFix`. Do NOT give empty praise if calculations or wiring are missing or incorrect.',
    '- Score fairly across 4 rubric criteria: Component Selection & Ratings, Electrical / Circuit Correctness, Fault Diagnosis & Debugging, Verification / Measurement Rigor.',
    '- Set `passedVerificationBar: true` ONLY if overallScore >= 72 and no critical safety/electrical errors remain unresolved.',
  ].join('\n');

  const parts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (params.diagramImageBase64 && params.diagramMimeType) {
    parts.push({
      inlineData: {
        mimeType: params.diagramMimeType,
        data: params.diagramImageBase64,
      },
    });
  }
  parts.push({ text: textPrompt });

  const response = await generateContentWithFallback(ai, {
    contents: { parts },
    config: {
      systemInstruction:
        'You are SkillPilot Practical Electronics & Hardware Evaluator. Inspect circuit designs, netlists, schematic images, and measurements with rigorous engineering honesty. Never pretend to run an external simulator that is not connected.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: { type: Type.NUMBER },
          passedVerificationBar: { type: Type.BOOLEAN },
          simulationEngineDisclaimer: { type: Type.STRING },
          circuitBehaviorAnalysis: { type: Type.STRING },
          detectedErrors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                issue: { type: Type.STRING },
                rootCause: { type: Type.STRING },
                recommendedFix: { type: Type.STRING },
              },
              required: ['issue', 'rootCause', 'recommendedFix'],
            },
          },
          rubricScores: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                criterion: { type: Type.STRING },
                score: { type: Type.NUMBER },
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
                score: { type: Type.NUMBER },
                evidence: { type: Type.STRING },
              },
              required: ['skill', 'score', 'evidence'],
            },
          },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          improvementAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
          evaluatorFeedback: { type: Type.STRING },
          nextRecommendedLab: { type: Type.STRING },
        },
        required: [
          'overallScore',
          'passedVerificationBar',
          'simulationEngineDisclaimer',
          'circuitBehaviorAnalysis',
          'detectedErrors',
          'rubricScores',
          'verifiedSkillsEarned',
          'strengths',
          'improvementAreas',
          'evaluatorFeedback',
          'nextRecommendedLab',
        ],
      },
    },
  });

  const parsed = safeParseJsonResponse(response.text ?? '');
  return CircuitEvaluationOutputSchema.parse(parsed);
}
