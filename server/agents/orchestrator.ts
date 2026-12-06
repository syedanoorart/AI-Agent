import { type Content, type FunctionDeclaration, Type } from '@google/genai';
import { z } from 'zod';
import {
  createGeminiClient,
  generateContentWithFallback,
  isGeminiConfigured,
} from '../lib/geminiClient.ts';
import {
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import type {
  AcademicCategoryId,
  AgentApprovalRequest,
  AssessmentHistoryRecord,
  CareerAspirations,
  CircuitSubmissionRecord,
  CoreLabSubmissionRecord,
  EngineeringBranchId,
  PersistedAgentSession,
  ProjectSubmissionRecord,
  SkillLevel,
  StudentProfileRecord,
  WorkflowStageId,
} from '../lib/schemas.ts';
import {
  resolveBranchContext,
  resolveEffectiveBranchFromProfile,
} from '../lib/engineeringBranches.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';
import {
  appendSessionActivity,
  loadAgentSession,
  persistAssessmentRecordToSupabase,
  persistCareerReadinessToSupabase,
  persistCircuitSubmissionToSupabase,
  persistCoreLabSubmissionToSupabase,
  persistProgressSnapshotToSupabase,
  persistProjectSubmissionToSupabase,
  saveAgentSession,
} from '../services/supabaseStore.ts';
import {
  appendAssessmentHistoryDedup,
  appendCircuitSubmissionDedup,
  appendCoreLabSubmissionDedup,
  appendProjectSubmissionDedup,
  buildAgentMemoryContext,
  computeAutonomousProgressSnapshot,
  computeDedupFingerprint,
  determineAdaptiveDifficulty,
  recordAiRecommendation,
  upsertLearningTasksDedup,
  upsertStudentSkills,
} from '../services/studentMemoryService.ts';
import {
  getOlostepServerStatus,
  runOlostepMarketResearch,
} from '../services/olostepClient.ts';
import {
  getCrustdataServerStatus,
  runCrustdataEmployerResearch,
} from '../services/crustdataClient.ts';
import { getN8nServerStatus, triggerN8nWorkflowEvent } from '../services/n8nClient.ts';
import { getSimulationAdaptersStatus } from '../services/simulationAdapter.ts';
import { runResumeIntelligenceAgent } from './resumeAgent.ts';
import {
  evaluateAssessmentAgent,
  generateAdaptiveAssessmentAgent,
} from './assessmentAgent.ts';
import { runSkillGapReasoningAgent } from './skillGapAgent.ts';
import {
  evaluateProjectSubmissionAgent,
  runProjectRecommendationAgent,
} from './projectAgent.ts';
import { runAdaptiveRoadmapAgent } from './roadmapAgent.ts';
import {
  evaluateCircuitDesignAgent,
  generateHardwareCircuitExerciseAgent,
} from './hardwareAgent.ts';
import {
  evaluateCoreEngineeringLabAgent,
  generateCoreEngineeringLabAgent,
} from './coreEngineeringLabAgent.ts';
import { discoverLearningResourcesAgent } from './resourceDiscoveryAgent.ts';
import { generateCareerReadinessReportAgent } from './careerReadinessAgent.ts';

/**
 * Central SkillPilot Career Agent & Multi-Step Agentic Orchestrator
 *
 * Implements the 7-stage Agentic Loop powered by server-side Gemini (`@google/genai`):
 *   1. Observe  -> Collects live student profile, engineering branch, interests & activity
 *   2. Analyse  -> Evaluates strengths, weaknesses, and 3-way knowledge gaps
 *   3. Remember -> Retrieves persistent assessments, 4-tier skills, projects & outcomes from Supabase/store
 *   4. Decide   -> Computes evidence-backed next action & adaptive difficulty
 *   5. Act      -> Invokes validated backend tools (assessments, tasks, projects, milestones, roadmaps)
 *   6. Evaluate -> Grades real assessment & project submissions with transparent rubrics
 *   7. Adapt    -> Updates skill profiles, autonomous progress deltas, and future recommendations
 */

export const SKILLPILOT_AGENT_IDENTITY = [
  'You are SkillPilot, an intelligent universal academic and personal career development agent.',
  '',
  "Your objective is to understand each student's academic discipline, learning interests, and free-text career aspirations, discover their actual abilities through practical evidence, compare them against real-world expectations, and prescribe practical projects, resources, and roadmaps that improve their readiness.",
  '',
  'You must strictly distinguish between self-reported/claimed skills, skills demonstrated through assessments, verified skills proven via evaluated projects or challenges, and skills demanded by employers.',
  '',
  'You must base recommendations on evidence, adapt completely to ANY of the 13 supported academic disciplines (never assuming engineering for non-engineering students), explain your reasoning, and never fabricate assessment results or market information.',
].join('\n');

export interface StudentWorkspaceSnapshot {
  studentId: string;
  userId?: string;
  accessToken?: string;
  roleId: 'fullstack' | 'backend-ai' | 'data-eng';
  roleTitle: string;
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  existingSkills?: string[];
  learningInterests?: string[];
  careerAspirations?: CareerAspirations;
  engineeringBranch?: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  technicalInterests?: string[];
  careerGoals?: string;
  currentSkillLevel?: SkillLevel;
  studentName: string;
  university: string;
  weeklyStudyHours: number;
  resumeFileName: string;
  resumeTextExcerpt: string;
  claimedSkills: Array<{ name: string; claimedConfidence: number; sourceSection?: string }>;
  demonstratedBySkill: Record<string, number>;
  marketBenchmarkSkills: Array<{ skill: string; demandFrequency: number; type?: string }>;
  completedRoadmapTasks: string[];
  activeProjectTitle: string;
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

export interface ToolCapabilityStatus {
  name: string;
  stage: WorkflowStageId | 'orchestrator';
  serviceModule: string;
  available: boolean;
  status: 'ready' | 'requires_configuration';
  requiresApproval: boolean;
  missingEnvVars: string[];
}

export function getAgentToolCapabilities(): ToolCapabilityStatus[] {
  const geminiReady = isGeminiConfigured();
  const olostep = getOlostepServerStatus();
  const crustdata = getCrustdataServerStatus();

  return [
    {
      name: 'analyse_resume',
      stage: 'resume_intelligence',
      serviceModule: 'server/agents/resumeAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'generate_assessment',
      stage: 'practical_assessment',
      serviceModule: 'server/agents/assessmentAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'evaluate_assessment',
      stage: 'practical_assessment',
      serviceModule: 'server/agents/assessmentAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'search_job_market',
      stage: 'market_intelligence',
      serviceModule: 'server/services/olostepClient.ts',
      available: olostep.configured,
      status: olostep.configured ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: olostep.configured ? [] : olostep.requiredEnvVars,
    },
    {
      name: 'search_employers',
      stage: 'employer_intelligence',
      serviceModule: 'server/services/crustdataClient.ts',
      available: crustdata.configured,
      status: crustdata.configured ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: crustdata.configured ? [] : crustdata.requiredEnvVars,
    },
    {
      name: 'analyse_skill_gaps',
      stage: 'skill_gap_reasoning',
      serviceModule: 'server/agents/skillGapAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'recommend_project',
      stage: 'project_recommendation',
      serviceModule: 'server/agents/projectAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: true,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'generate_learning_roadmap',
      stage: 'learning_roadmap',
      serviceModule: 'server/agents/roadmapAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: true,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'update_student_skill_profile',
      stage: 'orchestrator',
      serviceModule: 'server/services/studentMemoryService.ts',
      available: true,
      status: 'ready',
      requiresApproval: false,
      missingEnvVars: [],
    },
    {
      name: 'create_learning_tasks',
      stage: 'learning_roadmap',
      serviceModule: 'server/services/studentMemoryService.ts',
      available: true,
      status: 'ready',
      requiresApproval: false,
      missingEnvVars: [],
    },
    {
      name: 'update_project_milestone',
      stage: 'project_recommendation',
      serviceModule: 'server/services/supabaseStore.ts',
      available: true,
      status: 'ready',
      requiresApproval: false,
      missingEnvVars: [],
    },
    {
      name: 'evaluate_project_submission',
      stage: 'project_recommendation',
      serviceModule: 'server/agents/projectAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'monitor_student_progress',
      stage: 'orchestrator',
      serviceModule: 'server/services/studentMemoryService.ts',
      available: true,
      status: 'ready',
      requiresApproval: false,
      missingEnvVars: [],
    },
    {
      name: 'generate_circuit_exercise',
      stage: 'practical_assessment',
      serviceModule: 'server/agents/hardwareAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'evaluate_circuit_design',
      stage: 'practical_assessment',
      serviceModule: 'server/agents/hardwareAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'generate_career_readiness_report',
      stage: 'orchestrator',
      serviceModule: 'server/agents/careerReadinessAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'trigger_n8n_workflow',
      stage: 'orchestrator',
      serviceModule: 'server/services/n8nClient.ts',
      available: getN8nServerStatus().configured,
      status: getN8nServerStatus().configured ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: getN8nServerStatus().configured ? [] : ['N8N_WEBHOOK_URL'],
    },
    {
      name: 'generate_core_engineering_lab',
      stage: 'practical_assessment',
      serviceModule: 'server/agents/coreEngineeringLabAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'evaluate_core_engineering_lab',
      stage: 'practical_assessment',
      serviceModule: 'server/agents/coreEngineeringLabAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
    {
      name: 'discover_learning_resources',
      stage: 'learning_roadmap',
      serviceModule: 'server/agents/resourceDiscoveryAgent.ts',
      available: geminiReady,
      status: geminiReady ? 'ready' : 'requires_configuration',
      requiresApproval: false,
      missingEnvVars: geminiReady ? [] : ['GEMINI_API_KEY'],
    },
  ];
}

// Strict Zod schemas for validating every Gemini tool call argument before execution
const ToolInputSchemas = {
  analyse_resume: z.object({
    forceRerun: z.boolean().optional().default(false),
  }),
  generate_assessment: z.object({
    focusReason: z.string().trim().min(2).max(300).default('Verify unverified resume claims'),
    targetSkills: z.array(z.string().trim().min(1).max(80)).max(6).optional(),
    difficultyOverride: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  }),
  evaluate_assessment: z.object({
    submissions: z
      .array(
        z.object({
          questionId: z.string().min(1).max(80),
          skillTested: z.string().min(1).max(100),
          format: z.string().min(1).max(50).default('problem-solving'),
          title: z.string().min(1).max(200),
          prompt: z.string().min(1).max(1000),
          points: z.number().min(1).max(50).default(20),
          expectedAnswerOrTokens: z.string().max(500).default('Practical accuracy and clarity'),
          studentResponse: z.string().min(1).max(4000),
        })
      )
      .max(10)
      .optional(),
  }),
  search_job_market: z.object({
    roleQuery: z.string().trim().min(2).max(120).optional(),
  }),
  search_employers: z.object({
    roleQuery: z.string().trim().min(2).max(120).optional(),
  }),
  analyse_skill_gaps: z.object({
    reason: z.string().trim().min(2).max(300).default('Compare claimed, demonstrated, and market skills'),
  }),
  recommend_project: z.object({
    rationale: z.string().trim().min(2).max(300).default('Prescribe practical capstone for top priority skill gap'),
  }),
  generate_learning_roadmap: z.object({
    adaptationReason: z.string().trim().min(2).max(300).default('Build adaptive 30/60/90-day career roadmap'),
  }),
  update_student_skill_profile: z.object({
    skills: z
      .array(
        z.object({
          skillName: z.string().trim().min(1).max(100),
          category: z.string().trim().max(80).optional(),
          // Tool cannot self-promote to 'verified' without evaluated project proof
          status: z.enum(['self_reported', 'developing']),
          evidenceSource: z.string().trim().min(2).max(240),
        })
      )
      .min(1)
      .max(12),
  }),
  create_learning_tasks: z.object({
    tasks: z
      .array(
        z.object({
          title: z.string().trim().min(3).max(180),
          description: z.string().trim().max(500).optional().default(''),
          skillFocus: z.string().trim().min(1).max(100),
          priority: z.enum(['Critical', 'High', 'Moderate']).optional().default('High'),
          estimatedHours: z.string().trim().max(40).optional().default('2-4 hrs'),
        })
      )
      .min(1)
      .max(6),
  }),
  update_project_milestone: z.object({
    milestoneId: z.string().trim().min(1).max(100),
    completed: z.boolean(),
    note: z.string().trim().max(300).optional(),
  }),
  evaluate_project_submission: z.object({
    projectTitle: z.string().trim().min(2).max(200),
    submissionSummary: z.string().trim().min(20).max(5000),
    completedMilestones: z.array(z.string().max(180)).max(12).optional().default([]),
    artifactUrl: z.string().trim().max(400).optional(),
  }),
  monitor_student_progress: z.object({
    triggerEvent: z.string().trim().min(2).max(120).optional().default('Agent progress check'),
  }),
  generate_circuit_exercise: z.object({
    topicFocus: z.string().trim().max(160).optional(),
    difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  }),
  evaluate_circuit_design: z.object({
    exerciseTitle: z.string().trim().min(2).max(200),
    circuitCategory: z.string().trim().max(100).optional().default('Circuit Analysis'),
    selectedComponents: z.array(z.string().max(100)).max(25).optional().default([]),
    netlistOrDesign: z.string().trim().min(15).max(6000),
    simulationResultsText: z.string().trim().max(4000).optional(),
  }),
  generate_career_readiness_report: z.object({
    reason: z.string().trim().max(240).optional().default('Generate evidence-based career readiness report'),
  }),
  trigger_n8n_workflow: z.object({
    eventType: z
      .enum(['assessment_completed', 'project_verified', 'career_readiness_generated', 'study_reminder'])
      .default('study_reminder'),
    summary: z.string().trim().min(5).max(500),
  }),
  generate_core_engineering_lab: z.object({
    topicFocus: z.string().trim().max(160).optional(),
    difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  }),
  evaluate_core_engineering_lab: z.object({
    exerciseTitle: z.string().trim().min(2).max(200),
    labCategory: z.string().trim().max(120).optional().default('Structural & Mechanical Design'),
    selectedMaterialsOrStandards: z.array(z.string().max(120)).max(20).optional().default([]),
    designSolution: z.string().trim().min(15).max(6000),
    calculationsOrMeasurements: z.string().trim().max(4000).optional(),
  }),
  discover_learning_resources: z.object({
    targetSkills: z.array(z.string().trim().min(1).max(100)).max(5).optional().default([]),
    difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  }),
};

function sanitizeSafeHttpUrl(url?: string): string | undefined {
  if (!url?.trim()) return undefined;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export const AGENT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'analyse_resume',
    description:
      'Analyse the student resume via Resume Intelligence to classify claimed technical & soft skills, surface missing evidence or ambiguities, and recommend skills to test practically. Never marks resume claims as verified.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        forceRerun: {
          type: Type.BOOLEAN,
          description: 'Set true only when explicitly asked to re-analyse an already completed resume.',
        },
      },
    },
  },
  {
    name: 'generate_assessment',
    description:
      'Generate branch-specific adaptive practical engineering assessment questions (ECE, EEE, Mechanical, Civil, CS/IT, or Custom) tuned to previous assessment performance, skill level, interests, and gaps.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        focusReason: {
          type: Type.STRING,
          description: 'Brief reason describing which skills or weaknesses need practical verification.',
        },
        targetSkills: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional list of specific claimed or weak skills to prioritize.',
        },
        difficultyOverride: {
          type: Type.STRING,
          description: 'Optional explicit difficulty level: Foundational, Intermediate, or Advanced.',
        },
      },
      required: ['focusReason'],
    },
  },
  {
    name: 'evaluate_assessment',
    description:
      'Evaluate submitted student assessment answers across conceptual understanding, practical application, problem-solving, and technical reasoning, persisting scores and updating progress. Only invoke when actual student answers are provided.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        submissions: {
          type: Type.ARRAY,
          description: 'Actual student responses to evaluate.',
          items: {
            type: Type.OBJECT,
            properties: {
              questionId: { type: Type.STRING },
              skillTested: { type: Type.STRING },
              format: { type: Type.STRING },
              title: { type: Type.STRING },
              prompt: { type: Type.STRING },
              points: { type: Type.NUMBER },
              expectedAnswerOrTokens: { type: Type.STRING },
              studentResponse: { type: Type.STRING },
            },
            required: ['questionId', 'skillTested', 'title', 'prompt', 'studentResponse'],
          },
        },
      },
    },
  },
  {
    name: 'search_job_market',
    description:
      'Query the dedicated Olostep backend Market Intelligence service for live job postings and frequently demanded skills. If OLOSTEP_API_KEY is not configured, reports unconfigured honestly without fabricating job postings.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        roleQuery: {
          type: Type.STRING,
          description: 'Target role title to research in live job listings.',
        },
      },
      required: ['roleQuery'],
    },
  },
  {
    name: 'search_employers',
    description:
      'Query the dedicated Crustdata backend Employer Intelligence service for verified company hiring signals and skill requirements. If CRUSTDATA_API_KEY is not configured, reports unconfigured honestly without fabricating hiring claims.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        roleQuery: {
          type: Type.STRING,
          description: 'Target role to match with employer hiring records.',
        },
      },
      required: ['roleQuery'],
    },
  },
  {
    name: 'analyse_skill_gaps',
    description:
      'Run the Three-Way Skill Gap Reasoning Engine comparing Claimed (Resume), Demonstrated (Assessment), and Market-Demanded skills across 4 categories while distinguishing absence of evidence from lack of ability.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: 'Why the three-way skill gap comparison is being executed.',
        },
      },
      required: ['reason'],
    },
  },
  {
    name: 'recommend_project',
    description:
      'Prescribe a branch-relevant practical engineering project (with problem statement, components/tools/software, milestones, expected outcome, and evaluation criteria) targeting verified weaknesses, and create a student approval request before replacing the active workspace project.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        rationale: {
          type: Type.STRING,
          description: 'Evidence-based rationale for recommending a practical project.',
        },
      },
      required: ['rationale'],
    },
  },
  {
    name: 'generate_learning_roadmap',
    description:
      'Generate or adapt a 30/60/90-day career development roadmap grounded in branch skills, verified gaps, completed tasks/projects, and weekly study pace, creating a student approval request before replacing the active roadmap.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        adaptationReason: {
          type: Type.STRING,
          description: 'Why the 30/60/90-day roadmap is being generated or adapted.',
        },
      },
      required: ['adaptationReason'],
    },
  },
  {
    name: 'update_student_skill_profile',
    description:
      'Record self-reported or developing skills into the student’s persistent 4-tier skill profile. Never fabricates demonstrated or verified status.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        skills: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skillName: { type: Type.STRING },
              category: { type: Type.STRING },
              status: { type: Type.STRING, description: 'Either self_reported or developing.' },
              evidenceSource: { type: Type.STRING },
            },
            required: ['skillName', 'status', 'evidenceSource'],
          },
        },
      },
      required: ['skills'],
    },
  },
  {
    name: 'create_learning_tasks',
    description:
      'Create concrete, deduplicated personalised learning tasks targeting the student’s identified weaknesses and save them to their persistent workspace.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tasks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              skillFocus: { type: Type.STRING },
              priority: { type: Type.STRING, description: 'Critical, High, or Moderate' },
              estimatedHours: { type: Type.STRING },
            },
            required: ['title', 'skillFocus'],
          },
        },
      },
      required: ['tasks'],
    },
  },
  {
    name: 'update_project_milestone',
    description:
      'Mark a milestone on the student’s active engineering project as completed or incomplete in persistent storage.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        milestoneId: { type: Type.STRING },
        completed: { type: Type.BOOLEAN },
        note: { type: Type.STRING },
      },
      required: ['milestoneId', 'completed'],
    },
  },
  {
    name: 'evaluate_project_submission',
    description:
      'Evaluate an actual student-submitted practical project against rubric criteria, record the evaluation in persistent history, and promote proven skills to Verified status. Only invoke when the student has actually submitted project evidence.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectTitle: { type: Type.STRING },
        submissionSummary: { type: Type.STRING },
        completedMilestones: { type: Type.ARRAY, items: { type: Type.STRING } },
        artifactUrl: { type: Type.STRING },
      },
      required: ['projectTitle', 'submissionSummary'],
    },
  },
  {
    name: 'monitor_student_progress',
    description:
      'Autonomously compare previous vs current assessment scores, acquired/verified skills, completed projects, weak-area improvements, and remaining gaps from persistent student history.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        triggerEvent: { type: Type.STRING },
      },
    },
  },
  {
    name: 'generate_circuit_exercise',
    description:
      'Generate a practical electronics, circuit analysis, microcontroller (Arduino/ESP32/STM32), VLSI/Verilog, control, or power electronics troubleshooting exercise for ECE/EEE/Instrumentation/Mechatronics students.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topicFocus: { type: Type.STRING },
        difficulty: { type: Type.STRING, description: 'Foundational, Intermediate, or Advanced' },
      },
    },
  },
  {
    name: 'evaluate_circuit_design',
    description:
      'Evaluate a student-submitted circuit design, component list, SPICE netlist, or measurement log analytically (never faking an unconnected simulation engine) and persist verified skills.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        exerciseTitle: { type: Type.STRING },
        circuitCategory: { type: Type.STRING },
        selectedComponents: { type: Type.ARRAY, items: { type: Type.STRING } },
        netlistOrDesign: { type: Type.STRING },
        simulationResultsText: { type: Type.STRING },
      },
      required: ['exerciseTitle', 'netlistOrDesign'],
    },
  },
  {
    name: 'generate_career_readiness_report',
    description:
      'Generate Step 6 evidence-based Career Readiness Report analyzing persisted skills, assessments, projects, engineering branch, and semester against target engineering roles, missing competencies, internships, and reassessment plans.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: { type: Type.STRING },
      },
    },
  },
  {
    name: 'trigger_n8n_workflow',
    description:
      'Trigger an external n8n automation/notification webhook if N8N_WEBHOOK_URL is configured on the server; reports unconfigured honestly without fabricating delivery.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        eventType: { type: Type.STRING },
        summary: { type: Type.STRING },
      },
      required: ['eventType', 'summary'],
    },
  },
  {
    name: 'generate_core_engineering_lab',
    description:
      'Generate a practical Mechanical, Civil, Chemical, Biotechnology, or Aerospace engineering design, structural analysis, material selection, bioprocess, or propulsion lab exercise with quantitative SI parameters.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        topicFocus: { type: Type.STRING },
        difficulty: { type: Type.STRING, description: 'Foundational, Intermediate, or Advanced' },
      },
    },
  },
  {
    name: 'evaluate_core_engineering_lab',
    description:
      'Evaluate a student-submitted Mechanical, Civil, Chemical, Biotech, or Aerospace calculation/design solution for physics accuracy, unit consistency, safety factors, and code compliance without pretending to run ANSYS/ETABS.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        exerciseTitle: { type: Type.STRING },
        labCategory: { type: Type.STRING },
        selectedMaterialsOrStandards: { type: Type.ARRAY, items: { type: Type.STRING } },
        designSolution: { type: Type.STRING },
        calculationsOrMeasurements: { type: Type.STRING },
      },
      required: ['exerciseTitle', 'designSolution'],
    },
  },
  {
    name: 'discover_learning_resources',
    description:
      'Discover high-quality free courses, official engineering docs, technical tutorials, research papers, and engineering handbooks for the student’s branch and skill gaps (using live Olostep open-courseware lookup when configured).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        difficulty: { type: Type.STRING, description: 'Foundational, Intermediate, or Advanced' },
      },
    },
  },
];

const ORDERED_STAGES: WorkflowStageId[] = [
  'resume_intelligence',
  'practical_assessment',
  'market_intelligence',
  'employer_intelligence',
  'skill_gap_reasoning',
  'project_recommendation',
  'learning_roadmap',
];

export function determineNextRequiredAction(
  session: PersistedAgentSession,
  snapshot?: Partial<StudentWorkspaceSnapshot>
): NextActionPlan {
  const st = session.stageStatuses;
  const intel = session.studentIntelligence;
  const completedStages = ORDERED_STAGES.filter((s) => st[s] === 'completed');
  const pendingStages = ORDERED_STAGES.filter((s) => st[s] !== 'completed');
  const awaitingApprovalCount = session.pendingApprovals.filter(
    (a) => a.status === 'pending'
  ).length;

  const missingInformation: string[] = [];
  if (!intel?.profile?.engineeringBranch && !snapshot?.engineeringBranch) {
    missingInformation.push('Engineering branch & career goals have not been confirmed yet.');
  }
  if (!snapshot?.resumeTextExcerpt?.trim() && !session.memory.resumeAnalysis) {
    missingInformation.push('Resume text or PDF has not been analysed yet.');
  }
  const demonstratedCount =
    Object.keys(snapshot?.demonstratedBySkill ?? {}).length +
    (intel?.assessmentHistory?.length ?? 0);
  if (demonstratedCount === 0 && !session.memory.latestAssessment?.evaluation) {
    missingInformation.push('No practical assessment scores recorded yet; resume skills remain unverified self-reported claims.');
  }
  if ((intel?.projectSubmissions?.length ?? 0) === 0) {
    missingInformation.push('No evaluated project submissions yet; skills are not yet promoted to Verified capstone status.');
  }
  if (!getOlostepServerStatus().configured) {
    missingInformation.push('Live Olostep market retrieval requires OLOSTEP_API_KEY (using labeled benchmark dataset for gap comparisons).');
  }
  if (!getCrustdataServerStatus().configured) {
    missingInformation.push('Live Crustdata employer hiring signals require CRUSTDATA_API_KEY.');
  }

  if (awaitingApprovalCount > 0) {
    const firstPending = session.pendingApprovals.find((a) => a.status === 'pending');
    return {
      nextStage:
        firstPending?.actionType === 'apply_roadmap_adaptation'
          ? 'learning_roadmap'
          : 'project_recommendation',
      recommendedTool: null,
      reason: `Student approval required for: ${firstPending?.title ?? 'proposed career update'}.`,
      missingInformation,
      completedStages,
      pendingStages,
      awaitingApprovalCount,
    };
  }

  if (st.resume_intelligence !== 'completed') {
    return {
      nextStage: 'resume_intelligence',
      recommendedTool: 'analyse_resume',
      reason: 'Analyse the student resume first to classify claimed skills and detect missing evidence.',
      missingInformation,
      completedStages,
      pendingStages,
      awaitingApprovalCount,
    };
  }

  if (st.practical_assessment !== 'completed') {
    return {
      nextStage: 'practical_assessment',
      recommendedTool: 'generate_assessment',
      reason: 'Prepare a branch-adaptive practical assessment to verify claimed skills with demonstrated evidence.',
      missingInformation,
      completedStages,
      pendingStages,
      awaitingApprovalCount,
    };
  }

  if (st.skill_gap_reasoning !== 'completed') {
    return {
      nextStage: 'skill_gap_reasoning',
      recommendedTool: 'analyse_skill_gaps',
      reason: 'Compare claimed resume skills, demonstrated assessment scores, and industry expectations to rank priority gaps.',
      missingInformation,
      completedStages,
      pendingStages,
      awaitingApprovalCount,
    };
  }

  if (st.project_recommendation !== 'completed') {
    return {
      nextStage: 'project_recommendation',
      recommendedTool: 'recommend_project',
      reason: 'Prescribe a branch-relevant practical project targeting verified weaknesses and request student approval.',
      missingInformation,
      completedStages,
      pendingStages,
      awaitingApprovalCount,
    };
  }

  if (st.learning_roadmap !== 'completed') {
    return {
      nextStage: 'learning_roadmap',
      recommendedTool: 'generate_learning_roadmap',
      reason: 'Build an adaptive 30/60/90-day engineering roadmap aligned to verified gaps, study pace, and progress.',
      missingInformation,
      completedStages,
      pendingStages,
      awaitingApprovalCount,
    };
  }

  return {
    nextStage: 'complete',
    recommendedTool: 'monitor_student_progress',
    reason: 'Core workflow complete. Submit evaluated project work or take an adaptive follow-up assessment to track longitudinal improvement.',
    missingInformation,
    completedStages,
    pendingStages,
    awaitingApprovalCount,
  };
}

function createApproval(
  actionType: AgentApprovalRequest['actionType'],
  title: string,
  rationale: string,
  impactSummary: string,
  payload: Record<string, unknown>
): AgentApprovalRequest {
  return {
    id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actionType,
    title,
    rationale,
    impactSummary,
    payload,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}

function getEffectiveBranch(
  session: PersistedAgentSession,
  snapshot: StudentWorkspaceSnapshot
): {
  branchId: EngineeringBranchId;
  customBranchName?: string;
  customSkillCategories?: string[];
  currentSkillLevel: SkillLevel;
  technicalInterests: string[];
  careerGoals: string;
} {
  const persistedProfile = session.studentIntelligence?.profile;
  const resolvedBranch = resolveEffectiveBranchFromProfile({
    academicCategory: snapshot.academicCategory ?? persistedProfile?.academicCategory,
    degree: snapshot.degree ?? persistedProfile?.degree,
    discipline: snapshot.discipline ?? persistedProfile?.discipline,
    specialisation: snapshot.specialisation ?? persistedProfile?.specialisation,
    customBranchName: snapshot.customBranchName ?? persistedProfile?.customBranchName,
    engineeringBranch:
      snapshot.engineeringBranch ??
      persistedProfile?.engineeringBranch ??
      session.memory.engineeringBranch,
  });
  return {
    branchId: resolvedBranch ?? 'other',
    customBranchName: snapshot.customBranchName ?? persistedProfile?.customBranchName,
    customSkillCategories:
      snapshot.customSkillCategories?.length
        ? snapshot.customSkillCategories
        : persistedProfile?.customSkillCategories,
    currentSkillLevel: resolveEffectiveSkillLevel(
      persistedProfile,
      snapshot.currentSkillLevel
    ),
    technicalInterests:
      snapshot.technicalInterests?.length
        ? snapshot.technicalInterests
        : persistedProfile?.technicalInterests ?? [],
    careerGoals: snapshot.careerGoals ?? persistedProfile?.careerGoals ?? '',
  };
}

async function executeAgentTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  session: PersistedAgentSession,
  snapshot: StudentWorkspaceSnapshot
): Promise<{
  updatedSession: PersistedAgentSession;
  toolResult: Record<string, unknown>;
  summary: string;
  sources?: Array<{ title: string; url?: string; note?: string }>;
}> {
  let next = session;
  const branchInfo = getEffectiveBranch(next, snapshot);
  const branchCtx = resolveBranchContext(
    branchInfo.branchId,
    branchInfo.customBranchName,
    branchInfo.customSkillCategories
  );
  const persistedProfile = next.studentIntelligence.profile;
  const effectiveAcademicProfile: Partial<StudentProfileRecord> = {
    ...(persistedProfile ?? {}),
    fullName: persistedProfile?.fullName || snapshot.studentName,
    university: persistedProfile?.university || snapshot.university,
    academicCategory: snapshot.academicCategory ?? persistedProfile?.academicCategory ?? 'engineering',
    degree: snapshot.degree ?? persistedProfile?.degree,
    discipline: snapshot.discipline ?? persistedProfile?.discipline,
    specialisation: snapshot.specialisation ?? persistedProfile?.specialisation,
    existingSkills: snapshot.existingSkills?.length
      ? snapshot.existingSkills
      : persistedProfile?.existingSkills ?? [],
    learningInterests: snapshot.learningInterests?.length
      ? snapshot.learningInterests
      : persistedProfile?.learningInterests ?? branchInfo.technicalInterests,
    careerAspirations: snapshot.careerAspirations ?? persistedProfile?.careerAspirations,
    careerGoals: snapshot.careerGoals ?? persistedProfile?.careerGoals ?? '',
    engineeringBranch: branchInfo.branchId,
    customBranchName: branchInfo.customBranchName,
    customSkillCategories: branchInfo.customSkillCategories,
    currentSkillLevel: branchInfo.currentSkillLevel,
    learningLevelPreference: branchInfo.currentSkillLevel,
  };
  const academicCtx = resolveUniversalAcademicContext(effectiveAcademicProfile);
  const domainDisplayName = academicCtx.isEngineering
    ? branchCtx.displayName
    : `${academicCtx.categoryName} (${academicCtx.displayLabel})`;
  const domainSkillCategories = academicCtx.isEngineering
    ? branchCtx.skillCategories
    : academicCtx.skillCategories;

  switch (toolName) {
    case 'analyse_resume': {
      const parsedArgs = ToolInputSchemas.analyse_resume.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for analyse_resume.' },
          summary: 'Validation rejected malformed analyse_resume arguments.',
        };
      }

      const force = parsedArgs.data.forceRerun;
      if (
        next.stageStatuses.resume_intelligence === 'completed' &&
        !force &&
        next.memory.resumeAnalysis
      ) {
        return {
          updatedSession: next,
          toolResult: {
            skipped: true,
            reason: 'Resume Intelligence already completed for current session.',
            claimedCount: next.memory.resumeAnalysis.claimedTechnicalSkills.length,
            missingEvidence: next.memory.resumeAnalysis.missingEvidenceAndAmbiguities,
            recommendedAssessmentFocus: next.memory.resumeAnalysis.recommendedAssessmentFocus,
          },
          summary: 'Used persisted Resume Intelligence results (skipped duplicate analysis).',
        };
      }

      next = appendSessionActivity(
        next,
        'resume_intelligence',
        'Analysing uploaded resume',
        `Inspecting "${snapshot.resumeFileName}" for self-reported skills and missing evidence.`,
        'started',
        toolName
      );

      const analysis = await runResumeIntelligenceAgent({
        fileName: snapshot.resumeFileName,
        targetRoleTitle: `${snapshot.roleTitle} (${branchCtx.displayName})`,
        resumeText: snapshot.resumeTextExcerpt,
      });

      const reconciledSkills = upsertStudentSkills(
        next.studentIntelligence.skillProfile,
        analysis.claimedTechnicalSkills.map((s) => ({
          skillName: s.name,
          category: s.category,
          engineeringBranch: branchInfo.branchId,
          status: 'self_reported' as const,
          claimedScore: 0,
          evidenceSource: `Resume (${s.sourceSection}) — Self-Reported (Not Assessed)`,
        }))
      );

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, resume_intelligence: 'completed' },
        memory: {
          ...next.memory,
          resumeAnalysis: {
            ...analysis,
            fileName: snapshot.resumeFileName,
            analyzedAt: new Date().toISOString(),
          },
        },
        studentIntelligence: {
          ...next.studentIntelligence,
          skillProfile: reconciledSkills,
        },
      };

      const progressSnap = computeAutonomousProgressSnapshot(next, 'resume_analysis');
      next.studentIntelligence.latestProgress = progressSnap;
      next.studentIntelligence.progressSnapshots = [
        progressSnap,
        ...next.studentIntelligence.progressSnapshots,
      ].slice(0, 15);

      next = appendSessionActivity(
        next,
        'resume_intelligence',
        'Extracted self-reported skills',
        `Classified ${analysis.claimedTechnicalSkills.length} self-reported technical skills and flagged ${analysis.missingEvidenceAndAmbiguities.length} evidence gaps.`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          claimedCount: analysis.claimedTechnicalSkills.length,
          claimedTechnicalSkills: analysis.claimedTechnicalSkills.map((s) => s.name),
          missingEvidenceAndAmbiguities: analysis.missingEvidenceAndAmbiguities,
          recommendedAssessmentFocus: analysis.recommendedAssessmentFocus,
          summary: analysis.extractionSummary,
        },
        summary: `Extracted ${analysis.claimedTechnicalSkills.length} self-reported skills & flagged ${analysis.missingEvidenceAndAmbiguities.length} ambiguities.`,
      };
    }

    case 'generate_assessment': {
      const parsedArgs = ToolInputSchemas.generate_assessment.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for generate_assessment.' },
          summary: 'Validation rejected malformed generate_assessment arguments.',
        };
      }

      const adaptive = determineAdaptiveDifficulty(next);
      const targetDifficulty = parsedArgs.data.difficultyOverride ?? adaptive.difficulty;
      const latestScore = next.studentIntelligence.assessmentHistory[0]?.percentage ?? null;

      next = appendSessionActivity(
        next,
        'practical_assessment',
        'Preparing branch-adaptive practical assessment',
        `Designing ${targetDifficulty} questions for ${branchCtx.displayName} (${parsedArgs.data.focusReason}).`,
        'started',
        toolName
      );

      const weakSkills = Array.from(
        new Set([
          ...Object.entries(snapshot.demonstratedBySkill)
            .filter(([, score]) => score < 72)
            .map(([skill]) => skill),
          ...next.studentIntelligence.skillProfile
            .filter((s) => s.status === 'developing')
            .map((s) => s.skillName),
          ...(next.studentIntelligence.assessmentHistory[0]?.weaknesses ?? []),
        ])
      );
      const strongSkills = Array.from(
        new Set([
          ...Object.entries(snapshot.demonstratedBySkill)
            .filter(([, score]) => score >= 72)
            .map(([skill]) => skill),
          ...next.studentIntelligence.skillProfile
            .filter((s) => s.status === 'verified' || s.status === 'demonstrated')
            .map((s) => s.skillName),
        ])
      );
      const claimedList =
        parsedArgs.data.targetSkills && parsedArgs.data.targetSkills.length > 0
          ? parsedArgs.data.targetSkills
          : snapshot.claimedSkills.length > 0
            ? snapshot.claimedSkills.map((s) => s.name)
            : academicCtx.existingSkills.length > 0
              ? academicCtx.existingSkills
              : domainSkillCategories.slice(0, 5);

      const generated = await generateAdaptiveAssessmentAgent({
        roleTitle: academicCtx.isEngineering ? snapshot.roleTitle : academicCtx.displayLabel,
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        customSkillCategories: branchInfo.customSkillCategories,
        currentSkillLevel: branchInfo.currentSkillLevel,
        technicalInterests: academicCtx.learningInterests,
        careerGoals: academicCtx.careerGoalsSummary || branchInfo.careerGoals,
        academicProfile: effectiveAcademicProfile,
        targetDifficulty,
        previousAssessmentScore: latestScore,
        claimedSkills: claimedList,
        previousWeakSkills: weakSkills,
        previousStrongSkills: strongSkills,
      });

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, practical_assessment: 'completed' },
        memory: {
          ...next.memory,
          latestAssessment: {
            ...(next.memory.latestAssessment ?? {}),
            generatedAdaptiveSet: generated,
            generatedAt: new Date().toISOString(),
          },
        },
        studentIntelligence: {
          ...next.studentIntelligence,
          aiRecommendations: recordAiRecommendation(next.studentIntelligence.aiRecommendations, {
            recommendationType: 'assessment',
            title: `${targetDifficulty} Adaptive Assessment (${domainDisplayName})`,
            rationale: generated.adaptationRationale,
            targetSkills: generated.questions.map((q) => q.skillTested),
            outcome: 'pending',
          }),
        },
      };
      next = appendSessionActivity(
        next,
        'practical_assessment',
        'Adaptive assessment ready',
        `Generated ${generated.questions.length} ${targetDifficulty} ${domainDisplayName} tasks.`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          discipline: domainDisplayName,
          targetDifficulty,
          questionCount: generated.questions.length,
          skillsTargeted: generated.questions.map((q) => q.skillTested),
          adaptationRationale: generated.adaptationRationale,
        },
        summary: `Prepared ${generated.questions.length} ${targetDifficulty} ${domainDisplayName} questions.`,
      };
    }

    case 'evaluate_assessment': {
      const parsedArgs = ToolInputSchemas.evaluate_assessment.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid submissions payload for evaluate_assessment.' },
          summary: 'Validation rejected malformed evaluate_assessment arguments.',
        };
      }

      const submissions = parsedArgs.data.submissions ?? [];
      if (submissions.length === 0) {
        return {
          updatedSession: next,
          toolResult: {
            status: 'no_submissions_provided',
            existingDemonstratedScores: snapshot.demonstratedBySkill,
            recordedAttemptsCount: next.studentIntelligence.assessmentHistory.length,
            message:
              'No new student assessment submissions were provided to grade. SkillPilot never fabricates assessment results; direct the student to the Assessments page to submit answers.',
          },
          summary: 'No new submissions provided; referenced existing verified records without fabrication.',
        };
      }

      next = appendSessionActivity(
        next,
        'practical_assessment',
        'Evaluating assessment submissions',
        `Grading ${submissions.length} practical response(s) across conceptual, practical, problem-solving, and technical reasoning dimensions.`,
        'started',
        toolName
      );

      const previousScore = next.studentIntelligence.assessmentHistory[0]?.percentage ?? null;
      const evaluation = await evaluateAssessmentAgent({
        roleTitle: academicCtx.isEngineering ? snapshot.roleTitle : academicCtx.displayLabel,
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        academicProfile: effectiveAcademicProfile,
        claimedSkills: snapshot.claimedSkills.map((s) => s.name),
        previousAssessmentScore: previousScore,
        submissions,
      });

      const completedAt = new Date().toISOString();
      const fingerprint = computeDedupFingerprint({
        roleId: snapshot.roleId,
        branch: branchInfo.branchId,
        submissions: submissions.map((s) => ({ id: s.questionId, resp: s.studentResponse })),
      });

      const historyRecord: AssessmentHistoryRecord = {
        id: `asmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fingerprint,
        roleId: snapshot.roleId,
        roleTitle: snapshot.roleTitle,
        engineeringBranch: branchInfo.branchId,
        difficultyLevel: determineAdaptiveDifficulty(next).difficulty,
        totalScore: evaluation.totalScore,
        maxScore: evaluation.maxScore,
        percentage: evaluation.percentage,
        dimensionScores: evaluation.dimensionScores,
        strengths: evaluation.strengths,
        weaknesses: evaluation.weaknesses,
        demonstratedSkills: evaluation.demonstratedSkills,
        questionsAndAnswers: submissions.map((sub) => {
          const fb = evaluation.questionFeedback.find((f) => f.questionId === sub.questionId);
          return {
            questionId: sub.questionId,
            skillTested: sub.skillTested,
            title: sub.title,
            prompt: sub.prompt,
            studentResponse: sub.studentResponse,
            isCorrect: fb?.isCorrect ?? false,
            scoreAwarded: fb?.scoreAwarded ?? 0,
            maxPoints: sub.points,
            feedback: fb?.feedback ?? '',
          };
        }),
        nextAdaptationSuggestion: evaluation.nextAdaptationSuggestion,
        completedAt,
      };

      const { history: updatedHistory } = appendAssessmentHistoryDedup(
        next.studentIntelligence.assessmentHistory,
        historyRecord
      );

      const updatedSkills = upsertStudentSkills(
        next.studentIntelligence.skillProfile,
        evaluation.demonstratedSkills.map((d) => ({
          skillName: d.skill,
          engineeringBranch: branchInfo.branchId,
          status: d.score >= 70 ? ('demonstrated' as const) : ('developing' as const),
          demonstratedScore: d.score,
          evidenceSource: `Practical Assessment (${completedAt.slice(0, 10)}): ${d.evidenceSummary}`,
        }))
      );

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, practical_assessment: 'completed' },
        memory: {
          ...next.memory,
          latestAssessment: {
            ...(next.memory.latestAssessment ?? {}),
            evaluation,
            evaluatedAt: completedAt,
          },
        },
        studentIntelligence: {
          ...next.studentIntelligence,
          assessmentHistory: updatedHistory,
          skillProfile: updatedSkills,
        },
      };

      const progressSnap = computeAutonomousProgressSnapshot(next, 'assessment_evaluated');
      next.studentIntelligence.latestProgress = progressSnap;
      next.studentIntelligence.progressSnapshots = [
        progressSnap,
        ...next.studentIntelligence.progressSnapshots,
      ].slice(0, 15);

      await Promise.all([
        persistAssessmentRecordToSupabase(next.studentId, next.userId, historyRecord),
        persistProgressSnapshotToSupabase(next.studentId, next.userId, progressSnap),
      ]);

      next = appendSessionActivity(
        next,
        'practical_assessment',
        'Assessment graded & progress updated',
        `Scored ${evaluation.percentage}% (${progressSnap.scoreDelta !== null ? `${progressSnap.scoreDelta >= 0 ? '+' : ''}${progressSnap.scoreDelta}% vs prior` : 'baseline'}).`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          percentage: evaluation.percentage,
          dimensionScores: evaluation.dimensionScores,
          strengths: evaluation.strengths,
          weaknesses: evaluation.weaknesses,
          recommendedNextDifficulty: evaluation.recommendedNextDifficulty,
          demonstratedSkills: evaluation.demonstratedSkills,
          untestedOrNeedsFurtherTesting: evaluation.untestedOrNeedsFurtherTesting,
          progressDelta: progressSnap,
        },
        summary: `Evaluated ${submissions.length} submission(s) (${evaluation.percentage}%) and updated progress.`,
      };
    }

    case 'search_job_market': {
      const parsedArgs = ToolInputSchemas.search_job_market.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for search_job_market.' },
          summary: 'Validation rejected malformed search_job_market arguments.',
        };
      }

      const roleQuery = parsedArgs.data.roleQuery || snapshot.roleTitle;
      next = appendSessionActivity(
        next,
        'market_intelligence',
        'Researching job requirements (Olostep)',
        `Querying backend Olostep service for "${roleQuery}".`,
        'started',
        toolName
      );

      const marketResult = await runOlostepMarketResearch(roleQuery);
      const stageStatus: PersistedAgentSession['stageStatuses']['market_intelligence'] =
        marketResult.status === 'live'
          ? 'completed'
          : marketResult.status === 'unconfigured'
            ? 'blocked_unconfigured'
            : 'error';

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, market_intelligence: stageStatus },
        memory: {
          ...next.memory,
          marketResearch: marketResult as unknown as Record<string, unknown>,
        },
      };

      next = appendSessionActivity(
        next,
        'market_intelligence',
        marketResult.status === 'live'
          ? 'Live market evidence retrieved'
          : 'Olostep API not configured',
        marketResult.message,
        marketResult.status === 'live' ? 'completed' : 'warning',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          status: marketResult.status,
          message: marketResult.message,
          requiredConfig: marketResult.requiredConfig,
          extractedSkillsCount: marketResult.extractedSkills.length,
          sources: marketResult.sources,
        },
        summary: marketResult.message,
        sources: marketResult.sources.map((s) => ({
          title: s.title,
          url: s.url,
          note: `Retrieved ${s.retrievedAt}`,
        })),
      };
    }

    case 'search_employers': {
      const parsedArgs = ToolInputSchemas.search_employers.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for search_employers.' },
          summary: 'Validation rejected malformed search_employers arguments.',
        };
      }

      const roleQuery = parsedArgs.data.roleQuery || snapshot.roleTitle;
      next = appendSessionActivity(
        next,
        'employer_intelligence',
        'Querying employer hiring signals (Crustdata)',
        `Checking Crustdata backend adapter for "${roleQuery}".`,
        'started',
        toolName
      );

      const gapSkills =
        next.memory.skillGapReport?.items.slice(0, 4).map((i) => i.skill) ??
        snapshot.claimedSkills.slice(0, 4).map((s) => s.name);

      const employerResult = await runCrustdataEmployerResearch(roleQuery, gapSkills);
      const stageStatus: PersistedAgentSession['stageStatuses']['employer_intelligence'] =
        employerResult.status === 'live'
          ? 'completed'
          : employerResult.status === 'unconfigured'
            ? 'blocked_unconfigured'
            : 'error';

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, employer_intelligence: stageStatus },
        memory: {
          ...next.memory,
          employerResearch: employerResult as unknown as Record<string, unknown>,
        },
      };

      next = appendSessionActivity(
        next,
        'employer_intelligence',
        employerResult.status === 'live'
          ? 'Employer hiring records retrieved'
          : 'Crustdata API not configured',
        employerResult.message,
        employerResult.status === 'live' ? 'completed' : 'warning',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          status: employerResult.status,
          message: employerResult.message,
          requiredConfig: employerResult.requiredConfig,
          companiesRetrieved: employerResult.companies.length,
        },
        summary: employerResult.message,
        sources: employerResult.companies.map((c) => ({
          title: `${c.name} (${c.hiringSignal ?? 'Crustdata'})`,
          url: c.sourceUrl,
          note: `Retrieved ${employerResult.retrievedAt}`,
        })),
      };
    }

    case 'analyse_skill_gaps': {
      const parsedArgs = ToolInputSchemas.analyse_skill_gaps.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for analyse_skill_gaps.' },
          summary: 'Validation rejected malformed analyse_skill_gaps arguments.',
        };
      }

      next = appendSessionActivity(
        next,
        'skill_gap_reasoning',
        'Comparing skill evidence',
        `Triangulating Claimed, Demonstrated, and Industry Demand for ${branchCtx.displayName}.`,
        'started',
        toolName
      );

      const hasLiveMarket =
        (
          next.memory.marketResearch as
            | { status?: string; extractedSkills?: Array<{ skill: string }> }
            | undefined
        )?.status === 'live' &&
        ((next.memory.marketResearch as { extractedSkills?: unknown[] })?.extractedSkills?.length ??
          0) > 0;

      const marketSkills = hasLiveMarket
        ? (
            next.memory.marketResearch as {
              extractedSkills: Array<{ skill: string; demandCategory: string; type: string }>;
            }
          ).extractedSkills.map((s) => ({
            skill: s.skill,
            type: s.type,
            demandFrequency:
              s.demandCategory === 'Core Requirement'
                ? 90
                : s.demandCategory === 'High Frequency'
                  ? 78
                  : 65,
          }))
        : !academicCtx.isEngineering
          ? academicCtx.skillCategories.map((skill, idx) => ({
              skill,
              type: 'Domain Competency',
              demandFrequency: Math.max(70, 92 - idx * 4),
            }))
          : branchInfo.branchId !== 'cse'
            ? branchCtx.skillCategories.map((skill, idx) => ({
                skill,
                type: 'Technical',
                demandFrequency: Math.max(70, 92 - idx * 4),
              }))
            : snapshot.marketBenchmarkSkills;

      const marketLabel = hasLiveMarket
        ? 'Live Olostep Web Extraction'
        : !academicCtx.isEngineering
          ? `${academicCtx.categoryName} Core Competency Benchmark (OLOSTEP_API_KEY not configured)`
          : branchInfo.branchId !== 'cse'
            ? `${branchCtx.displayName} Core Competency Benchmark (OLOSTEP_API_KEY not configured)`
            : 'Demonstration Role Benchmark Dataset (OLOSTEP_API_KEY not configured)';

      const claimed =
        next.memory.resumeAnalysis?.claimedTechnicalSkills.map((s) => ({
          name: s.name,
          claimedConfidence: 0,
          sourceSection: s.sourceSection,
        })) ??
        (snapshot.claimedSkills.length > 0
          ? snapshot.claimedSkills.map((s) => ({ ...s, claimedConfidence: 0 }))
          : academicCtx.existingSkills.map((name) => ({
              name,
              claimedConfidence: 0,
              sourceSection: 'Onboarding Self-Reported (Not Assessed)',
            })));

      // Merge persisted assessment scores with snapshot demonstrated scores
      const mergedDemonstrated: Record<string, number> = { ...snapshot.demonstratedBySkill };
      for (const s of next.studentIntelligence.skillProfile) {
        if (s.verifiedScore > 0 || s.demonstratedScore > 0) {
          mergedDemonstrated[s.skillName] = Math.max(
            mergedDemonstrated[s.skillName] ?? 0,
            s.verifiedScore,
            s.demonstratedScore
          );
        }
      }

      const gapReport = await runSkillGapReasoningAgent({
        roleTitle: academicCtx.isEngineering
          ? `${snapshot.roleTitle} (${branchCtx.displayName})`
          : domainDisplayName,
        claimedSkills: claimed,
        demonstratedBySkill: mergedDemonstrated,
        marketSkills,
        marketEvidenceLabel: marketLabel,
      });

      const reconciledSkills = upsertStudentSkills(
        next.studentIntelligence.skillProfile,
        gapReport.items
          .filter((i) => i.category !== 'proven-in-demand')
          .slice(0, 6)
          .map((i) => ({
            skillName: i.skill,
            engineeringBranch: branchInfo.branchId,
            status: 'developing' as const,
            claimedScore: i.claimedScore,
            demonstratedScore: i.demonstratedScore,
            evidenceSource: `Skill Gap Analysis (${i.priority} priority): ${i.actionNote}`,
          }))
      );

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, skill_gap_reasoning: 'completed' },
        memory: {
          ...next.memory,
          skillGapReport: {
            ...gapReport,
            generatedAt: new Date().toISOString(),
            marketSourceType: marketLabel,
          },
        },
        studentIntelligence: {
          ...next.studentIntelligence,
          skillProfile: reconciledSkills,
        },
      };

      const progressSnap = computeAutonomousProgressSnapshot(next, 'skill_gap_reasoning');
      next.studentIntelligence.latestProgress = progressSnap;

      next = appendSessionActivity(
        next,
        'skill_gap_reasoning',
        'Three-way skill gap reasoning complete',
        `Classified ${gapReport.items.length} skills across 4 evidence categories (${marketLabel}).`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          totalSkillsAnalyzed: gapReport.items.length,
          marketSourceType: marketLabel,
          topGaps: gapReport.items.slice(0, 4).map((i) => ({
            skill: i.skill,
            category: i.category,
            gapScore: i.gapScore,
            priority: i.priority,
            currentProficiencyEvidence: i.currentProficiencyEvidence,
          })),
          assumptionsAndUncertainty: gapReport.assumptionsAndUncertainty,
        },
        summary: `Analysed ${gapReport.items.length} skills; top gap is ${gapReport.items[0]?.skill ?? 'identified'}.`,
      };
    }

    case 'recommend_project': {
      const parsedArgs = ToolInputSchemas.recommend_project.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for recommend_project.' },
          summary: 'Validation rejected malformed recommend_project arguments.',
        };
      }

      next = appendSessionActivity(
        next,
        'project_recommendation',
        'Generating branch-relevant project recommendation',
        `Drafting a practical ${branchCtx.displayName} project with hardware/tools, milestones, and evaluation criteria.`,
        'started',
        toolName
      );

      const gapItems = next.memory.skillGapReport?.items ?? [];
      const topGaps =
        gapItems.length > 0
          ? gapItems.filter((g) => g.category !== 'proven-in-demand').slice(0, 4)
          : next.studentIntelligence.skillProfile
              .filter((s) => s.status === 'developing' || s.status === 'self_reported')
              .slice(0, 4)
              .map((s) => ({
                skill: s.skillName,
                category: 'claimed-not-proven',
                gapScore: Math.max(40, 85 - s.demonstratedScore),
                claimedScore: 0,
                demonstratedScore: s.demonstratedScore,
                marketDemandScore: 85,
              }));

      const provenSkills = Array.from(
        new Set([
          ...Object.entries(snapshot.demonstratedBySkill)
            .filter(([, score]) => score >= 72)
            .map(([skill]) => skill),
          ...next.studentIntelligence.skillProfile
            .filter((s) => s.status === 'verified' || s.status === 'demonstrated')
            .map((s) => s.skillName),
        ])
      );

      const completedProjectTitles = next.studentIntelligence.projectSubmissions
        .filter((p) => p.evaluation.passedVerificationBar)
        .map((p) => p.projectTitle);

      const projectDraft = await runProjectRecommendationAgent({
        roleTitle: academicCtx.isEngineering ? snapshot.roleTitle : academicCtx.displayLabel,
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        customSkillCategories: branchInfo.customSkillCategories,
        currentSkillLevel: branchInfo.currentSkillLevel,
        technicalInterests: academicCtx.learningInterests,
        careerGoals: academicCtx.careerGoalsSummary || branchInfo.careerGoals,
        academicProfile: effectiveAcademicProfile,
        completedProjectTitles,
        topGaps:
          topGaps.length > 0
            ? topGaps
            : domainSkillCategories.slice(0, 3).map((skill) => ({
                skill,
                category: 'in-demand-not-tested',
                gapScore: 82,
                claimedScore: 0,
                demonstratedScore: 0,
                marketDemandScore: 85,
              })),
        provenSkills,
      });

      const approval = createApproval(
        'apply_project_recommendation',
        `Adopt Practical Project: ${projectDraft.title}`,
        projectDraft.whyRecommended,
        `Replaces your active recommended project with a ${projectDraft.duration} (${projectDraft.difficulty}) ${domainDisplayName} project targeting ${projectDraft.targetGapSkill}.`,
        { project: projectDraft }
      );

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, project_recommendation: 'awaiting_approval' },
        pendingApprovals: [
          approval,
          ...next.pendingApprovals.filter(
            (a) => !(a.status === 'pending' && a.actionType === 'apply_project_recommendation')
          ),
        ],
        memory: {
          ...next.memory,
          recommendedProject: {
            ...projectDraft,
            generatedAt: new Date().toISOString(),
          },
        },
        studentIntelligence: {
          ...next.studentIntelligence,
          aiRecommendations: recordAiRecommendation(next.studentIntelligence.aiRecommendations, {
            recommendationType: 'project',
            title: projectDraft.title,
            rationale: projectDraft.whyRecommended,
            targetSkills: projectDraft.skillsDeveloped,
            outcome: 'pending',
          }),
        },
      };

      next = appendSessionActivity(
        next,
        'project_recommendation',
        'Awaiting approval for recommended project',
        `Prepared "${projectDraft.title}" (${branchCtx.displayName}) targeting ${projectDraft.targetGapSkill}. Student confirmation required.`,
        'awaiting_approval',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          approvalRequired: true,
          approvalId: approval.id,
          projectTitle: projectDraft.title,
          engineeringBranch: branchCtx.displayName,
          problemStatement: projectDraft.problemStatement,
          componentsToolsSoftware: projectDraft.componentsToolsSoftware,
          targetGapSkill: projectDraft.targetGapSkill,
          whyRecommended: projectDraft.whyRecommended,
        },
        summary: `Drafted "${projectDraft.title}" for ${branchCtx.displayName} (pending student approval).`,
      };
    }

    case 'generate_learning_roadmap': {
      const parsedArgs = ToolInputSchemas.generate_learning_roadmap.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for generate_learning_roadmap.' },
          summary: 'Validation rejected malformed generate_learning_roadmap arguments.',
        };
      }

      next = appendSessionActivity(
        next,
        'learning_roadmap',
        'Adapting 30/60/90-day learning roadmap',
        `Structuring ${branchCtx.displayName} milestones tied to verified gaps and completed progress.`,
        'started',
        toolName
      );

      const gapItems = next.memory.skillGapReport?.items ?? [];
      const topGaps =
        gapItems.length > 0
          ? gapItems.filter((g) => g.category !== 'proven-in-demand').slice(0, 5)
          : branchCtx.skillCategories.slice(0, 4).map((skill) => ({
              skill,
              category: 'in-demand-not-tested',
              gapScore: 80,
            }));

      const projectTitle =
        next.memory.recommendedProject?.title ?? snapshot.activeProjectTitle;

      const completedProjectTitles = next.studentIntelligence.projectSubmissions
        .filter((p) => p.evaluation.passedVerificationBar)
        .map((p) => p.projectTitle);

      const latestProgress = next.studentIntelligence.latestProgress;
      const progressSummary = latestProgress
        ? `Latest assessment: ${latestProgress.currentAssessmentScore ?? 'none'}% (trend: ${latestProgress.trend}), ${latestProgress.verifiedSkillsCount} verified skills, ${latestProgress.completedProjectsCount} completed projects.`
        : 'No prior progress snapshots recorded yet.';

      const roadmapDraft = await runAdaptiveRoadmapAgent({
        roleTitle: academicCtx.isEngineering ? snapshot.roleTitle : academicCtx.displayLabel,
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        currentSkillLevel: branchInfo.currentSkillLevel,
        academicProfile: effectiveAcademicProfile,
        careerGoals: academicCtx.careerGoalsSummary || branchInfo.careerGoals,
        weeklyStudyHours: snapshot.weeklyStudyHours,
        topGaps: topGaps.map((g) => ({
          skill: g.skill,
          category: g.category,
          gapScore: g.gapScore,
        })),
        recommendedProjectTitle: projectTitle,
        completedTaskTitles: [
          ...snapshot.completedRoadmapTasks,
          ...next.studentIntelligence.learningTasks
            .filter((t) => t.status === 'completed')
            .map((t) => t.title),
        ],
        completedProjectTitles,
        recentProgressSummary: progressSummary,
        adaptationReason: parsedArgs.data.adaptationReason,
      });

      const rationaleText = Array.isArray(roadmapDraft.whyChangesWereMade)
        ? roadmapDraft.whyChangesWereMade.join(' ')
        : String(roadmapDraft.whyChangesWereMade ?? '');

      const approval = createApproval(
        'apply_roadmap_adaptation',
        `Apply Adapted 30/60/90-Day Roadmap (${domainDisplayName})`,
        rationaleText,
        `Updates your 3 roadmap phases (${roadmapDraft.phases.reduce((a, p) => a + p.tasks.length, 0)} tailored tasks) paced at ${snapshot.weeklyStudyHours} hrs/week.`,
        { roadmap: roadmapDraft }
      );

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, learning_roadmap: 'awaiting_approval' },
        pendingApprovals: [
          approval,
          ...next.pendingApprovals.filter(
            (a) => !(a.status === 'pending' && a.actionType === 'apply_roadmap_adaptation')
          ),
        ],
        memory: {
          ...next.memory,
          adaptiveRoadmap: {
            ...roadmapDraft,
            generatedAt: new Date().toISOString(),
          },
        },
        studentIntelligence: {
          ...next.studentIntelligence,
          aiRecommendations: recordAiRecommendation(next.studentIntelligence.aiRecommendations, {
            recommendationType: 'roadmap',
            title: `Adapted 30/60/90-Day Roadmap (${branchCtx.displayName})`,
            rationale: rationaleText,
            targetSkills: topGaps.map((g) => g.skill),
            outcome: 'pending',
          }),
        },
      };

      next = appendSessionActivity(
        next,
        'learning_roadmap',
        'Awaiting approval for roadmap adaptation',
        `Prepared adapted 30/60/90-day plan for ${branchCtx.displayName}. Student confirmation required.`,
        'awaiting_approval',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          approvalRequired: true,
          approvalId: approval.id,
          adaptationSummary: roadmapDraft.adaptationSummary,
          whyChangesWereMade: roadmapDraft.whyChangesWereMade,
        },
        summary: 'Drafted adapted 30/60/90-day roadmap (pending student approval).',
      };
    }

    case 'update_student_skill_profile': {
      const parsedArgs = ToolInputSchemas.update_student_skill_profile.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid skill profile update payload.' },
          summary: 'Rejected invalid update_student_skill_profile arguments.',
        };
      }

      const reconciled = upsertStudentSkills(
        next.studentIntelligence.skillProfile,
        parsedArgs.data.skills.map((s) => ({
          skillName: s.skillName,
          category: s.category ?? 'Core Engineering',
          engineeringBranch: branchInfo.branchId,
          status: s.status,
          evidenceSource: s.evidenceSource,
        }))
      );

      next = {
        ...next,
        studentIntelligence: {
          ...next.studentIntelligence,
          skillProfile: reconciled,
        },
      };
      next.studentIntelligence.latestProgress = computeAutonomousProgressSnapshot(
        next,
        'skill_profile_updated'
      );

      next = appendSessionActivity(
        next,
        'orchestrator',
        'Updated student skill profile',
        `Recorded ${parsedArgs.data.skills.length} skill observation(s) with strict epistemic tiering.`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          updatedCount: parsedArgs.data.skills.length,
          totalTrackedSkills: reconciled.length,
        },
        summary: `Updated ${parsedArgs.data.skills.length} skill record(s) in persistent profile.`,
      };
    }

    case 'create_learning_tasks': {
      const parsedArgs = ToolInputSchemas.create_learning_tasks.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid learning tasks payload.' },
          summary: 'Rejected invalid create_learning_tasks arguments.',
        };
      }

      const { tasks: mergedTasks, addedCount } = upsertLearningTasksDedup(
        next.studentIntelligence.learningTasks,
        parsedArgs.data.tasks.map((t) => ({
          ...t,
          engineeringBranch: branchInfo.branchId,
        }))
      );

      next = {
        ...next,
        studentIntelligence: {
          ...next.studentIntelligence,
          learningTasks: mergedTasks,
          aiRecommendations: recordAiRecommendation(next.studentIntelligence.aiRecommendations, {
            recommendationType: 'learning_task',
            title: `Created ${addedCount} personalised learning task(s)`,
            rationale: `Targeted ${parsedArgs.data.tasks.map((t) => t.skillFocus).join(', ')}`,
            targetSkills: parsedArgs.data.tasks.map((t) => t.skillFocus),
            outcome: 'approved',
          }),
        },
      };

      next = appendSessionActivity(
        next,
        'learning_roadmap',
        'Created personalised learning tasks',
        `Added ${addedCount} new deduplicated learning task(s) targeting identified weaknesses.`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          addedCount,
          totalLearningTasks: mergedTasks.length,
          createdTitles: parsedArgs.data.tasks.map((t) => t.title),
        },
        summary: `Added ${addedCount} personalised learning task(s).`,
      };
    }

    case 'update_project_milestone': {
      const parsedArgs = ToolInputSchemas.update_project_milestone.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid milestone update payload.' },
          summary: 'Rejected invalid update_project_milestone arguments.',
        };
      }

      const updatedMilestones = {
        ...next.studentIntelligence.activeProjectMilestones,
        [parsedArgs.data.milestoneId]: parsedArgs.data.completed,
      };

      next = {
        ...next,
        studentIntelligence: {
          ...next.studentIntelligence,
          activeProjectMilestones: updatedMilestones,
        },
      };

      next = appendSessionActivity(
        next,
        'project_recommendation',
        parsedArgs.data.completed ? 'Project milestone completed' : 'Project milestone reopened',
        `Milestone "${parsedArgs.data.milestoneId}" marked ${parsedArgs.data.completed ? 'completed' : 'incomplete'}.${parsedArgs.data.note ? ` ${parsedArgs.data.note}` : ''}`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          milestoneId: parsedArgs.data.milestoneId,
          completed: parsedArgs.data.completed,
          completedCount: Object.values(updatedMilestones).filter(Boolean).length,
        },
        summary: `Milestone "${parsedArgs.data.milestoneId}" marked ${parsedArgs.data.completed ? 'completed' : 'incomplete'}.`,
      };
    }

    case 'evaluate_project_submission': {
      const parsedArgs = ToolInputSchemas.evaluate_project_submission.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid project submission payload (provide detailed technical summary >= 20 chars).' },
          summary: 'Rejected incomplete project submission.',
        };
      }

      const safeUrl = sanitizeSafeHttpUrl(parsedArgs.data.artifactUrl);
      const activeSpec = next.memory.recommendedProject;
      const criteria = activeSpec?.evaluationCriteria ?? [
        { criterion: 'Engineering Correctness & Verification', weight: '35%', benchmark: 'Demonstrated working behavior & test/simulation measurements' },
        { criterion: 'Architecture / Hardware Design Rigor', weight: '30%', benchmark: 'Sound component/module selection & trade-off justification' },
        { criterion: 'Fault Handling & Edge Cases', weight: '20%', benchmark: 'Tested failure modes, tolerances, or error paths' },
        { criterion: 'Technical Documentation & Reproducibility', weight: '15%', benchmark: 'Clear reproducible build/test steps and results' },
      ];

      next = appendSessionActivity(
        next,
        'project_recommendation',
        'Evaluating practical project submission',
        `Auditing "${parsedArgs.data.projectTitle}" against engineering rubric criteria.`,
        'started',
        toolName
      );

      const evaluation = await evaluateProjectSubmissionAgent({
        projectTitle: parsedArgs.data.projectTitle,
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        academicProfile: effectiveAcademicProfile,
        targetSkills: activeSpec?.skillsDeveloped ?? domainSkillCategories.slice(0, 4),
        evaluationCriteria: criteria,
        completedMilestones: parsedArgs.data.completedMilestones,
        submissionSummary: parsedArgs.data.submissionSummary,
        artifactUrl: safeUrl,
      });

      const evaluatedAt = new Date().toISOString();
      const fingerprint = computeDedupFingerprint({
        projectTitle: parsedArgs.data.projectTitle,
        summary: parsedArgs.data.submissionSummary,
        artifactUrl: safeUrl ?? '',
      });

      const record: ProjectSubmissionRecord = {
        id: `psub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fingerprint,
        projectTitle: parsedArgs.data.projectTitle,
        engineeringBranch: branchInfo.branchId,
        submissionSummary: parsedArgs.data.submissionSummary,
        artifactUrl: safeUrl,
        completedMilestones: parsedArgs.data.completedMilestones,
        evaluation,
        evaluatedAt,
      };

      const { submissions: updatedSubmissions } = appendProjectSubmissionDedup(
        next.studentIntelligence.projectSubmissions,
        record
      );

      const updatedSkills = upsertStudentSkills(
        next.studentIntelligence.skillProfile,
        evaluation.verifiedSkillsEarned.map((v) => ({
          skillName: v.skill,
          engineeringBranch: branchInfo.branchId,
          status:
            evaluation.passedVerificationBar && v.verifiedScore >= 72
              ? ('verified' as const)
              : ('developing' as const),
          verifiedScore: evaluation.passedVerificationBar ? v.verifiedScore : 0,
          demonstratedScore: v.verifiedScore,
          evidenceSource: `Evaluated Project "${parsedArgs.data.projectTitle}" (${evaluatedAt.slice(0, 10)}): ${v.evidence}`,
        }))
      );

      next = {
        ...next,
        stageStatuses: { ...next.stageStatuses, project_recommendation: 'completed' },
        studentIntelligence: {
          ...next.studentIntelligence,
          projectSubmissions: updatedSubmissions,
          skillProfile: updatedSkills,
        },
      };

      const progressSnap = computeAutonomousProgressSnapshot(next, 'project_evaluated');
      next.studentIntelligence.latestProgress = progressSnap;
      next.studentIntelligence.progressSnapshots = [
        progressSnap,
        ...next.studentIntelligence.progressSnapshots,
      ].slice(0, 15);

      await Promise.all([
        persistProjectSubmissionToSupabase(next.studentId, next.userId, record),
        persistProgressSnapshotToSupabase(next.studentId, next.userId, progressSnap),
      ]);

      next = appendSessionActivity(
        next,
        'project_recommendation',
        evaluation.passedVerificationBar
          ? 'Project verified & skills promoted'
          : 'Project evaluated (revisions suggested)',
        `Scored ${evaluation.overallScore}/100 on "${parsedArgs.data.projectTitle}". Verified ${evaluation.verifiedSkillsEarned.filter((s) => s.verifiedScore >= 72).length} skill(s).`,
        evaluation.passedVerificationBar ? 'completed' : 'warning',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: {
          overallScore: evaluation.overallScore,
          passedVerificationBar: evaluation.passedVerificationBar,
          verifiedSkillsEarned: evaluation.verifiedSkillsEarned,
          strengths: evaluation.strengths,
          improvementAreas: evaluation.improvementAreas,
          evaluatorFeedback: evaluation.evaluatorFeedback,
          nextRecommendedStep: evaluation.nextRecommendedStep,
        },
        summary: `Evaluated "${parsedArgs.data.projectTitle}" (${evaluation.overallScore}/100).`,
      };
    }

    case 'monitor_student_progress': {
      const parsedArgs = ToolInputSchemas.monitor_student_progress.safeParse(rawArgs);
      const trigger = parsedArgs.success ? parsedArgs.data.triggerEvent : 'Agent progress check';

      const progressSnap = computeAutonomousProgressSnapshot(next, trigger);
      next = {
        ...next,
        studentIntelligence: {
          ...next.studentIntelligence,
          latestProgress: progressSnap,
          progressSnapshots: [progressSnap, ...next.studentIntelligence.progressSnapshots].slice(0, 15),
        },
      };

      await persistProgressSnapshotToSupabase(next.studentId, next.userId, progressSnap);

      next = appendSessionActivity(
        next,
        'orchestrator',
        'Autonomous progress monitoring complete',
        `Trend: ${progressSnap.trend} | Verified skills: ${progressSnap.verifiedSkillsCount} | Demonstrated: ${progressSnap.demonstratedSkillsCount} | Remaining gaps: ${progressSnap.remainingGaps.length}.`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: progressSnap as unknown as Record<string, unknown>,
        summary: `Monitored longitudinal progress (trend: ${progressSnap.trend}, ${progressSnap.verifiedSkillsCount} verified skills).`,
      };
    }

    case 'generate_circuit_exercise': {
      const parsedArgs = ToolInputSchemas.generate_circuit_exercise.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for generate_circuit_exercise.' },
          summary: 'Validation rejected invalid circuit exercise request.',
        };
      }
      const exercise = await generateHardwareCircuitExerciseAgent({
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        discipline: effectiveAcademicProfile.discipline,
        specialisation: effectiveAcademicProfile.specialisation,
        targetCareerRole:
          effectiveAcademicProfile.targetCareerRole ??
          effectiveAcademicProfile.careerAspirations?.desiredJobRoles?.[0],
        topicFocus: parsedArgs.data.topicFocus,
        difficulty:
          parsedArgs.data.difficulty ?? skillLevelToLabDifficulty(branchInfo.currentSkillLevel),
        currentSkillLevel: branchInfo.currentSkillLevel,
        weakSkills: next.studentIntelligence.skillProfile
          .filter((s) => s.status === 'developing')
          .map((s) => s.skillName),
      });
      next = appendSessionActivity(
        next,
        'practical_assessment',
        'Generated hardware circuit exercise',
        `Created "${exercise.title}" (${exercise.difficulty}) for ${branchCtx.displayName}.`,
        'completed',
        toolName
      );
      return {
        updatedSession: next,
        toolResult: exercise as unknown as Record<string, unknown>,
        summary: `Generated ${exercise.difficulty} hardware lab: ${exercise.title}.`,
      };
    }

    case 'evaluate_circuit_design': {
      const parsedArgs = ToolInputSchemas.evaluate_circuit_design.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Provide exerciseTitle and netlistOrDesign (>= 15 chars).' },
          summary: 'Validation rejected incomplete circuit submission.',
        };
      }
      const evaluation = await evaluateCircuitDesignAgent({
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        exerciseTitle: parsedArgs.data.exerciseTitle,
        circuitCategory: parsedArgs.data.circuitCategory,
        selectedComponents: parsedArgs.data.selectedComponents,
        netlistOrDesign: parsedArgs.data.netlistOrDesign,
        simulationResultsText: parsedArgs.data.simulationResultsText,
      });

      const evaluatedAt = new Date().toISOString();
      const fingerprint = computeDedupFingerprint({
        exerciseTitle: parsedArgs.data.exerciseTitle,
        netlistOrDesign: parsedArgs.data.netlistOrDesign,
      });
      const simStatus = getSimulationAdaptersStatus();
      const record: CircuitSubmissionRecord = {
        id: `ckt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fingerprint,
        engineeringBranch: branchInfo.branchId,
        exerciseTitle: parsedArgs.data.exerciseTitle,
        circuitCategory: parsedArgs.data.circuitCategory,
        selectedComponents: parsedArgs.data.selectedComponents,
        netlistOrDesign: parsedArgs.data.netlistOrDesign,
        simulationResultsText: parsedArgs.data.simulationResultsText ?? '',
        simulationEngineUsed: simStatus.anyEngineConnected ? 'connected_adapter' : 'none_connected',
        evaluation,
        evaluatedAt,
      };
      const { submissions: updatedCircuits } = appendCircuitSubmissionDedup(
        next.studentIntelligence.circuitSubmissions ?? [],
        record
      );
      const updatedSkills = upsertStudentSkills(
        next.studentIntelligence.skillProfile,
        evaluation.verifiedSkillsEarned.map((v) => ({
          skillName: v.skill,
          category: parsedArgs.data.circuitCategory,
          engineeringBranch: branchInfo.branchId,
          status:
            evaluation.passedVerificationBar && v.score >= 72
              ? ('verified' as const)
              : ('developing' as const),
          verifiedScore: evaluation.passedVerificationBar ? v.score : 0,
          demonstratedScore: v.score,
          evidenceSource: `Hardware Circuit Lab "${parsedArgs.data.exerciseTitle}" (${evaluatedAt.slice(0, 10)}): ${v.evidence}`,
        }))
      );
      next = {
        ...next,
        studentIntelligence: {
          ...next.studentIntelligence,
          circuitSubmissions: updatedCircuits,
          skillProfile: updatedSkills,
        },
      };
      const progressSnap = computeAutonomousProgressSnapshot(next, 'circuit_evaluated');
      next.studentIntelligence.latestProgress = progressSnap;
      next.studentIntelligence.progressSnapshots = [
        progressSnap,
        ...next.studentIntelligence.progressSnapshots,
      ].slice(0, 15);
      await Promise.all([
        persistCircuitSubmissionToSupabase(next.studentId, next.userId, record),
        persistProgressSnapshotToSupabase(next.studentId, next.userId, progressSnap),
      ]);
      next = appendSessionActivity(
        next,
        'practical_assessment',
        evaluation.passedVerificationBar ? 'Circuit design verified' : 'Circuit design reviewed',
        `Scored ${evaluation.overallScore}/100 on "${parsedArgs.data.exerciseTitle}" (${evaluation.detectedErrors.length} error(s) explained).`,
        evaluation.passedVerificationBar ? 'completed' : 'warning',
        toolName
      );
      return {
        updatedSession: next,
        toolResult: evaluation as unknown as Record<string, unknown>,
        summary: `Evaluated circuit "${parsedArgs.data.exerciseTitle}" (${evaluation.overallScore}/100).`,
      };
    }

    case 'generate_career_readiness_report': {
      const report = await generateCareerReadinessReportAgent({
        session: next,
        roleTitle: snapshot.roleTitle,
      });
      next = {
        ...next,
        studentIntelligence: {
          ...next.studentIntelligence,
          careerReadinessReport: report,
        },
      };
      await persistCareerReadinessToSupabase(next.studentId, next.userId, report);
      next = appendSessionActivity(
        next,
        'orchestrator',
        'Generated evidence-based Career Readiness Report',
        `Readiness ${report.overallReadinessScore}/100 (${report.readinessBand}) for ${report.engineeringBranch}.`,
        'completed',
        toolName
      );
      return {
        updatedSession: next,
        toolResult: report as unknown as Record<string, unknown>,
        summary: `Generated Career Readiness Report (${report.overallReadinessScore}/100 · ${report.readinessBand}).`,
      };
    }

    case 'trigger_n8n_workflow': {
      const parsedArgs = ToolInputSchemas.trigger_n8n_workflow.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid n8n trigger arguments.' },
          summary: 'Validation rejected invalid n8n trigger payload.',
        };
      }
      const result = await triggerN8nWorkflowEvent({
        eventType: parsedArgs.data.eventType,
        studentId: next.studentId,
        engineeringBranch: branchCtx.displayName,
        summary: parsedArgs.data.summary,
        metrics: {
          verifiedSkills: next.studentIntelligence.skillProfile.filter((s) => s.status === 'verified').length,
          assessmentsCompleted: next.studentIntelligence.assessmentHistory.length,
        },
      });
      next = appendSessionActivity(
        next,
        'orchestrator',
        result.status === 'delivered' ? 'Triggered n8n workflow' : 'n8n webhook not configured',
        result.message,
        result.status === 'delivered' ? 'completed' : 'warning',
        toolName
      );
      return {
        updatedSession: next,
        toolResult: result as unknown as Record<string, unknown>,
        summary: result.message,
      };
    }

    case 'generate_core_engineering_lab': {
      const parsedArgs = ToolInputSchemas.generate_core_engineering_lab.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Invalid arguments for generate_core_engineering_lab.' },
          summary: 'Validation rejected invalid core engineering lab request.',
        };
      }
      const exercise = await generateCoreEngineeringLabAgent({
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        discipline: effectiveAcademicProfile.discipline,
        specialisation: effectiveAcademicProfile.specialisation,
        academicCategory: effectiveAcademicProfile.academicCategory,
        targetCareerRole:
          effectiveAcademicProfile.targetCareerRole ??
          effectiveAcademicProfile.careerAspirations?.desiredJobRoles?.[0],
        topicFocus: parsedArgs.data.topicFocus,
        difficulty:
          parsedArgs.data.difficulty ?? skillLevelToLabDifficulty(branchInfo.currentSkillLevel),
        currentSkillLevel: branchInfo.currentSkillLevel,
        weakSkills: next.studentIntelligence.skillProfile
          .filter((s) => s.status === 'developing')
          .map((s) => s.skillName),
      });
      next = appendSessionActivity(
        next,
        'practical_assessment',
        'Generated core engineering practical lab',
        `Created "${exercise.title}" (${exercise.difficulty}) for ${branchCtx.displayName}.`,
        'completed',
        toolName
      );
      return {
        updatedSession: next,
        toolResult: exercise as unknown as Record<string, unknown>,
        summary: `Generated ${exercise.difficulty} core lab: ${exercise.title}.`,
      };
    }

    case 'evaluate_core_engineering_lab': {
      const parsedArgs = ToolInputSchemas.evaluate_core_engineering_lab.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          updatedSession: next,
          toolResult: { error: 'Provide exerciseTitle and designSolution (>= 15 chars).' },
          summary: 'Validation rejected incomplete core engineering lab submission.',
        };
      }
      const evaluation = await evaluateCoreEngineeringLabAgent({
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        exerciseTitle: parsedArgs.data.exerciseTitle,
        labCategory: parsedArgs.data.labCategory,
        selectedMaterialsOrStandards: parsedArgs.data.selectedMaterialsOrStandards,
        designSolution: parsedArgs.data.designSolution,
        calculationsOrMeasurements: parsedArgs.data.calculationsOrMeasurements,
      });

      const evaluatedAt = new Date().toISOString();
      const fingerprint = computeDedupFingerprint({
        exerciseTitle: parsedArgs.data.exerciseTitle,
        designSolution: parsedArgs.data.designSolution,
      });
      const record: CoreLabSubmissionRecord = {
        id: `clab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fingerprint,
        engineeringBranch: branchInfo.branchId,
        exerciseTitle: parsedArgs.data.exerciseTitle,
        labCategory: parsedArgs.data.labCategory,
        selectedMaterialsOrStandards: parsedArgs.data.selectedMaterialsOrStandards,
        designSolution: parsedArgs.data.designSolution,
        calculationsOrMeasurements: parsedArgs.data.calculationsOrMeasurements ?? '',
        evaluation,
        evaluatedAt,
      };
      const { submissions: updatedLabs } = appendCoreLabSubmissionDedup(
        next.studentIntelligence.coreLabSubmissions ?? [],
        record
      );
      const updatedSkills = upsertStudentSkills(
        next.studentIntelligence.skillProfile,
        evaluation.verifiedSkillsEarned.map((v) => ({
          skillName: v.skill,
          category: parsedArgs.data.labCategory,
          engineeringBranch: branchInfo.branchId,
          status:
            evaluation.passedVerificationBar && v.score >= 72
              ? ('verified' as const)
              : ('developing' as const),
          verifiedScore: evaluation.passedVerificationBar ? v.score : 0,
          demonstratedScore: v.score,
          evidenceSource: `Core Engineering Lab "${parsedArgs.data.exerciseTitle}" (${evaluatedAt.slice(0, 10)}): ${v.evidence}`,
        }))
      );
      next = {
        ...next,
        studentIntelligence: {
          ...next.studentIntelligence,
          coreLabSubmissions: updatedLabs,
          skillProfile: updatedSkills,
        },
      };
      const progressSnap = computeAutonomousProgressSnapshot(next, 'core_lab_evaluated');
      next.studentIntelligence.latestProgress = progressSnap;
      next.studentIntelligence.progressSnapshots = [
        progressSnap,
        ...next.studentIntelligence.progressSnapshots,
      ].slice(0, 15);
      await Promise.all([
        persistCoreLabSubmissionToSupabase(next.studentId, next.userId, record),
        persistProgressSnapshotToSupabase(next.studentId, next.userId, progressSnap),
      ]);
      next = appendSessionActivity(
        next,
        'practical_assessment',
        evaluation.passedVerificationBar ? 'Core engineering lab verified' : 'Core engineering lab reviewed',
        `Scored ${evaluation.overallScore}/100 on "${parsedArgs.data.exerciseTitle}" (${evaluation.detectedErrors.length} error(s) explained).`,
        evaluation.passedVerificationBar ? 'completed' : 'warning',
        toolName
      );
      return {
        updatedSession: next,
        toolResult: evaluation as unknown as Record<string, unknown>,
        summary: `Evaluated core lab "${parsedArgs.data.exerciseTitle}" (${evaluation.overallScore}/100).`,
      };
    }

    case 'discover_learning_resources': {
      const parsedArgs = ToolInputSchemas.discover_learning_resources.safeParse(rawArgs);
      const targetSkills =
        parsedArgs.success && parsedArgs.data.targetSkills.length > 0
          ? parsedArgs.data.targetSkills
          : next.studentIntelligence.skillProfile
              .filter((s) => s.status === 'developing' || s.status === 'self_reported')
              .map((s) => s.skillName)
              .slice(0, 4);

      const discovery = await discoverLearningResourcesAgent({
        engineeringBranch: branchInfo.branchId,
        customBranchName: branchInfo.customBranchName,
        academicProfile: effectiveAcademicProfile,
        targetSkills,
        difficulty: parsedArgs.success ? parsedArgs.data.difficulty : undefined,
        careerGoals: academicCtx.careerGoalsSummary || branchInfo.careerGoals,
      });

      next = appendSessionActivity(
        next,
        'learning_roadmap',
        'Discovered personalised learning resources',
        `Curated ${discovery.resources.length} resource(s) for ${domainDisplayName} (Olostep: ${discovery.olostepStatus}).`,
        'completed',
        toolName
      );

      return {
        updatedSession: next,
        toolResult: discovery as unknown as Record<string, unknown>,
        summary: `Discovered ${discovery.resources.length} learning resources for ${domainDisplayName}.`,
        sources: discovery.resources.map((r) => ({
          title: `${r.title} (${r.provider})`,
          url: r.url,
          note: r.resourceType,
        })),
      };
    }

    default:
      return {
        updatedSession: next,
        toolResult: { error: `Unknown tool requested: ${toolName}` },
        summary: `Ignored unknown tool ${toolName}`,
      };
  }
}

export async function runCentralCareerAgentTurn(params: {
  studentMessage: string;
  snapshot: StudentWorkspaceSnapshot;
}): Promise<{
  reply: string;
  session: PersistedAgentSession;
  nextAction: NextActionPlan;
  toolsInvoked: Array<{ name: string; status: string; summary: string }>;
  sources: Array<{ title: string; url?: string; note?: string }>;
}> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets to interact with the SkillPilot Career Agent.'
    );
  }

  // 1. OBSERVE + 3. REMEMBER: Load isolated persisted student intelligence & history (RLS-scoped when accessToken is present)
  let session = await loadAgentSession(
    params.snapshot.studentId,
    params.snapshot.userId,
    params.snapshot.accessToken
  );
  session.memory.targetRoleId = params.snapshot.roleId;
  if (params.snapshot.engineeringBranch) {
    session.memory.engineeringBranch = params.snapshot.engineeringBranch;
  }
  session.memory.studentProfile = {
    name: params.snapshot.studentName,
    university: params.snapshot.university,
    roleTitle: params.snapshot.roleTitle,
    engineeringBranch:
      resolveEffectiveBranchFromProfile({
        academicCategory: params.snapshot.academicCategory ?? session.studentIntelligence.profile?.academicCategory,
        degree: params.snapshot.degree ?? session.studentIntelligence.profile?.degree,
        discipline: params.snapshot.discipline ?? session.studentIntelligence.profile?.discipline,
        specialisation: params.snapshot.specialisation ?? session.studentIntelligence.profile?.specialisation,
        customBranchName: params.snapshot.customBranchName ?? session.studentIntelligence.profile?.customBranchName,
        engineeringBranch:
          params.snapshot.engineeringBranch ?? session.studentIntelligence.profile?.engineeringBranch,
      }),
    weeklyStudyHours: params.snapshot.weeklyStudyHours,
  };

  session = appendSessionActivity(
    session,
    'orchestrator',
    'Career Agent observing & recalling history',
    `Loading persistent student memory, assessment history, and 4-tier skill profile.`,
    'started'
  );

  const prePlan = determineNextRequiredAction(session, params.snapshot);
  const capabilities = getAgentToolCapabilities();
  const memoryContext = buildAgentMemoryContext(session);
  const persistedProfile = session.studentIntelligence.profile;
  const resolvedAcademic = resolveUniversalAcademicContext({
    ...(persistedProfile ?? {}),
    academicCategory: params.snapshot.academicCategory ?? persistedProfile?.academicCategory,
    degree: params.snapshot.degree ?? persistedProfile?.degree,
    discipline: params.snapshot.discipline ?? persistedProfile?.discipline,
    specialisation: params.snapshot.specialisation ?? persistedProfile?.specialisation,
    existingSkills: params.snapshot.existingSkills?.length
      ? params.snapshot.existingSkills
      : persistedProfile?.existingSkills,
    learningInterests: params.snapshot.learningInterests?.length
      ? params.snapshot.learningInterests
      : persistedProfile?.learningInterests,
    careerAspirations: params.snapshot.careerAspirations ?? persistedProfile?.careerAspirations,
    careerGoals: params.snapshot.careerGoals ?? persistedProfile?.careerGoals,
    engineeringBranch: params.snapshot.engineeringBranch ?? persistedProfile?.engineeringBranch,
  });

  const effectiveSkillLevel = resolveEffectiveSkillLevel(
    persistedProfile,
    params.snapshot.currentSkillLevel
  );
  const targetDifficulty = skillLevelToLabDifficulty(effectiveSkillLevel);

  // Compact memory payload to keep prompts fast, focused, and grounded
  const asSlice = (val: unknown, max: number) => (Array.isArray(val) ? val.slice(0, max) : []);
  const tasksSummary =
    memoryContext.learningTasksSummary && typeof memoryContext.learningTasksSummary === 'object'
      ? (memoryContext.learningTasksSummary as { pendingCount?: number })
      : null;
  const compactMemory = {
    learningLevel: `${effectiveSkillLevel} (${targetDifficulty})`,
    verifiedSkills: asSlice(memoryContext.verifiedSkills, 8),
    demonstratedSkills: asSlice(memoryContext.demonstratedSkills, 8),
    selfReportedSkills: asSlice(memoryContext.selfReportedSkills, 8),
    developingSkills: asSlice(memoryContext.developingSkills, 8),
    recentAssessments: asSlice(memoryContext.assessmentHistorySummary, 3),
    completedProjects: asSlice(memoryContext.evaluatedProjectsSummary, 3),
    adaptiveDifficulty: memoryContext.adaptiveDifficultyRecommendation,
    pendingTasksCount: tasksSummary?.pendingCount ?? 0,
  };

  const levelToneGuidance =
    effectiveSkillLevel === 'Beginner'
      ? 'LEARNING LEVEL = FOUNDATION / BEGINNER: Explain concepts simply, step-by-step, with clear beginner-friendly analogies and basic components/examples. NEVER recommend VLSI, FPGA, PCB controlled impedance, switching buck converters, or graduate-level capstones.'
      : effectiveSkillLevel === 'Intermediate'
        ? 'LEARNING LEVEL = INTERMEDIATE: Give practical, applied engineering/domain explanations with moderate complexity and clear verification steps.'
        : 'LEARNING LEVEL = ADVANCED: Provide rigorous, systems-level engineering/domain depth, edge-case trade-offs, and production standards.';

  const systemInstruction = [
    SKILLPILOT_AGENT_IDENTITY,
    '',
    levelToneGuidance,
    '',
    'MENTOR & TOOL RULES:',
    '1. Ground every reply in the student’s academic discipline, learning level, and compact memory below — never give generic filler.',
    '2. Adapt completely to ANY of the 13 academic disciplines (never assume engineering/coding for non-engineering students).',
    '3. Distinguish Verified (evaluated project/lab), Demonstrated (assessment >= 70%), Self-Reported (not assessed), and Developing skills.',
    '4. NEVER invent assessment scores, completed projects, simulation runs, or live job listings.',
    '5. SPEED & PRECISION: For conceptual or guidance questions, answer directly and clearly WITHOUT unnecessary tool calls. Only invoke the specific 1–2 tool(s) explicitly needed to fulfill an action request.',
    '6. When recommend_project or generate_learning_roadmap creates an approval request, summarize the proposal clearly and tell the student they can apply or discard it directly.',
    '7. End with one concrete, level-appropriate next step.',
    '',
    'AVAILABLE READY TOOLS:',
    capabilities
      .filter((c) => c.available)
      .map((c) => c.name)
      .join(', '),
    '',
    'STUDENT PROFILE & COMPACT MEMORY:',
    JSON.stringify({
      name: params.snapshot.studentName,
      university: params.snapshot.university,
      academicCategory: resolvedAcademic.categoryName,
      degree: resolvedAcademic.degree,
      discipline: resolvedAcademic.displayLabel,
      isEngineering: resolvedAcademic.isEngineering,
      learningLevel: effectiveSkillLevel,
      targetDifficulty,
      learningInterests: resolvedAcademic.learningInterests.slice(0, 8),
      careerGoals:
        params.snapshot.careerAspirations?.freeTextGoals ||
        persistedProfile?.careerAspirations?.freeTextGoals ||
        params.snapshot.careerGoals ||
        persistedProfile?.careerGoals ||
        resolvedAcademic.careerGoalsSummary,
      weeklyStudyHours: params.snapshot.weeklyStudyHours,
      pendingApprovalsCount: session.pendingApprovals.filter((a) => a.status === 'pending').length,
      nextRecommendedStage: prePlan.nextStage,
      memory: compactMemory,
    }),
  ].join('\n');

  const priorTurns: Content[] = session.chatHistory.slice(-4).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content.slice(0, 1200) }],
  }));

  const contents: Content[] = [
    ...priorTurns,
    { role: 'user', parts: [{ text: params.studentMessage.slice(0, 3000) }] },
  ];

  const toolsInvoked: Array<{ name: string; status: string; summary: string }> = [];
  const collectedSources: Array<{ title: string; url?: string; note?: string }> = [];

  let finalReply = '';
  const maxToolLoops = 3;

  for (let loop = 0; loop < maxToolLoops; loop++) {
    const { response } = await generateContentWithFallback({
      ai,
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }],
      },
    });

    const modelContent = response.candidates?.[0]?.content;
    const functionCalls = response.functionCalls;

    if (!functionCalls || functionCalls.length === 0) {
      finalReply = response.text?.trim() || '';
      break;
    }

    if (modelContent) {
      contents.push(modelContent);
    }

    const functionResponseParts = [];
    for (const call of functionCalls) {
      const toolName = call.name || 'unknown';
      const args = (call.args as Record<string, unknown>) || {};
      try {
        const exec = await executeAgentTool(toolName, args, session, params.snapshot);
        session = exec.updatedSession;
        const toolStatus =
          (exec.toolResult.status as string) === 'unconfigured'
            ? 'unconfigured'
            : exec.toolResult.error
              ? 'error'
              : 'completed';
        toolsInvoked.push({ name: toolName, status: toolStatus, summary: exec.summary });
        if (exec.sources) {
          collectedSources.push(...exec.sources);
        }
        functionResponseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: exec.toolResult,
          },
        });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Tool execution error';
        session = appendSessionActivity(
          session,
          'orchestrator',
          `Tool failed: ${toolName}`,
          errMsg,
          'error',
          toolName
        );
        toolsInvoked.push({ name: toolName, status: 'error', summary: errMsg });
        functionResponseParts.push({
          functionResponse: {
            id: call.id,
            name: toolName,
            response: { error: errMsg },
          },
        });
      }
    }

    contents.push({
      role: 'user',
      parts: functionResponseParts,
    });
  }

  const nextAction = determineNextRequiredAction(session, params.snapshot);

  if (!finalReply) {
    if (toolsInvoked.length > 0) {
      const summaryLines = toolsInvoked.map((t) => `- **${t.name}**: ${t.summary}`).join('\n');
      finalReply = `Here is what I completed for your ${resolvedAcademic.displayLabel} (${effectiveSkillLevel}) profile:\n\n${summaryLines}\n\n**Next recommended step:** ${nextAction.reason}`;
    } else {
      finalReply = `I reviewed your ${resolvedAcademic.displayLabel} (${effectiveSkillLevel}) workspace. **Next recommended step:** ${nextAction.reason}`;
    }
  }

  const now = new Date().toISOString();
  session = {
    ...session,
    chatHistory: [
      ...session.chatHistory,
      {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        content: params.studentMessage.slice(0, 3000),
        timestamp: now,
      },
      {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        content: finalReply,
        timestamp: now,
        toolsInvoked,
        sources: collectedSources,
      },
    ],
  };

  session = appendSessionActivity(
    session,
    'orchestrator',
    'Career Agent response ready',
    toolsInvoked.length > 0
      ? `Executed ${toolsInvoked.length} tool(s): ${toolsInvoked.map((t) => t.name).join(', ')}. Next action: ${nextAction.nextStage}.`
      : `Responded using persisted student intelligence. Next action: ${nextAction.nextStage}.`,
    'completed'
  );

  const persisted = await saveAgentSession(session, params.snapshot.accessToken);
  return {
    reply: finalReply,
    session: persisted,
    nextAction,
    toolsInvoked,
    sources: collectedSources,
  };
}

/**
 * Structured Multi-Stage Workflow Runner & Resumer
 */
export async function runStructuredCareerWorkflow(params: {
  snapshot: StudentWorkspaceSnapshot;
  forceRestart?: boolean;
  maxStages?: number;
}): Promise<{
  session: PersistedAgentSession;
  nextAction: NextActionPlan;
  executedStages: WorkflowStageId[];
  skippedStages: WorkflowStageId[];
  failedStages: WorkflowStageId[];
  remainingStages: WorkflowStageId[];
  hasMoreStages: boolean;
}> {
  let session = await loadAgentSession(
    params.snapshot.studentId,
    params.snapshot.userId,
    params.snapshot.accessToken
  );
  session.memory.targetRoleId = params.snapshot.roleId;
  if (params.snapshot.engineeringBranch) {
    session.memory.engineeringBranch = params.snapshot.engineeringBranch;
  }

  if (params.forceRestart) {
    session.stageStatuses = {
      resume_intelligence: 'pending',
      practical_assessment: 'pending',
      market_intelligence: 'pending',
      employer_intelligence: 'pending',
      skill_gap_reasoning: 'pending',
      project_recommendation: 'pending',
      learning_roadmap: 'pending',
    };
  }

  const pipeline: Array<{
    stage: WorkflowStageId;
    toolName: string;
    args: Record<string, unknown>;
  }> = [
    {
      stage: 'resume_intelligence',
      toolName: 'analyse_resume',
      args: { forceRerun: Boolean(params.forceRestart) },
    },
    {
      stage: 'practical_assessment',
      toolName: 'generate_assessment',
      args: { focusReason: 'Workflow verification of claimed engineering skills' },
    },
    {
      stage: 'market_intelligence',
      toolName: 'search_job_market',
      args: { roleQuery: params.snapshot.roleTitle },
    },
    {
      stage: 'employer_intelligence',
      toolName: 'search_employers',
      args: { roleQuery: params.snapshot.roleTitle },
    },
    {
      stage: 'skill_gap_reasoning',
      toolName: 'analyse_skill_gaps',
      args: { reason: 'Full three-way workflow synthesis' },
    },
    {
      stage: 'project_recommendation',
      toolName: 'recommend_project',
      args: { rationale: 'Address highest-priority gap from workflow' },
    },
    {
      stage: 'learning_roadmap',
      toolName: 'generate_learning_roadmap',
      args: { adaptationReason: 'Align 90-day milestones with newly analysed skill gaps' },
    },
  ];

  const executedStages: WorkflowStageId[] = [];
  const skippedStages: WorkflowStageId[] = [];
  const failedStages: WorkflowStageId[] = [];
  const workflowStartedAt = Date.now();
  const WORKFLOW_TIME_BUDGET_MS = 55_000;
  const maxStages =
    typeof params.maxStages === 'number' && params.maxStages > 0
      ? Math.min(params.maxStages, pipeline.length)
      : pipeline.length;
  let attemptedInThisCall = 0;
  let stoppedForBatchLimit = false;

  for (const step of pipeline) {
    const currentStatus = session.stageStatuses[step.stage];
    if (
      !params.forceRestart &&
      (currentStatus === 'completed' || currentStatus === 'awaiting_approval')
    ) {
      skippedStages.push(step.stage);
      continue;
    }

    // Enforce single-stage (or bounded batch) cap so mobile & gateway proxies never time out
    if (attemptedInThisCall >= maxStages) {
      stoppedForBatchLimit = true;
      break;
    }

    // Stop launching new heavy stages cleanly before client HTTP timeout; user can click Resume Workflow for remaining stages
    if (executedStages.length > 0 && Date.now() - workflowStartedAt > WORKFLOW_TIME_BUDGET_MS) {
      session = appendSessionActivity(
        session,
        step.stage,
        'Workflow checkpoint saved',
        `Completed ${executedStages.length} stage(s) cleanly. Click "Resume Workflow" to continue remaining stages.`,
        'completed',
        'workflow_checkpoint'
      );
      session = await saveAgentSession(session, params.snapshot.accessToken);
      stoppedForBatchLimit = true;
      break;
    }

    // Skip optional unconfigured external API stages cleanly so the core AI pipeline finishes rapidly
    if (step.stage === 'market_intelligence' && !getOlostepServerStatus().configured) {
      session.stageStatuses.market_intelligence = 'blocked_unconfigured';
      skippedStages.push(step.stage);
      continue;
    }
    if (step.stage === 'employer_intelligence' && !getCrustdataServerStatus().configured) {
      session.stageStatuses.employer_intelligence = 'blocked_unconfigured';
      skippedStages.push(step.stage);
      continue;
    }

    // Skip resume analysis if no resume text was provided
    if (step.stage === 'resume_intelligence' && !params.snapshot.resumeTextExcerpt?.trim()) {
      skippedStages.push(step.stage);
      continue;
    }

    attemptedInThisCall += 1;
    try {
      const exec = await executeAgentTool(step.toolName, step.args, session, params.snapshot);
      session = exec.updatedSession;
      executedStages.push(step.stage);
      session = await saveAgentSession(session, params.snapshot.accessToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Stage execution error';
      failedStages.push(step.stage);
      session = {
        ...session,
        stageStatuses: { ...session.stageStatuses, [step.stage]: 'error' },
      };
      session = appendSessionActivity(
        session,
        step.stage,
        `Stage interrupted: ${step.stage}`,
        msg,
        'error',
        step.toolName
      );
      session = await saveAgentSession(session, params.snapshot.accessToken);
      // In incremental mode, break cleanly so the UI surfaces the failed stage with a direct retry control
      if (maxStages === 1) {
        break;
      }
      // Continue remaining non-dependent stages rather than aborting the whole run
      continue;
    }
  }

  // Persist reset/skip updates even if all stages were skipped or blocked
  if (params.forceRestart && attemptedInThisCall === 0) {
    session = await saveAgentSession(session, params.snapshot.accessToken);
  }

  const skippedSet = new Set(skippedStages);
  const failedSet = new Set(failedStages);
  const remainingStages = pipeline
    .map((p) => p.stage)
    .filter((stage) => {
      if (skippedSet.has(stage) || failedSet.has(stage)) return false;
      const st = session.stageStatuses[stage];
      return st !== 'completed' && st !== 'awaiting_approval' && st !== 'blocked_unconfigured';
    });

  const hasMoreStages =
    failedStages.length === 0 && (stoppedForBatchLimit || remainingStages.length > 0) && remainingStages.length > 0;

  const nextAction = determineNextRequiredAction(session, params.snapshot);
  return {
    session,
    nextAction,
    executedStages,
    skippedStages,
    failedStages,
    remainingStages,
    hasMoreStages,
  };
}
