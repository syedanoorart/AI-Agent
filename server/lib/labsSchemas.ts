import { z } from 'zod';

export const LabDifficultySchema = z.enum(['Beginner', 'Intermediate', 'Advanced']);
export type LabDifficulty = z.infer<typeof LabDifficultySchema>;

export const LabTypeSchema = z.enum([
  'virtual_experiment',
  'interactive_simulation',
  'coding_lab',
  'business_case_study',
  'financial_accounting',
  'scientific_experiment',
  'design_studio',
  'research_lab',
  'operations_case_simulation',
  'legal_research',
  'agricultural_practical',
  'project_based_lab',
]);
export type LabType = z.infer<typeof LabTypeSchema>;

export const LAB_TYPE_LABELS: Record<LabType, string> = {
  virtual_experiment: 'Virtual Experiment',
  interactive_simulation: 'Interactive Simulation',
  coding_lab: 'Coding Laboratory',
  business_case_study: 'Business Case Study',
  financial_accounting: 'Financial & Accounting Exercise',
  scientific_experiment: 'Scientific Experiment',
  design_studio: 'Design Studio',
  research_lab: 'Research Laboratory',
  operations_case_simulation: 'Operations Case Simulation',
  legal_research: 'Legal Research Exercise',
  agricultural_practical: 'Agricultural Practical Exercise',
  project_based_lab: 'Project-Based Laboratory',
};

export const LabPublicationStatusSchema = z.enum([
  'draft',
  'pending_review',
  'published',
  'archived',
]);
export type LabPublicationStatus = z.infer<typeof LabPublicationStatusSchema>;

export const LabEnrollmentStatusSchema = z.enum([
  'not_started',
  'in_progress',
  'submitted',
  'completed',
]);
export type LabEnrollmentStatus = z.infer<typeof LabEnrollmentStatusSchema>;

export const LabInteractiveParamSchema = z.object({
  key: z.string().min(1).max(60),
  label: z.string().min(1).max(100),
  unit: z.string().max(30).default(''),
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
  defaultValue: z.number(),
});

export const LabInteractiveConfigSchema = z.object({
  mode: z.enum(['simulation', 'code', 'ledger', 'worksheet']),
  simulationFormulaHint: z.string().max(300).optional(),
  parameters: z.array(LabInteractiveParamSchema).max(6).optional(),
  outputMetrics: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        unit: z.string().default(''),
        formula: z.enum([
          'ohms_current',
          'voltage_divider',
          'beam_stress',
          'roi_margin',
          'titration_ph',
          'npv_simple',
          'soil_npk_index',
          'sample_size',
          'weighted_sum',
        ]),
      })
    )
    .max(5)
    .optional(),
  codeLanguage: z.string().max(40).optional(),
  starterCode: z.string().max(8000).optional(),
  expectedTestChecks: z.array(z.string().max(200)).max(6).optional(),
  ledgerTemplateRows: z
    .array(
      z.object({
        account: z.string().max(120),
        category: z.enum(['Asset', 'Liability', 'Equity', 'Revenue', 'Expense']),
        debit: z.number().min(0),
        credit: z.number().min(0),
      })
    )
    .max(12)
    .optional(),
  worksheetPrompts: z
    .array(
      z.object({
        key: z.string().max(60),
        label: z.string().max(140),
        placeholder: z.string().max(300),
      })
    )
    .max(6)
    .optional(),
});
export type LabInteractiveConfig = z.infer<typeof LabInteractiveConfigSchema>;

export const LabStepSchema = z.object({
  id: z.string(),
  labId: z.string(),
  stepNumber: z.number().int().min(1),
  title: z.string().min(2).max(180),
  instructions: z.string().min(5).max(2000),
  expectedOutcome: z.string().max(1000).default(''),
  hint: z.string().max(600).default(''),
});
export type LabStepRecord = z.infer<typeof LabStepSchema>;

export const LabAssessmentQuestionSchema = z.object({
  id: z.string().min(1).max(60),
  type: z.enum(['mcq', 'short_answer', 'problem_solving', 'coding', 'scenario']),
  prompt: z.string().min(5).max(1200),
  options: z.array(z.string().max(400)).min(2).max(6).optional(),
  correctOptionIndex: z.number().int().min(0).max(5).optional(),
  expectedKeyPoints: z.array(z.string().max(300)).max(6).optional(),
  explanation: z.string().max(1000).default(''),
  marks: z.number().int().min(1).max(100),
});
export type LabAssessmentQuestion = z.infer<typeof LabAssessmentQuestionSchema>;

export const LabRubricCriterionSchema = z.object({
  criterion: z.string().min(2).max(140),
  weight: z.number().int().min(5).max(100),
  description: z.string().max(400),
});
export type LabRubricCriterion = z.infer<typeof LabRubricCriterionSchema>;

export interface DegreeRecord {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  isActive: boolean;
}

export interface SpecializationRecord {
  id: string;
  degreeId: string;
  slug: string;
  name: string;
  description: string;
}

export interface SubjectRecord {
  id: string;
  specializationId: string;
  slug: string;
  name: string;
  semester: string;
  description: string;
}

export interface LabRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  degreeId: string;
  specializationId: string;
  subjectId: string;
  difficulty: LabDifficulty;
  labType: LabType;
  learningObjectives: string[];
  instructions: string[];
  practicalTask: string;
  expectedOutcome: string;
  toolsRequired: string[];
  hints: string[];
  interactiveConfig: LabInteractiveConfig;
  assessmentConfig: {
    passingScore: number;
    totalMarks: number;
    hasObjectiveQuestions: boolean;
    hasPracticalRubric: boolean;
  };
  estimatedDuration: string;
  generatedByAi: boolean;
  publicationStatus: LabPublicationStatus;
  createdBy?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface LabAssessmentRecord {
  id: string;
  labId: string;
  questions: LabAssessmentQuestion[];
  evaluationRubric: LabRubricCriterion[];
  totalMarks: number;
  passingScore: number;
}

export interface LabEnrollmentRecord {
  id: string;
  userId?: string | null;
  studentId: string;
  labId: string;
  status: LabEnrollmentStatus;
  startedAt: string;
  lastAccessedAt: string;
  completedAt?: string | null;
}

export interface LabProgressRecord {
  id: string;
  userId?: string | null;
  studentId: string;
  labId: string;
  completedSteps: number[];
  progressPercentage: number;
  workspaceState: Record<string, unknown>;
  updatedAt: string;
}

export interface LabSubmissionRecord {
  id: string;
  userId?: string | null;
  studentId: string;
  labId: string;
  submissionContent: {
    practicalResponse: string;
    workspaceSnapshot?: Record<string, unknown>;
    shortAnswers?: Record<string, string>;
  };
  submissionFingerprint: string;
  score: number;
  passed: boolean;
  feedback: string;
  rubricBreakdown: Array<{
    criterion: string;
    score: number;
    maxWeight: number;
    notes: string;
  }>;
  submittedAt: string;
}

export interface LabAssessmentResultRecord {
  id: string;
  userId?: string | null;
  studentId: string;
  labId: string;
  answers: {
    mcqAnswers: Record<string, number>;
    shortAnswers: Record<string, string>;
    practicalResponse: string;
  };
  objectiveScore: number;
  subjectiveScore: number;
  score: number;
  totalMarks: number;
  passed: boolean;
  feedback: string;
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
  completedAt: string;
}
