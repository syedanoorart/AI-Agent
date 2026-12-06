import { Type } from '@google/genai';
import {
  createGeminiClient,
  generateContentWithFallback,
  safeParseJsonResponse,
} from '../lib/geminiClient.ts';
import {
  buildDifficultyGuidanceBlock,
  detectForbiddenFoundationCoreLabTerms,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import {
  type CoreEngineeringLabEvaluation,
  CoreEngineeringLabEvaluationSchema,
  type CoreEngineeringLabExercise,
  CoreEngineeringLabExerciseSchema,
  type EngineeringBranchId,
  type SkillLevel,
} from '../lib/schemas.ts';
import { resolveBranchContext } from '../lib/engineeringBranches.ts';

/**
 * Mechanical, Civil, Chemical, Biotechnology & Aerospace Practical Engineering Lab Agent
 *
 * Generates quantitative practical design, structural analysis, material selection,
 * CAD/free-body, thermo/fluid, bioprocess, and propulsion lab exercises, and evaluates
 * student calculations, design specs, and optional PNG/JPEG/WebP CAD/FBD diagrams.
 *
 * Strictly honest: Never claims to have run ANSYS, SolidWorks, ETABS, Aspen, or Fluent
 * when evaluating analytically via Gemini.
 */

export interface CoreMaterialOrStandardItem {
  id: string;
  name: string;
  domain:
    | 'Electronics & VLSI'
    | 'Software & Systems'
    | 'Mechanical'
    | 'Civil'
    | 'Aerospace'
    | 'Chemical & Biotech'
    | 'Standards'
    | 'General';
  spec: string;
}

export const CORE_ENGINEERING_MATERIALS_STANDARDS: CoreMaterialOrStandardItem[] = [
  // Electronics, ECE, Embedded & VLSI Standards
  {
    id: 'ece-ipc-2221',
    name: 'IPC-2221 PCB Design Standard',
    domain: 'Electronics & VLSI',
    spec: 'Trace width vs current capacity, clearance, thermal relief & stackup rules',
  },
  {
    id: 'ece-ieee-1364',
    name: 'IEEE 1364 / SystemVerilog RTL Standard',
    domain: 'Electronics & VLSI',
    spec: 'Synthesizable Verilog/SystemVerilog FSMs, non-blocking assignments & STA',
  },
  {
    id: 'ece-jedec-cmos',
    name: 'JEDEC CMOS Logic Timing Spec',
    domain: 'Electronics & VLSI',
    spec: 'Setup/hold margins, propagation delay, noise margins (Vih/Vil/Voh/Vol)',
  },
  {
    id: 'ece-iec-60617',
    name: 'IEC 60617 Circuit Symbols & Schematics',
    domain: 'Electronics & VLSI',
    spec: 'Standardized analog/digital schematic conventions & signal flow',
  },
  {
    id: 'ece-misra-c',
    name: 'MISRA-C Embedded Coding Guidelines',
    domain: 'Electronics & VLSI',
    spec: 'Deterministic memory, volatile registers, ISR safety for MCUs',
  },
  {
    id: 'ece-ipc-a610',
    name: 'IPC-A-610 Electronics Assembly Standard',
    domain: 'Electronics & VLSI',
    spec: 'Solder joint acceptability, decoupling placement & ESD compliance',
  },
  {
    id: 'ece-itu-rf',
    name: 'ITU-R / IEEE 802 RF Link Guidelines',
    domain: 'Electronics & VLSI',
    spec: 'Friis link budget, SNR/EbN0 margins & channel bandwidth allocation',
  },
  // Software & Systems Standards
  {
    id: 'sw-rfc-9110',
    name: 'RFC 9110 HTTP & REST Semantics',
    domain: 'Software & Systems',
    spec: 'Idempotency, status codes, caching headers & API contract design',
  },
  {
    id: 'sw-owasp-asvs',
    name: 'OWASP ASVS Security Verification',
    domain: 'Software & Systems',
    spec: 'Auth session security, input validation, least-privilege access control',
  },
  {
    id: 'sw-sql-2016',
    name: 'SQL:2016 ACID & Isolation Standards',
    domain: 'Software & Systems',
    spec: 'Schema normalization, B-tree indexing & transaction isolation levels',
  },
  {
    id: 'sw-nist-ai',
    name: 'NIST AI Risk & Evaluation Framework',
    domain: 'Software & Systems',
    spec: 'Model calibration, data leakage audits, drift & latency budgeting',
  },
  // Mechanical, Civil, Aerospace, Chemical & Biotech Standards
  {
    id: 'mat-steel-a36',
    name: 'Structural Steel (ASTM A36)',
    domain: 'Mechanical',
    spec: 'Sy = 250 MPa, E = 200 GPa, rho = 7850 kg/m³',
  },
  {
    id: 'mat-al-6061',
    name: 'Aluminum Alloy 6061-T6',
    domain: 'Aerospace',
    spec: 'Sy = 276 MPa, E = 68.9 GPa, rho = 2700 kg/m³',
  },
  {
    id: 'mat-ti-6al4v',
    name: 'Titanium Ti-6Al-4V (Grade 5)',
    domain: 'Aerospace',
    spec: 'Sy = 880 MPa, E = 113.8 GPa, rho = 4430 kg/m³',
  },
  {
    id: 'mat-cfrp',
    name: 'Carbon Fiber Composite (CFRP UD)',
    domain: 'Aerospace',
    spec: 'E1 = 135 GPa, Xt = 1500 MPa, rho = 1600 kg/m³',
  },
  {
    id: 'mat-ss-316l',
    name: 'Stainless Steel AISI 316L',
    domain: 'Chemical & Biotech',
    spec: 'Sy = 205 MPa, corrosion/sanitary GMP bioreactor grade',
  },
  {
    id: 'mat-rc-m30',
    name: 'Reinforced Concrete M30 / Fe500',
    domain: 'Civil',
    spec: 'fck = 30 MPa, fy = 500 MPa (IS 456 / ACI 318)',
  },
  {
    id: 'mat-concrete-4000',
    name: 'Normal Weight Concrete (f\'c = 28 MPa)',
    domain: 'Civil',
    spec: 'Ec ≈ 24.8 GPa, Unit weight = 24 kN/m³',
  },
  {
    id: 'mat-soil-clay',
    name: 'Stiff Clay Subgrade (c = 45 kPa, phi = 18°)',
    domain: 'Civil',
    spec: 'Gamma = 19 kN/m³, bearing capacity & settlement basis',
  },
  {
    id: 'std-asme-bpvc',
    name: 'ASME BPVC Sec VIII / GD&T Y14.5',
    domain: 'Mechanical',
    spec: 'Pressure vessel safety factors & geometric tolerances',
  },
  {
    id: 'std-aci-is456',
    name: 'ACI 318 / IS 456 / Eurocode 2',
    domain: 'Civil',
    spec: 'Limit-state flexural, shear & deflection checks',
  },
  {
    id: 'std-gmp-ich',
    name: 'GMP / ICH Q8 & ASME BPE',
    domain: 'Chemical & Biotech',
    spec: 'Bioprocess scale-up, sterility & validation tolerances',
  },
  {
    id: 'std-nasa-far',
    name: 'FAR Part 23/25 & NASA-STD-5001',
    domain: 'Aerospace',
    spec: 'Ultimate load factor 1.5x, structural margin of safety',
  },
  {
    id: 'std-iso-general',
    name: 'ISO / Domain Documentation Standard',
    domain: 'General',
    spec: 'Structured assumptions, traceability & verifiable quantitative proof',
  },
];

export async function generateCoreEngineeringLabAgent(params: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  discipline?: string;
  specialisation?: string;
  academicCategory?: string;
  targetCareerRole?: string;
  topicFocus?: string;
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
  currentSkillLevel?: SkillLevel;
  weakSkills?: string[];
}): Promise<CoreEngineeringLabExercise> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Gemini API is not configured on the server (GEMINI_API_KEY missing).');
  }
  const branchCtx = resolveBranchContext(params.engineeringBranch, params.customBranchName);
  const effectiveLevel = resolveEffectiveSkillLevel(null, params.currentSkillLevel);
  const difficulty = params.difficulty ?? skillLevelToLabDifficulty(effectiveLevel);
  const difficultyBlock = buildDifficultyGuidanceBlock(difficulty, 'core-lab');

  const disciplineLabel =
    [params.discipline || branchCtx.displayName, params.specialisation]
      .filter(Boolean)
      .join(' — ') || branchCtx.displayName;

  const prompt = [
    `Generate ONE realistic practical lab / design & calculation challenge specifically tailored to this student's discipline and target career.`,
    `Student Discipline: ${disciplineLabel}`,
    `Academic Category: ${params.academicCategory || 'Engineering'}`,
    `Target Career Role: ${params.targetCareerRole || 'Not yet specified — align with student discipline'}`,
    `Difficulty: ${difficulty}`,
    difficultyBlock,
    `Requested Topic Focus: ${params.topicFocus || branchCtx.skillCategories.slice(0, 4).join(', ')}`,
    `Student Weak Areas to Probe: ${(params.weakSkills ?? []).join(', ') || 'Quantitative analysis, practical verification & domain standards'}`,
    '',
    'Strict Relevance & Difficulty Requirements:',
    '- Stay 100% faithful to the Requested Topic Focus and Student Discipline (never switch to an unrelated branch unless explicitly requested).',
    '- Calibrate problem complexity strictly to the selected Difficulty (Foundational = clear single-stage fundamentals with step-by-step guidance; Intermediate = multi-parameter engineering trade-offs; Advanced = production constraints, corner cases, margins, and standards compliance).',
    '- Give exact numeric input parameters with units in `problemParametersAndGivenData`.',
    '- List 3–4 relevant equations, formulas, or industry standards in `standardsOrEquationsHint`.',
    '- Specify clearly what calculations, architecture/circuit choices, and verification checks the student must submit in `expectedDeliverables`.',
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
      problemParametersAndGivenData: { type: Type.STRING },
      standardsOrEquationsHint: { type: Type.ARRAY, items: { type: Type.STRING } },
      expectedDeliverables: { type: Type.STRING },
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
      'problemParametersAndGivenData',
      'standardsOrEquationsHint',
      'expectedDeliverables',
      'skillsTested',
      'evaluationChecklist',
    ],
  };

  const baseSystemInstruction =
    'You are SkillPilot Practical Lab Mentor across Electronics, Software/Systems, Mechanical, Civil, Chemical, Biotech, Aerospace, and applied academic disciplines. Always match the lab strictly to the student discipline, requested topic, target career, and difficulty level.';

  const runCoreLabGen = async (extraInstruction?: string): Promise<CoreEngineeringLabExercise> => {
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
    return CoreEngineeringLabExerciseSchema.parse({
      ...parsed,
      id: (typeof parsed.id === 'string' && parsed.id) || `corelab-${Date.now()}`,
      engineeringBranch: branchCtx.displayName,
      difficulty,
    });
  };

  let exercise = await runCoreLabGen();

  if (difficulty === 'Foundational') {
    const combinedText = [
      exercise.title,
      exercise.category,
      exercise.scenario,
      exercise.problemParametersAndGivenData,
      ...exercise.standardsOrEquationsHint,
      ...exercise.skillsTested,
    ].join(' ');
    const forbidden = detectForbiddenFoundationCoreLabTerms(combinedText);
    if (forbidden.length > 0) {
      exercise = await runCoreLabGen(
        `STRICT FOUNDATION CORRECTION REQUIRED: Your previous lab included forbidden advanced terms (${forbidden.join(', ')}). Replace it completely with an introductory single-stage fundamentals lab using basic formulas, simple numeric inputs, and beginner-friendly step-by-step instructions.`
      );
    }
  }

  return exercise;
}

export async function evaluateCoreEngineeringLabAgent(params: {
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  exerciseTitle: string;
  labCategory: string;
  selectedMaterialsOrStandards: string[];
  designSolution: string;
  calculationsOrMeasurements?: string;
  diagramImageBase64?: string;
  diagramMimeType?: string;
  skillsTested?: string[];
}): Promise<CoreEngineeringLabEvaluation> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Gemini API is not configured on the server (GEMINI_API_KEY missing).');
  }
  const branchCtx = resolveBranchContext(params.engineeringBranch, params.customBranchName);

  const textPrompt = [
    `Evaluate this engineering student's practical core engineering design & calculation submission (${branchCtx.displayName}).`,
    `Lab / Challenge Title: ${params.exerciseTitle}`,
    `Category: ${params.labCategory}`,
    `Target Skills: ${(params.skillsTested ?? [params.labCategory]).join(', ')}`,
    `Selected Materials / Standards: ${params.selectedMaterialsOrStandards.join(', ') || 'None explicitly selected'}`,
    '',
    'Student Design Proposal, Equations & Justification:',
    params.designSolution,
    '',
    params.calculationsOrMeasurements?.trim()
      ? `Student Calculations / FEA / Simulation Outputs:\n${params.calculationsOrMeasurements}`
      : 'Student Calculations / Simulation Outputs: None separately provided (analytical review only).',
    '',
    'Strict Engineering Reviewer Rules:',
    '- NEVER claim SkillPilot ran an external FEA/CFD/CAD/process solver (ANSYS, SolidWorks, ETABS, Fluent, Aspen). State clearly in `simulationEngineDisclaimer` that this is an analytical engineering review powered by Gemini.',
    '- Verify dimensional consistency, unit conversions (mm vs m, kN vs N, MPa vs Pa), static equilibrium, factor of safety (FoS >= target), material yield/buckling/deflection limits, mass/energy balance conservation, or kinetic/aerodynamic physics.',
    '- Flag every concrete arithmetic, unit, safety-factor, or assumption error inside `detectedErrors` with clear `rootCause` and `recommendedFix`. Do NOT give empty praise when calculations or safety factors are wrong or missing.',
    '- Score across 4 criteria: Engineering Physics & Calculations, Material & Code Compliance, Safety Factor & Failure-Mode Rigor, Design Clarity & Reproducibility.',
    '- Set `passedVerificationBar: true` ONLY if overallScore >= 72 and no critical safety or dimensional errors remain.',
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
        'You are SkillPilot Core Engineering Lab Evaluator (Mechanical, Civil, Chemical, Biotechnology, Aerospace, Electronics, Software). Inspect calculations, material selections, CAD/free-body diagrams, and safety factors with rigorous engineering honesty.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallScore: { type: Type.NUMBER },
          passedVerificationBar: { type: Type.BOOLEAN },
          simulationEngineDisclaimer: { type: Type.STRING },
          engineeringAnalysis: { type: Type.STRING },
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
          'engineeringAnalysis',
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
  return CoreEngineeringLabEvaluationSchema.parse(parsed);
}
