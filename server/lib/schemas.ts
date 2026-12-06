import { z } from 'zod';

export const StudentIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{4,64}$/, 'Invalid student session identifier');

export const CareerRoleIdSchema = z.enum(['fullstack', 'backend-ai', 'data-eng']);

export const AcademicCategoryIdSchema = z.enum([
  'engineering',
  'commerce_finance',
  'arts_humanities',
  'computer_it',
  'business_management',
  'law_legal',
  'science_research',
  'design_creative',
  'media_communication',
  'education',
  'agriculture_environment',
  'hospitality_tourism',
  'architecture_planning',
  'aviation_aerospace',
  'vocational_professional',
  'social_sciences',
  'custom',
]);
export type AcademicCategoryId = z.infer<typeof AcademicCategoryIdSchema>;

export const GraduationStatusSchema = z.enum([
  'Studying',
  'Final Year',
  'Fresh Graduate',
  'Job Seeker',
  'Working Professional',
  'Career Switcher',
]);
export type GraduationStatus = z.infer<typeof GraduationStatusSchema>;

export const CareerAspirationsSchema = z.object({
  freeTextGoals: z.string().max(1500).optional().default(''),
  preferredCareerField: z.string().max(160).optional().default(''),
  desiredJobRoles: z.array(z.string().max(120)).max(12).optional().default([]),
  interestedInInternships: z.boolean().default(true),
  interestedInEmployment: z.boolean().default(true),
  interestedInFreelancing: z.boolean().default(false),
  interestedInEntrepreneurship: z.boolean().default(false),
  interestedInHigherEducation: z.boolean().default(false),
  interestedInResearch: z.boolean().optional().default(false),
  notSureYet: z.boolean().optional().default(false),
  shortTermGoal: z.string().max(600).optional().default(''),
  longTermGoal: z.string().max(600).optional().default(''),
});
export type CareerAspirations = z.infer<typeof CareerAspirationsSchema>;

export const EngineeringBranchIdSchema = z.enum([
  'cse',
  'ise',
  'ece',
  'eee',
  'mech',
  'civil',
  'chem',
  'inst',
  'mechatronics',
  'biotech',
  'aero',
  'other',
]);
export type EngineeringBranchId = z.infer<typeof EngineeringBranchIdSchema>;

export const SkillLevelSchema = z.enum(['Beginner', 'Intermediate', 'Advanced']);
export type SkillLevel = z.infer<typeof SkillLevelSchema>;

export const SkillVerificationStatusSchema = z.enum([
  'verified',
  'demonstrated',
  'self_reported',
  'developing',
]);
export type SkillVerificationStatus = z.infer<typeof SkillVerificationStatusSchema>;

export const WorkflowStageIdSchema = z.enum([
  'resume_intelligence',
  'practical_assessment',
  'market_intelligence',
  'employer_intelligence',
  'skill_gap_reasoning',
  'project_recommendation',
  'learning_roadmap',
]);

export type WorkflowStageId = z.infer<typeof WorkflowStageIdSchema>;

export const StageStatusSchema = z.enum([
  'pending',
  'running',
  'completed',
  'awaiting_approval',
  'blocked_unconfigured',
  'error',
]);

export type StageStatus = z.infer<typeof StageStatusSchema>;

export const AgentActivityEventSchema = z.object({
  id: z.string(),
  stage: WorkflowStageIdSchema.or(z.literal('orchestrator')),
  label: z.string(),
  detail: z.string(),
  status: z.enum(['started', 'completed', 'warning', 'error', 'awaiting_approval']),
  timestamp: z.string(),
  toolName: z.string().optional(),
});

export type AgentActivityEvent = z.infer<typeof AgentActivityEventSchema>;

export const AgentApprovalRequestSchema = z.object({
  id: z.string(),
  actionType: z.enum([
    'apply_project_recommendation',
    'apply_roadmap_adaptation',
    'trigger_n8n_notification',
  ]),
  title: z.string(),
  rationale: z.string(),
  impactSummary: z.string(),
  payload: z.record(z.string(), z.unknown()),
  status: z.enum(['pending', 'approved', 'declined']),
  createdAt: z.string(),
  decidedAt: z.string().optional(),
});

export type AgentApprovalRequest = z.infer<typeof AgentApprovalRequestSchema>;

// Persistent Student Profile (Universal Multi-Disciplinary Academic & Career Profile)
export const StudentProfileRecordSchema = z.object({
  fullName: z.string().min(1).max(120),
  email: z.string().max(160).default(''),
  university: z.string().max(160).default(''),
  degree: z.string().max(160).default(''),
  semester: z.string().max(60).optional().default(''),
  graduationYear: z.string().max(40).default(''),
  country: z.string().max(100).optional().default(''),
  academicCategory: AcademicCategoryIdSchema.optional(),
  discipline: z.string().max(160).optional().default(''),
  specialisation: z.string().max(160).optional().default(''),
  academicYear: z.string().max(60).optional().default(''),
  graduationStatus: GraduationStatusSchema.optional().default('Studying'),
  existingSkills: z.array(z.string().max(100)).max(30).optional().default([]),
  learningInterests: z.array(z.string().max(100)).max(30).optional().default([]),
  learningLevelPreference: SkillLevelSchema.optional().default('Beginner'),
  careerAspirations: CareerAspirationsSchema.optional(),
  onboardingCompleted: z.boolean().optional().default(false),
  profileImageUrl: z.string().max(1_800_000).optional().default(''),
  bio: z.string().max(1500).optional().default(''),
  gpa: z.string().max(40).optional().default(''),
  location: z.string().max(120).optional().default(''),
  githubUrl: z.string().max(240).optional().default(''),
  linkedinUrl: z.string().max(240).optional().default(''),
  portfolioUrl: z.string().max(240).optional().default(''),
  targetRoleId: CareerRoleIdSchema.default('fullstack'),
  targetCareerRole: z.string().max(160).optional().default(''),
  engineeringBranch: EngineeringBranchIdSchema.optional(),
  customBranchName: z.string().max(120).optional().default(''),
  customSkillCategories: z.array(z.string().max(80)).max(12).default([]),
  technicalInterests: z.array(z.string().max(80)).max(15).default([]),
  careerGoals: z.string().max(800).default(''),
  currentSkillLevel: SkillLevelSchema.default('Beginner'),
  weeklyStudyHours: z.number().min(1).max(60).default(12),
  openToRecruiters: z.boolean().default(true),
  updatedAt: z.string().optional(),
});

export type StudentProfileRecord = z.infer<typeof StudentProfileRecordSchema>;

export const OnboardingPersonalisationPlanSchema = z.object({
  welcomeHeadline: z.string(),
  disciplineSummary: z.string(),
  learningPriorities: z.array(
    z.object({
      skill: z.string(),
      priority: z.enum(['Critical', 'High', 'Moderate']),
      rationale: z.string(),
    })
  ),
  recommendedAssessments: z.array(
    z.object({
      title: z.string(),
      focusSkills: z.array(z.string()),
      difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
    })
  ),
  initialSkillGapOverview: z.string(),
  suggestedPracticalProject: z.object({
    title: z.string(),
    targetSkill: z.string(),
    summary: z.string(),
    deliverable: z.string(),
  }),
  roadmapFocus306090: z.object({
    days1to30: z.string(),
    days31to60: z.string(),
    days61to90: z.string(),
  }),
  generatedAt: z.string().optional(),
});

export type OnboardingPersonalisationPlan = z.infer<typeof OnboardingPersonalisationPlanSchema>;

export const UniversalPracticalChallengeSchema = z.object({
  id: z.string(),
  academicCategory: z.string(),
  discipline: z.string(),
  difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
  title: z.string(),
  scenario: z.string(),
  taskPrompt: z.string(),
  evaluationChecklist: z.array(z.string()),
  skillsTested: z.array(z.string()),
  expectedDeliverableFormat: z.string(),
});

export type UniversalPracticalChallenge = z.infer<typeof UniversalPracticalChallengeSchema>;

export const UniversalChallengeEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  passedVerificationBar: z.boolean(),
  strengths: z.array(z.string()),
  improvementAreas: z.array(z.string()),
  rubricScores: z.array(
    z.object({
      criterion: z.string(),
      score: z.number().min(0).max(100),
      notes: z.string(),
    })
  ),
  verifiedSkillsEarned: z.array(
    z.object({
      skill: z.string(),
      score: z.number().min(0).max(100),
      evidence: z.string(),
    })
  ),
  evaluatorFeedback: z.string(),
  nextRecommendedChallenge: z.string(),
});

export type UniversalChallengeEvaluation = z.infer<typeof UniversalChallengeEvaluationSchema>;

// Four-Tier Epistemic Skill Record
export const StudentSkillRecordSchema = z.object({
  skillName: z.string().min(1).max(120),
  category: z.string().max(100).default('General'),
  engineeringBranch: EngineeringBranchIdSchema.optional(),
  status: SkillVerificationStatusSchema,
  claimedScore: z.number().min(0).max(100).default(0),
  demonstratedScore: z.number().min(0).max(100).default(0),
  verifiedScore: z.number().min(0).max(100).default(0),
  evidenceSource: z.string().max(300).default(''),
  lastEvaluatedAt: z.string(),
});

export type StudentSkillRecord = z.infer<typeof StudentSkillRecordSchema>;

// Agent 1: Resume Intelligence Output
export const ResumeAnalysisOutputSchema = z.object({
  education: z.array(
    z.object({
      institution: z.string(),
      degree: z.string(),
      period: z.string(),
      gpa: z.string(),
      highlights: z.array(z.string()),
    })
  ),
  experience: z.array(
    z.object({
      organization: z.string(),
      role: z.string(),
      period: z.string(),
      location: z.string(),
      summary: z.string(),
      technologies: z.array(z.string()),
    })
  ),
  claimedTechnicalSkills: z.array(
    z.object({
      name: z.string(),
      category: z.enum([
        'Core Engineering',
        'Backend & Data',
        'Infrastructure',
        'Architecture & Testing',
        'Soft Skills',
      ]),
      claimedConfidence: z.number().min(20).max(95),
      sourceSection: z.enum(['Experience', 'Projects', 'Skills Section', 'Coursework']),
    })
  ),
  claimedSoftSkills: z.array(z.string()),
  missingEvidenceAndAmbiguities: z.array(
    z.object({
      claim: z.string(),
      issue: z.string(),
      recommendedVerification: z.string(),
    })
  ),
  recommendedAssessmentFocus: z.array(z.string()),
  extractionSummary: z.string(),
});

export type ResumeAnalysisOutput = z.infer<typeof ResumeAnalysisOutputSchema>;

// Agent 2: Practical Assessment Question Generation Output (Multi-Disciplinary & Adaptive)
export const GeneratedAssessmentSchema = z.object({
  roleTitle: z.string(),
  engineeringBranch: z.string().optional(),
  targetDifficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  adaptationRationale: z.string(),
  questions: z.array(
    z.object({
      id: z.string(),
      skillTested: z.string(),
      format: z.enum(['multiple-choice', 'coding', 'debugging', 'problem-solving']),
      difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
      title: z.string(),
      prompt: z.string(),
      codeSnippet: z.string().optional(),
      starterCode: z.string().optional(),
      options: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            detail: z.string(),
          })
        )
        .optional(),
      correctOptionId: z.string().optional(),
      expectedCodeTokens: z.array(z.string()).optional(),
      rubricExplanation: z.string(),
      points: z.number().min(10).max(30),
    })
  ),
});

export type GeneratedAssessment = z.infer<typeof GeneratedAssessmentSchema>;

export const AssessmentDimensionScoresSchema = z.object({
  conceptualUnderstanding: z.number().min(0).max(100),
  practicalApplication: z.number().min(0).max(100),
  problemSolving: z.number().min(0).max(100),
  technicalReasoning: z.number().min(0).max(100),
});

export type AssessmentDimensionScores = z.infer<typeof AssessmentDimensionScoresSchema>;

// Agent 2: Practical Assessment Evaluation Output
export const AssessmentEvaluationOutputSchema = z.object({
  totalScore: z.number().min(0),
  maxScore: z.number().min(1),
  percentage: z.number().min(0).max(100),
  dimensionScores: AssessmentDimensionScoresSchema.optional(),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  recommendedNextDifficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  demonstratedSkills: z.array(
    z.object({
      skill: z.string(),
      score: z.number().min(0).max(100),
      evidenceSummary: z.string(),
    })
  ),
  untestedOrNeedsFurtherTesting: z.array(
    z.object({
      skill: z.string(),
      reason: z.string(),
    })
  ),
  questionFeedback: z.array(
    z.object({
      questionId: z.string(),
      isCorrect: z.boolean(),
      scoreAwarded: z.number().min(0),
      feedback: z.string(),
    })
  ),
  nextAdaptationSuggestion: z.string(),
});

export type AssessmentEvaluationOutput = z.infer<typeof AssessmentEvaluationOutputSchema>;

// Persisted Assessment History Record (Questions + Student Answers + Evaluation)
export const AssessmentHistoryRecordSchema = z.object({
  id: z.string(),
  fingerprint: z.string(),
  roleId: CareerRoleIdSchema.default('fullstack'),
  roleTitle: z.string(),
  engineeringBranch: EngineeringBranchIdSchema.optional(),
  difficultyLevel: z.enum(['Foundational', 'Intermediate', 'Advanced']).default('Intermediate'),
  totalScore: z.number(),
  maxScore: z.number(),
  percentage: z.number(),
  dimensionScores: AssessmentDimensionScoresSchema.optional(),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  demonstratedSkills: z.array(
    z.object({
      skill: z.string(),
      score: z.number(),
      evidenceSummary: z.string(),
    })
  ),
  questionsAndAnswers: z.array(
    z.object({
      questionId: z.string(),
      skillTested: z.string(),
      title: z.string(),
      prompt: z.string(),
      studentResponse: z.string(),
      isCorrect: z.boolean(),
      scoreAwarded: z.number(),
      maxPoints: z.number(),
      feedback: z.string(),
    })
  ),
  nextAdaptationSuggestion: z.string(),
  completedAt: z.string(),
});

export type AssessmentHistoryRecord = z.infer<typeof AssessmentHistoryRecordSchema>;

// Agent 5: Skill Gap Reasoning Output
export const SkillGapReasoningOutputSchema = z.object({
  methodologyNote: z.string(),
  assumptionsAndUncertainty: z.array(z.string()),
  items: z.array(
    z.object({
      skill: z.string(),
      claimedScore: z.number().min(0).max(100),
      demonstratedScore: z.number().min(0).max(100),
      marketDemandScore: z.number().min(0).max(100),
      gapScore: z.number().min(0).max(100),
      category: z.enum([
        'proven-in-demand',
        'claimed-not-proven',
        'in-demand-not-tested',
        'demonstrated-less-relevant',
      ]),
      priority: z.enum(['Critical', 'High', 'Moderate', 'Aligned']),
      evidenceSource: z.string(),
      currentProficiencyEvidence: z.string(),
      marketRelevanceNote: z.string(),
      actionNote: z.string(),
    })
  ),
});

export type SkillGapReasoningOutput = z.infer<typeof SkillGapReasoningOutputSchema>;

// Agent 6: Multi-Disciplinary Project Recommendation Output
export const ProjectRecommendationOutputSchema = z.object({
  targetGapSkill: z.string(),
  engineeringBranch: z.string().optional(),
  title: z.string(),
  subtitle: z.string(),
  problemStatement: z.string().optional(),
  whyRecommended: z.string(),
  skillsDeveloped: z.array(z.string()),
  difficulty: z.enum(['Foundational', 'Intermediate', 'Upper-Intermediate', 'Advanced']),
  duration: z.string(),
  estimatedHours: z.string(),
  technologies: z.array(z.string()),
  componentsToolsSoftware: z.array(z.string()).optional(),
  objectives: z.array(z.string()),
  deliverables: z.array(z.string()),
  expectedOutcome: z.string().optional(),
  milestones: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      weekRange: z.string(),
      description: z.string(),
    })
  ),
  evaluationCriteria: z.array(
    z.object({
      criterion: z.string(),
      weight: z.string(),
      benchmark: z.string(),
    })
  ),
});

export type ProjectRecommendationOutput = z.infer<typeof ProjectRecommendationOutputSchema>;

// Project Submission Evaluation Output (Gemini rubric grading)
export const ProjectSubmissionEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  passedVerificationBar: z.boolean(),
  rubricScores: z.array(
    z.object({
      criterion: z.string(),
      score: z.number().min(0).max(100),
      notes: z.string(),
    })
  ),
  verifiedSkillsEarned: z.array(
    z.object({
      skill: z.string(),
      verifiedScore: z.number().min(0).max(100),
      evidence: z.string(),
    })
  ),
  strengths: z.array(z.string()),
  improvementAreas: z.array(z.string()),
  evaluatorFeedback: z.string(),
  nextRecommendedStep: z.string(),
});

export type ProjectSubmissionEvaluation = z.infer<typeof ProjectSubmissionEvaluationSchema>;

export const ProjectSubmissionRecordSchema = z.object({
  id: z.string(),
  fingerprint: z.string(),
  projectTitle: z.string(),
  engineeringBranch: EngineeringBranchIdSchema.optional(),
  submissionSummary: z.string(),
  artifactUrl: z.string().optional(),
  completedMilestones: z.array(z.string()).default([]),
  evaluation: ProjectSubmissionEvaluationSchema,
  evaluatedAt: z.string(),
});

export type ProjectSubmissionRecord = z.infer<typeof ProjectSubmissionRecordSchema>;

// Personalised Learning Tasks (Agent-Created & Student-Tracked)
export const LearningTaskRecordSchema = z.object({
  id: z.string(),
  taskKey: z.string(),
  title: z.string().min(2).max(200),
  description: z.string().max(600).default(''),
  skillFocus: z.string().min(1).max(100),
  engineeringBranch: EngineeringBranchIdSchema.optional(),
  priority: z.enum(['Critical', 'High', 'Moderate']).default('High'),
  estimatedHours: z.string().max(40).default('2-4 hrs'),
  status: z.enum(['pending', 'in_progress', 'completed']).default('pending'),
  createdByAgent: z.boolean().default(true),
  createdAt: z.string(),
  completedAt: z.string().optional(),
});

export type LearningTaskRecord = z.infer<typeof LearningTaskRecordSchema>;

// Previous AI Recommendations & Outcomes
export const AiRecommendationRecordSchema = z.object({
  id: z.string(),
  recommendationType: z.enum([
    'assessment',
    'project',
    'roadmap',
    'learning_task',
    'skill_guidance',
  ]),
  title: z.string(),
  rationale: z.string(),
  targetSkills: z.array(z.string()).default([]),
  outcome: z.enum(['pending', 'approved', 'declined', 'completed']).default('pending'),
  outcomeNotes: z.string().optional(),
  createdAt: z.string(),
  decidedAt: z.string().optional(),
});

export type AiRecommendationRecord = z.infer<typeof AiRecommendationRecordSchema>;

// Autonomous Longitudinal Progress Snapshot
export const ProgressSnapshotSchema = z.object({
  id: z.string(),
  triggerEvent: z.string(),
  previousAssessmentScore: z.number().nullable(),
  currentAssessmentScore: z.number().nullable(),
  scoreDelta: z.number().nullable(),
  trend: z.enum(['improving', 'steady', 'declining', 'baseline']),
  verifiedSkillsCount: z.number(),
  demonstratedSkillsCount: z.number(),
  selfReportedSkillsCount: z.number(),
  developingSkillsCount: z.number(),
  completedProjectsCount: z.number(),
  weakAreaImprovements: z.array(
    z.object({
      skill: z.string(),
      previousScore: z.number(),
      currentScore: z.number(),
      delta: z.number(),
    })
  ),
  remainingGaps: z.array(z.string()),
  recordedAt: z.string(),
});

export type ProgressSnapshot = z.infer<typeof ProgressSnapshotSchema>;

// Agent 7: Adaptive 30/60/90-Day Roadmap Output
export const AdaptiveRoadmapOutputSchema = z.object({
  adaptationSummary: z.string(),
  whyChangesWereMade: z
    .union([z.array(z.string()), z.string()])
    .transform((val) => (Array.isArray(val) ? val : val.trim() ? [val.trim()] : [])),
  weeklyHoursTarget: z.number().optional(),
  phases: z.array(
    z.object({
      id: z.string(),
      dayRange: z.string(),
      title: z.string(),
      focusSummary: z.string(),
      milestoneTitle: z.string(),
      milestoneOutcome: z.string(),
      tasks: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          type: z.enum(['Concept', 'Lab', 'Project Build', 'Verification']),
          estimatedHours: z.string(),
          skillFocus: z.string(),
        })
      ),
    })
  ),
});

export type AdaptiveRoadmapOutput = z.infer<typeof AdaptiveRoadmapOutputSchema>;

// Hardware & Circuit Simulation Workspace Schemas
export const HardwareCircuitExerciseSchema = z.object({
  id: z.string(),
  engineeringBranch: z.string(),
  category: z.string(),
  difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
  title: z.string(),
  scenario: z.string(),
  faultyCircuitOrNetlist: z.string(),
  requiredComponentsHint: z.array(z.string()),
  expectedMeasurementsOrBehavior: z.string(),
  skillsTested: z.array(z.string()),
  evaluationChecklist: z.array(z.string()),
});

export type HardwareCircuitExercise = z.infer<typeof HardwareCircuitExerciseSchema>;

export const CircuitEvaluationOutputSchema = z.object({
  overallScore: z.number().min(0).max(100),
  passedVerificationBar: z.boolean(),
  simulationEngineDisclaimer: z.string(),
  circuitBehaviorAnalysis: z.string(),
  detectedErrors: z.array(
    z.object({
      issue: z.string(),
      rootCause: z.string(),
      recommendedFix: z.string(),
    })
  ),
  rubricScores: z.array(
    z.object({
      criterion: z.string(),
      score: z.number().min(0).max(100),
      notes: z.string(),
    })
  ),
  verifiedSkillsEarned: z.array(
    z.object({
      skill: z.string(),
      score: z.number().min(0).max(100),
      evidence: z.string(),
    })
  ),
  strengths: z.array(z.string()),
  improvementAreas: z.array(z.string()),
  evaluatorFeedback: z.string(),
  nextRecommendedLab: z.string(),
});

export type CircuitEvaluationOutput = z.infer<typeof CircuitEvaluationOutputSchema>;

export const CircuitSubmissionRecordSchema = z.object({
  id: z.string(),
  fingerprint: z.string(),
  engineeringBranch: EngineeringBranchIdSchema.default('ece'),
  exerciseTitle: z.string(),
  circuitCategory: z.string().default('Circuit Analysis'),
  selectedComponents: z.array(z.string()).default([]),
  netlistOrDesign: z.string(),
  simulationResultsText: z.string().optional().default(''),
  simulationEngineUsed: z.string().default('none_connected'),
  evaluation: CircuitEvaluationOutputSchema,
  evaluatedAt: z.string(),
});

export type CircuitSubmissionRecord = z.infer<typeof CircuitSubmissionRecordSchema>;

// Step 6: Evidence-Based Career Readiness Report Schema
export const CareerReadinessReportSchema = z.object({
  id: z.string().optional(),
  engineeringBranch: z.string(),
  semester: z.string().optional().default(''),
  overallReadinessScore: z.number().min(0).max(100),
  readinessBand: z.enum(['Early Exploration', 'Developing', 'Interview Ready', 'Industry Ready']),
  executiveSummary: z.string(),
  evidenceBasisNote: z.string(),
  targetRoleMatches: z.array(
    z.object({
      roleTitle: z.string(),
      fitPercentage: z.number().min(0).max(100),
      matchedSkills: z.array(z.string()),
      missingCompetencies: z.array(z.string()),
      rationale: z.string(),
    })
  ),
  missingCompetencies: z.array(
    z.object({
      competency: z.string(),
      severity: z.enum(['Critical', 'High', 'Moderate']),
      whyItMatters: z.string(),
      recommendedAction: z.string(),
    })
  ),
  recommendedInternshipsAndOpportunities: z.array(
    z.object({
      opportunityType: z.enum(['Internship', 'Lab / Certification', 'Open-Source / Hardware Build']),
      title: z.string(),
      targetCompaniesOrDomains: z.string(),
      readinessRequirement: z.string(),
      whySuitable: z.string(),
    })
  ),
  recommendedNextProjects: z.array(
    z.object({
      title: z.string(),
      level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
      targetGap: z.string(),
      expectedProof: z.string(),
    })
  ),
  reassessmentPlan: z.string(),
  generatedAt: z.string().optional(),
});

export type CareerReadinessReport = z.infer<typeof CareerReadinessReportSchema>;

// Mechanical, Civil, Chemical, Biotech & Aerospace Practical Engineering Lab Schemas
export const CoreEngineeringLabExerciseSchema = z.object({
  id: z.string(),
  engineeringBranch: z.string(),
  category: z.string(),
  difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
  title: z.string(),
  scenario: z.string(),
  problemParametersAndGivenData: z.string(),
  standardsOrEquationsHint: z.array(z.string()),
  expectedDeliverables: z.string(),
  skillsTested: z.array(z.string()),
  evaluationChecklist: z.array(z.string()),
});

export type CoreEngineeringLabExercise = z.infer<typeof CoreEngineeringLabExerciseSchema>;

export const CoreEngineeringLabEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  passedVerificationBar: z.boolean(),
  simulationEngineDisclaimer: z.string(),
  engineeringAnalysis: z.string(),
  detectedErrors: z.array(
    z.object({
      issue: z.string(),
      rootCause: z.string(),
      recommendedFix: z.string(),
    })
  ),
  rubricScores: z.array(
    z.object({
      criterion: z.string(),
      score: z.number().min(0).max(100),
      notes: z.string(),
    })
  ),
  verifiedSkillsEarned: z.array(
    z.object({
      skill: z.string(),
      score: z.number().min(0).max(100),
      evidence: z.string(),
    })
  ),
  strengths: z.array(z.string()),
  improvementAreas: z.array(z.string()),
  evaluatorFeedback: z.string(),
  nextRecommendedLab: z.string(),
});

export type CoreEngineeringLabEvaluation = z.infer<typeof CoreEngineeringLabEvaluationSchema>;

export const CoreLabSubmissionRecordSchema = z.object({
  id: z.string(),
  fingerprint: z.string(),
  engineeringBranch: EngineeringBranchIdSchema.default('mech'),
  exerciseTitle: z.string(),
  labCategory: z.string().default('Structural & Mechanical Design'),
  selectedMaterialsOrStandards: z.array(z.string()).default([]),
  designSolution: z.string(),
  calculationsOrMeasurements: z.string().optional().default(''),
  evaluation: CoreEngineeringLabEvaluationSchema,
  evaluatedAt: z.string(),
});

export type CoreLabSubmissionRecord = z.infer<typeof CoreLabSubmissionRecordSchema>;

// Learning Resource Discovery Schema
export const LearningResourceItemSchema = z.object({
  id: z.string(),
  resourceKey: z.string().optional(),
  title: z.string().min(2).max(200),
  provider: z.string().max(120),
  resourceType: z.enum([
    'Official Docs',
    'Free Course',
    'Technical Tutorial',
    'Research Paper',
    'Engineering Reference',
  ]),
  url: z.string().max(500),
  targetSkill: z.string().max(120),
  engineeringBranch: z.string().max(120),
  difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']),
  whyRecommended: z.string().max(500),
  sourceMode: z.enum(['olostep_live', 'curated_gemini']).default('curated_gemini'),
  savedAt: z.string().optional(),
});

export type LearningResourceItem = z.infer<typeof LearningResourceItemSchema>;

// Persisted 90-Day Roadmap Progress Schema (4-state evidence-verified lifecycle)
export const RoadmapTaskStatusSchema = z.enum([
  'not_started',
  'in_progress',
  'submitted',
  'verified',
]);

export type RoadmapTaskStatus = z.infer<typeof RoadmapTaskStatusSchema>;

export const RoadmapTaskEvidenceSchema = z.object({
  submissionText: z.string().max(12000),
  artifactUrl: z.string().max(500).optional(),
  submittedAt: z.string(),
  verifiedAt: z.string().optional(),
  aiScore: z.number().min(0).max(100).optional(),
  aiVerdict: z.enum(['verified', 'needs_revision', 'pending_review']).optional(),
  aiFeedback: z.string().max(2000).optional(),
  missingElements: z.array(z.string().max(300)).max(8).optional(),
  evaluatorMode: z.enum(['ai_verified', 'pending_review']).optional(),
});

export type RoadmapTaskEvidence = z.infer<typeof RoadmapTaskEvidenceSchema>;

export const RoadmapTaskVerificationOutputSchema = z.object({
  approved: z.boolean(),
  score: z.number().min(0).max(100),
  feedback: z.string(),
  strengths: z.array(z.string()),
  missingElements: z.array(z.string()),
  suggestedImprovement: z.string(),
});

export type RoadmapTaskVerificationOutput = z.infer<typeof RoadmapTaskVerificationOutputSchema>;

export const RoadmapProgressRecordSchema = z.object({
  completedTaskIds: z.array(z.string().max(120)).max(200).default([]),
  engineeringBranch: EngineeringBranchIdSchema.optional(),
  adaptationReason: z.string().max(1200).optional(),
  phases: z
    .array(
      z.object({
        id: z.string().max(80),
        dayRange: z.string().max(60),
        title: z.string().max(200),
        focusSummary: z.string().max(600),
        milestoneTitle: z.string().max(200),
        milestoneOutcome: z.string().max(600),
        tasks: z.array(
          z.object({
            id: z.string().max(120),
            title: z.string().max(260),
            type: z.string().max(80),
            skillFocus: z.string().max(120),
            estimatedHours: z.string().max(60),
            completed: z.boolean(),
            status: RoadmapTaskStatusSchema.optional(),
            evidence: RoadmapTaskEvidenceSchema.optional(),
          })
        ),
      })
    )
    .optional(),
  updatedAt: z.string().optional(),
});

export type RoadmapProgressRecord = z.infer<typeof RoadmapProgressRecordSchema>;

// Unified Persistent Student Intelligence Domain State (zero fake defaults)
export interface StudentIntelligenceState {
  profile: StudentProfileRecord | null;
  skillProfile: StudentSkillRecord[];
  assessmentHistory: AssessmentHistoryRecord[];
  projectSubmissions: ProjectSubmissionRecord[];
  circuitSubmissions: CircuitSubmissionRecord[];
  coreLabSubmissions: CoreLabSubmissionRecord[];
  savedResources: LearningResourceItem[];
  roadmapProgress: RoadmapProgressRecord | null;
  activeProjectMilestones: Record<string, boolean>;
  learningTasks: LearningTaskRecord[];
  aiRecommendations: AiRecommendationRecord[];
  progressSnapshots: ProgressSnapshot[];
  latestProgress: ProgressSnapshot | null;
  careerReadinessReport: CareerReadinessReport | null;
  onboardingPlan?: OnboardingPersonalisationPlan | null;
}

export interface PersistedAgentSession {
  studentId: string;
  userId?: string;
  updatedAt: string;
  persistenceMode: 'supabase' | 'local_server_store';
  stageStatuses: Record<WorkflowStageId, StageStatus>;
  activities: AgentActivityEvent[];
  pendingApprovals: AgentApprovalRequest[];
  chatHistory: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
    toolsInvoked?: Array<{ name: string; status: string; summary: string }>;
    sources?: Array<{ title: string; url?: string; note?: string }>;
  }>;
  memory: {
    targetRoleId: 'fullstack' | 'backend-ai' | 'data-eng';
    engineeringBranch?: EngineeringBranchId;
    studentProfile?: Record<string, unknown>;
    resumeAnalysis?: ResumeAnalysisOutput & { fileName?: string; analyzedAt?: string };
    latestAssessment?: Record<string, unknown>;
    marketResearch?: Record<string, unknown>;
    employerResearch?: Record<string, unknown>;
    skillGapReport?: SkillGapReasoningOutput & { generatedAt?: string; marketSourceType?: string };
    recommendedProject?: ProjectRecommendationOutput & { generatedAt?: string };
    adaptiveRoadmap?: AdaptiveRoadmapOutput & { generatedAt?: string };
  };
  studentIntelligence: StudentIntelligenceState;
}
