import { z } from 'zod';
import {
  createGeminiClient,
  generateContentWithFallback,
  safeParseJsonResponse,
} from '../lib/geminiClient.ts';
import {
  LAB_TYPE_LABELS,
  LabAssessmentQuestionSchema,
  LabInteractiveConfigSchema,
  LabRubricCriterionSchema,
  type DegreeRecord,
  type LabAssessmentRecord,
  type LabDifficulty,
  type LabRecord,
  type LabStepRecord,
  type LabType,
  type SpecializationRecord,
  type SubjectRecord,
} from '../lib/labsSchemas.ts';
import { buildDifficultyGuidanceBlock, skillLevelToLabDifficulty } from '../lib/learningLevel.ts';

const GeneratedLabPayloadSchema = z.object({
  title: z.string().min(5).max(160),
  description: z.string().min(20).max(700),
  estimatedDuration: z.string().min(3).max(40).default('45 mins'),
  learningObjectives: z.array(z.string().min(4).max(240)).min(2).max(5),
  toolsRequired: z.array(z.string().min(2).max(100)).min(1).max(6),
  instructions: z.array(z.string().min(5).max(400)).min(3).max(6),
  practicalTask: z.string().min(20).max(1200),
  expectedOutcome: z.string().min(15).max(700),
  hints: z.array(z.string().min(5).max(300)).min(2).max(4),
  interactiveConfig: LabInteractiveConfigSchema,
  steps: z
    .array(
      z.object({
        stepNumber: z.number().int().min(1),
        title: z.string().min(3).max(140),
        instructions: z.string().min(8).max(800),
        expectedOutcome: z.string().min(4).max(400),
        hint: z.string().max(300).default(''),
      })
    )
    .min(3)
    .max(6),
  questions: z.array(LabAssessmentQuestionSchema).min(2).max(5),
  evaluationRubric: z.array(LabRubricCriterionSchema).min(2).max(4),
});

export type GeneratedLabPayload = z.infer<typeof GeneratedLabPayloadSchema>;

function pickDefaultInteractiveMode(labType: LabType): 'simulation' | 'code' | 'ledger' | 'worksheet' {
  if (labType === 'coding_lab') return 'code';
  if (labType === 'financial_accounting') return 'ledger';
  if (
    labType === 'interactive_simulation' ||
    labType === 'virtual_experiment' ||
    labType === 'scientific_experiment' ||
    labType === 'agricultural_practical'
  ) {
    return 'simulation';
  }
  return 'worksheet';
}

function normalizeInteractiveConfig(raw: unknown, labType: LabType): GeneratedLabPayload['interactiveConfig'] {
  const parsed = LabInteractiveConfigSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const fallbackMode = pickDefaultInteractiveMode(labType);
  if (fallbackMode === 'code') {
    return {
      mode: 'code',
      codeLanguage: 'TypeScript',
      starterCode: '// Write your practical implementation below\n',
      expectedTestChecks: ['Handles primary use case', 'Validates edge cases cleanly'],
    };
  }
  if (fallbackMode === 'ledger') {
    return {
      mode: 'ledger',
      ledgerTemplateRows: [
        { account: 'Cash', category: 'Asset', debit: 25000, credit: 0 },
        { account: 'Capital', category: 'Equity', debit: 0, credit: 25000 },
      ],
    };
  }
  return {
    mode: 'worksheet',
    worksheetPrompts: [
      { key: 'analysis', label: 'Core Problem Analysis', placeholder: 'Break down the key scenario facts and constraints...' },
      { key: 'solution', label: 'Structured Practical Solution', placeholder: 'Present your step-by-step methodology and deliverable...' },
      { key: 'verification', label: 'Verification & Trade-Offs', placeholder: 'Explain how you verified accuracy and addressed risks...' },
    ],
  };
}

/**
 * Generates a structured, practical, interactive laboratory activity using Gemini AI.
 * Strictly validates output with Zod before returning; never fabricates accreditation or official certifications.
 */
export async function generateStructuredLabWithGemini(params: {
  degree: DegreeRecord;
  specialization: SpecializationRecord;
  subject: SubjectRecord;
  difficulty: LabDifficulty;
  labType: LabType;
  topicFocus?: string;
  targetCareerRole?: string;
}): Promise<{ data: GeneratedLabPayload; modelUsed: string }> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'AI generation requires GEMINI_API_KEY (or fallback provider key) configured on the server.'
    );
  }

  const levelGuidance = buildDifficultyGuidanceBlock(
    skillLevelToLabDifficulty(params.difficulty),
    'core-lab'
  );
  const preferredMode = pickDefaultInteractiveMode(params.labType);
  const labTypeLabel = LAB_TYPE_LABELS[params.labType];

  const systemInstruction = [
    'You are SkillPilot AI Curriculum & Laboratory Architect.',
    'Generate a rigorous, practical, interactive student laboratory activity (NOT a passive reading article).',
    levelGuidance,
    'Strict Rules:',
    '1. NEVER fabricate university accreditation, official government certification claims, or fake institution affiliations.',
    '2. Tailor every objective, step, workspace template, and assessment strictly to the exact degree, specialization, subject, and difficulty.',
    '3. Include at least 2 deterministic multiple-choice questions (`type: "mcq"`) with exact `correctOptionIndex` (0-based integer) AND at least 1 subjective `short_answer` or `problem_solving` question.',
    '4. Return ONLY valid JSON matching the exact schema requested—no markdown fences or commentary.',
  ].join('\n');

  const prompt = [
    `Create a complete practical laboratory for:`,
    `- Degree: ${params.degree.name} (${params.degree.category})`,
    `- Specialization: ${params.specialization.name}`,
    `- Subject: ${params.subject.name} (${params.subject.semester})`,
    `- Difficulty: ${params.difficulty}`,
    `- Lab Format: ${labTypeLabel} (${params.labType})`,
    params.targetCareerRole ? `- Target Career Context: ${params.targetCareerRole}` : '',
    params.topicFocus ? `- Requested Topic Focus: ${params.topicFocus}` : '',
    '',
    `Preferred interactiveConfig.mode: "${preferredMode}"`,
    'Return a single JSON object with keys:',
    '{',
    '  "title": string,',
    '  "description": string (2-3 crisp sentences),',
    '  "estimatedDuration": "35 mins" | "45 mins" | "60 mins",',
    '  "learningObjectives": string[] (3 items),',
    '  "toolsRequired": string[] (2-4 practical tools),',
    '  "instructions": string[] (4 clear steps),',
    '  "practicalTask": string (concrete hands-on deliverable prompt),',
    '  "expectedOutcome": string,',
    '  "hints": string[] (2-3 progressive hints that guide without revealing the complete answer),',
    '  "interactiveConfig": {',
    '    "mode": "worksheet" | "code" | "ledger" | "simulation",',
    '    // if mode==="worksheet": "worksheetPrompts": [{ "key", "label", "placeholder" }] (3-4 structured fields)',
    '    // if mode==="code": "codeLanguage", "starterCode", "expectedTestChecks": string[]',
    '    // if mode==="ledger": "ledgerTemplateRows": [{ "account", "category": "Asset"|"Liability"|"Equity"|"Revenue"|"Expense", "debit": number, "credit": number }]',
    '    // if mode==="simulation": "simulationFormulaHint", "parameters": [{ "key", "label", "unit", "min", "max", "step", "defaultValue" }], "outputMetrics": [{ "key", "label", "unit", "formula": "weighted_sum" }]',
    '  },',
    '  "steps": [{ "stepNumber": 1, "title": string, "instructions": string, "expectedOutcome": string, "hint": string }] (4 steps),',
    '  "questions": [',
    '    { "id": "q1", "type": "mcq", "prompt": string, "options": [string, string, string, string], "correctOptionIndex": 0-3, "explanation": string, "marks": 25 },',
    '    { "id": "q2", "type": "mcq", "prompt": string, "options": [string, string, string, string], "correctOptionIndex": 0-3, "explanation": string, "marks": 25 },',
    '    { "id": "q3", "type": "short_answer", "prompt": string, "expectedKeyPoints": string[], "explanation": string, "marks": 50 }',
    '  ],',
    '  "evaluationRubric": [{ "criterion": string, "weight": number, "description": string }] (weights sum to 100)',
    '}',
  ]
    .filter(Boolean)
    .join('\n');

  const { response, modelUsed } = await generateContentWithFallback({
    ai,
    contents: prompt,
    timeoutMs: 42_000,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      maxOutputTokens: 2800,
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('AI returned an empty response while generating the lab. Please retry.');
  }

  const rawObj = safeParseJsonResponse<Record<string, unknown>>(rawText);

  const toCleanStringList = (val: unknown, fallback: string[], minLen: number, maxLen: number, maxItemLen: number): string[] => {
    const arr = Array.isArray(val)
      ? val
          .map((item) => String(item ?? '').trim().slice(0, maxItemLen))
          .filter((s) => s.length >= 2)
      : [];
    const merged = arr.length >= minLen ? arr : [...arr, ...fallback].slice(0, Math.max(minLen, arr.length));
    return merged.slice(0, maxLen);
  };

  // Normalize interactiveConfig, steps, questions, and rubric safely before strict Zod validation
  const rawSteps = Array.isArray(rawObj.steps) ? rawObj.steps : [];
  const normalizedSteps = (rawSteps.length >= 3
    ? rawSteps
    : [
        ...rawSteps,
        {
          title: 'Setup & Scenario Review',
          instructions: `Review the core requirements and parameters for ${params.subject.name}.`,
          expectedOutcome: 'Clear problem scope documented.',
          hint: 'List key inputs and constraints before starting.',
        },
        {
          title: 'Core Practical Execution',
          instructions: 'Apply domain methodology inside the interactive workspace and record observations.',
          expectedOutcome: 'Completed draft deliverable in workspace.',
          hint: 'Double-check calculations or rubric requirements.',
        },
        {
          title: 'Verification & Final Submission',
          instructions: 'Verify your results against the expected outcome and submit your graded assessment.',
          expectedOutcome: 'Validated practical output ready for grading.',
          hint: 'Check edge cases and explain your reasoning clearly.',
        },
      ]
  )
    .slice(0, 6)
    .map((s: unknown, i: number) => {
      const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
      return {
        stepNumber: i + 1,
        title: String(obj.title || `Step ${i + 1}`).trim().slice(0, 140),
        instructions: String(obj.instructions || 'Complete this laboratory step carefully.').trim().slice(0, 800),
        expectedOutcome: String(obj.expectedOutcome || 'Verified step output.').trim().slice(0, 400),
        hint: String(obj.hint || '').trim().slice(0, 300),
      };
    });

  const normalizedQuestions = Array.isArray(rawObj.questions)
    ? rawObj.questions.slice(0, 5).map((q: unknown, i: number) => {
        const obj = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>;
        const qType =
          obj.type === 'mcq' ||
          obj.type === 'short_answer' ||
          obj.type === 'problem_solving' ||
          obj.type === 'coding' ||
          obj.type === 'scenario'
            ? obj.type
            : 'short_answer';
        const options =
          qType === 'mcq' && Array.isArray(obj.options)
            ? obj.options.slice(0, 6).map((o) => String(o).trim().slice(0, 400))
            : undefined;
        const correctOptionIndex =
          qType === 'mcq' && options && options.length >= 2
            ? Math.min(Math.max(0, Number(obj.correctOptionIndex ?? 0) || 0), options.length - 1)
            : undefined;
        return {
          id: String(obj.id || `q${i + 1}`).slice(0, 60),
          type: qType === 'mcq' && (!options || options.length < 2) ? 'short_answer' : qType,
          prompt: String(obj.prompt || 'Explain your practical approach for this laboratory.').trim().slice(0, 1200),
          options: options && options.length >= 2 ? options : undefined,
          correctOptionIndex,
          expectedKeyPoints: Array.isArray(obj.expectedKeyPoints)
            ? obj.expectedKeyPoints.slice(0, 6).map((k) => String(k).trim().slice(0, 300))
            : undefined,
          explanation: String(obj.explanation || '').trim().slice(0, 1000),
          marks: Math.min(100, Math.max(5, Math.round(Number(obj.marks) || 25))),
        };
      })
    : [];

  const normalizedRubric = Array.isArray(rawObj.evaluationRubric) && rawObj.evaluationRubric.length >= 2
    ? rawObj.evaluationRubric.slice(0, 4).map((r: unknown, idx: number) => {
        const obj = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
        return {
          criterion: String(obj.criterion || `Criterion ${idx + 1}`).trim().slice(0, 140),
          weight: Math.min(100, Math.max(5, Math.round(Number(obj.weight) || 30))),
          description: String(obj.description || 'Demonstrates accurate practical mastery.').trim().slice(0, 400),
        };
      })
    : [
        { criterion: 'Conceptual & Methodological Accuracy', weight: 40, description: 'Correctly applies domain principles.' },
        { criterion: 'Practical Deliverable Completeness', weight: 40, description: 'Produces a concrete, verifiable artifact.' },
        { criterion: 'Verification & Critical Reasoning', weight: 20, description: 'Validates outcomes and addresses edge cases.' },
      ];

  const candidate = {
    title: String(rawObj.title || `${params.subject.name} Practical Lab`).trim().slice(0, 160),
    description: String(
      rawObj.description ||
        `Hands-on practical laboratory in ${params.subject.name} tailored for ${params.degree.name} (${params.specialization.name}) students.`
    )
      .trim()
      .slice(0, 700),
    estimatedDuration: String(rawObj.estimatedDuration || '45 mins').trim().slice(0, 40),
    learningObjectives: toCleanStringList(
      rawObj.learningObjectives,
      [
        `Apply core ${params.subject.name} methods to a realistic practical scenario.`,
        `Verify and justify outcomes using ${params.specialization.name} standards.`,
      ],
      2,
      5,
      240
    ),
    toolsRequired: toCleanStringList(
      rawObj.toolsRequired,
      ['SkillPilot Interactive Lab Workbench', 'Reference Notes'],
      1,
      6,
      100
    ),
    instructions: toCleanStringList(
      rawObj.instructions,
      normalizedSteps.map((s) => s.instructions),
      3,
      6,
      400
    ),
    practicalTask: String(
      rawObj.practicalTask ||
        `Complete the structured ${params.subject.name} deliverable inside the interactive workspace and explain your verified findings.`
    )
      .trim()
      .slice(0, 1200),
    expectedOutcome: String(
      rawObj.expectedOutcome ||
        `A complete, verified ${params.subject.name} practical artifact backed by clear domain reasoning.`
    )
      .trim()
      .slice(0, 700),
    hints: toCleanStringList(
      rawObj.hints,
      [
        'Break the task down step-by-step and verify each intermediate output.',
        'Check your deliverable against every criterion in the evaluation rubric before submitting.',
      ],
      2,
      4,
      300
    ),
    interactiveConfig: normalizeInteractiveConfig(rawObj.interactiveConfig, params.labType),
    steps: normalizedSteps,
    questions: normalizedQuestions,
    evaluationRubric: normalizedRubric,
  };

  const validated = GeneratedLabPayloadSchema.safeParse(candidate);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    throw new Error(
      `Generated lab failed schema validation (${firstIssue?.path.join('.')}: ${firstIssue?.message}). Please retry.`
    );
  }

  return { data: validated.data, modelUsed };
}

/**
 * Contextual Gemini AI Lab Assistant:
 * Explains concepts, provides progressive Socratic hints without spoiling full answers,
 * diagnoses student mistakes, and generates extra practice exercises tailored to the active lab.
 */
export async function askLabAssistantWithGemini(params: {
  lab: LabRecord;
  degreeName: string;
  specializationName: string;
  subjectName: string;
  steps: LabStepRecord[];
  activeStepNumber?: number;
  studentMessage: string;
  chatHistory?: Array<{ role: 'student' | 'assistant'; content: string }>;
  workspaceDraft?: string;
  studentLearningLevel: string;
  targetCareerRole?: string;
}): Promise<{ reply: string; modelUsed: string }> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Gemini AI Lab Assistant is unavailable because GEMINI_API_KEY is not configured.');
  }

  const activeStep = params.steps.find((s) => s.stepNumber === params.activeStepNumber);
  const systemInstruction = [
    'You are the SkillPilot AI Lab Assistant — a sharp, Socratic, supportive laboratory mentor.',
    'Context:',
    `- Lab: ${params.lab.title} (${LAB_TYPE_LABELS[params.lab.labType]})`,
    `- Degree & Specialization: ${params.degreeName} · ${params.specializationName}`,
    `- Subject: ${params.subjectName} | Difficulty: ${params.lab.difficulty}`,
    `- Student Learning Level: ${params.studentLearningLevel}`,
    params.targetCareerRole ? `- Target Career Role: ${params.targetCareerRole}` : '',
    `- Practical Task: ${params.lab.practicalTask}`,
    activeStep
      ? `- Current Step (#${activeStep.stepNumber}): ${activeStep.title} — ${activeStep.instructions}`
      : '',
    '',
    'Coaching Rules:',
    '1. NEVER immediately dump the complete final graded submission answer when a student asks for help. Instead, give progressive hints, explain the underlying principle, point out errors in their draft, and guide them to complete the next step themselves.',
    '2. If the student asks for an extra practice exercise, create a compact, level-appropriate mini-problem tailored to this exact degree and subject.',
    '3. Keep explanations crisp, structured, and easy to scan (under 240 words unless a deep walkthrough is explicitly requested).',
    '4. Never invent university certifications or claim external physical hardware ran when running a virtual simulation.',
  ]
    .filter(Boolean)
    .join('\n');

  const historyBlock = (params.chatHistory ?? [])
    .slice(-8)
    .map((m) => `${m.role === 'assistant' ? 'Lab Assistant' : 'Student'}: ${m.content.slice(0, 1200)}`)
    .join('\n\n');

  const prompt = [
    params.workspaceDraft?.trim()
      ? `STUDENT CURRENT WORKSPACE DRAFT:\n${params.workspaceDraft.slice(0, 2000)}\n`
      : '',
    historyBlock ? `RECENT CONVERSATION:\n${historyBlock}\n` : '',
    `STUDENT QUESTION:\n${params.studentMessage.slice(0, 1800)}`,
  ]
    .filter(Boolean)
    .join('\n');

  const { response, modelUsed } = await generateContentWithFallback({
    ai,
    contents: prompt,
    config: { systemInstruction },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('Lab Assistant returned an empty response. Please try again.');
  }

  return { reply, modelUsed };
}

const SubjectiveEvalResponseSchema = z.object({
  practicalScorePercent: z.number().min(0).max(100),
  shortAnswerScores: z
    .array(
      z.object({
        questionId: z.string(),
        marksAwarded: z.number().min(0).max(100),
        isCorrect: z.boolean(),
        feedback: z.string().max(500),
      })
    )
    .default([]),
  rubricBreakdown: z
    .array(
      z.object({
        criterion: z.string(),
        score: z.number().min(0).max(100),
        maxWeight: z.number().min(1).max(100),
        notes: z.string().max(400),
      })
    )
    .default([]),
  overallFeedback: z.string().min(10).max(1200),
  areasForImprovement: z.array(z.string().max(260)).max(5).default([]),
});

/**
 * Hybrid Deterministic + Gemini Practical Assessment Evaluator:
 * - Objective MCQs are graded 100% deterministically against `correctOptionIndex`.
 * - Short-answer + practical task submissions are evaluated by Gemini against the lab's rubric.
 */
export async function evaluateLabSubmissionAndAssessment(params: {
  lab: LabRecord;
  assessment: LabAssessmentRecord;
  degreeName: string;
  specializationName: string;
  mcqAnswers: Record<string, number>;
  shortAnswers: Record<string, string>;
  practicalResponse: string;
  workspaceSnapshot?: Record<string, unknown>;
}): Promise<{
  objectiveScore: number;
  subjectiveScore: number;
  totalScore: number;
  totalMarks: number;
  passed: boolean;
  feedback: string;
  rubricBreakdown: Array<{ criterion: string; score: number; maxWeight: number; notes: string }>;
  questionBreakdown: Array<{
    questionId: string;
    prompt: string;
    type: string;
    isCorrect: boolean;
    marksAwarded: number;
    maxMarks: number;
    selectedAnswer?: string;
    correctAnswer?: string;
    explanation: string;
  }>;
  areasForImprovement: string[];
  modelUsed: string;
}> {
  const mcqQuestions = params.assessment.questions.filter((q) => q.type === 'mcq');
  const subjectiveQuestions = params.assessment.questions.filter((q) => q.type !== 'mcq');

  // 1. Deterministic Objective MCQ Scoring
  let mcqMarksMax = 0;
  let mcqMarksEarned = 0;
  const questionBreakdown: Array<{
    questionId: string;
    prompt: string;
    type: string;
    isCorrect: boolean;
    marksAwarded: number;
    maxMarks: number;
    selectedAnswer?: string;
    correctAnswer?: string;
    explanation: string;
  }> = [];

  for (const q of mcqQuestions) {
    mcqMarksMax += q.marks;
    const selectedIdx = params.mcqAnswers[q.id];
    const correctIdx = q.correctOptionIndex ?? 0;
    const isCorrect = typeof selectedIdx === 'number' && selectedIdx === correctIdx;
    const marksAwarded = isCorrect ? q.marks : 0;
    mcqMarksEarned += marksAwarded;

    questionBreakdown.push({
      questionId: q.id,
      prompt: q.prompt,
      type: q.type,
      isCorrect,
      marksAwarded,
      maxMarks: q.marks,
      selectedAnswer:
        typeof selectedIdx === 'number' && q.options?.[selectedIdx]
          ? q.options[selectedIdx]
          : 'Not answered',
      correctAnswer: q.options?.[correctIdx] ?? 'N/A',
      explanation: q.explanation,
    });
  }

  // 2. Subjective & Practical Rubric Evaluation via Gemini
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('Practical rubric evaluation requires GEMINI_API_KEY configured on the server.');
  }

  const subjectivePrompt = [
    `Evaluate this student's practical laboratory submission fairly and rigorously.`,
    `Degree & Specialization: ${params.degreeName} · ${params.specializationName}`,
    `Lab Title: ${params.lab.title} (${params.lab.difficulty})`,
    `Practical Task Prompt: ${params.lab.practicalTask}`,
    `Expected Outcome: ${params.lab.expectedOutcome}`,
    `Evaluation Rubric: ${JSON.stringify(params.assessment.evaluationRubric)}`,
    '',
    `STUDENT PRACTICAL RESPONSE:\n${params.practicalResponse.slice(0, 5000)}`,
    params.workspaceSnapshot
      ? `\nINTERACTIVE WORKSPACE SNAPSHOT:\n${JSON.stringify(params.workspaceSnapshot).slice(0, 2500)}`
      : '',
    subjectiveQuestions.length > 0
      ? `\nSUBJECTIVE ASSESSMENT QUESTIONS & STUDENT ANSWERS:\n${JSON.stringify(
          subjectiveQuestions.map((q) => ({
            questionId: q.id,
            prompt: q.prompt,
            maxMarks: q.marks,
            expectedKeyPoints: q.expectedKeyPoints ?? [],
            studentAnswer: (params.shortAnswers[q.id] ?? '').slice(0, 1500),
          }))
        )}`
      : '',
    '',
    'Rules:',
    '- Grade strictly based on actual reasoning, accuracy, and completeness shown by the student.',
    '- Penalize blank, copy-pasted, gibberish, or off-topic responses honestly (0–25%).',
    '- Return ONLY JSON with: { "practicalScorePercent": 0-100, "shortAnswerScores": [{ "questionId", "marksAwarded", "isCorrect", "feedback" }], "rubricBreakdown": [{ "criterion", "score", "maxWeight", "notes" }], "overallFeedback": string, "areasForImprovement": string[] }',
  ]
    .filter(Boolean)
    .join('\n');

  const { response, modelUsed } = await generateContentWithFallback({
    ai,
    contents: subjectivePrompt,
    config: {
      systemInstruction:
        'You are an impartial senior academic & industry lab evaluator. Never invent work the student did not write. Return strict JSON only.',
      responseMimeType: 'application/json',
    },
  });

  const rawEval = safeParseJsonResponse<Record<string, unknown>>(response.text?.trim() || '{}');
  const parsedEval = SubjectiveEvalResponseSchema.safeParse(rawEval);
  if (!parsedEval.success) {
    throw new Error('AI evaluator returned an invalid grading payload. Please retry submission.');
  }

  let subjMarksMax = 0;
  let subjMarksEarned = 0;

  for (const q of subjectiveQuestions) {
    subjMarksMax += q.marks;
    const match = parsedEval.data.shortAnswerScores.find((s) => s.questionId === q.id);
    const awarded = match ? Math.min(q.marks, Math.max(0, Math.round(match.marksAwarded))) : 0;
    subjMarksEarned += awarded;
    questionBreakdown.push({
      questionId: q.id,
      prompt: q.prompt,
      type: q.type,
      isCorrect: match ? match.isCorrect || awarded >= q.marks * 0.6 : false,
      marksAwarded: awarded,
      maxMarks: q.marks,
      selectedAnswer: (params.shortAnswers[q.id] || '').trim() || 'Not answered',
      correctAnswer: (q.expectedKeyPoints ?? []).join('; ') || q.explanation,
      explanation: match?.feedback || q.explanation,
    });
  }

  // Combine MCQ objective score (when present) + subjective questions + practical deliverable
  const objectiveScore = mcqMarksMax > 0 ? Math.round((mcqMarksEarned / mcqMarksMax) * 100) : 100;
  const shortAnswerPercent =
    subjMarksMax > 0 ? Math.round((subjMarksEarned / subjMarksMax) * 100) : parsedEval.data.practicalScorePercent;
  const subjectiveScore = Math.round(
    (parsedEval.data.practicalScorePercent * 0.6 + shortAnswerPercent * 0.4)
  );

  // Weighted final score out of 100:
  // If MCQs exist: 35% objective MCQs + 65% practical & subjective evaluation
  // Otherwise: 100% practical & subjective evaluation
  const totalScore =
    mcqMarksMax > 0
      ? Math.round(objectiveScore * 0.35 + subjectiveScore * 0.65)
      : Math.round(subjectiveScore);

  const passingScore = params.assessment.passingScore || 60;
  const passed = totalScore >= passingScore && params.practicalResponse.trim().length >= 30;

  const rubricBreakdown =
    parsedEval.data.rubricBreakdown.length > 0
      ? parsedEval.data.rubricBreakdown
      : params.assessment.evaluationRubric.map((r) => ({
          criterion: r.criterion,
          score: Math.round((r.weight * parsedEval.data.practicalScorePercent) / 100),
          maxWeight: r.weight,
          notes: r.description,
        }));

  return {
    objectiveScore,
    subjectiveScore,
    totalScore,
    totalMarks: params.assessment.totalMarks || 100,
    passed,
    feedback: parsedEval.data.overallFeedback,
    rubricBreakdown,
    questionBreakdown,
    areasForImprovement: parsedEval.data.areasForImprovement,
    modelUsed,
  };
}
