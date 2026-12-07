import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL,
  getAiCacheStats,
  getExternalFallbackProviderStatus,
  isGeminiConfigured,
  mapGeminiError,
  withAiResponseCache,
} from '../lib/geminiClient.ts';
import { resolveEffectiveSkillLevel } from '../lib/learningLevel.ts';
import {
  AcademicCategoryIdSchema,
  type AssessmentHistoryRecord,
  CareerAspirationsSchema,
  CareerRoleIdSchema,
  type CircuitSubmissionRecord,
  type CoreLabSubmissionRecord,
  EngineeringBranchIdSchema,
  LearningResourceItemSchema,
  type ProjectSubmissionRecord,
  RoadmapProgressRecordSchema,
  SkillLevelSchema,
  StudentIdSchema,
  StudentProfileRecordSchema,
} from '../lib/schemas.ts';
import {
  ENGINEERING_BRANCHES,
  resolveBranchContext,
  resolveEffectiveBranchFromProfile,
} from '../lib/engineeringBranches.ts';
import {
  appendSessionActivity,
  checkSupabaseTableParity,
  classifyStudentProfileStatus,
  createDefaultSession,
  getPublicSupabaseBrowserConfig,
  getSupabaseStatus,
  loadAgentSession,
  loadPermanentStudentProfileFromSupabase,
  mergeStudentProfilesSafely,
  persistAssessmentRecordToSupabase,
  persistCareerReadinessToSupabase,
  persistCircuitSubmissionToSupabase,
  persistCoreLabSubmissionToSupabase,
  persistProfileToSupabase,
  persistProgressSnapshotToSupabase,
  persistProjectSubmissionToSupabase,
  persistRoadmapProgressToSupabase,
  persistSavedResourcesToSupabase,
  resolveAuthenticatedStudent,
  saveAgentSession,
  verifyPersistenceRoundTrip,
} from '../services/supabaseStore.ts';
import {
  appendAssessmentHistoryDedup,
  appendCircuitSubmissionDedup,
  appendCoreLabSubmissionDedup,
  appendProjectSubmissionDedup,
  computeAutonomousProgressSnapshot,
  computeDedupFingerprint,
  determineAdaptiveDifficulty,
  recordAiRecommendation,
  toggleSavedResourceDedup,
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
import {
  buildN8nStudentContext,
  dispatchN8nWorkflowBackground,
  getN8nServerStatus,
  triggerN8nWorkflowEvent,
} from '../services/n8nClient.ts';
import {
  ELECTRONICS_COMPONENT_CATALOG,
  getSimulationAdaptersStatus,
} from '../services/simulationAdapter.ts';
import { runResumeIntelligenceAgent } from '../agents/resumeAgent.ts';
import {
  evaluateAssessmentAgent,
  generateAdaptiveAssessmentAgent,
} from '../agents/assessmentAgent.ts';
import { runSkillGapReasoningAgent } from '../agents/skillGapAgent.ts';
import {
  evaluateProjectSubmissionAgent,
  runProjectRecommendationAgent,
} from '../agents/projectAgent.ts';
import { runAdaptiveRoadmapAgent } from '../agents/roadmapAgent.ts';
import {
  evaluateCircuitDesignAgent,
  generateHardwareCircuitExerciseAgent,
} from '../agents/hardwareAgent.ts';
import {
  CORE_ENGINEERING_MATERIALS_STANDARDS,
  evaluateCoreEngineeringLabAgent,
  generateCoreEngineeringLabAgent,
} from '../agents/coreEngineeringLabAgent.ts';
import { discoverLearningResourcesAgent } from '../agents/resourceDiscoveryAgent.ts';
import { generateCareerReadinessReportAgent } from '../agents/careerReadinessAgent.ts';
import {
  evaluateUniversalChallengeAgent,
  generateUniversalChallengeAgent,
  runOnboardingPersonalisationAgent,
} from '../agents/onboardingAgent.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';
import {
  determineNextRequiredAction,
  getAgentToolCapabilities,
  runCentralCareerAgentTurn,
  runStructuredCareerWorkflow,
  type StudentWorkspaceSnapshot,
} from '../agents/orchestrator.ts';

const router = Router();

const WorkspaceSnapshotSchema = z.object({
  studentId: StudentIdSchema.optional(),
  roleId: CareerRoleIdSchema.default('fullstack'),
  roleTitle: z.string().min(2).max(120),
  academicCategory: AcademicCategoryIdSchema.optional(),
  degree: z.string().max(160).optional(),
  discipline: z.string().max(160).optional(),
  specialisation: z.string().max(160).optional(),
  existingSkills: z.array(z.string().max(100)).max(30).optional(),
  learningInterests: z.array(z.string().max(100)).max(30).optional(),
  careerAspirations: CareerAspirationsSchema.optional(),
  engineeringBranch: EngineeringBranchIdSchema.optional(),
  semester: z.string().max(60).optional(),
  customBranchName: z.string().max(120).optional(),
  customSkillCategories: z.array(z.string().max(80)).max(12).optional(),
  technicalInterests: z.array(z.string().max(80)).max(15).optional(),
  careerGoals: z.string().max(800).optional(),
  currentSkillLevel: SkillLevelSchema.optional(),
  studentName: z.string().min(1).max(120),
  university: z.string().max(160).default(''),
  weeklyStudyHours: z.number().min(1).max(60).default(12),
  resumeFileName: z.string().max(240).default('Resume.pdf'),
  resumeTextExcerpt: z.string().max(16000).default(''),
  claimedSkills: z
    .array(
      z.object({
        name: z.string().max(100),
        claimedConfidence: z.number().min(0).max(100),
        sourceSection: z.string().max(80).optional(),
      })
    )
    .default([]),
  demonstratedBySkill: z.record(z.string(), z.number().min(0).max(100)).default({}),
  marketBenchmarkSkills: z
    .array(
      z.object({
        skill: z.string().max(100),
        demandFrequency: z.number().min(0).max(100),
        type: z.string().max(40).optional(),
      })
    )
    .default([]),
  completedRoadmapTasks: z.array(z.string().max(240)).default([]),
  activeProjectTitle: z.string().max(240).default(''),
});

function sanitizeHttpUrl(url?: string): string | undefined {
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

function sanitizeProfileImageUrl(url?: string): string {
  const trimmed = url?.trim();
  if (!trimmed) return '';
  // Allow only raster data URLs (PNG/JPEG/WebP/GIF) — never SVG or HTML
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed) ?? '';
}

function handleRouteError(res: Response, err: unknown) {
  const statusCode = (err as Error & { statusCode?: number })?.statusCode;
  if (statusCode === 401 || statusCode === 403) {
    res.status(statusCode).json({ error: (err as Error).message });
    return;
  }
  const mapped = mapGeminiError(err);
  res.status(mapped.status).json({ error: mapped.message });
}

// 1. Backend Health & Real External Integration Readiness
router.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    gemini: {
      provider: 'Google Gemini API (Server-Side)',
      configured: isGeminiConfigured(),
      model: GEMINI_MODEL,
      fallbackModel: GEMINI_FALLBACK_MODEL,
      crossProviderFallback: getExternalFallbackProviderStatus(),
      cache: getAiCacheStats(),
      capabilities: [
        'Function Calling',
        'Structured Outputs',
        'Multimodal PDF & Schematic Extraction',
      ],
    },
    supabase: getSupabaseStatus(),
    olostep: getOlostepServerStatus(),
    crustdata: getCrustdataServerStatus(),
    n8n: getN8nServerStatus(),
    simulationAdapters: getSimulationAdaptersStatus(),
  });
});

// 1b. Registered Gemini Function-Calling Tools & Multi-Disciplinary Branches
router.get('/tools', (_req: Request, res: Response) => {
  res.json({
    tools: getAgentToolCapabilities(),
    branches: Object.values(ENGINEERING_BRANCHES),
    persistence: getSupabaseStatus(),
  });
});

// 1c. Public Browser Supabase Auth Config (strictly public anon key only; NEVER service role)
router.get('/auth/config', (_req: Request, res: Response) => {
  res.json(getPublicSupabaseBrowserConfig());
});

// 1d. Live Supabase Table Parity Diagnostic (Never exposes credentials)
router.get('/diagnostics/supabase', async (_req: Request, res: Response) => {
  try {
    const parity = await checkSupabaseTableParity();
    res.json(parity);
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 1e. Live Cross-Session Persistence Round-Trip Verification
router.post('/diagnostics/verify-persistence', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const report = await verifyPersistenceRoundTrip(identity);
    res.json(report);
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 2. Load Isolated Persisted Agent Workflow State & Student Intelligence
router.get('/state', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const nextAction = determineNextRequiredAction(session);
    res.json({
      session,
      nextAction,
      identity: { studentId: identity.studentId, authenticated: identity.authenticated },
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 2a. Fetch Authoritative Permanent Student Profile (Supabase-first by auth.uid())
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const [directSupabase, session] = await Promise.all([
      loadPermanentStudentProfileFromSupabase(
        identity.studentId,
        identity.userId,
        identity.accessToken
      ),
      loadAgentSession(identity.studentId, identity.userId, identity.accessToken),
    ]);

    const resolvedProfile = directSupabase.profile
      ? mergeStudentProfilesSafely(session.studentIntelligence.profile, directSupabase.profile)
      : session.studentIntelligence.profile ?? null;

    const profileStatus = classifyStudentProfileStatus(resolvedProfile);
    res.json({
      profile: resolvedProfile,
      profileStatus,
      source: directSupabase.profile
        ? 'supabase'
        : session.persistenceMode === 'supabase'
          ? 'supabase'
          : 'local_server_store',
      rlsEnforced: directSupabase.rlsEnforced,
      authenticated: identity.authenticated,
      studentId: identity.studentId,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// Shared safe profile persistence handler for both POST and PATCH /api/agent/profile
async function handleProfileUpsert(req: Request, res: Response, isPartialPatch: boolean) {
  const rawBody = (req.body ?? {}) as Record<string, unknown>;
  const explicitEdit = Boolean(rawBody.explicitEdit) && !isPartialPatch;
  const schema = isPartialPatch ? StudentProfileRecordSchema.partial() : StudentProfileRecordSchema;
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid student profile payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    const [directSupabase, initialSession] = await Promise.all([
      loadPermanentStudentProfileFromSupabase(
        identity.studentId,
        identity.userId,
        identity.accessToken
      ),
      loadAgentSession(identity.studentId, identity.userId, identity.accessToken),
    ]);
    let session = initialSession;

    // Combine existing authoritative Supabase profile with session profile before merging incoming fields
    const existingProfile = directSupabase.profile
      ? mergeStudentProfilesSafely(session.studentIntelligence.profile, directSupabase.profile)
      : session.studentIntelligence.profile;

    const prevTargetCareer =
      existingProfile?.targetCareerRole?.trim() ||
      existingProfile?.careerAspirations?.desiredJobRoles?.[0]?.trim() ||
      '';

    // On PATCH, keep ONLY fields explicitly supplied in req.body so Zod .default() values NEVER overwrite existing profile fields
    const incomingData: Partial<z.infer<typeof StudentProfileRecordSchema>> = isPartialPatch
      ? (Object.fromEntries(
          Object.entries(parsed.data).filter(([key]) => Object.prototype.hasOwnProperty.call(rawBody, key))
        ) as Partial<z.infer<typeof StudentProfileRecordSchema>>)
      : parsed.data;

    const explicitCurrent =
      typeof rawBody.currentSkillLevel === 'string' ? incomingData.currentSkillLevel : undefined;
    const explicitPref =
      typeof rawBody.learningLevelPreference === 'string'
        ? incomingData.learningLevelPreference
        : undefined;
    const syncedLevel =
      explicitPref && explicitCurrent && explicitPref !== explicitCurrent
        ? explicitPref
        : explicitPref ?? explicitCurrent ?? resolveEffectiveSkillLevel(existingProfile);

    const incomingSanitized: Partial<z.infer<typeof StudentProfileRecordSchema>> = {
      ...incomingData,
      currentSkillLevel: syncedLevel,
      learningLevelPreference: syncedLevel,
      ...(incomingData.profileImageUrl !== undefined
        ? { profileImageUrl: sanitizeProfileImageUrl(incomingData.profileImageUrl) }
        : {}),
      ...(identity.email && !incomingData.email && !existingProfile?.email
        ? { email: identity.email }
        : {}),
    };

    // Safely merge incoming fields onto existing profile so we NEVER wipe saved fields with empty defaults
    const updatedProfile = mergeStudentProfilesSafely(existingProfile, incomingSanitized, {
      allowExplicitArrayClear: explicitEdit,
      allowExplicitStringClear: false,
    });

    const resolvedTargetCareer =
      updatedProfile.targetCareerRole?.trim() ||
      updatedProfile.careerAspirations?.desiredJobRoles?.[0]?.trim() ||
      '';

    updatedProfile.careerAspirations = CareerAspirationsSchema.parse({
      ...(updatedProfile.careerAspirations ?? {}),
      desiredJobRoles: resolvedTargetCareer
        ? [
            resolvedTargetCareer,
            ...(updatedProfile.careerAspirations?.desiredJobRoles ?? []).filter(
              (r) => r.trim() && r.toLowerCase() !== resolvedTargetCareer.toLowerCase()
            ),
          ]
        : (updatedProfile.careerAspirations?.desiredJobRoles ?? []),
    });

    const academicCtx = resolveUniversalAcademicContext(updatedProfile);

    // Sync profile existingSkills & learningInterests into skillProfile WITHOUT hardcoded percentages (claimedScore: 0)
    const selfReportedUpdates = (updatedProfile.existingSkills ?? []).map((skill) => ({
      skillName: skill,
      category: academicCtx.categoryName,
      engineeringBranch: updatedProfile.engineeringBranch,
      status: 'self_reported' as const,
      claimedScore: 0,
      evidenceSource: `Profile self-reported skill (${academicCtx.displayLabel}) — Not Assessed`,
    }));

    const developingUpdates = (updatedProfile.learningInterests ?? []).map((skill) => ({
      skillName: skill,
      category: academicCtx.categoryName,
      engineeringBranch: updatedProfile.engineeringBranch,
      status: 'developing' as const,
      claimedScore: 0,
      evidenceSource: `Profile learning interest — Not Assessed`,
    }));

    const reconciledSkills =
      selfReportedUpdates.length > 0 || developingUpdates.length > 0
        ? upsertStudentSkills(session.studentIntelligence.skillProfile, [
            ...selfReportedUpdates,
            ...developingUpdates,
          ])
        : session.studentIntelligence.skillProfile;

    const targetCareerChanged =
      Boolean(resolvedTargetCareer) &&
      prevTargetCareer.toLowerCase() !== resolvedTargetCareer.toLowerCase();
    const academicContextChanged =
      (existingProfile?.academicCategory ?? '') !== (updatedProfile.academicCategory ?? '') ||
      (existingProfile?.degree ?? '').trim().toLowerCase() !==
        (updatedProfile.degree ?? '').trim().toLowerCase() ||
      (existingProfile?.discipline ?? '').trim().toLowerCase() !==
        (updatedProfile.discipline ?? '').trim().toLowerCase() ||
      (existingProfile?.engineeringBranch ?? '') !== (updatedProfile.engineeringBranch ?? '');

    session = {
      ...session,
      memory: {
        ...session.memory,
        targetRoleId: updatedProfile.targetRoleId,
        engineeringBranch: updatedProfile.engineeringBranch,
      },
      studentIntelligence: {
        ...session.studentIntelligence,
        profile: updatedProfile,
        skillProfile: reconciledSkills,
        // Clear stale readiness report if target career or degree/discipline changed
        careerReadinessReport:
          targetCareerChanged || academicContextChanged
            ? null
            : session.studentIntelligence.careerReadinessReport,
      },
    };

    session = appendSessionActivity(
      session,
      'orchestrator',
      'Universal academic profile saved',
      `Updated profile to ${academicCtx.categoryName} · ${academicCtx.displayLabel}${resolvedTargetCareer ? ` · Target: ${resolvedTargetCareer}` : ''}.`,
      'completed'
    );

    const supabaseResult = await persistProfileToSupabase(
      identity.studentId,
      identity.userId,
      updatedProfile,
      identity.accessToken
    );
    const saved = await saveAgentSession(session, identity.accessToken);
    const nextAction = determineNextRequiredAction(saved);

    const n8nCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: updatedProfile,
      fallbackBranch: updatedProfile.engineeringBranch,
      explicitTargetCareerRole: resolvedTargetCareer || undefined,
    });
    if (resolvedTargetCareer) {
      dispatchN8nWorkflowBackground({
        workflowType: 'market_trends',
        eventType: targetCareerChanged ? 'target_career_changed' : 'profile_market_sync',
        studentContext: n8nCtx,
        summary: `Sync industry trends for ${n8nCtx.targetCareerRole} (${n8nCtx.learningLevel} · ${academicCtx.displayLabel}).`,
        dedupKey: `profile-market:${n8nCtx.targetCareerRole}:${n8nCtx.learningLevel}`,
        payload: {
          targetCareerChanged,
          academicCategory: academicCtx.categoryName,
          discipline: academicCtx.displayLabel,
          learningInterests: updatedProfile.learningInterests ?? [],
        },
      });
    }
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'profile_updated',
      studentContext: n8nCtx,
      summary: `Profile updated for ${n8nCtx.targetCareerRole} (${n8nCtx.learningLevel}).`,
      dedupKey: `profile-notify:${n8nCtx.targetCareerRole}:${n8nCtx.learningLevel}`,
      payload: {
        academicCategory: academicCtx.categoryName,
        discipline: academicCtx.displayLabel,
        nextStage: nextAction?.nextStage ?? null,
      },
    });

    res.json({
      profile: updatedProfile,
      profileStatus: classifyStudentProfileStatus(updatedProfile),
      persistedToSupabase: supabaseResult.persistedToSupabase,
      rlsEnforced: supabaseResult.rlsEnforced,
      session: saved,
      nextAction,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
}

// 2b. Save/Update Persistent Student Profile & Multi-Disciplinary Engineering Metadata
router.post('/profile', async (req: Request, res: Response) => {
  await handleProfileUpsert(req, res, false);
});

router.patch('/profile', async (req: Request, res: Response) => {
  await handleProfileUpsert(req, res, true);
});

// 2c. Persist 90-Day Roadmap Progress & Completed Task IDs (RLS-enabled when authenticated)
router.post('/roadmap/progress', async (req: Request, res: Response) => {
  const parsed = RoadmapProgressRecordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid roadmap progress payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const updatedProgress = {
      ...parsed.data,
      engineeringBranch:
        parsed.data.engineeringBranch ??
        session.studentIntelligence.profile?.engineeringBranch ??
        session.memory.engineeringBranch,
      updatedAt: new Date().toISOString(),
    };

    session = {
      ...session,
      studentIntelligence: {
        ...session.studentIntelligence,
        roadmapProgress: updatedProgress,
      },
    };

    await persistRoadmapProgressToSupabase(
      identity.studentId,
      identity.userId,
      updatedProgress,
      identity.accessToken
    );
    const saved = await saveAgentSession(session, identity.accessToken);
    res.json({ roadmapProgress: updatedProgress, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 2d. Autonomous Longitudinal Progress Monitoring Endpoint
router.get('/progress', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const progress = computeAutonomousProgressSnapshot(session, 'progress_dashboard_view');
    session.studentIntelligence.latestProgress = progress;
    const saved = await saveAgentSession(session, identity.accessToken);
    res.json({
      progress,
      adaptiveDifficulty: determineAdaptiveDifficulty(saved),
      skillProfile: saved.studentIntelligence.skillProfile,
      assessmentHistory: saved.studentIntelligence.assessmentHistory,
      roadmapProgress: saved.studentIntelligence.roadmapProgress ?? null,
      projectSubmissions: saved.studentIntelligence.projectSubmissions,
      circuitSubmissions: saved.studentIntelligence.circuitSubmissions,
      coreLabSubmissions: saved.studentIntelligence.coreLabSubmissions ?? [],
      savedResources: saved.studentIntelligence.savedResources ?? [],
      careerReadinessReport: saved.studentIntelligence.careerReadinessReport,
      learningTasks: saved.studentIntelligence.learningTasks,
      aiRecommendations: saved.studentIntelligence.aiRecommendations,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 3. Reset Persisted Agent Session
router.post('/reset', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const fresh = createDefaultSession(identity.studentId, identity.userId);
    const saved = await saveAgentSession(fresh);
    const nextAction = determineNextRequiredAction(saved);
    res.json({ session: saved, nextAction });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 4. Central Conversational Career Agent (Real Gemini Tool Calling + Persistent Memory)
router.post('/chat', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    message: z.string().trim().min(1).max(3000),
    snapshot: WorkspaceSnapshotSchema,
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat payload: message and student snapshot required.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    const snapshot: StudentWorkspaceSnapshot = {
      ...parsed.data.snapshot,
      studentId: identity.studentId,
      userId: identity.userId,
      accessToken: identity.accessToken,
    };

    const result = await runCentralCareerAgentTurn({
      studentMessage: parsed.data.message,
      snapshot,
    });

    const chatProfile = result.session?.studentIntelligence?.profile;
    const chatCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: chatProfile,
      fallbackBranch: result.session?.memory?.engineeringBranch ?? snapshot.engineeringBranch,
      explicitTargetCareerRole:
        chatProfile?.targetCareerRole ||
        (typeof snapshot.roleTitle === 'string' ? snapshot.roleTitle : undefined),
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'ai_companion',
      eventType: 'companion_chat_answered',
      studentContext: chatCtx,
      summary: `AI Companion answered student query for ${chatCtx.targetCareerRole} (${chatCtx.learningLevel}).`,
      dedupKey: `chat:${parsed.data.message.slice(0, 120)}`,
      payload: {
        query: parsed.data.message.slice(0, 500),
        replyPreview: String(result.reply ?? '').slice(0, 400),
        toolCallsExecuted: Array.isArray(result.toolsInvoked) ? result.toolsInvoked.length : 0,
      },
    });

    res.json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 5. Structured Multi-Stage Workflow Orchestrator (Run or Resume)
router.post('/workflow/run', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    forceRestart: z.boolean().optional(),
    maxStages: z.number().int().min(1).max(7).optional(),
    snapshot: WorkspaceSnapshotSchema,
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid workflow payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    const snapshot: StudentWorkspaceSnapshot = {
      ...parsed.data.snapshot,
      studentId: identity.studentId,
      userId: identity.userId,
      accessToken: identity.accessToken,
    };
    const result = await runStructuredCareerWorkflow({
      snapshot,
      forceRestart: parsed.data.forceRestart,
      maxStages: parsed.data.maxStages,
    });
    res.json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 6. Human-in-the-Loop Approval Decision
router.post('/approvals/:approvalId', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    decision: z.enum(['approved', 'declined']),
  });
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Decision must be "approved" or "declined".' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    const { approvalId } = req.params;
    let session = await loadAgentSession(identity.studentId, identity.userId);

    const target = session.pendingApprovals.find((a) => a.id === approvalId);
    if (!target) {
      res.status(404).json({ error: 'Approval request not found.' });
      return;
    }

    const decidedAt = new Date().toISOString();
    session = {
      ...session,
      pendingApprovals: session.pendingApprovals.map((a) =>
        a.id === approvalId ? { ...a, status: parsed.data.decision, decidedAt } : a
      ),
    };

    if (target.actionType === 'apply_project_recommendation') {
      session.stageStatuses.project_recommendation =
        parsed.data.decision === 'approved' ? 'completed' : 'pending';
    } else if (target.actionType === 'apply_roadmap_adaptation') {
      session.stageStatuses.learning_roadmap =
        parsed.data.decision === 'approved' ? 'completed' : 'pending';
    }

    // Record approval outcome in AI recommendations memory
    session.studentIntelligence.aiRecommendations =
      session.studentIntelligence.aiRecommendations.map((rec, idx) =>
        idx === 0 && rec.outcome === 'pending'
          ? {
              ...rec,
              outcome: parsed.data.decision,
              decidedAt,
              outcomeNotes:
                parsed.data.decision === 'approved'
                  ? 'Confirmed and applied by student.'
                  : 'Declined by student.',
            }
          : rec
      );

    session = appendSessionActivity(
      session,
      'orchestrator',
      parsed.data.decision === 'approved'
        ? `Student approved: ${target.title}`
        : `Student declined: ${target.title}`,
      parsed.data.decision === 'approved'
        ? 'Applied AI recommendation to active workspace state.'
        : 'Kept existing student workspace unchanged.',
      parsed.data.decision === 'approved' ? 'completed' : 'warning'
    );

    const saved = await saveAgentSession(session);
    const nextAction = determineNextRequiredAction(saved);
    res.json({
      session: saved,
      nextAction,
      decidedApproval: { ...target, status: parsed.data.decision, decidedAt },
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 7. Agent 1: Direct Resume Intelligence Endpoint (supports real PDF base64 + text)
router.post('/resume/analyze', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    fileName: z.string().min(1).max(240),
    targetRoleTitle: z.string().min(2).max(120),
    resumeText: z.string().max(18000).optional(),
    pdfBase64: z.string().max(7_000_000).optional(),
    mimeType: z.string().max(80).optional(),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid file name and resume content.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    session = appendSessionActivity(
      session,
      'resume_intelligence',
      'Analysing uploaded resume',
      `Running Gemini multimodal Resume Intelligence on "${parsed.data.fileName}".`,
      'started',
      'analyse_resume'
    );
    await saveAgentSession(session);

    const analysis = await runResumeIntelligenceAgent(parsed.data);
    const branchId = resolveEffectiveBranchFromProfile(session.studentIntelligence.profile);

    const updatedSkills = upsertStudentSkills(
      session.studentIntelligence.skillProfile,
      analysis.claimedTechnicalSkills.map((s) => ({
        skillName: s.name,
        category: s.category,
        engineeringBranch: branchId,
        status: 'self_reported' as const,
        claimedScore: 0,
        evidenceSource: `Resume (${s.sourceSection}) — Self-Reported (Not Assessed)`,
      }))
    );

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, resume_intelligence: 'completed' },
      memory: {
        ...session.memory,
        resumeAnalysis: {
          ...analysis,
          fileName: parsed.data.fileName,
          analyzedAt: new Date().toISOString(),
        },
      },
      studentIntelligence: {
        ...session.studentIntelligence,
        skillProfile: updatedSkills,
      },
    };
    session.studentIntelligence.latestProgress = computeAutonomousProgressSnapshot(
      session,
      'resume_analyzed'
    );

    session = appendSessionActivity(
      session,
      'resume_intelligence',
      'Extracted self-reported skills',
      `Classified ${analysis.claimedTechnicalSkills.length} self-reported technical skills and ${analysis.missingEvidenceAndAmbiguities.length} missing-evidence flags.`,
      'completed',
      'analyse_resume'
    );
    const saved = await saveAgentSession(session);

    res.json({ analysis, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 8. Agent 2: Generate Multi-Disciplinary Adaptive Practical Assessment
router.post('/assessment/generate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    roleTitle: z.string().min(2).max(120),
    academicCategory: AcademicCategoryIdSchema.optional(),
    degree: z.string().max(160).optional(),
    discipline: z.string().max(160).optional(),
    specialisation: z.string().max(160).optional(),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    customSkillCategories: z.array(z.string().max(80)).max(12).optional(),
    currentSkillLevel: SkillLevelSchema.optional(),
    technicalInterests: z.array(z.string().max(80)).max(15).optional(),
    careerGoals: z.string().max(800).optional(),
    claimedSkills: z.array(z.string().max(100)).default([]),
    previousWeakSkills: z.array(z.string().max(100)).default([]),
    previousStrongSkills: z.array(z.string().max(100)).default([]),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assessment generation parameters.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const persistedProfile = session.studentIntelligence.profile;
    const effectiveProfile = {
      ...(persistedProfile ?? {}),
      ...(parsed.data.academicCategory ? { academicCategory: parsed.data.academicCategory } : {}),
      ...(parsed.data.degree ? { degree: parsed.data.degree } : {}),
      ...(parsed.data.discipline ? { discipline: parsed.data.discipline } : {}),
      ...(parsed.data.specialisation ? { specialisation: parsed.data.specialisation } : {}),
      ...(parsed.data.engineeringBranch ? { engineeringBranch: parsed.data.engineeringBranch } : {}),
      ...(parsed.data.customBranchName ? { customBranchName: parsed.data.customBranchName } : {}),
    };
    const adaptive = determineAdaptiveDifficulty(session);
    const branchId = resolveEffectiveBranchFromProfile(effectiveProfile);
    const branchCtx = resolveBranchContext(
      branchId,
      parsed.data.customBranchName ?? effectiveProfile.customBranchName ?? effectiveProfile.discipline,
      parsed.data.customSkillCategories ?? persistedProfile?.customSkillCategories
    );
    const academicCtx = resolveUniversalAcademicContext(effectiveProfile);
    const domainLabel = academicCtx.isEngineering && branchId ? branchCtx.displayName : academicCtx.displayLabel;

    session = appendSessionActivity(
      session,
      'practical_assessment',
      'Preparing discipline-adaptive assessment',
      `Generating ${adaptive.difficulty} questions for ${domainLabel}.`,
      'started',
      'generate_assessment'
    );

    const generated = await generateAdaptiveAssessmentAgent({
      ...parsed.data,
      engineeringBranch: branchId ?? 'other',
      customBranchName:
        parsed.data.customBranchName ?? effectiveProfile.customBranchName ?? effectiveProfile.discipline,
      customSkillCategories:
        parsed.data.customSkillCategories ?? persistedProfile?.customSkillCategories,
      currentSkillLevel: resolveEffectiveSkillLevel(
        persistedProfile,
        parsed.data.currentSkillLevel
      ),
      technicalInterests:
        parsed.data.technicalInterests ?? persistedProfile?.learningInterests ?? persistedProfile?.technicalInterests ?? [],
      careerGoals: parsed.data.careerGoals ?? persistedProfile?.careerGoals ?? '',
      academicProfile: effectiveProfile as typeof persistedProfile,
      targetDifficulty: adaptive.difficulty,
      previousAssessmentScore: session.studentIntelligence.assessmentHistory[0]?.percentage ?? null,
    });

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, practical_assessment: 'completed' },
      memory: {
        ...session.memory,
        latestAssessment: {
          ...(session.memory.latestAssessment ?? {}),
          generatedAdaptiveSet: generated,
          generatedAt: new Date().toISOString(),
        },
      },
    };
    session = appendSessionActivity(
      session,
      'practical_assessment',
      'Adaptive assessment generated',
      `Prepared ${generated.questions.length} ${generated.targetDifficulty ?? adaptive.difficulty} tasks for ${domainLabel}.`,
      'completed',
      'generate_assessment'
    );
    const saved = await saveAgentSession(session, identity.accessToken);

    const testCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: saved.memory.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'adaptive_test',
      eventType: 'adaptive_assessment_generated',
      studentContext: testCtx,
      summary: `Generated ${generated.questions.length} ${generated.targetDifficulty ?? adaptive.difficulty} adaptive test task(s) for ${testCtx.targetCareerRole}.`,
      dedupKey: `adaptive-gen:${testCtx.targetCareerRole}:${generated.targetDifficulty ?? adaptive.difficulty}:${generated.questions.length}`,
      payload: {
        questionCount: generated.questions.length,
        targetDifficulty: generated.targetDifficulty ?? adaptive.difficulty,
        domainLabel,
      },
    });

    res.json({ generated, adaptiveDifficulty: adaptive, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 9. Agent 2: Evaluate Assessment Submissions & Persist Longitudinal History
router.post('/assessment/evaluate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    roleId: CareerRoleIdSchema.optional().default('fullstack'),
    roleTitle: z.string().min(2).max(120),
    academicCategory: AcademicCategoryIdSchema.optional(),
    degree: z.string().max(160).optional(),
    discipline: z.string().max(160).optional(),
    specialisation: z.string().max(160).optional(),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    claimedSkills: z.array(z.string().max(100)).default([]),
    submissions: z
      .array(
        z.object({
          questionId: z.string(),
          skillTested: z.string(),
          format: z.string(),
          title: z.string(),
          prompt: z.string(),
          points: z.number(),
          expectedAnswerOrTokens: z.string(),
          studentResponse: z.string(),
        })
      )
      .min(1),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'At least one assessment submission is required.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const persistedProfile = session.studentIntelligence.profile;
    const effectiveProfile = {
      ...(persistedProfile ?? {}),
      ...(parsed.data.academicCategory ? { academicCategory: parsed.data.academicCategory } : {}),
      ...(parsed.data.degree ? { degree: parsed.data.degree } : {}),
      ...(parsed.data.discipline ? { discipline: parsed.data.discipline } : {}),
      ...(parsed.data.specialisation ? { specialisation: parsed.data.specialisation } : {}),
      ...(parsed.data.engineeringBranch ? { engineeringBranch: parsed.data.engineeringBranch } : {}),
      ...(parsed.data.customBranchName ? { customBranchName: parsed.data.customBranchName } : {}),
    };
    const branchId = resolveEffectiveBranchFromProfile(effectiveProfile);
    const previousScore = session.studentIntelligence.assessmentHistory[0]?.percentage ?? null;

    const evaluation = await evaluateAssessmentAgent({
      roleTitle: parsed.data.roleTitle,
      engineeringBranch: branchId ?? 'other',
      customBranchName:
        parsed.data.customBranchName ?? effectiveProfile.customBranchName ?? effectiveProfile.discipline,
      academicProfile: effectiveProfile as typeof persistedProfile,
      claimedSkills: parsed.data.claimedSkills,
      previousAssessmentScore: previousScore,
      submissions: parsed.data.submissions,
    });

    const completedAt = new Date().toISOString();
    const fingerprint = computeDedupFingerprint({
      roleId: parsed.data.roleId,
      branchId: branchId ?? 'general',
      submissions: parsed.data.submissions.map((s) => ({ id: s.questionId, resp: s.studentResponse })),
    });

    const historyRecord: AssessmentHistoryRecord = {
      id: `asmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fingerprint,
      roleId: parsed.data.roleId,
      roleTitle: parsed.data.roleTitle,
      engineeringBranch: branchId,
      difficultyLevel: determineAdaptiveDifficulty(session).difficulty,
      totalScore: evaluation.totalScore,
      maxScore: evaluation.maxScore,
      percentage: evaluation.percentage,
      dimensionScores: evaluation.dimensionScores,
      strengths: evaluation.strengths,
      weaknesses: evaluation.weaknesses,
      demonstratedSkills: evaluation.demonstratedSkills,
      questionsAndAnswers: parsed.data.submissions.map((sub) => {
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
      session.studentIntelligence.assessmentHistory,
      historyRecord
    );

    const updatedSkills = upsertStudentSkills(
      session.studentIntelligence.skillProfile,
      evaluation.demonstratedSkills.map((d) => ({
        skillName: d.skill,
        engineeringBranch: branchId,
        status: d.score >= 70 ? ('demonstrated' as const) : ('developing' as const),
        demonstratedScore: d.score,
        evidenceSource: `Practical Assessment (${completedAt.slice(0, 10)}): ${d.evidenceSummary}`,
      }))
    );

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, practical_assessment: 'completed' },
      memory: {
        ...session.memory,
        latestAssessment: {
          ...(session.memory.latestAssessment ?? {}),
          evaluation,
          evaluatedAt: completedAt,
        },
      },
      studentIntelligence: {
        ...session.studentIntelligence,
        assessmentHistory: updatedHistory,
        skillProfile: updatedSkills,
      },
    };

    const progressSnap = computeAutonomousProgressSnapshot(session, 'assessment_evaluated');
    session.studentIntelligence.latestProgress = progressSnap;
    session.studentIntelligence.progressSnapshots = [
      progressSnap,
      ...session.studentIntelligence.progressSnapshots,
    ].slice(0, 15);

    await Promise.all([
      persistAssessmentRecordToSupabase(
        identity.studentId,
        identity.userId,
        historyRecord,
        identity.accessToken
      ),
      persistProgressSnapshotToSupabase(
        identity.studentId,
        identity.userId,
        progressSnap,
        identity.accessToken
      ),
    ]);

    session = appendSessionActivity(
      session,
      'practical_assessment',
      'Evaluated practical submissions & updated progress',
      `Scored ${evaluation.percentage}% across ${evaluation.demonstratedSkills.length} tested skills; ${evaluation.untestedOrNeedsFurtherTesting.length} skills remain untested.`,
      'completed',
      'evaluate_assessment'
    );
    const saved = await saveAgentSession(session, identity.accessToken);

    const evalCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: branchId,
      explicitTargetCareerRole:
        saved.studentIntelligence.profile?.targetCareerRole || parsed.data.roleTitle,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'practical_assessment',
      eventType: 'assessment_evaluated',
      studentContext: evalCtx,
      summary: `Practical assessment evaluated: ${evaluation.percentage}% for ${evalCtx.targetCareerRole} (${evalCtx.learningLevel}).`,
      dedupKey: `asmt-eval:${fingerprint}`,
      payload: {
        percentage: evaluation.percentage,
        totalScore: evaluation.totalScore,
        maxScore: evaluation.maxScore,
        strengths: evaluation.strengths.slice(0, 4),
        weaknesses: evaluation.weaknesses.slice(0, 4),
        nextAdaptationSuggestion: evaluation.nextAdaptationSuggestion,
      },
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'assessment_report_ready',
      studentContext: evalCtx,
      summary: `Your ${evalCtx.targetCareerRole} practical assessment feedback (${evaluation.percentage}%) is ready.`,
      dedupKey: `asmt-notify:${fingerprint}`,
      payload: {
        percentage: evaluation.percentage,
        verifiedSkillCount: evaluation.demonstratedSkills.length,
      },
    });

    res.json({ evaluation, progress: progressSnap, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 10. Agent 3: Dedicated Olostep Market Research Endpoint
router.post('/market/research', async (req: Request, res: Response) => {
  const BodySchema = z.object({ roleTitle: z.string().min(2).max(120) });
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'roleTitle is required.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const result = await runOlostepMarketResearch(parsed.data.roleTitle);

    session = {
      ...session,
      stageStatuses: {
        ...session.stageStatuses,
        market_intelligence:
          result.status === 'live'
            ? 'completed'
            : result.status === 'unconfigured'
              ? 'blocked_unconfigured'
              : 'error',
      },
      memory: {
        ...session.memory,
        marketResearch: result as unknown as Record<string, unknown>,
      },
    };
    session = appendSessionActivity(
      session,
      'market_intelligence',
      result.status === 'live'
        ? 'Researching job requirements (Olostep live)'
        : 'Olostep API requires configuration',
      result.message,
      result.status === 'live' ? 'completed' : 'warning',
      'search_job_market'
    );
    const saved = await saveAgentSession(session);

    const marketCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: saved.memory.engineeringBranch,
      explicitTargetCareerRole: parsed.data.roleTitle,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'market_trends',
      eventType: 'market_research_completed',
      studentContext: marketCtx,
      summary: `Market research synced for ${marketCtx.targetCareerRole} (status: ${result.status}).`,
      dedupKey: `market-research:${marketCtx.targetCareerRole}:${result.status}`,
      payload: {
        status: result.status,
        roleTitle: parsed.data.roleTitle,
        message: result.message,
      },
    });

    res.json({ result, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 11. Agent 4: Dedicated Crustdata Employer Research Endpoint
router.post('/employer/research', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    roleTitle: z.string().min(2).max(120),
    studentGapSkills: z.array(z.string().max(100)).default([]),
  });
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'roleTitle is required.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const result = await runCrustdataEmployerResearch(
      parsed.data.roleTitle,
      parsed.data.studentGapSkills
    );

    session = {
      ...session,
      stageStatuses: {
        ...session.stageStatuses,
        employer_intelligence:
          result.status === 'live'
            ? 'completed'
            : result.status === 'unconfigured'
              ? 'blocked_unconfigured'
              : 'error',
      },
      memory: {
        ...session.memory,
        employerResearch: result as unknown as Record<string, unknown>,
      },
    };
    session = appendSessionActivity(
      session,
      'employer_intelligence',
      result.status === 'live'
        ? 'Retrieved employer hiring records (Crustdata)'
        : 'Crustdata API requires configuration',
      result.message,
      result.status === 'live' ? 'completed' : 'warning',
      'search_employers'
    );
    const saved = await saveAgentSession(session);
    res.json({ result, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 12. Agent 5: Skill Gap Reasoning Engine
router.post('/skill-gap/analyze', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    roleTitle: z.string().min(2).max(120),
    claimedSkills: z.array(
      z.object({
        name: z.string(),
        claimedConfidence: z.number(),
        sourceSection: z.string().optional(),
      })
    ),
    demonstratedBySkill: z.record(z.string(), z.number()),
    marketSkills: z.array(
      z.object({
        skill: z.string(),
        demandFrequency: z.number(),
        type: z.string().optional(),
      })
    ),
    marketEvidenceLabel: z.string().default('Demonstration Role Benchmark Dataset'),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid skill gap reasoning payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const report = await runSkillGapReasoningAgent(parsed.data);

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, skill_gap_reasoning: 'completed' },
      memory: {
        ...session.memory,
        skillGapReport: {
          ...report,
          generatedAt: new Date().toISOString(),
          marketSourceType: parsed.data.marketEvidenceLabel,
        },
      },
    };
    session = appendSessionActivity(
      session,
      'skill_gap_reasoning',
      'Comparing skill evidence',
      `Classified ${report.items.length} skills into 4 evidence categories.`,
      'completed',
      'analyse_skill_gaps'
    );
    const saved = await saveAgentSession(session);
    res.json({ report, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 13. Agent 6: Multi-Disciplinary Project Recommendation Endpoint
router.post('/project/recommend', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    roleTitle: z.string().min(2).max(120),
    academicCategory: AcademicCategoryIdSchema.optional(),
    degree: z.string().max(160).optional(),
    discipline: z.string().max(160).optional(),
    specialisation: z.string().max(160).optional(),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    customSkillCategories: z.array(z.string().max(80)).max(12).optional(),
    currentSkillLevel: SkillLevelSchema.optional(),
    technicalInterests: z.array(z.string().max(80)).max(15).optional(),
    careerGoals: z.string().max(800).optional(),
    topGaps: z.array(
      z.object({
        skill: z.string(),
        category: z.string(),
        gapScore: z.number(),
        claimedScore: z.number(),
        demonstratedScore: z.number(),
        marketDemandScore: z.number(),
      })
    ),
    provenSkills: z.array(z.string()).default([]),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid project recommendation payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const persistedProfile = session.studentIntelligence.profile;
    const effectiveProfile = {
      ...(persistedProfile ?? {}),
      ...(parsed.data.academicCategory ? { academicCategory: parsed.data.academicCategory } : {}),
      ...(parsed.data.degree ? { degree: parsed.data.degree } : {}),
      ...(parsed.data.discipline ? { discipline: parsed.data.discipline } : {}),
      ...(parsed.data.specialisation ? { specialisation: parsed.data.specialisation } : {}),
      ...(parsed.data.engineeringBranch ? { engineeringBranch: parsed.data.engineeringBranch } : {}),
      ...(parsed.data.customBranchName ? { customBranchName: parsed.data.customBranchName } : {}),
    };
    const branchId = resolveEffectiveBranchFromProfile(effectiveProfile);

    const effectiveLevel = resolveEffectiveSkillLevel(
      persistedProfile,
      parsed.data.currentSkillLevel
    );
    const { data: recommendation } = await withAiResponseCache(
      'project_recommend',
      {
        roleTitle: parsed.data.roleTitle.trim().toLowerCase(),
        academicCategory: effectiveProfile.academicCategory ?? 'general',
        discipline: (effectiveProfile.discipline ?? '').trim().toLowerCase(),
        branchId: branchId ?? 'general',
        level: effectiveLevel,
        topGaps: parsed.data.topGaps.map((g) => g.skill.toLowerCase()).sort(),
      },
      () =>
        runProjectRecommendationAgent({
          ...parsed.data,
          engineeringBranch: branchId ?? 'other',
          customBranchName:
            parsed.data.customBranchName ?? effectiveProfile.customBranchName ?? effectiveProfile.discipline,
          customSkillCategories:
            parsed.data.customSkillCategories ?? persistedProfile?.customSkillCategories,
          currentSkillLevel: effectiveLevel,
          technicalInterests:
            parsed.data.technicalInterests ??
            persistedProfile?.learningInterests ??
            persistedProfile?.technicalInterests ??
            [],
          careerGoals: parsed.data.careerGoals ?? persistedProfile?.careerGoals ?? '',
          academicProfile: effectiveProfile as typeof persistedProfile,
          completedProjectTitles: session.studentIntelligence.projectSubmissions
            .filter((p) => p.evaluation.passedVerificationBar)
            .map((p) => p.projectTitle),
        }),
      20 * 60 * 1000
    );

    const approval = {
      id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actionType: 'apply_project_recommendation' as const,
      title: `Adopt Practical Project: ${recommendation.title}`,
      rationale: recommendation.whyRecommended,
      impactSummary: `Targets ${recommendation.targetGapSkill} (${recommendation.duration}, ${recommendation.difficulty}).`,
      payload: { project: recommendation },
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, project_recommendation: 'awaiting_approval' },
      pendingApprovals: [approval, ...session.pendingApprovals],
      memory: {
        ...session.memory,
        recommendedProject: { ...recommendation, generatedAt: new Date().toISOString() },
      },
      studentIntelligence: {
        ...session.studentIntelligence,
        aiRecommendations: recordAiRecommendation(session.studentIntelligence.aiRecommendations, {
          recommendationType: 'project',
          title: recommendation.title,
          rationale: recommendation.whyRecommended,
          targetSkills: recommendation.skillsDeveloped,
          outcome: 'pending',
        }),
      },
    };
    session = appendSessionActivity(
      session,
      'project_recommendation',
      'Generating project recommendations',
      `Proposed "${recommendation.title}" (awaiting student approval).`,
      'awaiting_approval',
      'recommend_project'
    );
    const saved = await saveAgentSession(session);

    const projRecCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: saved.memory.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'project_recommended',
      studentContext: projRecCtx,
      summary: `New recommended project ready: "${recommendation.title}" for ${projRecCtx.targetCareerRole}.`,
      dedupKey: `proj-rec:${recommendation.title}`,
      payload: {
        projectTitle: recommendation.title,
        targetGapSkill: recommendation.targetGapSkill,
        difficulty: recommendation.difficulty,
        duration: recommendation.duration,
      },
    });

    res.json({ recommendation, approval, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 13b. Persist Project Milestone Toggle
router.post('/project/milestones', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    milestoneId: z.string().trim().min(1).max(100),
    completed: z.boolean(),
    projectTitle: z.string().max(200).optional(),
  });
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid milestone toggle payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    session.studentIntelligence.activeProjectMilestones = {
      ...session.studentIntelligence.activeProjectMilestones,
      [parsed.data.milestoneId]: parsed.data.completed,
    };
    session = appendSessionActivity(
      session,
      'project_recommendation',
      parsed.data.completed ? 'Project milestone completed' : 'Project milestone reopened',
      `${parsed.data.projectTitle ? `${parsed.data.projectTitle}: ` : ''}Milestone ${parsed.data.milestoneId} updated.`,
      'completed',
      'update_project_milestone'
    );
    const saved = await saveAgentSession(session);
    res.json({
      milestones: saved.studentIntelligence.activeProjectMilestones,
      session: saved,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 13c. Evaluate Practical Project Submission & Promote Verified Skills
router.post('/project/evaluate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    projectTitle: z.string().trim().min(2).max(200),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    targetSkills: z.array(z.string().max(100)).default([]),
    evaluationCriteria: z
      .array(
        z.object({
          criterion: z.string(),
          weight: z.string(),
          benchmark: z.string(),
        })
      )
      .default([]),
    completedMilestones: z.array(z.string().max(200)).default([]),
    submissionSummary: z.string().trim().min(20).max(5000),
    artifactUrl: z.string().trim().max(400).optional(),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: 'Please provide a project title and technical submission summary (min 20 characters).' });
    return;
  }

  if (parsed.data.artifactUrl?.trim() && !sanitizeHttpUrl(parsed.data.artifactUrl)) {
    res.status(400).json({ error: 'Artifact URL must start with http:// or https://.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const persistedProfile = session.studentIntelligence.profile;
    const rawEffectiveProfile = {
      ...(persistedProfile ?? {}),
      ...(parsed.data.engineeringBranch ? { engineeringBranch: parsed.data.engineeringBranch } : {}),
      ...(parsed.data.customBranchName ? { customBranchName: parsed.data.customBranchName } : {}),
    };
    const branchId = resolveEffectiveBranchFromProfile(rawEffectiveProfile);
    const effectiveProfile = {
      ...rawEffectiveProfile,
      ...(!rawEffectiveProfile.academicCategory && branchId && branchId !== 'other'
        ? { academicCategory: 'engineering' as const }
        : {}),
    };
    const safeUrl = sanitizeHttpUrl(parsed.data.artifactUrl);

    const evaluation = await evaluateProjectSubmissionAgent({
      projectTitle: parsed.data.projectTitle,
      engineeringBranch: branchId ?? 'other',
      customBranchName:
        parsed.data.customBranchName ?? effectiveProfile.customBranchName ?? effectiveProfile.discipline,
      academicProfile: effectiveProfile as typeof persistedProfile,
      targetSkills: parsed.data.targetSkills,
      evaluationCriteria:
        parsed.data.evaluationCriteria.length > 0
          ? parsed.data.evaluationCriteria
          : [
              {
                criterion: 'Engineering Implementation & Evidence',
                weight: '40%',
                benchmark: 'Concrete design, simulation, or code measurements',
              },
              {
                criterion: 'Verification & Testing',
                weight: '35%',
                benchmark: 'Validation of edge cases and performance metrics',
              },
              {
                criterion: 'Documentation & Reproducibility',
                weight: '25%',
                benchmark: 'Clear explanation of architecture and outcomes',
              },
            ],
      completedMilestones: parsed.data.completedMilestones,
      submissionSummary: parsed.data.submissionSummary,
      artifactUrl: safeUrl,
    });

    const evaluatedAt = new Date().toISOString();
    const fingerprint = computeDedupFingerprint({
      projectTitle: parsed.data.projectTitle,
      submissionSummary: parsed.data.submissionSummary,
      artifactUrl: safeUrl ?? '',
    });

    const record: ProjectSubmissionRecord = {
      id: `psub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fingerprint,
      projectTitle: parsed.data.projectTitle,
      engineeringBranch: branchId,
      submissionSummary: parsed.data.submissionSummary,
      artifactUrl: safeUrl,
      completedMilestones: parsed.data.completedMilestones,
      evaluation,
      evaluatedAt,
    };

    const { submissions: updatedSubmissions } = appendProjectSubmissionDedup(
      session.studentIntelligence.projectSubmissions,
      record
    );

    const updatedSkills = upsertStudentSkills(
      session.studentIntelligence.skillProfile,
      evaluation.verifiedSkillsEarned.map((v) => ({
        skillName: v.skill,
        engineeringBranch: branchId,
        status:
          evaluation.passedVerificationBar && v.verifiedScore >= 72
            ? ('verified' as const)
            : ('developing' as const),
        verifiedScore: evaluation.passedVerificationBar ? v.verifiedScore : 0,
        demonstratedScore: v.verifiedScore,
        evidenceSource: `Evaluated Project "${parsed.data.projectTitle}" (${evaluatedAt.slice(0, 10)}): ${v.evidence}`,
      }))
    );

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, project_recommendation: 'completed' },
      studentIntelligence: {
        ...session.studentIntelligence,
        projectSubmissions: updatedSubmissions,
        skillProfile: updatedSkills,
      },
    };

    const progressSnap = computeAutonomousProgressSnapshot(session, 'project_evaluated');
    session.studentIntelligence.latestProgress = progressSnap;
    session.studentIntelligence.progressSnapshots = [
      progressSnap,
      ...session.studentIntelligence.progressSnapshots,
    ].slice(0, 15);

    await Promise.all([
      persistProjectSubmissionToSupabase(
        identity.studentId,
        identity.userId,
        record,
        identity.accessToken
      ),
      persistProgressSnapshotToSupabase(
        identity.studentId,
        identity.userId,
        progressSnap,
        identity.accessToken
      ),
    ]);

    session = appendSessionActivity(
      session,
      'project_recommendation',
      evaluation.passedVerificationBar
        ? 'Project submission verified'
        : 'Project submission evaluated',
      `Scored ${evaluation.overallScore}/100 on "${parsed.data.projectTitle}".`,
      evaluation.passedVerificationBar ? 'completed' : 'warning',
      'evaluate_project_submission'
    );

    const saved = await saveAgentSession(session, identity.accessToken);

    const projEvalCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: branchId,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'practical_assessment',
      eventType: 'project_evaluated',
      studentContext: projEvalCtx,
      summary: `Project "${parsed.data.projectTitle}" evaluated (${evaluation.overallScore}/100) for ${projEvalCtx.targetCareerRole}.`,
      dedupKey: `proj-eval:${fingerprint}`,
      payload: {
        projectTitle: parsed.data.projectTitle,
        overallScore: evaluation.overallScore,
        passedVerificationBar: evaluation.passedVerificationBar,
        verifiedSkillsEarned: evaluation.verifiedSkillsEarned.map((v) => v.skill),
      },
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'project_evaluation_ready',
      studentContext: projEvalCtx,
      summary: `Your project evaluation for "${parsed.data.projectTitle}" (${evaluation.overallScore}/100) is ready.`,
      dedupKey: `proj-notify:${fingerprint}`,
      payload: {
        projectTitle: parsed.data.projectTitle,
        overallScore: evaluation.overallScore,
        passedVerificationBar: evaluation.passedVerificationBar,
      },
    });

    res.json({ submission: record, evaluation, progress: progressSnap, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 13d. Personalised Learning Tasks CRUD (Deduplicated)
router.post('/tasks', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    title: z.string().trim().min(3).max(180),
    description: z.string().trim().max(500).optional().default(''),
    skillFocus: z.string().trim().min(1).max(100),
    priority: z.enum(['Critical', 'High', 'Moderate']).optional().default('High'),
    estimatedHours: z.string().trim().max(40).optional().default('2-4 hrs'),
  });
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid learning task payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const branchId = resolveEffectiveBranchFromProfile(session.studentIntelligence.profile);
    const { tasks } = upsertLearningTasksDedup(session.studentIntelligence.learningTasks, [
      { ...parsed.data, engineeringBranch: branchId },
    ]);
    session.studentIntelligence.learningTasks = tasks;
    const saved = await saveAgentSession(session);
    res.json({ tasks: saved.studentIntelligence.learningTasks, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.patch('/tasks/:taskId', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    status: z.enum(['pending', 'in_progress', 'completed']),
  });
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Status must be pending, in_progress, or completed.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const { taskId } = req.params;
    const exists = session.studentIntelligence.learningTasks.some((t) => t.id === taskId);
    if (!exists) {
      res.status(404).json({ error: 'Learning task not found.' });
      return;
    }

    session.studentIntelligence.learningTasks = session.studentIntelligence.learningTasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: parsed.data.status,
            completedAt: parsed.data.status === 'completed' ? new Date().toISOString() : undefined,
          }
        : t
    );

    const saved = await saveAgentSession(session);
    res.json({ tasks: saved.studentIntelligence.learningTasks, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 14. Agent 7: Adaptive 30/60/90-Day Roadmap Endpoint
router.post('/roadmap/adapt', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    roleTitle: z.string().min(2).max(120),
    academicCategory: AcademicCategoryIdSchema.optional(),
    degree: z.string().max(160).optional(),
    discipline: z.string().max(160).optional(),
    specialisation: z.string().max(160).optional(),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    careerGoals: z.string().max(800).optional(),
    weeklyStudyHours: z.number().min(1).max(60),
    topGaps: z.array(
      z.object({
        skill: z.string(),
        category: z.string(),
        gapScore: z.number(),
      })
    ),
    recommendedProjectTitle: z.string().min(2).max(240),
    completedTaskTitles: z.array(z.string()).default([]),
    adaptationReason: z.string().max(400).optional(),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid roadmap adaptation payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const persistedProfile = session.studentIntelligence.profile;
    const effectiveProfile = {
      ...(persistedProfile ?? {}),
      ...(parsed.data.academicCategory ? { academicCategory: parsed.data.academicCategory } : {}),
      ...(parsed.data.degree ? { degree: parsed.data.degree } : {}),
      ...(parsed.data.discipline ? { discipline: parsed.data.discipline } : {}),
      ...(parsed.data.specialisation ? { specialisation: parsed.data.specialisation } : {}),
      ...(parsed.data.engineeringBranch ? { engineeringBranch: parsed.data.engineeringBranch } : {}),
      ...(parsed.data.customBranchName ? { customBranchName: parsed.data.customBranchName } : {}),
    };
    const resolvedBranch = resolveEffectiveBranchFromProfile(effectiveProfile);

    const roadmap = await runAdaptiveRoadmapAgent({
      ...parsed.data,
      engineeringBranch: resolvedBranch ?? 'other',
      customBranchName:
        parsed.data.customBranchName ?? effectiveProfile.customBranchName ?? effectiveProfile.discipline,
      currentSkillLevel: resolveEffectiveSkillLevel(persistedProfile),
      academicProfile: effectiveProfile as typeof persistedProfile,
      careerGoals: parsed.data.careerGoals ?? persistedProfile?.careerGoals ?? '',
      completedProjectTitles: session.studentIntelligence.projectSubmissions
        .filter((p) => p.evaluation.passedVerificationBar)
        .map((p) => p.projectTitle),
    });

    const rationaleText = Array.isArray(roadmap.whyChangesWereMade)
      ? roadmap.whyChangesWereMade.join(' ')
      : String(roadmap.whyChangesWereMade ?? '');

    const approval = {
      id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actionType: 'apply_roadmap_adaptation' as const,
      title: 'Apply Adapted 30/60/90-Day Learning Roadmap',
      rationale: rationaleText,
      impactSummary: roadmap.adaptationSummary,
      payload: { roadmap },
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, learning_roadmap: 'awaiting_approval' },
      pendingApprovals: [approval, ...session.pendingApprovals],
      memory: {
        ...session.memory,
        adaptiveRoadmap: { ...roadmap, generatedAt: new Date().toISOString() },
      },
      studentIntelligence: {
        ...session.studentIntelligence,
        aiRecommendations: recordAiRecommendation(session.studentIntelligence.aiRecommendations, {
          recommendationType: 'roadmap',
          title: 'Adapted 30/60/90-Day Learning Roadmap',
          rationale: rationaleText,
          targetSkills: parsed.data.topGaps.map((g) => g.skill),
          outcome: 'pending',
        }),
      },
    };
    session = appendSessionActivity(
      session,
      'learning_roadmap',
      'Adapted 30/60/90-day roadmap drafted',
      `${roadmap.adaptationSummary} (awaiting student approval).`,
      'awaiting_approval',
      'generate_learning_roadmap'
    );
    const saved = await saveAgentSession(session);
    res.json({
      roadmap,
      whyChangesWereMade: roadmap.whyChangesWereMade,
      approval,
      session: saved,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 15. Hardware & Simulation Workspace Status + Component Catalog
router.get('/hardware/status', (_req: Request, res: Response) => {
  res.json({
    simulation: getSimulationAdaptersStatus(),
    components: ELECTRONICS_COMPONENT_CATALOG,
  });
});

// 15b. Generate Hardware / Circuit Design & Troubleshooting Exercise
router.post('/hardware/exercise', async (req: Request, res: Response) => {
    const BodySchema = z.object({
      engineeringBranch: EngineeringBranchIdSchema.optional(),
      customBranchName: z.string().max(120).optional(),
      discipline: z.string().max(140).optional(),
      specialisation: z.string().max(140).optional(),
      targetCareerRole: z.string().max(140).optional(),
      topicFocus: z.string().max(160).optional(),
      difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
    });

    const parsed = BodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid hardware exercise parameters.' });
      return;
    }

    try {
      const identity = await resolveAuthenticatedStudent(req);
      let session = await loadAgentSession(identity.studentId, identity.userId);
      const persistedProfile = session.studentIntelligence.profile;
      const branchId = parsed.data.engineeringBranch ?? persistedProfile?.engineeringBranch ?? 'ece';
      const weakSkills = session.studentIntelligence.skillProfile
        .filter((s) => s.status === 'developing')
        .map((s) => s.skillName);

      const resolvedDifficulty =
        parsed.data.difficulty ?? determineAdaptiveDifficulty(session).difficulty;
      const effectiveLevel = resolveEffectiveSkillLevel(persistedProfile);
      const resolvedTargetCareer =
        parsed.data.targetCareerRole ??
        persistedProfile?.targetCareerRole ??
        persistedProfile?.careerAspirations?.desiredJobRoles?.[0];

      const { data: exercise } = await withAiResponseCache(
        'hardware_exercise',
        {
          branchId,
          difficulty: resolvedDifficulty,
          level: effectiveLevel,
          topic: (parsed.data.topicFocus ?? '').trim().toLowerCase(),
          career: (resolvedTargetCareer ?? '').trim().toLowerCase(),
        },
        () =>
          generateHardwareCircuitExerciseAgent({
            engineeringBranch: branchId,
            customBranchName: parsed.data.customBranchName ?? persistedProfile?.customBranchName,
            discipline: parsed.data.discipline ?? persistedProfile?.discipline,
            specialisation: parsed.data.specialisation ?? persistedProfile?.specialisation,
            targetCareerRole: resolvedTargetCareer,
            topicFocus: parsed.data.topicFocus,
            difficulty: resolvedDifficulty,
            currentSkillLevel: effectiveLevel,
            weakSkills,
          }),
        20 * 60 * 1000
      );

    session = appendSessionActivity(
      session,
      'practical_assessment',
      'Generated hardware & circuit troubleshooting lab',
      `Created "${exercise.title}" (${exercise.category}, ${exercise.difficulty}) for ${exercise.engineeringBranch}.`,
      'completed',
      'generate_circuit_exercise'
    );
    const saved = await saveAgentSession(session);
    res.json({
      exercise,
      simulation: getSimulationAdaptersStatus(),
      session: saved,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 15c. Evaluate Submitted Circuit Design / Netlist / Schematic Image
router.post('/hardware/evaluate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    exerciseTitle: z.string().trim().min(2).max(200),
    circuitCategory: z.string().trim().min(2).max(120),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    selectedComponents: z.array(z.string().max(120)).max(25).default([]),
    netlistOrDesign: z.string().trim().min(15).max(8000),
    simulationResultsText: z.string().max(4000).optional(),
    diagramImageBase64: z.string().max(5_500_000).optional(),
    diagramMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']).optional(),
    skillsTested: z.array(z.string().max(100)).max(10).optional(),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error:
        'Provide a circuit title, category, and design/netlist (min 15 chars). Optional schematic images must be PNG, JPEG, or WebP under 4MB.',
    });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const persistedProfile = session.studentIntelligence.profile;
    const branchId = parsed.data.engineeringBranch ?? persistedProfile?.engineeringBranch ?? 'ece';

    const evaluation = await evaluateCircuitDesignAgent({
      engineeringBranch: branchId,
      customBranchName: parsed.data.customBranchName ?? persistedProfile?.customBranchName,
      exerciseTitle: parsed.data.exerciseTitle,
      circuitCategory: parsed.data.circuitCategory,
      selectedComponents: parsed.data.selectedComponents,
      netlistOrDesign: parsed.data.netlistOrDesign,
      simulationResultsText: parsed.data.simulationResultsText,
      diagramImageBase64: parsed.data.diagramImageBase64,
      diagramMimeType: parsed.data.diagramMimeType,
      skillsTested: parsed.data.skillsTested,
    });

    const evaluatedAt = new Date().toISOString();
    const fingerprint = computeDedupFingerprint({
      exerciseTitle: parsed.data.exerciseTitle,
      circuitCategory: parsed.data.circuitCategory,
      netlistOrDesign: parsed.data.netlistOrDesign,
    });

    const record: CircuitSubmissionRecord = {
      id: `circ-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fingerprint,
      exerciseTitle: parsed.data.exerciseTitle,
      engineeringBranch: branchId,
      circuitCategory: parsed.data.circuitCategory,
      selectedComponents: parsed.data.selectedComponents,
      netlistOrDesign: parsed.data.netlistOrDesign,
      simulationResultsText: parsed.data.simulationResultsText ?? '',
      simulationEngineUsed: getSimulationAdaptersStatus().anyEngineConnected
        ? 'external_adapter'
        : 'none_connected',
      evaluation,
      evaluatedAt,
    };

    const { submissions: updatedCircuits } = appendCircuitSubmissionDedup(
      session.studentIntelligence.circuitSubmissions,
      record
    );

    const updatedSkills = upsertStudentSkills(
      session.studentIntelligence.skillProfile,
      evaluation.verifiedSkillsEarned.map((v) => ({
        skillName: v.skill,
        category: parsed.data.circuitCategory,
        engineeringBranch: branchId,
        status:
          evaluation.passedVerificationBar && v.score >= 72
            ? ('verified' as const)
            : v.score >= 65
              ? ('demonstrated' as const)
              : ('developing' as const),
        verifiedScore: evaluation.passedVerificationBar ? v.score : 0,
        demonstratedScore: v.score,
        evidenceSource: `Hardware Circuit Lab "${parsed.data.exerciseTitle}" (${evaluatedAt.slice(0, 10)}): ${v.evidence}`,
      }))
    );

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, practical_assessment: 'completed' },
      studentIntelligence: {
        ...session.studentIntelligence,
        circuitSubmissions: updatedCircuits,
        skillProfile: updatedSkills,
      },
    };

    const progressSnap = computeAutonomousProgressSnapshot(session, 'circuit_lab_evaluated');
    session.studentIntelligence.latestProgress = progressSnap;
    session.studentIntelligence.progressSnapshots = [
      progressSnap,
      ...session.studentIntelligence.progressSnapshots,
    ].slice(0, 15);

    await Promise.all([
      persistCircuitSubmissionToSupabase(identity.studentId, identity.userId, record),
      persistProgressSnapshotToSupabase(identity.studentId, identity.userId, progressSnap),
    ]);

    session = appendSessionActivity(
      session,
      'practical_assessment',
      evaluation.passedVerificationBar
        ? 'Hardware circuit design verified'
        : 'Hardware circuit design evaluated',
      `Scored ${evaluation.overallScore}/100 on "${parsed.data.exerciseTitle}" (${evaluation.detectedErrors.length} error(s) flagged).`,
      evaluation.passedVerificationBar ? 'completed' : 'warning',
      'evaluate_circuit_design'
    );

    const saved = await saveAgentSession(session);

    const hwCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: saved.memory.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'practical_assessment',
      eventType: 'hardware_lab_evaluated',
      studentContext: hwCtx,
      summary: `Hardware lab "${parsed.data.exerciseTitle}" scored ${evaluation.overallScore}/100 for ${hwCtx.targetCareerRole}.`,
      dedupKey: `hw-eval:${record.fingerprint}`,
      payload: {
        exerciseTitle: parsed.data.exerciseTitle,
        overallScore: evaluation.overallScore,
        passedVerificationBar: evaluation.passedVerificationBar,
        detectedErrorCount: evaluation.detectedErrors.length,
      },
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'hardware_lab_report_ready',
      studentContext: hwCtx,
      summary: `Hardware lab feedback for "${parsed.data.exerciseTitle}" (${evaluation.overallScore}/100) is ready.`,
      dedupKey: `hw-notify:${record.fingerprint}`,
      payload: {
        exerciseTitle: parsed.data.exerciseTitle,
        overallScore: evaluation.overallScore,
      },
    });

    res.json({ submission: record, evaluation, progress: progressSnap, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 16. Step 6: Evidence-Based Career Readiness Report Endpoint
router.post('/career-readiness/generate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    roleTitle: z.string().max(120).optional(),
    academicCategory: AcademicCategoryIdSchema.optional(),
    degree: z.string().max(160).optional(),
    discipline: z.string().max(160).optional(),
    specialisation: z.string().max(160).optional(),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
  });
  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid career readiness request payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const persistedProfile = session.studentIntelligence.profile;
    const effectiveProfile = persistedProfile
      ? {
          ...persistedProfile,
          ...(parsed.data.academicCategory ? { academicCategory: parsed.data.academicCategory } : {}),
          ...(parsed.data.degree ? { degree: parsed.data.degree } : {}),
          ...(parsed.data.discipline ? { discipline: parsed.data.discipline } : {}),
          ...(parsed.data.specialisation ? { specialisation: parsed.data.specialisation } : {}),
          ...(parsed.data.engineeringBranch
            ? { engineeringBranch: parsed.data.engineeringBranch }
            : {}),
          ...(parsed.data.roleTitle ? { targetCareerRole: parsed.data.roleTitle } : {}),
        }
      : persistedProfile;
    const sessionForAgent = {
      ...session,
      studentIntelligence: {
        ...session.studentIntelligence,
        profile: effectiveProfile,
      },
    };
    const report = await generateCareerReadinessReportAgent({
      session: sessionForAgent,
      roleTitle: parsed.data.roleTitle,
    });

    session = {
      ...session,
      studentIntelligence: {
        ...session.studentIntelligence,
        careerReadinessReport: report,
      },
    };

    await persistCareerReadinessToSupabase(
      identity.studentId,
      identity.userId,
      report,
      identity.accessToken
    );

    session = appendSessionActivity(
      session,
      'orchestrator',
      'Generated Step 6 Career Readiness Report',
      `Score ${report.overallReadinessScore}/100 (${report.readinessBand}) for ${report.engineeringBranch} across ${report.targetRoleMatches.length} role match(es).`,
      'completed',
      'generate_career_readiness_report'
    );

    const saved = await saveAgentSession(session, identity.accessToken);

    const readyCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: report.engineeringBranch,
      explicitTargetCareerRole: parsed.data.roleTitle || undefined,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'career_readiness_ready',
      studentContext: readyCtx,
      summary: `Career Readiness Report ready (${report.overallReadinessScore}/100 · ${report.readinessBand}) for ${readyCtx.targetCareerRole}.`,
      dedupKey: `readiness:${readyCtx.targetCareerRole}:${report.overallReadinessScore}`,
      payload: {
        overallReadinessScore: report.overallReadinessScore,
        readinessBand: report.readinessBand,
        topRoleMatch: report.targetRoleMatches[0]?.roleTitle ?? readyCtx.targetCareerRole,
      },
    });

    res.json({ report, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 17. Optional n8n Workflow Trigger Endpoint (Honest & SSRF-Validated)
router.post('/n8n/trigger', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    eventType: z.enum([
      'assessment_completed',
      'project_verified',
      'career_readiness_generated',
      'study_reminder',
    ]),
    summary: z.string().trim().min(3).max(500),
    metrics: z.record(z.string(), z.unknown()).optional(),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid n8n workflow trigger payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const legacyCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: session.studentIntelligence.profile,
      fallbackBranch: session.memory.engineeringBranch,
    });
    const result = await triggerN8nWorkflowEvent({
      eventType: parsed.data.eventType,
      studentId: identity.studentId,
      engineeringBranch: legacyCtx.engineeringBranch,
      targetCareerRole: legacyCtx.targetCareerRole,
      learningLevel: legacyCtx.learningLevel,
      summary: parsed.data.summary,
      metrics: parsed.data.metrics,
    });

    session = appendSessionActivity(
      session,
      'orchestrator',
      result.status === 'delivered' ? 'n8n workflow triggered' : 'n8n webhook status',
      result.message,
      result.status === 'delivered' ? 'completed' : 'warning',
      'trigger_n8n_workflow'
    );
    const saved = await saveAgentSession(session);
    res.json({ result, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 18. Core Engineering Practical Lab (Mechanical, Civil, Chemical, Biotech, Aerospace)
router.get('/core-lab/catalog', (_req: Request, res: Response) => {
  res.json({
    materialsAndStandards: CORE_ENGINEERING_MATERIALS_STANDARDS,
    supportedBranches: Object.values(ENGINEERING_BRANCHES)
      .filter((b) => b.supportsCoreEngineeringLab)
      .map((b) => ({ id: b.id, name: b.name, shortName: b.shortName })),
  });
});

router.post('/core-lab/exercise', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    discipline: z.string().max(140).optional(),
    specialisation: z.string().max(140).optional(),
    academicCategory: z.string().max(80).optional(),
    targetCareerRole: z.string().max(140).optional(),
    topicFocus: z.string().max(220).optional(),
    difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  });

  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid core engineering lab exercise parameters.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const persistedProfile = session.studentIntelligence.profile;
    const branchId = parsed.data.engineeringBranch ?? persistedProfile?.engineeringBranch ?? 'ece';
    const weakSkills = session.studentIntelligence.skillProfile
      .filter((s) => s.status === 'developing')
      .map((s) => s.skillName);

    const resolvedDifficulty =
      parsed.data.difficulty ?? determineAdaptiveDifficulty(session).difficulty;
    const effectiveLevel = resolveEffectiveSkillLevel(persistedProfile);
    const resolvedTargetCareer =
      parsed.data.targetCareerRole ??
      persistedProfile?.targetCareerRole ??
      persistedProfile?.careerAspirations?.desiredJobRoles?.[0];

    const { data: exercise } = await withAiResponseCache(
      'core_lab_exercise',
      {
        branchId,
        difficulty: resolvedDifficulty,
        level: effectiveLevel,
        topic: (parsed.data.topicFocus ?? '').trim().toLowerCase(),
        discipline: (parsed.data.discipline ?? persistedProfile?.discipline ?? '').trim().toLowerCase(),
      },
      () =>
        generateCoreEngineeringLabAgent({
          engineeringBranch: branchId,
          customBranchName: parsed.data.customBranchName ?? persistedProfile?.customBranchName,
          discipline: parsed.data.discipline ?? persistedProfile?.discipline,
          specialisation: parsed.data.specialisation ?? persistedProfile?.specialisation,
          academicCategory: parsed.data.academicCategory ?? persistedProfile?.academicCategory,
          targetCareerRole: resolvedTargetCareer,
          topicFocus: parsed.data.topicFocus,
          difficulty: resolvedDifficulty,
          currentSkillLevel: effectiveLevel,
          weakSkills,
        }),
      20 * 60 * 1000
    );

    session = appendSessionActivity(
      session,
      'practical_assessment',
      'Generated core engineering practical lab',
      `Created "${exercise.title}" (${exercise.category}, ${exercise.difficulty}) for ${exercise.engineeringBranch}.`,
      'completed',
      'generate_core_engineering_lab'
    );
    const saved = await saveAgentSession(session);
    res.json({ exercise, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/core-lab/evaluate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    exerciseTitle: z.string().trim().min(2).max(200),
    labCategory: z.string().trim().min(2).max(120),
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    selectedMaterialsOrStandards: z.array(z.string().max(120)).max(20).default([]),
    designSolution: z.string().trim().min(15).max(8000),
    calculationsOrMeasurements: z.string().max(4000).optional(),
    diagramImageBase64: z.string().max(5_500_000).optional(),
    diagramMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']).optional(),
    skillsTested: z.array(z.string().max(100)).max(10).optional(),
  });

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error:
        'Provide a lab title, category, and design/calculation solution (min 15 chars). Optional CAD/FBD diagrams must be PNG, JPEG, or WebP under 4MB.',
    });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const persistedProfile = session.studentIntelligence.profile;
    const branchId = parsed.data.engineeringBranch ?? persistedProfile?.engineeringBranch ?? 'mech';

    const evaluation = await evaluateCoreEngineeringLabAgent({
      engineeringBranch: branchId,
      customBranchName: parsed.data.customBranchName ?? persistedProfile?.customBranchName,
      exerciseTitle: parsed.data.exerciseTitle,
      labCategory: parsed.data.labCategory,
      selectedMaterialsOrStandards: parsed.data.selectedMaterialsOrStandards,
      designSolution: parsed.data.designSolution,
      calculationsOrMeasurements: parsed.data.calculationsOrMeasurements,
      diagramImageBase64: parsed.data.diagramImageBase64,
      diagramMimeType: parsed.data.diagramMimeType,
      skillsTested: parsed.data.skillsTested,
    });

    const evaluatedAt = new Date().toISOString();
    const fingerprint = computeDedupFingerprint({
      exerciseTitle: parsed.data.exerciseTitle,
      labCategory: parsed.data.labCategory,
      designSolution: parsed.data.designSolution,
    });

    const record: CoreLabSubmissionRecord = {
      id: `clab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fingerprint,
      engineeringBranch: branchId,
      exerciseTitle: parsed.data.exerciseTitle,
      labCategory: parsed.data.labCategory,
      selectedMaterialsOrStandards: parsed.data.selectedMaterialsOrStandards,
      designSolution: parsed.data.designSolution,
      calculationsOrMeasurements: parsed.data.calculationsOrMeasurements ?? '',
      evaluation,
      evaluatedAt,
    };

    const { submissions: updatedLabs } = appendCoreLabSubmissionDedup(
      session.studentIntelligence.coreLabSubmissions ?? [],
      record
    );

    const updatedSkills = upsertStudentSkills(
      session.studentIntelligence.skillProfile,
      evaluation.verifiedSkillsEarned.map((v) => ({
        skillName: v.skill,
        category: parsed.data.labCategory,
        engineeringBranch: branchId,
        status:
          evaluation.passedVerificationBar && v.score >= 72
            ? ('verified' as const)
            : v.score >= 65
              ? ('demonstrated' as const)
              : ('developing' as const),
        verifiedScore: evaluation.passedVerificationBar ? v.score : 0,
        demonstratedScore: v.score,
        evidenceSource: `Core Engineering Lab "${parsed.data.exerciseTitle}" (${evaluatedAt.slice(0, 10)}): ${v.evidence}`,
      }))
    );

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, practical_assessment: 'completed' },
      studentIntelligence: {
        ...session.studentIntelligence,
        coreLabSubmissions: updatedLabs,
        skillProfile: updatedSkills,
      },
    };

    const progressSnap = computeAutonomousProgressSnapshot(session, 'core_lab_evaluated');
    session.studentIntelligence.latestProgress = progressSnap;
    session.studentIntelligence.progressSnapshots = [
      progressSnap,
      ...session.studentIntelligence.progressSnapshots,
    ].slice(0, 15);

    await Promise.all([
      persistCoreLabSubmissionToSupabase(identity.studentId, identity.userId, record),
      persistProgressSnapshotToSupabase(identity.studentId, identity.userId, progressSnap),
    ]);

    session = appendSessionActivity(
      session,
      'practical_assessment',
      evaluation.passedVerificationBar
        ? 'Core engineering lab verified'
        : 'Core engineering lab evaluated',
      `Scored ${evaluation.overallScore}/100 on "${parsed.data.exerciseTitle}" (${evaluation.detectedErrors.length} error(s) flagged).`,
      evaluation.passedVerificationBar ? 'completed' : 'warning',
      'evaluate_core_engineering_lab'
    );

    const saved = await saveAgentSession(session);

    const coreLabCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: saved.memory.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'practical_assessment',
      eventType: 'core_lab_evaluated',
      studentContext: coreLabCtx,
      summary: `Core lab "${parsed.data.exerciseTitle}" scored ${evaluation.overallScore}/100 for ${coreLabCtx.targetCareerRole}.`,
      dedupKey: `corelab-eval:${record.fingerprint}`,
      payload: {
        exerciseTitle: parsed.data.exerciseTitle,
        overallScore: evaluation.overallScore,
        passedVerificationBar: evaluation.passedVerificationBar,
      },
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'core_lab_report_ready',
      studentContext: coreLabCtx,
      summary: `Core engineering lab feedback for "${parsed.data.exerciseTitle}" (${evaluation.overallScore}/100) is ready.`,
      dedupKey: `corelab-notify:${record.fingerprint}`,
      payload: {
        exerciseTitle: parsed.data.exerciseTitle,
        overallScore: evaluation.overallScore,
      },
    });

    res.json({ submission: record, evaluation, progress: progressSnap, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 19. Learning Resource Discovery & Bookmarking (Olostep + Gemini)
router.post('/resources/discover', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    engineeringBranch: EngineeringBranchIdSchema.optional(),
    customBranchName: z.string().max(120).optional(),
    targetSkills: z.array(z.string().max(100)).max(6).default([]),
    difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
    careerGoals: z.string().max(800).optional(),
  });

  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid learning resource discovery payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const persistedProfile = session.studentIntelligence.profile;
    const rawEffectiveProfile = {
      ...(persistedProfile ?? {}),
      ...(parsed.data.engineeringBranch ? { engineeringBranch: parsed.data.engineeringBranch } : {}),
      ...(parsed.data.customBranchName ? { customBranchName: parsed.data.customBranchName } : {}),
    };
    const branchId = resolveEffectiveBranchFromProfile(rawEffectiveProfile);
    const effectiveProfile = {
      ...rawEffectiveProfile,
      ...(!rawEffectiveProfile.academicCategory && branchId && branchId !== 'other'
        ? { academicCategory: 'engineering' as const }
        : {}),
    };

    const targetSkills =
      parsed.data.targetSkills.length > 0
        ? parsed.data.targetSkills
        : session.studentIntelligence.skillProfile
            .filter((s) => s.status === 'developing' || s.status === 'self_reported')
            .map((s) => s.skillName)
            .slice(0, 4);

    const resolvedDifficulty =
      parsed.data.difficulty ?? determineAdaptiveDifficulty(session).difficulty;
    const { data: discovery } = await withAiResponseCache(
      'resources_discover',
      {
        branchId: branchId ?? 'general',
        difficulty: resolvedDifficulty,
        skills: targetSkills.map((s) => s.toLowerCase()).sort(),
        discipline: (persistedProfile?.discipline ?? '').trim().toLowerCase(),
      },
      () =>
        discoverLearningResourcesAgent({
          engineeringBranch: branchId ?? 'other',
          customBranchName:
            parsed.data.customBranchName ?? effectiveProfile.customBranchName ?? effectiveProfile.discipline,
          academicProfile: effectiveProfile as typeof persistedProfile,
          targetSkills,
          difficulty: resolvedDifficulty,
          careerGoals: parsed.data.careerGoals ?? persistedProfile?.careerGoals,
        }),
      25 * 60 * 1000
    );

    session = appendSessionActivity(
      session,
      'learning_roadmap',
      'Discovered personalised learning resources',
      `Found ${discovery.resources.length} resource(s) (Olostep status: ${discovery.olostepStatus}).`,
      'completed',
      'discover_learning_resources'
    );
    const saved = await saveAgentSession(session, identity.accessToken);
    res.json({ discovery, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/resources/bookmark', async (req: Request, res: Response) => {
  const parsed = LearningResourceItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid learning resource bookmark payload.' });
    return;
  }

  const safeUrl = sanitizeHttpUrl(parsed.data.url);
  if (!safeUrl) {
    res.status(400).json({ error: 'Resource URL must start with http:// or https://.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const { resources, saved: isSaved } = toggleSavedResourceDedup(
      session.studentIntelligence.savedResources ?? [],
      { ...parsed.data, url: safeUrl }
    );
    session.studentIntelligence.savedResources = resources;
    await persistSavedResourcesToSupabase(identity.studentId, identity.userId, resources);
    const savedSession = await saveAgentSession(session);
    res.json({ saved: isSaved, savedResources: resources, session: savedSession });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 20. Universal 6-Step Student Onboarding Personalisation Endpoint
router.post('/onboarding/personalize', async (req: Request, res: Response) => {
  const parsed = StudentProfileRecordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid onboarding profile payload. Please check required fields.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);

    const safeProfileImage = sanitizeProfileImageUrl(parsed.data.profileImageUrl);

    const syncedOnboardingLevel = resolveEffectiveSkillLevel(parsed.data);
    const completedProfile = {
      ...parsed.data,
      currentSkillLevel: syncedOnboardingLevel,
      learningLevelPreference: syncedOnboardingLevel,
      profileImageUrl: safeProfileImage,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
    };

    const academicCtx = resolveUniversalAcademicContext(completedProfile);
    const plan = await runOnboardingPersonalisationAgent(completedProfile);

    // Strictly classify onboarding existingSkills as 'self_reported' with NO hardcoded percentage (claimedScore: 0)
    const selfReportedUpdates = (completedProfile.existingSkills ?? []).map((skill) => ({
      skillName: skill,
      category: academicCtx.categoryName,
      engineeringBranch: completedProfile.engineeringBranch,
      status: 'self_reported' as const,
      claimedScore: 0,
      evidenceSource: `Onboarding self-reported skill (${academicCtx.displayLabel}) — Not Assessed`,
    }));

    // Track learning interests as 'developing' targets with NO hardcoded percentage (claimedScore: 0)
    const developingUpdates = (completedProfile.learningInterests ?? []).map((skill) => ({
      skillName: skill,
      category: academicCtx.categoryName,
      engineeringBranch: completedProfile.engineeringBranch,
      status: 'developing' as const,
      claimedScore: 0,
      evidenceSource: `Onboarding learning interest (${syncedOnboardingLevel} preference) — Not Assessed`,
    }));

    const reconciledSkills = upsertStudentSkills(session.studentIntelligence.skillProfile, [
      ...selfReportedUpdates,
      ...developingUpdates,
    ]);

    const { tasks: mergedTasks } = upsertLearningTasksDedup(
      session.studentIntelligence.learningTasks,
      plan.learningPriorities.slice(0, 3).map((lp) => ({
        title: `Build & verify ${lp.skill}`,
        description: lp.rationale,
        skillFocus: lp.skill,
        engineeringBranch: completedProfile.engineeringBranch,
        priority: lp.priority,
        estimatedHours: '3-5 hrs',
      }))
    );

    session = {
      ...session,
      memory: {
        ...session.memory,
        targetRoleId: completedProfile.targetRoleId,
        engineeringBranch: completedProfile.engineeringBranch,
      },
      studentIntelligence: {
        ...session.studentIntelligence,
        profile: completedProfile,
        skillProfile: reconciledSkills,
        learningTasks: mergedTasks,
        onboardingPlan: plan,
      },
    };

    const progressSnap = computeAutonomousProgressSnapshot(session, 'onboarding_completed');
    session.studentIntelligence.latestProgress = progressSnap;

    session = appendSessionActivity(
      session,
      'orchestrator',
      'Completed Universal Academic Onboarding',
      `Personalised workspace for ${academicCtx.categoryName} (${academicCtx.displayLabel}). Logged ${selfReportedUpdates.length} self-reported skill(s) and ${developingUpdates.length} learning interest(s).`,
      'completed'
    );

    await persistProfileToSupabase(
      identity.studentId,
      identity.userId,
      completedProfile,
      identity.accessToken
    );
    const saved = await saveAgentSession(session, identity.accessToken);
    const nextAction = determineNextRequiredAction(saved);

    const onboardingCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: completedProfile,
      fallbackBranch: completedProfile.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'market_trends',
      eventType: 'onboarding_market_sync',
      studentContext: onboardingCtx,
      summary: `Initial market trends sync for ${onboardingCtx.targetCareerRole} (${onboardingCtx.learningLevel}).`,
      dedupKey: `onboard-market:${onboardingCtx.targetCareerRole}:${onboardingCtx.learningLevel}`,
      payload: {
        academicCategory: academicCtx.categoryName,
        discipline: academicCtx.displayLabel,
        learningPriorities: plan.learningPriorities.slice(0, 4).map((lp) => lp.skill),
      },
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'onboarding_plan_ready',
      studentContext: onboardingCtx,
      summary: `Your personalized ${onboardingCtx.targetCareerRole} onboarding plan (${onboardingCtx.learningLevel}) is ready.`,
      dedupKey: `onboard-notify:${onboardingCtx.targetCareerRole}`,
      payload: {
        priorityCount: plan.learningPriorities.length,
        nextStage: nextAction?.nextStage ?? null,
      },
    });

    res.json({
      profile: completedProfile,
      plan,
      session: saved,
      nextAction,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// 21. Universal Discipline-Specific Practical Challenges (All 13 Academic Categories)
router.post('/challenges/generate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    topicFocus: z.string().max(160).optional(),
    difficulty: z.enum(['Foundational', 'Intermediate', 'Advanced']).optional(),
  });
  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid practical challenge request parameters.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const { data: challenge } = await withAiResponseCache(
      'universal_challenge',
      {
        branch: resolveEffectiveBranchFromProfile(session.studentIntelligence.profile) ?? 'general',
        discipline: (session.studentIntelligence.profile?.discipline ?? '').trim().toLowerCase(),
        level: resolveEffectiveSkillLevel(session.studentIntelligence.profile),
        difficulty: parsed.data.difficulty ?? 'auto',
        topic: (parsed.data.topicFocus ?? '').trim().toLowerCase(),
      },
      () =>
        generateUniversalChallengeAgent({
          profile: session.studentIntelligence.profile,
          topicFocus: parsed.data.topicFocus,
          difficulty: parsed.data.difficulty,
        }),
      20 * 60 * 1000
    );

    session = appendSessionActivity(
      session,
      'practical_assessment',
      'Generated discipline practical challenge',
      `Prepared "${challenge.title}" (${challenge.difficulty}) for ${challenge.discipline}.`,
      'completed',
      'generate_universal_challenge'
    );
    const saved = await saveAgentSession(session, identity.accessToken);

    const chalGenCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: saved.memory.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'adaptive_test',
      eventType: 'practical_challenge_generated',
      studentContext: chalGenCtx,
      summary: `Generated "${challenge.title}" (${challenge.difficulty}) for ${chalGenCtx.targetCareerRole}.`,
      dedupKey: `chal-gen:${challenge.title}:${challenge.difficulty}`,
      payload: {
        challengeTitle: challenge.title,
        difficulty: challenge.difficulty,
        discipline: challenge.discipline,
      },
    });

    res.json({ challenge, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/challenges/evaluate', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    challengeTitle: z.string().trim().min(2).max(200),
    scenario: z.string().trim().min(10).max(5000),
    skillsTested: z.array(z.string().max(100)).max(10).default([]),
    evaluationChecklist: z.array(z.string().max(240)).max(12).default([]),
    studentSubmission: z.string().trim().min(20).max(8000),
  });
  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter a substantive challenge solution (at least 20 characters).',
    });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const profile = session.studentIntelligence.profile;
    const academicCtx = resolveUniversalAcademicContext(profile);

    const evaluation = await evaluateUniversalChallengeAgent({
      profile,
      challengeTitle: parsed.data.challengeTitle,
      scenario: parsed.data.scenario,
      skillsTested: parsed.data.skillsTested,
      evaluationChecklist: parsed.data.evaluationChecklist,
      studentSubmission: parsed.data.studentSubmission,
    });

    const evaluatedAt = new Date().toISOString();
    const updatedSkills = upsertStudentSkills(
      session.studentIntelligence.skillProfile,
      evaluation.verifiedSkillsEarned.map((v) => ({
        skillName: v.skill,
        category: academicCtx.categoryName,
        engineeringBranch: profile?.engineeringBranch ?? 'other',
        status:
          evaluation.passedVerificationBar && v.score >= 72
            ? ('verified' as const)
            : v.score >= 65
              ? ('demonstrated' as const)
              : ('developing' as const),
        verifiedScore: evaluation.passedVerificationBar ? v.score : 0,
        demonstratedScore: v.score,
        evidenceSource: `Practical Challenge "${parsed.data.challengeTitle}" (${evaluatedAt.slice(0, 10)}): ${v.evidence}`,
      }))
    );

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, practical_assessment: 'completed' },
      studentIntelligence: {
        ...session.studentIntelligence,
        skillProfile: updatedSkills,
      },
    };

    const progressSnap = computeAutonomousProgressSnapshot(session, 'practical_challenge_evaluated');
    session.studentIntelligence.latestProgress = progressSnap;
    session.studentIntelligence.progressSnapshots = [
      progressSnap,
      ...session.studentIntelligence.progressSnapshots,
    ].slice(0, 15);

    await persistProgressSnapshotToSupabase(
      identity.studentId,
      identity.userId,
      progressSnap,
      identity.accessToken
    );

    session = appendSessionActivity(
      session,
      'practical_assessment',
      evaluation.passedVerificationBar
        ? 'Practical challenge verified'
        : 'Practical challenge evaluated',
      `Scored ${evaluation.overallScore}/100 on "${parsed.data.challengeTitle}" (${academicCtx.displayLabel}).`,
      evaluation.passedVerificationBar ? 'completed' : 'warning',
      'evaluate_universal_challenge'
    );

    const saved = await saveAgentSession(session, identity.accessToken);

    const chalEvalCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: saved.studentIntelligence.profile,
      fallbackBranch: saved.memory.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'practical_assessment',
      eventType: 'practical_challenge_evaluated',
      studentContext: chalEvalCtx,
      summary: `Challenge "${parsed.data.challengeTitle}" evaluated (${evaluation.overallScore}/100) for ${chalEvalCtx.targetCareerRole}.`,
      dedupKey: `chal-eval:${parsed.data.challengeTitle}:${evaluation.overallScore}`,
      payload: {
        challengeTitle: parsed.data.challengeTitle,
        overallScore: evaluation.overallScore,
        passedVerificationBar: evaluation.passedVerificationBar,
      },
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'practical_challenge_report_ready',
      studentContext: chalEvalCtx,
      summary: `Your challenge evaluation for "${parsed.data.challengeTitle}" (${evaluation.overallScore}/100) is ready.`,
      dedupKey: `chal-notify:${parsed.data.challengeTitle}:${evaluation.overallScore}`,
      payload: {
        challengeTitle: parsed.data.challengeTitle,
        overallScore: evaluation.overallScore,
      },
    });

    res.json({ evaluation, progress: progressSnap, session: saved });
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
