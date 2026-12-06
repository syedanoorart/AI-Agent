import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { type RoadmapTaskStatus } from '../lib/schemas.ts';
import {
  appendSessionActivity,
  loadAgentSession,
  resolveAuthenticatedStudent,
  saveAgentSession,
} from '../services/supabaseStore.ts';
import { computeAutonomousProgressSnapshot } from '../services/studentMemoryService.ts';
import {
  adaptRoadmapWithProviderLayer,
  evaluateRoadmapTaskEvidence,
  getRoadmapProviderHealth,
  RoadmapProviderError,
} from '../services/roadmapAiProvider.ts';
import { resolveEffectiveSkillLevel } from '../lib/learningLevel.ts';
import {
  buildN8nStudentContext,
  dispatchN8nWorkflowBackground,
} from '../services/n8nClient.ts';

const router = Router();

function isSafeHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeTaskStatus(task: {
  completed?: boolean;
  status?: RoadmapTaskStatus;
}): RoadmapTaskStatus {
  if (task.status) return task.status;
  return task.completed ? 'verified' : 'not_started';
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Merges newly adapted AI phases with existing phases while:
 * 1. Strictly preserving ALL already `verified` and `in_progress` / `submitted` tasks (and their evidence)
 * 2. Deduplicating newly proposed tasks against preserved tasks by normalized title & ID
 * 3. Ensuring `completed: true` ONLY when `status === 'verified'`
 */
function mergeAdaptedRoadmapPreservingProgress(
  existingPhases: Array<{
    id: string;
    dayRange: string;
    title: string;
    focusSummary: string;
    milestoneTitle: string;
    milestoneOutcome: string;
    tasks: Array<{
      id: string;
      title: string;
      type: string;
      skillFocus: string;
      estimatedHours: string;
      completed: boolean;
      status?: RoadmapTaskStatus;
      evidence?: {
        submissionText: string;
        artifactUrl?: string;
        submittedAt: string;
        verifiedAt?: string;
        aiScore?: number;
        aiVerdict?: 'verified' | 'needs_revision' | 'pending_review';
        aiFeedback?: string;
        missingElements?: string[];
        evaluatorMode?: 'ai_verified' | 'pending_review';
      };
    }>;
  }>,
  adaptedPhases: Array<{
    id: string;
    dayRange: string;
    title: string;
    focusSummary: string;
    milestoneTitle: string;
    milestoneOutcome: string;
    tasks: Array<{
      id: string;
      title: string;
      type: string;
      skillFocus: string;
      estimatedHours: string;
    }>;
  }>
) {
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();

  return adaptedPhases.map((newPhase, idx) => {
    const existingPhase = existingPhases[idx];
    const preservedTasks = (existingPhase?.tasks ?? [])
      .filter((t) => {
        const st = normalizeTaskStatus(t);
        return st === 'verified' || st === 'in_progress' || st === 'submitted';
      })
      .map((t) => {
        const st = normalizeTaskStatus(t);
        seenIds.add(t.id);
        seenTitles.add(normalizeTitleKey(t.title));
        return {
          ...t,
          status: st,
          completed: st === 'verified',
        };
      });

    const freshTasks = newPhase.tasks
      .filter((t) => {
        const key = normalizeTitleKey(t.title);
        if (!key || seenIds.has(t.id) || seenTitles.has(key)) return false;
        seenIds.add(t.id);
        seenTitles.add(key);
        return true;
      })
      .map((t) => ({
        id: t.id,
        title: t.title,
        type: t.type,
        skillFocus: t.skillFocus,
        estimatedHours: t.estimatedHours,
        completed: false,
        status: 'not_started' as const,
      }));

    return {
      id: newPhase.id || existingPhase?.id || `phase-${idx + 1}`,
      dayRange: newPhase.dayRange,
      title: newPhase.title,
      focusSummary: newPhase.focusSummary,
      milestoneTitle: newPhase.milestoneTitle,
      milestoneOutcome: newPhase.milestoneOutcome,
      tasks: [...preservedTasks, ...freshTasks],
    };
  });
}

// 1. Safe Provider & FastAPI Backend Health Endpoint
router.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    ...getRoadmapProviderHealth(),
  });
});

// 2. Direct AI Roadmap Adaptation (proxies to FastAPI if FASTAPI_BACKEND_URL is set, otherwise uses modular provider layer)
router.post('/adapt', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    currentPhases: z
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
              completed: z.boolean().optional().default(false),
              status: z.enum(['not_started', 'in_progress', 'submitted', 'verified']).optional(),
            })
          ),
        })
      )
      .max(6)
      .optional(),
    targetCareerRole: z.string().max(140).optional(),
    userNotes: z.string().max(500).optional(),
    bypassCache: z.boolean().optional(),
  });

  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid roadmap adaptation request payload.' });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const profile = session.studentIntelligence.profile;

    const resolvedTargetCareer =
      parsed.data.targetCareerRole?.trim() ||
      profile?.targetCareerRole?.trim() ||
      profile?.careerAspirations?.desiredJobRoles?.[0]?.trim() ||
      profile?.careerAspirations?.preferredCareerField?.trim() ||
      '';

    if (!resolvedTargetCareer) {
      res.status(400).json({
        error:
          'Please set your Target Career in your Profile before adapting your 90-day roadmap.',
      });
      return;
    }

    const persistedPhases = session.studentIntelligence.roadmapProgress?.phases ?? [];
    const basePhases =
      persistedPhases.length > 0
        ? persistedPhases
        : (parsed.data.currentPhases ?? []).map((p) => ({
            ...p,
            tasks: p.tasks.map((t) => {
              const st = normalizeTaskStatus(t);
              return { ...t, status: st, completed: st === 'verified' };
            }),
          }));

    const verifiedSkills = session.studentIntelligence.skillProfile
      .filter((s) => (s.status === 'verified' || s.status === 'demonstrated') && (s.verifiedScore > 0 || s.demonstratedScore > 0))
      .map((s) => ({ skill: s.skillName, score: Math.max(s.verifiedScore, s.demonstratedScore) }));

    const selfReportedSkills = session.studentIntelligence.skillProfile
      .filter((s) => s.status === 'self_reported' || s.status === 'developing')
      .map((s) => s.skillName);

    const completedOrVerifiedTasks: Array<{ id: string; title: string; skillFocus: string; phaseId: string }> = [];
    const inProgressTasks: Array<{ id: string; title: string; skillFocus: string; phaseId: string; status: string }> = [];
    const submittedEvidenceSummaries: Array<{ taskId: string; title: string; verdict: string; score?: number }> = [];

    for (const phase of basePhases) {
      for (const task of phase.tasks) {
        const st = normalizeTaskStatus(task);
        if (st === 'verified') {
          completedOrVerifiedTasks.push({
            id: task.id,
            title: task.title,
            skillFocus: task.skillFocus,
            phaseId: phase.id,
          });
        } else if (st === 'in_progress' || st === 'submitted') {
          inProgressTasks.push({
            id: task.id,
            title: task.title,
            skillFocus: task.skillFocus,
            phaseId: phase.id,
            status: st,
          });
        }
        if ('evidence' in task && task.evidence) {
          submittedEvidenceSummaries.push({
            taskId: task.id,
            title: task.title,
            verdict: task.evidence.aiVerdict || st,
            score: task.evidence.aiScore,
          });
        }
      }
    }

    const skillGaps = (session.memory.skillGapReport?.items ?? []).map((g) => ({
      skill: g.skill,
      priority: g.priority,
      gapScore: g.gapScore,
    }));

    const assessmentResults = session.studentIntelligence.assessmentHistory.slice(0, 6).map((a) => ({
      title: `${(a.engineeringBranch || a.roleTitle || 'Domain').toUpperCase()} Practical Assessment (${a.difficultyLevel})`,
      percentage: a.percentage,
      weaknesses: a.weaknesses,
      completedAt: a.completedAt,
    }));

    const adaptResult = await adaptRoadmapWithProviderLayer(
      {
        studentId: identity.studentId,
        profile: {
          fullName: profile?.fullName,
          academicCategory: profile?.academicCategory,
          degree: profile?.degree,
          discipline: profile?.discipline,
          specialisation: profile?.specialisation,
          engineeringBranch: profile?.engineeringBranch,
          graduationStatus: profile?.graduationStatus,
          targetCareerRole: resolvedTargetCareer,
          currentSkillLevel: resolveEffectiveSkillLevel(profile),
          weeklyStudyHours: profile?.weeklyStudyHours,
          careerGoals: profile?.careerGoals,
          learningInterests: profile?.learningInterests,
        },
        selfReportedSkills,
        verifiedSkills,
        assessmentResults,
        skillGaps,
        completedOrVerifiedTasks,
        inProgressTasks,
        submittedEvidenceSummaries,
        existingPhases: basePhases.map((p) => ({
          id: p.id,
          dayRange: p.dayRange,
          title: p.title,
          focusSummary: p.focusSummary,
          milestoneTitle: p.milestoneTitle,
          milestoneOutcome: p.milestoneOutcome,
          tasks: p.tasks.map((t) => ({
            id: t.id,
            title: t.title,
            type: t.type,
            skillFocus: t.skillFocus,
            estimatedHours: t.estimatedHours,
            status: normalizeTaskStatus(t),
            completed: normalizeTaskStatus(t) === 'verified',
          })),
        })),
        userNotes: parsed.data.userNotes,
      },
      { bypassCache: parsed.data.bypassCache }
    );

    const mergedPhases = mergeAdaptedRoadmapPreservingProgress(basePhases, adaptResult.roadmap.phases);
    const verifiedTaskIds = mergedPhases.flatMap((p) =>
      p.tasks.filter((t) => t.status === 'verified').map((t) => t.id)
    );
    const nowIso = new Date().toISOString();

    session = {
      ...session,
      stageStatuses: { ...session.stageStatuses, learning_roadmap: 'completed' },
      memory: {
        ...session.memory,
        adaptiveRoadmap: {
          ...adaptResult.roadmap,
          generatedAt: nowIso,
        },
      },
      studentIntelligence: {
        ...session.studentIntelligence,
        roadmapProgress: {
          completedTaskIds: verifiedTaskIds,
          engineeringBranch: profile?.engineeringBranch ?? session.memory.engineeringBranch,
          adaptationReason: adaptResult.roadmap.adaptationSummary,
          phases: mergedPhases,
          updatedAt: nowIso,
        },
      },
    };
    session.studentIntelligence.latestProgress = computeAutonomousProgressSnapshot(
      session,
      'roadmap_adapted'
    );
    session = appendSessionActivity(
      session,
      'learning_roadmap',
      'Adapted 90-day roadmap with AI',
      `Updated roadmap for "${resolvedTargetCareer}" via ${adaptResult.providerUsed}${adaptResult.cached ? ' (cached)' : ''}, preserving ${completedOrVerifiedTasks.length} verified and ${inProgressTasks.length} active task(s).`,
      'completed',
      'adapt_roadmap'
    );

    const saved = await saveAgentSession(session);

    const roadmapCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile,
      fallbackBranch: saved.memory.engineeringBranch,
      explicitTargetCareerRole: resolvedTargetCareer,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'adaptive_roadmap_ready',
      studentContext: roadmapCtx,
      summary: `Your 90-day adaptive roadmap for ${roadmapCtx.targetCareerRole} (${roadmapCtx.learningLevel}) has been updated.`,
      dedupKey: `roadmap-adapt:${roadmapCtx.targetCareerRole}:${mergedPhases.length}`,
      payload: {
        phaseCount: mergedPhases.length,
        verifiedTaskCount: verifiedTaskIds.length,
        providerUsed: adaptResult.providerUsed,
      },
    });

    res.json({
      roadmap: adaptResult.roadmap,
      phases: mergedPhases,
      adaptationSummary: adaptResult.roadmap.adaptationSummary,
      whyChangesWereMade: adaptResult.roadmap.whyChangesWereMade,
      backendEngine: adaptResult.backendEngine,
      providerUsed: adaptResult.providerUsed,
      cached: adaptResult.cached,
      session: saved,
    });
  } catch (err) {
    if (err instanceof RoadmapProviderError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
        retryable: err.retryable,
      });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to adapt roadmap right now. Your existing roadmap was preserved.',
      retryable: true,
    });
  }
});

// 3. Update Roadmap Task Status (ONLY allows 'not_started' or 'in_progress' — NEVER allows direct checkbox verification!)
router.post('/task/status', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    taskId: z.string().trim().min(1).max(120),
    status: z.enum(['not_started', 'in_progress']),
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
              completed: z.boolean().optional().default(false),
              status: z.enum(['not_started', 'in_progress', 'submitted', 'verified']).optional(),
            })
          ),
        })
      )
      .max(6)
      .optional(),
  });

  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error:
        'Tasks can only be switched between Not Started and In Progress directly. Submit evidence to reach Verified status.',
    });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const existingPhases =
      session.studentIntelligence.roadmapProgress?.phases?.length
        ? session.studentIntelligence.roadmapProgress.phases
        : (parsed.data.phases ?? []).map((p) => ({
            ...p,
            tasks: p.tasks.map((t) => ({
              ...t,
              status: normalizeTaskStatus(t),
              completed: normalizeTaskStatus(t) === 'verified',
            })),
          }));

    let taskFound = false;
    const updatedPhases = existingPhases.map((phase) => ({
      ...phase,
      tasks: phase.tasks.map((task) => {
        if (task.id !== parsed.data.taskId) return task;
        taskFound = true;
        // Preserve verified tasks; do not downgrade or auto-verify via status toggle
        if (normalizeTaskStatus(task) === 'verified') {
          return { ...task, status: 'verified' as const, completed: true };
        }
        return {
          ...task,
          status: parsed.data.status,
          completed: false,
        };
      }),
    }));

    if (!taskFound) {
      res.status(404).json({ error: 'Roadmap task not found.' });
      return;
    }

    const verifiedIds = updatedPhases.flatMap((p) =>
      p.tasks.filter((t) => normalizeTaskStatus(t) === 'verified').map((t) => t.id)
    );
    const nowIso = new Date().toISOString();

    session = {
      ...session,
      studentIntelligence: {
        ...session.studentIntelligence,
        roadmapProgress: {
          completedTaskIds: verifiedIds,
          engineeringBranch:
            session.studentIntelligence.profile?.engineeringBranch ??
            session.memory.engineeringBranch,
          adaptationReason: session.studentIntelligence.roadmapProgress?.adaptationReason,
          phases: updatedPhases,
          updatedAt: nowIso,
        },
      },
    };
    const saved = await saveAgentSession(session);
    res.json({ phases: updatedPhases, completedTaskIds: verifiedIds, session: saved });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to update task status.',
    });
  }
});

// 4. Submit & AI-Verify Evidence for a Roadmap Task
router.post('/task/verify', async (req: Request, res: Response) => {
  const BodySchema = z.object({
    taskId: z.string().trim().min(1).max(120),
    submissionText: z.string().trim().min(30, 'Please provide concrete evidence (at least 30 characters of explanation, code, calculations, or deliverables).').max(12000),
    artifactUrl: z.string().trim().max(500).optional(),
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
              completed: z.boolean().optional().default(false),
              status: z.enum(['not_started', 'in_progress', 'submitted', 'verified']).optional(),
            })
          ),
        })
      )
      .max(6)
      .optional(),
  });

  const parsed = BodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message || 'Provide valid task completion evidence.';
    res.status(400).json({ error: firstMsg });
    return;
  }

  const cleanedUrl = parsed.data.artifactUrl?.trim() || undefined;
  if (cleanedUrl && !isSafeHttpUrl(cleanedUrl)) {
    res.status(400).json({ error: 'Artifact link must be a valid http:// or https:// URL.' });
    return;
  }

  // Reject low-effort gibberish or trivial filler before invoking AI
  const wordCount = parsed.data.submissionText.split(/\s+/).filter(Boolean).length;
  if (wordCount < 6) {
    res.status(400).json({
      error:
        'Evidence is too brief to verify learning. Include your reasoning, calculations, code snippet, circuit/design details, or key findings (at least 6 words).',
    });
    return;
  }

  try {
    const identity = await resolveAuthenticatedStudent(req);
    let session = await loadAgentSession(identity.studentId, identity.userId);
    const profile = session.studentIntelligence.profile;

    const existingPhases =
      session.studentIntelligence.roadmapProgress?.phases?.length
        ? session.studentIntelligence.roadmapProgress.phases
        : (parsed.data.phases ?? []).map((p) => ({
            ...p,
            tasks: p.tasks.map((t) => ({
              ...t,
              status: normalizeTaskStatus(t),
              completed: normalizeTaskStatus(t) === 'verified',
            })),
          }));

    let targetTask: { id: string; title: string; type: string; skillFocus: string } | null = null;
    for (const phase of existingPhases) {
      for (const task of phase.tasks) {
        if (task.id === parsed.data.taskId) {
          targetTask = task;
          break;
        }
      }
      if (targetTask) break;
    }

    if (!targetTask) {
      res.status(404).json({ error: 'Roadmap task not found.' });
      return;
    }

    const evaluation = await evaluateRoadmapTaskEvidence({
      taskTitle: targetTask.title,
      taskType: targetTask.type,
      skillFocus: targetTask.skillFocus,
      targetCareerRole:
        profile?.targetCareerRole ||
        profile?.careerAspirations?.desiredJobRoles?.[0] ||
        'Student Career Track',
      discipline:
        [profile?.discipline, profile?.specialisation].filter(Boolean).join(' · ') ||
        profile?.engineeringBranch ||
        'General',
      submissionText: parsed.data.submissionText,
      artifactUrl: cleanedUrl,
    });

    const nowIso = new Date().toISOString();
    let nextStatus: RoadmapTaskStatus;
    let evidenceRecord: {
      submissionText: string;
      artifactUrl?: string;
      submittedAt: string;
      verifiedAt?: string;
      aiScore?: number;
      aiVerdict: 'verified' | 'needs_revision' | 'pending_review';
      aiFeedback: string;
      missingElements?: string[];
      evaluatorMode: 'ai_verified' | 'pending_review';
    };

    if (evaluation.evaluatorMode === 'ai_verified') {
      if (evaluation.result.approved) {
        nextStatus = 'verified';
        evidenceRecord = {
          submissionText: parsed.data.submissionText,
          artifactUrl: cleanedUrl,
          submittedAt: nowIso,
          verifiedAt: nowIso,
          aiScore: Math.round(evaluation.result.score),
          aiVerdict: 'verified',
          aiFeedback: evaluation.result.feedback,
          missingElements: evaluation.result.missingElements,
          evaluatorMode: 'ai_verified',
        };
      } else {
        // Rejected / needs revision — stays in_progress (NOT verified)
        nextStatus = 'in_progress';
        evidenceRecord = {
          submissionText: parsed.data.submissionText,
          artifactUrl: cleanedUrl,
          submittedAt: nowIso,
          aiScore: Math.round(evaluation.result.score),
          aiVerdict: 'needs_revision',
          aiFeedback: evaluation.result.feedback,
          missingElements: evaluation.result.missingElements,
          evaluatorMode: 'ai_verified',
        };
      }
    } else {
      // AI unavailable — stays submitted (pending_review), NEVER falsely verified
      nextStatus = 'submitted';
      evidenceRecord = {
        submissionText: parsed.data.submissionText,
        artifactUrl: cleanedUrl,
        submittedAt: nowIso,
        aiVerdict: 'pending_review',
        aiFeedback: evaluation.reason,
        evaluatorMode: 'pending_review',
      };
    }

    const updatedPhases = existingPhases.map((phase) => ({
      ...phase,
      tasks: phase.tasks.map((task) => {
        if (task.id !== parsed.data.taskId) return task;
        return {
          ...task,
          status: nextStatus,
          completed: nextStatus === 'verified',
          evidence: evidenceRecord,
        };
      }),
    }));

    const verifiedIds = updatedPhases.flatMap((p) =>
      p.tasks.filter((t) => normalizeTaskStatus(t) === 'verified').map((t) => t.id)
    );

    session = {
      ...session,
      studentIntelligence: {
        ...session.studentIntelligence,
        roadmapProgress: {
          completedTaskIds: verifiedIds,
          engineeringBranch:
            profile?.engineeringBranch ?? session.memory.engineeringBranch,
          adaptationReason: session.studentIntelligence.roadmapProgress?.adaptationReason,
          phases: updatedPhases,
          updatedAt: nowIso,
        },
      },
    };
    session.studentIntelligence.latestProgress = computeAutonomousProgressSnapshot(
      session,
      nextStatus === 'verified' ? 'roadmap_task_verified' : 'roadmap_evidence_submitted'
    );
    session = appendSessionActivity(
      session,
      'learning_roadmap',
      nextStatus === 'verified'
        ? 'Verified roadmap task evidence'
        : nextStatus === 'submitted'
          ? 'Saved roadmap task evidence (pending review)'
          : 'Roadmap task evidence needs revision',
      `"${targetTask.title}" -> ${nextStatus}${evidenceRecord.aiScore !== undefined ? ` (score ${evidenceRecord.aiScore}/100)` : ''}.`,
      nextStatus === 'verified' ? 'completed' : 'warning',
      'verify_roadmap_task'
    );

    const saved = await saveAgentSession(session);

    const verifyCtx = buildN8nStudentContext({
      studentId: identity.studentId,
      profile,
      fallbackBranch: saved.memory.engineeringBranch,
    });
    dispatchN8nWorkflowBackground({
      workflowType: 'practical_assessment',
      eventType: 'roadmap_task_evaluated',
      studentContext: verifyCtx,
      summary: `Roadmap task "${targetTask.title}" -> ${nextStatus} for ${verifyCtx.targetCareerRole}.`,
      dedupKey: `roadmap-verify:${targetTask.id}:${nextStatus}`,
      payload: {
        taskId: targetTask.id,
        taskTitle: targetTask.title,
        status: nextStatus,
        aiScore: evidenceRecord.aiScore ?? null,
      },
    });

    res.json({
      taskId: parsed.data.taskId,
      status: nextStatus,
      verified: nextStatus === 'verified',
      evidence: evidenceRecord,
      phases: updatedPhases,
      completedTaskIds: verifiedIds,
      session: saved,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to evaluate roadmap task evidence.',
    });
  }
});

export default router;
