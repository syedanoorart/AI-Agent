import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  appendSessionActivity,
  loadAgentSession,
  loadPermanentStudentProfileFromSupabase,
  mergeStudentProfilesSafely,
  resolveAuthenticatedStudent,
  saveAgentSession,
} from '../services/supabaseStore.ts';
import { resolveEffectiveSkillLevel } from '../lib/learningLevel.ts';
import { resolveBranchContext, resolveEffectiveBranchFromProfile } from '../lib/engineeringBranches.ts';
import {
  buildN8nStudentContext,
  getN8nDetailedStatus,
  invokeN8nAiWorkflow,
  isDuplicateCallbackEvent,
  recordN8nCallbackExecution,
  resolveProductionAiWorkflowWebhook,
  testN8nConnectivity,
  triggerN8nWorkflow,
  verifyN8nCallbackAuth,
  type N8nAiWorkflowAction,
  type N8nWorkflowType,
} from '../services/n8nClient.ts';

const router = Router();

const WorkflowTypeSchema = z.enum([
  'ai_companion',
  'market_trends',
  'practical_assessment',
  'adaptive_test',
  'student_notification',
]);

const AiWorkflowActionSchema = z.enum([
  'career_guidance',
  'companion_assessment',
  'skill_gap',
  'learning_roadmap',
  'internship_guidance',
]);

function isSafeCallbackActionUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * GET /api/n8n/status
 * Returns live workflow automation status, per-workflow metrics, recent execution log,
 * and the current student's resolved context (targetCareerRole + learningLevel).
 * Never exposes secret values or full webhook tokens.
 */
router.get('/status', async (req: Request, res: Response) => {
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
      : session.studentIntelligence.profile;

    const studentContext = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: resolvedProfile,
      fallbackBranch: session.memory.engineeringBranch,
    });

    const aiWebhook = resolveProductionAiWorkflowWebhook();

    res.json({
      ...getN8nDetailedStatus(),
      aiWorkflowReady: aiWebhook.valid,
      aiWorkflowSource: aiWebhook.source ?? null,
      activeStudentContext: {
        studentId: studentContext.studentId,
        targetCareerRole: studentContext.targetCareerRole,
        learningLevel: studentContext.learningLevel,
        engineeringBranch: studentContext.engineeringBranch,
        discipline: studentContext.discipline,
      },
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to load n8n integration status.',
    });
  }
});

/**
 * POST /api/n8n/ai-workflow
 * Sends the actual authenticated student's Supabase profile + requested AI action
 * server-side to N8N_WEBHOOK_URL, validates the AI response, and returns structured output.
 */
router.post('/ai-workflow', async (req: Request, res: Response) => {
  const ProfileContextSchema = z
    .object({
      fullName: z.string().trim().max(160).optional(),
      email: z.string().trim().max(200).optional(),
      academicCategory: z.string().trim().max(80).optional(),
      degree: z.string().trim().max(160).optional(),
      branch: z.string().trim().max(160).optional(),
      discipline: z.string().trim().max(160).optional(),
      specialisation: z.string().trim().max(160).optional(),
      academicYear: z.string().trim().max(40).optional(),
      semester: z.string().trim().max(40).optional(),
      college: z.string().trim().max(200).optional(),
      skills: z.array(z.string().trim().max(100)).max(30).optional(),
      interests: z.array(z.string().trim().max(100)).max(25).optional(),
      targetRole: z.string().trim().max(160).optional(),
      learningLevel: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(),
      careerGoals: z.string().trim().max(1000).optional(),
      weeklyStudyHours: z.number().min(1).max(80).optional(),
    })
    .optional();

  const BodySchema = z.object({
    action: AiWorkflowActionSchema,
    prompt: z.string().trim().max(1500).optional(),
    focusTopic: z.string().trim().max(200).optional(),
    profileContext: ProfileContextSchema,
  });

  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error:
        'Invalid n8n AI workflow request. Action must be one of: career_guidance, companion_assessment, skill_gap, learning_roadmap, internship_guidance.',
      details: parsed.error.issues[0]?.message,
    });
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

    const resolvedProfile = directSupabase.profile
      ? mergeStudentProfilesSafely(session.studentIntelligence.profile, directSupabase.profile)
      : session.studentIntelligence.profile;

    const ctx = parsed.data.profileContext;
    const branchId = resolveEffectiveBranchFromProfile(resolvedProfile);
    const branchDisplay =
      (branchId
        ? resolveBranchContext(
            branchId,
            resolvedProfile?.customBranchName ?? resolvedProfile?.discipline ?? ctx?.branch,
            resolvedProfile?.customSkillCategories
          ).displayName
        : undefined) ||
      resolvedProfile?.discipline?.trim() ||
      resolvedProfile?.specialisation?.trim() ||
      ctx?.branch?.trim() ||
      ctx?.discipline?.trim() ||
      ctx?.specialisation?.trim() ||
      undefined;

    // Collect deduplicated skills from Supabase profile + verified/demonstrated session skills + active UI profile context
    const skillSet = new Map<string, string>();
    const addSkill = (raw?: string) => {
      const cleaned = raw?.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!skillSet.has(key)) skillSet.set(key, cleaned);
    };
    for (const sk of resolvedProfile?.existingSkills ?? []) addSkill(sk);
    for (const sk of session.studentIntelligence.skillProfile ?? []) addSkill(sk.skillName);
    for (const sk of ctx?.skills ?? []) addSkill(sk);

    // Collect deduplicated interests from Supabase profile + active UI profile context
    const interestSet = new Map<string, string>();
    const addInterest = (raw?: string) => {
      const cleaned = raw?.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!interestSet.has(key)) interestSet.set(key, cleaned);
    };
    for (const item of resolvedProfile?.learningInterests ?? []) addInterest(item);
    for (const item of resolvedProfile?.technicalInterests ?? []) addInterest(item);
    for (const item of ctx?.interests ?? []) addInterest(item);

    const targetRole =
      resolvedProfile?.targetCareerRole?.trim() ||
      resolvedProfile?.careerAspirations?.desiredJobRoles?.[0]?.trim() ||
      ctx?.targetRole?.trim() ||
      undefined;

    const resolvedEmail = resolvedProfile?.email?.trim() || identity.email || ctx?.email?.trim() || undefined;
    const emailFallbackName =
      resolvedEmail && resolvedEmail.includes('@')
        ? resolvedEmail
            .split('@')[0]
            .replace(/[._-]+/g, ' ')
            .trim()
        : undefined;
    const resolvedFullName =
      resolvedProfile?.fullName?.trim() ||
      ctx?.fullName?.trim() ||
      emailFallbackName ||
      undefined;
    const resolvedDegree = resolvedProfile?.degree?.trim() || ctx?.degree?.trim() || undefined;
    const resolvedDiscipline =
      resolvedProfile?.discipline?.trim() || ctx?.discipline?.trim() || branchDisplay || undefined;

    const result = await invokeN8nAiWorkflow({
      action: parsed.data.action as N8nAiWorkflowAction,
      prompt: parsed.data.prompt,
      focusTopic: parsed.data.focusTopic,
      profile: {
        studentId: identity.studentId,
        fullName: resolvedFullName,
        email: resolvedEmail,
        academicCategory: resolvedProfile?.academicCategory || ctx?.academicCategory,
        degree: resolvedDegree,
        branch: branchDisplay,
        discipline: resolvedDiscipline,
        specialisation:
          resolvedProfile?.specialisation?.trim() || ctx?.specialisation?.trim() || undefined,
        academicYear:
          resolvedProfile?.academicYear?.trim() ||
          resolvedProfile?.graduationYear?.trim() ||
          ctx?.academicYear?.trim() ||
          undefined,
        semester: resolvedProfile?.semester?.trim() || ctx?.semester?.trim() || undefined,
        college: resolvedProfile?.university?.trim() || ctx?.college?.trim() || undefined,
        skills: Array.from(skillSet.values()).slice(0, 25),
        interests: Array.from(interestSet.values()).slice(0, 20),
        targetRole,
        learningLevel: resolveEffectiveSkillLevel(resolvedProfile, ctx?.learningLevel),
        careerGoals: resolvedProfile?.careerGoals?.trim() || ctx?.careerGoals?.trim() || undefined,
        weeklyStudyHours: resolvedProfile?.weeklyStudyHours ?? ctx?.weeklyStudyHours,
        profileSource: directSupabase.profile ? 'supabase' : 'session',
      },
      extraContext: {
        assessmentCount: session.studentIntelligence.assessmentHistory.length,
        latestAssessmentScore: session.studentIntelligence.assessmentHistory[0]?.percentage ?? null,
        readinessScore:
          session.studentIntelligence.careerReadinessReport?.overallReadinessScore ?? null,
      },
    });

    session = appendSessionActivity(
      session,
      'orchestrator',
      `n8n AI workflow: ${parsed.data.action}`,
      result.ok
        ? `${result.headline} (${result.latencyMs ?? 0}ms)`
        : result.errorMessage || `n8n ${parsed.data.action} did not complete.`,
      result.ok ? 'completed' : 'warning',
      `n8n_ai_${parsed.data.action}`
    );
    const saved = await saveAgentSession(session, identity.accessToken);

    const httpStatus =
      result.status === 'timeout'
        ? 504
        : result.status === 'error'
          ? 502
          : 200;

    res.status(httpStatus).json({
      result,
      statusReport: getN8nDetailedStatus(),
      session: saved,
      ...(result.ok ? {} : { error: result.errorMessage }),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to execute n8n AI workflow.',
    });
  }
});

/**
 * POST /api/n8n/test
 * Runs a live connectivity check against configured n8n webhook(s) and optional REST API.
 */
router.post('/test', async (_req: Request, res: Response) => {
  try {
    const result = await testN8nConnectivity();
    res.json(result);
  } catch (err) {
    res.status(500).json({
      ok: false,
      overallStatus: 'error',
      checkedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Unable to run n8n connectivity test.',
    });
  }
});

/**
 * POST /api/n8n/trigger
 * Triggers a specific n8n workflow using the authenticated student's actual profile,
 * learning level, and selected target career role (never defaults to Full-Stack Engineer).
 */
router.post('/trigger', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    workflowType: WorkflowTypeSchema,
    eventType: z.string().trim().min(2).max(80).optional(),
    summary: z.string().trim().min(3).max(400).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
    dedupKey: z.string().trim().max(160).optional(),
    force: z.boolean().optional(),
  });

  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid n8n workflow trigger payload.',
      details: parsed.error.issues[0]?.message,
    });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId, identity.accessToken);
    const profile = session.studentIntelligence.profile;
    const studentContext = buildN8nStudentContext({
      studentId: identity.studentId,
      profile,
      fallbackBranch: session.memory.engineeringBranch,
    });

    const workflowType: N8nWorkflowType = parsed.data.workflowType;
    const eventType = parsed.data.eventType || `${workflowType}_triggered`;
    const defaultSummaries: Record<N8nWorkflowType, string> = {
      ai_companion: `AI Companion workflow triggered for ${studentContext.targetCareerRole} (${studentContext.learningLevel}).`,
      market_trends: `Market Trends sync requested for ${studentContext.targetCareerRole} (${studentContext.learningLevel}).`,
      practical_assessment: `Practical Assessment automation triggered for ${studentContext.targetCareerRole} (${studentContext.learningLevel}).`,
      adaptive_test: `Adaptive AI Test calibration triggered for ${studentContext.targetCareerRole} (${studentContext.learningLevel}).`,
      student_notification: `Student Notification workflow triggered for ${studentContext.targetCareerRole} (${studentContext.learningLevel}).`,
    };
    const summary = parsed.data.summary || defaultSummaries[workflowType];

    const result = await triggerN8nWorkflow({
      workflowType,
      eventType,
      studentContext,
      summary,
      payload: {
        ...(parsed.data.payload ?? {}),
        verifiedSkillCount: session.studentIntelligence.skillProfile.filter(
          (s) => s.status === 'verified'
        ).length,
        assessmentCount: session.studentIntelligence.assessmentHistory.length,
        careerReadinessScore:
          session.studentIntelligence.careerReadinessReport?.overallReadinessScore ?? null,
      },
      triggerSource: parsed.data.force ? 'manual_test' : 'automatic',
      dedupKey: parsed.data.dedupKey,
      force: parsed.data.force,
    });

    session = appendSessionActivity(
      session,
      'orchestrator',
      `n8n workflow: ${workflowType}`,
      `${result.message} [${studentContext.targetCareerRole} · ${studentContext.learningLevel}]`,
      result.status === 'delivered' || result.status === 'deduplicated' ? 'completed' : 'warning',
      `n8n_${workflowType}`
    );
    const saved = await saveAgentSession(session, identity.accessToken);

    res.json({
      result,
      studentContext,
      statusReport: getN8nDetailedStatus(),
      session: saved,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to trigger n8n workflow.',
    });
  }
});

/**
 * POST /api/n8n/callback
 * Secure inbound webhook endpoint allowing n8n workflows to push automated insights,
 * market trend updates, assessment feedback, or notifications back into SkillPilot AI.
 *
 * Security:
 * - Strictly requires N8N_WEBHOOK_SECRET configured on server.
 * - Verifies X-SkillPilot-Webhook-Secret or X-SkillPilot-Signature (HMAC-SHA256) using timingSafeEqual.
 * - Deduplicates by eventId so n8n retries cannot create duplicate activity entries.
 */
router.post('/callback', async (req: Request, res: Response) => {
  const rawBody =
    (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});

  const authCheck = verifyN8nCallbackAuth(req, rawBody);
  if (!authCheck.ok) {
    res.status(authCheck.statusCode).json({ error: authCheck.error });
    return;
  }

  const CallbackSchema = z.object({
    eventId: z.string().trim().min(4).max(120),
    studentId: z.string().trim().min(2).max(120),
    workflowType: WorkflowTypeSchema,
    eventType: z.string().trim().min(2).max(80).optional(),
    title: z.string().trim().min(2).max(160).optional(),
    summary: z.string().trim().min(3).max(800),
    targetCareerRole: z.string().trim().max(140).optional(),
    actionUrl: z.string().trim().max(400).optional(),
    highlights: z.array(z.string().trim().max(240)).max(8).optional(),
  });

  const parsed = CallbackSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid n8n callback payload.',
      details: parsed.error.issues[0]?.message,
    });
    return;
  }

  if (!isSafeCallbackActionUrl(parsed.data.actionUrl)) {
    res.status(400).json({ error: 'Invalid callback actionUrl protocol.' });
    return;
  }

  if (isDuplicateCallbackEvent(parsed.data.eventId)) {
    res.json({
      ok: true,
      status: 'deduplicated',
      eventId: parsed.data.eventId,
      message: 'Callback eventId already processed; duplicate skipped.',
    });
    return;
  }

  try {
    let session = await loadAgentSession(parsed.data.studentId);
    const studentContext = buildN8nStudentContext({
      studentId: parsed.data.studentId,
      profile: session.studentIntelligence.profile,
      fallbackBranch: session.memory.engineeringBranch,
      explicitTargetCareerRole: parsed.data.targetCareerRole,
    });

    const stageByWorkflow: Record<
      N8nWorkflowType,
      'orchestrator' | 'market_intelligence' | 'practical_assessment'
    > = {
      ai_companion: 'orchestrator',
      market_trends: 'market_intelligence',
      practical_assessment: 'practical_assessment',
      adaptive_test: 'practical_assessment',
      student_notification: 'orchestrator',
    };

    const highlightSuffix =
      parsed.data.highlights && parsed.data.highlights.length > 0
        ? ` Key updates: ${parsed.data.highlights.slice(0, 3).join(' • ')}`
        : '';

    session = appendSessionActivity(
      session,
      stageByWorkflow[parsed.data.workflowType],
      parsed.data.title || `Automated n8n update (${parsed.data.workflowType})`,
      `${parsed.data.summary}${highlightSuffix}`,
      'completed',
      `n8n_callback_${parsed.data.workflowType}`
    );

    await saveAgentSession(session);

    recordN8nCallbackExecution({
      executionId: parsed.data.eventId,
      workflowType: parsed.data.workflowType,
      eventType: parsed.data.eventType || 'n8n_callback',
      studentContext,
      summary: parsed.data.summary,
    });

    res.json({
      ok: true,
      status: 'applied',
      eventId: parsed.data.eventId,
      workflowType: parsed.data.workflowType,
      studentId: parsed.data.studentId,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to process n8n callback.',
    });
  }
});

export default router;
