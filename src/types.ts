export type PageId =
  | 'landing'
  | 'onboarding'
  | 'agent'
  | 'dashboard'
  | 'skills'
  | 'resume'
  | 'assessment'
  | 'learning-hub'
  | 'labs'
  | 'challenges'
  | 'market'
  | 'skill-gap'
  | 'employer'
  | 'projects'
  | 'roadmap'
  | 'portfolio'
  | 'readiness'
  | 'profile'
  | 'settings';

export type AcademicCategoryId =
  | 'engineering'
  | 'commerce_finance'
  | 'arts_humanities'
  | 'computer_it'
  | 'business_management'
  | 'law_legal'
  | 'science_research'
  | 'design_creative'
  | 'media_communication'
  | 'education'
  | 'agriculture_environment'
  | 'hospitality_tourism'
  | 'architecture_planning'
  | 'aviation_aerospace'
  | 'vocational_professional'
  | 'social_sciences'
  | 'custom';

export type GraduationStatus =
  | 'Studying'
  | 'Final Year'
  | 'Fresh Graduate'
  | 'Job Seeker'
  | 'Working Professional'
  | 'Career Switcher';

export interface CareerAspirations {
  freeTextGoals?: string;
  preferredCareerField?: string;
  desiredJobRoles?: string[];
  interestedInInternships: boolean;
  interestedInEmployment: boolean;
  interestedInFreelancing: boolean;
  interestedInEntrepreneurship: boolean;
  interestedInHigherEducation: boolean;
  interestedInResearch?: boolean;
  notSureYet?: boolean;
  shortTermGoal?: string;
  longTermGoal?: string;
}

export interface OnboardingPersonalisationPlan {
  welcomeHeadline: string;
  disciplineSummary: string;
  learningPriorities: Array<{
    skill: string;
    priority: 'Critical' | 'High' | 'Moderate';
    rationale: string;
  }>;
  recommendedAssessments: Array<{
    title: string;
    focusSkills: string[];
    difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  }>;
  initialSkillGapOverview: string;
  suggestedPracticalProject: {
    title: string;
    targetSkill: string;
    summary: string;
    deliverable: string;
  };
  roadmapFocus306090: {
    days1to30: string;
    days31to60: string;
    days61to90: string;
  };
  generatedAt: string;
}

export interface UniversalPracticalChallenge {
  id: string;
  academicCategory: string;
  discipline: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  title: string;
  scenario: string;
  taskPrompt: string;
  evaluationChecklist: string[];
  skillsTested: string[];
  expectedDeliverableFormat: string;
}

export interface UniversalChallengeEvaluation {
  overallScore: number;
  passedVerificationBar: boolean;
  strengths: string[];
  improvementAreas: string[];
  rubricScores: Array<{
    criterion: string;
    score: number;
    notes: string;
  }>;
  verifiedSkillsEarned: Array<{
    skill: string;
    score: number;
    evidence: string;
  }>;
  evaluatorFeedback: string;
  nextRecommendedChallenge: string;
}

export type CareerRoleId = 'fullstack' | 'backend-ai' | 'data-eng';
export type EngineeringBranchId =
  | 'cse'
  | 'ise'
  | 'ece'
  | 'eee'
  | 'mech'
  | 'civil'
  | 'chem'
  | 'inst'
  | 'mechatronics'
  | 'biotech'
  | 'aero'
  | 'other';
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type SkillVerificationStatus = 'verified' | 'demonstrated' | 'self_reported' | 'developing';

export interface RoleMetadata {
  id: CareerRoleId;
  title: string;
  shortTitle: string;
  level: string;
  demandGrowth: string;
  medianEntrySalary: string;
  openRolesEstimate: string;
  summary: string;
}

export interface StudentProfile {
  fullName: string;
  email: string;
  university: string;
  degree: string;
  graduationYear: string;
  gpa: string;
  location: string;
  country?: string;
  academicCategory?: AcademicCategoryId;
  discipline?: string;
  specialisation?: string;
  academicYear?: string;
  graduationStatus?: GraduationStatus;
  existingSkills?: string[];
  learningInterests?: string[];
  learningLevelPreference?: SkillLevel;
  careerAspirations?: CareerAspirations;
  onboardingCompleted?: boolean;
  targetRoleId: CareerRoleId;
  targetCareerRole?: string;
  engineeringBranch?: EngineeringBranchId;
  semester?: string;
  customBranchName?: string;
  customSkillCategories?: string[];
  technicalInterests?: string[];
  careerGoals?: string;
  currentSkillLevel?: SkillLevel;
  bio: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  avatarUrl: string;
  profileImageUrl?: string;
  openToRecruiters: boolean;
}

export interface EducationEntry {
  institution: string;
  degree: string;
  period: string;
  gpa: string;
  highlights: string[];
}

export interface ExperienceEntry {
  organization: string;
  role: string;
  period: string;
  location: string;
  summary: string;
  technologies: string[];
}

export interface ClaimedSkill {
  name: string;
  category:
    | 'Core Engineering'
    | 'Backend & Data'
    | 'Infrastructure'
    | 'Architecture & Testing'
    | 'Soft Skills';
  claimedConfidence: number; // 0-100 inferred from resume prominence (NOT verified ability)
  sourceSection: 'Experience' | 'Projects' | 'Skills Section' | 'Coursework';
  verified: boolean;
}

export interface MissingEvidenceItem {
  claim: string;
  issue: string;
  recommendedVerification: string;
}

export interface ResumeData {
  fileName: string;
  fileSizeBytes: number;
  uploadedAt: string;
  status: 'Not Uploaded' | 'Analyzing' | 'Analyzed';
  previewObjectUrl: string | null;
  rawTextExcerpt: string;
  education: EducationEntry[];
  experience: ExperienceEntry[];
  claimedSkills: ClaimedSkill[];
  claimedSoftSkills?: string[];
  missingEvidence?: MissingEvidenceItem[];
  recommendedAssessmentFocus?: string[];
  extractionNotes: string;
}

export type QuestionFormat = 'multiple-choice' | 'coding' | 'debugging' | 'problem-solving';

export interface AssessmentQuestion {
  id: string;
  roleIds: CareerRoleId[];
  skillTested: string;
  format: QuestionFormat;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  title: string;
  prompt: string;
  codeSnippet?: string;
  starterCode?: string;
  options?: {
    id: string;
    label: string;
    detail?: string;
  }[];
  correctOptionId?: string;
  expectedCodeTokens?: string[];
  rubricExplanation: string;
  points: number;
  dnaAxis?: string;
}

export interface AssessmentAnswer {
  questionId: string;
  selectedOptionId?: string;
  codeSubmission?: string;
  isCorrect: boolean;
  scoreAwarded: number;
  feedback: string;
}

export interface AssessmentDimensionScores {
  conceptualUnderstanding: number;
  practicalApplication: number;
  problemSolving: number;
  technicalReasoning: number;
}

export interface AssessmentResult {
  roleId: CareerRoleId;
  completedAt: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  dimensionScores?: AssessmentDimensionScores;
  strengths?: string[];
  weaknesses?: string[];
  recommendedNextDifficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
  demonstratedBySkill: Record<string, number>;
  answers: AssessmentAnswer[];
  untestedOrNeedsFurtherTesting?: Array<{ skill: string; reason: string }>;
  nextAdaptationSuggestion?: string;
}

export interface MarketSkillBenchmark {
  skill: string;
  type: 'Technical' | 'Soft';
  demandFrequency: number; // 0-100 (% of postings mentioning skill)
  trendDelta: string;
  priority: 'Critical' | 'High' | 'Emerging';
}

export interface MarketJobPosting {
  id: string;
  roleId: CareerRoleId;
  title: string;
  company: string;
  location: string;
  workMode: 'Hybrid' | 'Remote' | 'On-site';
  compensationRange: string;
  postedLabel: string;
  experienceLevel: string;
  requiredSkills: string[];
  niceToHaveSkills: string[];
  summary: string;
  sourceLabel: string;
}

export type GapCategory =
  | 'proven-in-demand'
  | 'claimed-not-proven'
  | 'in-demand-not-tested'
  | 'demonstrated-less-relevant';

export interface SkillGapItem {
  skill: string;
  isClaimed?: boolean; // true when claimed on resume or self-reported profile
  claimedScore: number; // 0 when unassessed self-reported (no fake percentages)
  demonstratedScore: number; // 0-100 from practical assessment (0 = untested)
  marketDemandScore: number; // 0-100 from job market benchmark
  gapScore: number; // 0-100 priority index
  category: GapCategory;
  priority: 'Critical' | 'High' | 'Moderate' | 'Aligned';
  evidenceSource?: string;
  currentProficiencyEvidence?: string;
  marketRelevanceNote?: string;
  actionNote: string;
}

export interface EmployerProfile {
  id: string;
  name: string;
  monogram: string;
  accentHex: string;
  industry: string;
  location: string;
  headquarters: string;
  engineeringHeadcount: string;
  hiringStatus: 'Actively Hiring' | 'Selective Hiring' | 'Upcoming Cohort';
  hiringVelocityNote: string;
  relevantRoles: {
    title: string;
    roleId: CareerRoleId;
    openings: number;
    level: string;
  }[];
  requiredSkills: string[];
  companySummary: string;
  interviewFocus: string;
  foundedYear: number;
  stage: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  weekRange: string;
  description: string;
  completed: boolean;
}

export interface RecommendedProject {
  id: string;
  roleId: CareerRoleId;
  engineeringBranch?: string;
  targetGapSkill: string;
  title: string;
  subtitle: string;
  problemStatement?: string;
  whyRecommended: string;
  skillsDeveloped: string[];
  difficulty: 'Foundational' | 'Intermediate' | 'Upper-Intermediate' | 'Advanced';
  duration: string;
  estimatedHours: string;
  technologies: string[];
  componentsToolsSoftware?: string[];
  objectives: string[];
  deliverables: string[];
  expectedOutcome?: string;
  milestones: ProjectMilestone[];
  evaluationCriteria: {
    criterion: string;
    weight: string;
    benchmark: string;
  }[];
  imageUrl: string;
  status: 'Recommended' | 'In Progress' | 'Completed';
  startedAt?: string;
}

export type RoadmapTaskStatus = 'not_started' | 'in_progress' | 'submitted' | 'verified';

export interface RoadmapTaskEvidence {
  submissionText: string;
  artifactUrl?: string;
  submittedAt: string;
  verifiedAt?: string;
  aiScore?: number;
  aiVerdict?: 'verified' | 'needs_revision' | 'pending_review';
  aiFeedback?: string;
  missingElements?: string[];
  evaluatorMode?: 'ai_verified' | 'pending_review';
}

export interface RoadmapTask {
  id: string;
  title: string;
  type: 'Concept' | 'Lab' | 'Project Build' | 'Verification';
  estimatedHours: string;
  skillFocus: string;
  completed: boolean; // True ONLY when status === 'verified'
  status?: RoadmapTaskStatus;
  evidence?: RoadmapTaskEvidence;
}

export interface RoadmapPhase {
  id: string;
  dayRange: string;
  title: string;
  focusSummary: string;
  milestoneTitle: string;
  milestoneOutcome: string;
  tasks: RoadmapTask[];
}

export interface ActivityEntry {
  id: string;
  title: string;
  category: 'Resume' | 'Assessment' | 'Skill Gap' | 'Project' | 'Roadmap';
  timestamp: string;
  detail: string;
}

export interface UserPreferences {
  weeklyStudyHours: number;
  recruiterVisibility: boolean;
  emailDigestFrequency: 'Weekly' | 'Biweekly' | 'Off';
  showIntegrationNotes: boolean;
}

// Agentic Backend Types
export type WorkflowStageId =
  | 'resume_intelligence'
  | 'practical_assessment'
  | 'market_intelligence'
  | 'employer_intelligence'
  | 'skill_gap_reasoning'
  | 'project_recommendation'
  | 'learning_roadmap';

export type StageStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'awaiting_approval'
  | 'blocked_unconfigured'
  | 'error';

export interface AgentActivityEvent {
  id: string;
  stage: WorkflowStageId | 'orchestrator';
  label: string;
  detail: string;
  status: 'started' | 'completed' | 'warning' | 'error' | 'awaiting_approval';
  timestamp: string;
  toolName?: string;
}

export interface AgentApprovalRequest {
  id: string;
  actionType:
    | 'apply_project_recommendation'
    | 'apply_roadmap_adaptation'
    | 'trigger_n8n_notification';
  title: string;
  rationale: string;
  impactSummary: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'approved' | 'declined';
  createdAt: string;
  decidedAt?: string;
}

export interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  toolsInvoked?: Array<{ name: string; status: string; summary: string }>;
  sources?: Array<{ title: string; url?: string; note?: string }>;
}

export interface AgentSessionState {
  studentId: string;
  updatedAt: string;
  persistenceMode: 'supabase' | 'local_server_store';
  stageStatuses: Record<WorkflowStageId, StageStatus>;
  activities: AgentActivityEvent[];
  pendingApprovals: AgentApprovalRequest[];
  chatHistory: AgentChatMessage[];
  memory: {
    targetRoleId: CareerRoleId;
    resumeAnalysis?: {
      education: EducationEntry[];
      experience: ExperienceEntry[];
      claimedTechnicalSkills: Array<{
        name: string;
        category: ClaimedSkill['category'];
        claimedConfidence: number;
        sourceSection: ClaimedSkill['sourceSection'];
      }>;
      claimedSoftSkills: string[];
      missingEvidenceAndAmbiguities: MissingEvidenceItem[];
      recommendedAssessmentFocus: string[];
      extractionSummary: string;
      fileName?: string;
      analyzedAt?: string;
    };
    marketResearch?: {
      status: 'live' | 'unconfigured' | 'error';
      retrievedAt: string;
      roleTitle?: string;
      sourceLabel: string;
      message: string;
      requiredConfig?: string[];
      sources: Array<{ title: string; url: string; retrievedAt: string }>;
      extractedSkills: Array<{
        skill: string;
        type: 'Technical' | 'Soft';
        demandCategory: string;
        evidenceCountNote: string;
      }>;
      jobSummaries: Array<{
        title: string;
        company: string;
        location: string;
        requiredSkills: string[];
        sourceUrl: string;
      }>;
    };
    employerResearch?: {
      status: 'live' | 'unconfigured' | 'error';
      retrievedAt: string;
      roleTitle?: string;
      sourceLabel: string;
      message: string;
      requiredConfig?: string[];
      companies: Array<{
        name: string;
        domain?: string;
        headquarters?: string;
        headcount?: string;
        hiringSignal?: string;
        relevantSkills: string[];
        sourceUrl: string;
      }>;
    };
    skillGapReport?: {
      methodologyNote: string;
      assumptionsAndUncertainty: string[];
      items: SkillGapItem[];
      generatedAt?: string;
      marketSourceType?: string;
    };
    recommendedProject?: Omit<RecommendedProject, 'id' | 'roleId' | 'imageUrl' | 'status' | 'milestones'> & {
      milestones: Array<{ id: string; title: string; weekRange: string; description: string }>;
      generatedAt?: string;
    };
    adaptiveRoadmap?: {
      adaptationSummary: string;
      whyChangesWereMade: string | string[];
      phases: Array<Omit<RoadmapPhase, 'tasks'> & {
        tasks: Array<Omit<RoadmapTask, 'completed'>>;
      }>;
      generatedAt?: string;
    };
  };
  studentIntelligence?: StudentIntelligenceState;
}

export interface StudentSkillRecord {
  skillName: string;
  category: string;
  engineeringBranch: EngineeringBranchId;
  status: SkillVerificationStatus;
  claimedScore: number;
  demonstratedScore: number;
  verifiedScore: number;
  evidenceSource: string;
  lastEvaluatedAt: string;
}

export interface AssessmentHistoryRecord {
  id: string;
  fingerprint: string;
  roleId: CareerRoleId;
  roleTitle: string;
  engineeringBranch: EngineeringBranchId;
  difficultyLevel: 'Foundational' | 'Intermediate' | 'Advanced';
  totalScore: number;
  maxScore: number;
  percentage: number;
  dimensionScores?: AssessmentDimensionScores;
  strengths: string[];
  weaknesses: string[];
  demonstratedSkills: Array<{ skill: string; score: number; evidenceSummary: string }>;
  nextAdaptationSuggestion: string;
  completedAt: string;
}

export interface ProjectSubmissionEvaluation {
  overallScore: number;
  passedVerificationBar: boolean;
  rubricScores: Array<{ criterion: string; score: number; notes: string }>;
  verifiedSkillsEarned: Array<{ skill: string; verifiedScore: number; evidence: string }>;
  strengths: string[];
  improvementAreas: string[];
  evaluatorFeedback: string;
  nextRecommendedStep: string;
}

export interface ProjectSubmissionRecord {
  id: string;
  fingerprint: string;
  projectTitle: string;
  engineeringBranch: EngineeringBranchId;
  submissionSummary: string;
  artifactUrl?: string;
  completedMilestones: string[];
  evaluation: ProjectSubmissionEvaluation;
  evaluatedAt: string;
}

export interface LearningTaskRecord {
  id: string;
  taskKey: string;
  title: string;
  description: string;
  skillFocus: string;
  engineeringBranch: EngineeringBranchId;
  priority: 'Critical' | 'High' | 'Moderate';
  estimatedHours: string;
  status: 'pending' | 'in_progress' | 'completed';
  createdByAgent: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface AiRecommendationRecord {
  id: string;
  recommendationType: 'assessment' | 'project' | 'roadmap' | 'learning_task' | 'skill_guidance';
  title: string;
  rationale: string;
  targetSkills: string[];
  outcome: 'pending' | 'approved' | 'declined' | 'completed';
  outcomeNotes?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface ProgressSnapshot {
  id: string;
  triggerEvent: string;
  previousAssessmentScore: number | null;
  currentAssessmentScore: number | null;
  scoreDelta: number | null;
  trend: 'improving' | 'steady' | 'declining' | 'baseline';
  verifiedSkillsCount: number;
  demonstratedSkillsCount: number;
  selfReportedSkillsCount: number;
  developingSkillsCount: number;
  completedProjectsCount: number;
  weakAreaImprovements: Array<{
    skill: string;
    previousScore: number;
    currentScore: number;
    delta: number;
  }>;
  remainingGaps: string[];
  recordedAt: string;
}

export interface SimulationAdapterStatus {
  id: 'ngspice' | 'wokwi' | 'ltspice' | 'verilator';
  name: string;
  domain: string;
  configured: boolean;
  status: 'connected' | 'external_tool' | 'not_connected';
  requiredEnvVar: string;
  notes: string;
  externalUrl: string;
  workflowHint: string;
  starterTemplate: string;
}

export interface SimulationAdaptersSummary {
  anyEngineConnected: boolean;
  mode: string;
  adapters: SimulationAdapterStatus[];
}

export interface CircuitComponentCatalogItem {
  id: string;
  name: string;
  category:
    | 'Passive'
    | 'Power & Prototyping'
    | 'Indicators & Switches'
    | 'Active & Analog'
    | 'Power Electronics'
    | 'Microcontrollers & Digital'
    | 'Sensors & Instrumentation';
  level: 'Foundational' | 'Intermediate' | 'Advanced';
  typicalSpecs: string;
  description: string;
  spicePrefix: string;
  topics: string[];
}

export interface HardwareCircuitExercise {
  id: string;
  engineeringBranch: string;
  category: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  title: string;
  scenario: string;
  faultyCircuitOrNetlist: string;
  requiredComponentsHint: string[];
  expectedMeasurementsOrBehavior: string;
  skillsTested: string[];
  evaluationChecklist: string[];
}

export interface CircuitEvaluationOutput {
  overallScore: number;
  passedVerificationBar: boolean;
  simulationEngineDisclaimer: string;
  circuitBehaviorAnalysis: string;
  detectedErrors: Array<{
    issue: string;
    rootCause: string;
    recommendedFix: string;
  }>;
  rubricScores: Array<{
    criterion: string;
    score: number;
    notes: string;
  }>;
  verifiedSkillsEarned: Array<{
    skill: string;
    score: number;
    evidence: string;
  }>;
  strengths: string[];
  improvementAreas: string[];
  evaluatorFeedback: string;
  nextRecommendedLab: string;
}

export interface CircuitSubmissionRecord {
  id: string;
  fingerprint: string;
  exerciseTitle: string;
  engineeringBranch: EngineeringBranchId;
  circuitCategory: string;
  selectedComponents: string[];
  netlistOrDesign: string;
  simulationResultsText?: string;
  simulationEngineUsed?: string;
  evaluation: CircuitEvaluationOutput;
  evaluatedAt: string;
}

export interface CareerReadinessReport {
  id: string;
  engineeringBranch: string;
  semester: string;
  overallReadinessScore: number;
  readinessBand: 'Early Exploration' | 'Developing' | 'Interview Ready' | 'Industry Ready';
  executiveSummary: string;
  evidenceBasisNote: string;
  targetRoleMatches: Array<{
    roleTitle: string;
    fitPercentage: number;
    matchedSkills: string[];
    missingCompetencies: string[];
    rationale: string;
  }>;
  missingCompetencies: Array<{
    competency: string;
    severity: 'Critical' | 'High' | 'Moderate';
    whyItMatters: string;
    recommendedAction: string;
  }>;
  recommendedInternshipsAndOpportunities: Array<{
    opportunityType: 'Internship' | 'Lab / Certification' | 'Open-Source / Hardware Build';
    title: string;
    targetCompaniesOrDomains: string;
    readinessRequirement: string;
    whySuitable: string;
  }>;
  recommendedNextProjects: Array<{
    title: string;
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    targetGap: string;
    expectedProof: string;
  }>;
  reassessmentPlan: string;
  generatedAt: string;
}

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

export interface CoreEngineeringLabExercise {
  id: string;
  engineeringBranch: string;
  category: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  title: string;
  scenario: string;
  problemParametersAndGivenData: string;
  standardsOrEquationsHint: string[];
  expectedDeliverables: string;
  skillsTested: string[];
  evaluationChecklist: string[];
}

export interface CoreEngineeringLabEvaluation {
  overallScore: number;
  passedVerificationBar: boolean;
  simulationEngineDisclaimer: string;
  engineeringAnalysis: string;
  detectedErrors: Array<{
    issue: string;
    rootCause: string;
    recommendedFix: string;
  }>;
  rubricScores: Array<{
    criterion: string;
    score: number;
    notes: string;
  }>;
  verifiedSkillsEarned: Array<{
    skill: string;
    score: number;
    evidence: string;
  }>;
  strengths: string[];
  improvementAreas: string[];
  evaluatorFeedback: string;
  nextRecommendedLab: string;
}

export interface CoreLabSubmissionRecord {
  id: string;
  fingerprint: string;
  engineeringBranch: EngineeringBranchId;
  exerciseTitle: string;
  labCategory: string;
  selectedMaterialsOrStandards: string[];
  designSolution: string;
  calculationsOrMeasurements?: string;
  evaluation: CoreEngineeringLabEvaluation;
  evaluatedAt: string;
}

export interface LearningResourceItem {
  id: string;
  resourceKey?: string;
  title: string;
  provider: string;
  resourceType:
    | 'Official Docs'
    | 'Free Course'
    | 'Technical Tutorial'
    | 'Research Paper'
    | 'Engineering Reference';
  url: string;
  targetSkill: string;
  engineeringBranch: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  whyRecommended: string;
  sourceMode: 'olostep_live' | 'curated_gemini';
  savedAt?: string;
}

export interface RoadmapProgressRecord {
  completedTaskIds: string[];
  engineeringBranch?: EngineeringBranchId;
  adaptationReason?: string;
  phases?: RoadmapPhase[];
  updatedAt?: string;
}

export interface SupabaseTableParityReport {
  configured: boolean;
  connected: boolean;
  browserAuthReady?: boolean;
  rlsClientReady?: boolean;
  serviceKeyType?: 'jwt:service_role' | 'jwt:anon' | 'sb_secret' | 'sb_publishable' | 'missing' | 'unknown';
  tablesReady: string[];
  missingTables: string[];
  permissionDeniedTables?: string[];
  lastSyncError?: string | null;
  checkedAt: string;
  migrationFiles: string[];
}

export interface PersistenceVerificationReport {
  verified: boolean;
  persistenceMode: 'supabase' | 'local_server_store';
  rlsEnforced: boolean;
  authenticated: boolean;
  studentId: string;
  checks: {
    profilePersisted: boolean;
    assessmentHistoryPersisted: boolean;
    roadmapProgressPersisted: boolean;
  };
  diagnosticNote: string;
  checkedAt: string;
}

export interface StudentIntelligenceState {
  profile: {
    fullName: string;
    email: string;
    university: string;
    degree: string;
    graduationYear: string;
    semester?: string;
    country?: string;
    academicCategory?: AcademicCategoryId;
    discipline?: string;
    specialisation?: string;
    academicYear?: string;
    graduationStatus?: GraduationStatus;
    existingSkills?: string[];
    learningInterests?: string[];
    learningLevelPreference?: SkillLevel;
    careerAspirations?: CareerAspirations;
    onboardingCompleted?: boolean;
    profileImageUrl?: string;
    bio?: string;
    gpa?: string;
    location?: string;
    githubUrl?: string;
    linkedinUrl?: string;
    portfolioUrl?: string;
    targetRoleId: CareerRoleId;
    targetCareerRole?: string;
    engineeringBranch: EngineeringBranchId;
    customBranchName?: string;
    customSkillCategories: string[];
    technicalInterests: string[];
    careerGoals: string;
    currentSkillLevel: SkillLevel;
    weeklyStudyHours: number;
    openToRecruiters: boolean;
    updatedAt?: string;
  } | null;
  skillProfile: StudentSkillRecord[];
  assessmentHistory: AssessmentHistoryRecord[];
  projectSubmissions: ProjectSubmissionRecord[];
  circuitSubmissions?: CircuitSubmissionRecord[];
  coreLabSubmissions?: CoreLabSubmissionRecord[];
  savedResources?: LearningResourceItem[];
  roadmapProgress?: RoadmapProgressRecord | null;
  activeProjectMilestones: Record<string, boolean>;
  learningTasks: LearningTaskRecord[];
  aiRecommendations: AiRecommendationRecord[];
  progressSnapshots: ProgressSnapshot[];
  latestProgress: ProgressSnapshot | null;
  careerReadinessReport?: CareerReadinessReport | null;
  onboardingPlan?: OnboardingPersonalisationPlan | null;
}

export interface BackendHealthReport {
  status: string;
  timestamp: string;
  gemini: {
    provider: string;
    configured: boolean;
    model: string;
    fallbackModel?: string;
    crossProviderFallback?: {
      configured: boolean;
      provider: string | null;
      model: string | null;
      mode: string;
    };
    capabilities: string[];
  };
  supabase: {
    provider: string;
    configured: boolean;
    browserAuthReady?: boolean;
    rlsClientReady?: boolean;
    mode: string;
    requiredEnvVars: string[];
    schemaPath: string;
  };
  olostep: {
    provider: string;
    configured: boolean;
    mode: string;
    requiredEnvVars: string[];
    endpoint: string;
  };
  crustdata: {
    provider: string;
    configured: boolean;
    mode: string;
    requiredEnvVars: string[];
    endpoint: string;
  };
  n8n: {
    provider: string;
    configured: boolean;
    configuredWorkflowCount?: number;
    totalWorkflows?: number;
    webhookSecretConfigured?: boolean;
    restApiConfigured?: boolean;
    mode: string;
    validationReason?: string;
    requiredEnvVars: string[];
    optionalEnvVars?: string[];
  };
  simulationAdapters?: SimulationAdaptersSummary;
}

export type N8nWorkflowType =
  | 'ai_companion'
  | 'market_trends'
  | 'practical_assessment'
  | 'adaptive_test'
  | 'student_notification';

export type N8nExecutionStatus =
  | 'delivered'
  | 'deduplicated'
  | 'unconfigured'
  | 'blocked_invalid_url'
  | 'error'
  | 'callback_received';

export interface N8nWorkflowExecutionRecord {
  executionId: string;
  workflowType: N8nWorkflowType;
  eventType: string;
  triggerSource: 'automatic' | 'manual_test' | 'callback';
  studentId: string;
  targetCareerRole: string;
  learningLevel: SkillLevel;
  engineeringBranch: string;
  status: N8nExecutionStatus;
  httpStatus?: number;
  latencyMs?: number;
  summary: string;
  message: string;
  triggeredAt: string;
}

export interface N8nWorkflowStatusItem {
  workflowType: N8nWorkflowType;
  label: string;
  description: string;
  envVarName: string;
  autoTriggerEvents: string[];
  configured: boolean;
  routingMode: 'dedicated_webhook' | 'unified_router_webhook' | 'unconfigured';
  maskedTargetHost?: string;
  validationReason?: string;
  metrics: {
    totalTriggered: number;
    delivered: number;
    deduplicated: number;
    unconfigured: number;
    failed: number;
    callbacksReceived: number;
    lastStatus?: N8nExecutionStatus;
    lastTriggeredAt?: string;
    lastLatencyMs?: number;
  };
}

export interface N8nDetailedStatusReport {
  provider: string;
  configured: boolean;
  configuredWorkflowCount: number;
  totalWorkflows: number;
  webhookSecretConfigured: boolean;
  restApiConfigured: boolean;
  mode: string;
  validationReason?: string;
  requiredEnvVars: string[];
  optionalEnvVars: string[];
  unifiedWebhookHost?: string;
  restApiHost?: string;
  inboundCallbackPath: string;
  dedupWindowSeconds: number;
  totals: {
    totalTriggered: number;
    delivered: number;
    deduplicated: number;
    unconfigured: number;
    failed: number;
    callbacksReceived: number;
  };
  workflows: N8nWorkflowStatusItem[];
  recentExecutions: N8nWorkflowExecutionRecord[];
  activeStudentContext?: {
    studentId: string;
    targetCareerRole: string;
    learningLevel: SkillLevel;
    engineeringBranch: string;
    discipline?: string;
  };
}

export interface N8nConnectivityTestResult {
  ok: boolean;
  overallStatus: 'connected' | 'partial' | 'unconfigured' | 'error';
  checkedAt: string;
  webhookTest: {
    configured: boolean;
    reachable: boolean;
    httpStatus?: number;
    latencyMs?: number;
    maskedHost?: string;
    message: string;
  };
  restApiTest: {
    configured: boolean;
    reachable: boolean;
    httpStatus?: number;
    latencyMs?: number;
    workflowCount?: number;
    maskedHost?: string;
    message: string;
  };
  missingEnvVars: string[];
}

export interface N8nTriggerResult {
  executionId: string;
  workflowType: N8nWorkflowType;
  eventType: string;
  status: N8nExecutionStatus;
  message: string;
  triggeredAt: string;
  httpStatus?: number;
  latencyMs?: number;
  deduplicated?: boolean;
}

export interface NextActionPlan {
  nextStage: WorkflowStageId | 'complete';
  recommendedTool: string | null;
  reason: string;
  missingInformation: string[];
  completedStages: WorkflowStageId[];
  pendingStages: WorkflowStageId[];
  awaitingApprovalCount: number;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  createdAt: string;
  read: boolean;
  targetPage?: PageId;
}

// ============================================================================
// Universal Degree-Wise Practical Labs Module Types
// ============================================================================

export type LabDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type LabType =
  | 'virtual_experiment'
  | 'interactive_simulation'
  | 'coding_lab'
  | 'business_case_study'
  | 'financial_accounting'
  | 'scientific_experiment'
  | 'design_studio'
  | 'research_lab'
  | 'operations_case_simulation'
  | 'legal_research'
  | 'agricultural_practical'
  | 'project_based_lab';

export type LabEnrollmentStatus = 'not_started' | 'in_progress' | 'submitted' | 'completed';

export type LabPublicationStatus = 'draft' | 'pending_review' | 'published' | 'archived';

export interface LabsStorageStatus {
  supabaseConfigured: boolean;
  tablesReady: boolean;
  storageMode: 'supabase' | 'server_fallback';
  migrationPath: string;
  error?: string;
}

export interface DegreeCatalogItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  isActive: boolean;
}

export interface SpecializationCatalogItem {
  id: string;
  degreeId: string;
  slug: string;
  name: string;
  description: string;
}

export interface SubjectCatalogItem {
  id: string;
  specializationId: string;
  slug: string;
  name: string;
  semester: string;
  description: string;
}

export interface LabInteractiveParam {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface LabInteractiveMetric {
  key: string;
  label: string;
  unit: string;
  formula:
    | 'ohms_current'
    | 'voltage_divider'
    | 'beam_stress'
    | 'roi_margin'
    | 'titration_ph'
    | 'npv_simple'
    | 'soil_npk_index'
    | 'sample_size'
    | 'weighted_sum';
}

export interface LabLedgerRow {
  account: string;
  category: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
  debit: number;
  credit: number;
}

export interface LabWorksheetPrompt {
  key: string;
  label: string;
  placeholder: string;
}

export interface LabInteractiveConfig {
  mode: 'simulation' | 'code' | 'ledger' | 'worksheet';
  simulationFormulaHint?: string;
  parameters?: LabInteractiveParam[];
  outputMetrics?: LabInteractiveMetric[];
  codeLanguage?: string;
  starterCode?: string;
  expectedTestChecks?: string[];
  ledgerTemplateRows?: LabLedgerRow[];
  worksheetPrompts?: LabWorksheetPrompt[];
}

export interface LabStepItem {
  id: string;
  labId: string;
  stepNumber: number;
  title: string;
  instructions: string;
  expectedOutcome: string;
  hint: string;
}

export interface LabRubricCriterionItem {
  criterion: string;
  weight: number;
  description: string;
}

export interface LabAssessmentQuestionClient {
  id: string;
  type: 'mcq' | 'short_answer' | 'problem_solving' | 'coding' | 'scenario';
  prompt: string;
  options?: string[];
  marks: number;
}

export interface LabAssessmentClient {
  id: string;
  labId: string;
  questions: LabAssessmentQuestionClient[];
  evaluationRubric: LabRubricCriterionItem[];
  totalMarks: number;
  passingScore: number;
}

export interface LabRecordClient {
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
  createdAt: string;
}

export interface LabSummaryItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  degreeId: string;
  degreeName: string;
  degreeCategory: string;
  specializationId: string;
  specializationName: string;
  subjectId: string;
  subjectName: string;
  semester: string;
  difficulty: LabDifficulty;
  labType: LabType;
  labTypeLabel: string;
  estimatedDuration: string;
  toolsRequired: string[];
  learningObjectives: string[];
  interactiveMode: 'simulation' | 'code' | 'ledger' | 'worksheet';
  generatedByAi: boolean;
  publicationStatus: LabPublicationStatus;
  enrollmentStatus: LabEnrollmentStatus;
  progressPercentage: number;
  bestScore: number | null;
  lastAccessedAt: string | null;
  completedAt: string | null;
  relevanceScore: number;
  isRecommended: boolean;
  recommendationReason: string | null;
}

export interface LabEnrollmentItem {
  id: string;
  labId: string;
  status: LabEnrollmentStatus;
  startedAt: string;
  lastAccessedAt: string;
  completedAt?: string | null;
}

export interface LabProgressItem {
  id: string;
  labId: string;
  completedSteps: number[];
  progressPercentage: number;
  workspaceState: Record<string, unknown>;
  updatedAt: string;
}

export interface LabSubmissionItem {
  id: string;
  labId: string;
  submissionContent: {
    practicalResponse: string;
    workspaceSnapshot?: Record<string, unknown>;
    shortAnswers?: Record<string, string>;
  };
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

export interface LabAssessmentResultItem {
  id: string;
  labId: string;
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

export interface LabCatalogResponse {
  categories: string[];
  degrees: DegreeCatalogItem[];
  specializations: SpecializationCatalogItem[];
  subjects: SubjectCatalogItem[];
  labTypes: Record<LabType, string>;
  totalPublishedLabs: number;
  storageStatus: LabsStorageStatus;
}

export interface LabProfileMatchContext {
  matchedDegreeId: string | null;
  matchedSpecializationId: string | null;
  detectedDegreeLabel: string;
  detectedSpecializationLabel: string;
  detectedYearOrSemester: string;
  detectedLearningLevel: LabDifficulty;
  detectedTargetCareer: string;
}

export interface LabListResponse {
  labs: LabSummaryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  profileContext: LabProfileMatchContext;
  storageStatus: LabsStorageStatus;
}

export interface LabDetailResponse {
  lab: LabRecordClient;
  steps: LabStepItem[];
  assessment: LabAssessmentClient | null;
  degree: DegreeCatalogItem | null;
  specialization: SpecializationCatalogItem | null;
  subject: SubjectCatalogItem | null;
  enrollment: LabEnrollmentItem | null;
  progress: LabProgressItem | null;
  submissions: LabSubmissionItem[];
  assessmentResults: LabAssessmentResultItem[];
  storageStatus: LabsStorageStatus;
}

export interface LabAnalyticsReport {
  studentId: string;
  totalAvailableLabs: number;
  labsStarted: number;
  labsInProgress: number;
  labsCompleted: number;
  totalSubmissions: number;
  averageAssessmentScore: number | null;
  skillsPractised: Array<{
    skill: string;
    category: string;
    bestScore: number | null;
    status: LabEnrollmentStatus;
  }>;
  recentAchievements: Array<{
    labId: string;
    labTitle: string;
    degreeCategory: string;
    subjectName: string;
    score: number;
    completedAt: string;
  }>;
  degreeWiseProgress: Array<{
    category: string;
    degreeId: string;
    degreeName: string;
    totalLabs: number;
    startedLabs: number;
    completedLabs: number;
    averageScore: number | null;
  }>;
  recentlyAccessedLabs: Array<{
    labId: string;
    title: string;
    degreeCategory: string;
    subjectName: string;
    status: LabEnrollmentStatus;
    progressPercentage: number;
    bestScore: number | null;
    lastAccessedAt: string;
  }>;
  storageStatus: LabsStorageStatus;
}

export type N8nAiWorkflowAction =
  | 'career_guidance'
  | 'companion_assessment'
  | 'skill_gap'
  | 'learning_roadmap'
  | 'internship_guidance';

export interface N8nAiWorkflowSection {
  title: string;
  items: string[];
}

export interface N8nAiWorkflowResult {
  ok: boolean;
  status: 'success' | 'validation_error' | 'unconfigured' | 'timeout' | 'error';
  action: N8nAiWorkflowAction;
  executionId: string;
  retrievedAt: string;
  httpStatus?: number;
  latencyMs?: number;
  webhookSource?: 'N8N_WEBHOOK_URL' | 'N8N_WEBHOOK_AI_COMPANION_URL';
  headline: string;
  summary: string;
  sections: N8nAiWorkflowSection[];
  errorMessage?: string;
  missingFields?: string[];
  studentSnapshot: {
    fullName?: string;
    degree?: string;
    branch?: string;
    targetRole?: string;
    skillCount: number;
    interestCount: number;
    profileSource: 'supabase' | 'session';
  };
}



