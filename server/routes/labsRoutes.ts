import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import {
  LAB_TYPE_LABELS,
  LabDifficultySchema,
  LabPublicationStatusSchema,
  LabTypeSchema,
  type LabAssessmentRecord,
  type LabAssessmentResultRecord,
  type LabEnrollmentStatus,
  type LabRecord,
  type LabStepRecord,
  type LabSubmissionRecord,
} from '../lib/labsSchemas.ts';
import {
  buildGeneratedLabSlug,
  checkSupabaseLabsReady,
  computeLabSubmissionFingerprint,
  loadLabDetailById,
  loadLabsCatalog,
  loadStudentLabRecords,
  matchStudentProfileToCatalog,
  persistGradedLabSubmission,
  saveGeneratedLabRecord,
  saveStudentLabProgress,
  startOrTouchLabEnrollment,
  updateLabPublicationStatus,
} from '../services/labsStore.ts';
import {
  askLabAssistantWithGemini,
  evaluateLabSubmissionAndAssessment,
  generateStructuredLabWithGemini,
} from '../services/labsAiService.ts';
import {
  appendSessionActivity,
  getSupabaseAdminClient,
  loadAgentSession,
  resolveAuthenticatedStudent,
  saveAgentSession,
} from '../services/supabaseStore.ts';
import {
  computeAutonomousProgressSnapshot,
  createEmptyStudentIntelligence,
  upsertStudentSkills,
} from '../services/studentMemoryService.ts';
import {
  buildN8nStudentContext,
  dispatchN8nWorkflowBackground,
} from '../services/n8nClient.ts';
import { mapGeminiError } from '../lib/geminiClient.ts';

const router = express.Router();

function sendAuthOrServerError(res: Response, err: unknown, fallbackMessage: string) {
  const statusCode =
    typeof err === 'object' && err !== null && 'statusCode' in err
      ? Number((err as { statusCode?: number }).statusCode)
      : 0;
  if (statusCode === 401 || statusCode === 403) {
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Authentication required.',
    });
    return;
  }
  const mapped = mapGeminiError(err);
  res.status(mapped.status || 500).json({
    error: mapped.message || (err instanceof Error ? err.message : fallbackMessage),
  });
}

function sanitizeAssessmentForStudent(assessment: LabAssessmentRecord | null) {
  if (!assessment) return null;
  return {
    id: assessment.id,
    labId: assessment.labId,
    totalMarks: assessment.totalMarks,
    passingScore: assessment.passingScore,
    evaluationRubric: assessment.evaluationRubric,
    questions: assessment.questions.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      marks: q.marks,
      // Explicitly strip correctOptionIndex, expectedKeyPoints, and explanation before submission
    })),
  };
}

const ProgressUpdateSchema = z.object({
  completedSteps: z.array(z.number().int().min(1).max(50)).max(50),
  workspaceState: z.record(z.string(), z.unknown()).optional(),
});

const AssistantRequestSchema = z.object({
  message: z.string().trim().min(2).max(1800),
  activeStepNumber: z.number().int().min(1).max(50).optional(),
  workspaceDraft: z.string().max(4000).optional(),
  chatHistory: z
    .array(
      z.object({
        role: z.enum(['student', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .optional(),
});

const LabSubmissionInputSchema = z.object({
  practicalResponse: z.string().trim().min(25, 'Please provide a substantive practical solution (at least 25 characters).').max(8000),
  mcqAnswers: z.record(z.string(), z.number().int().min(0).max(10)).default({}),
  shortAnswers: z.record(z.string(), z.string().max(2000)).default({}),
  workspaceSnapshot: z.record(z.string(), z.unknown()).optional(),
});

const GenerateLabInputSchema = z.object({
  degreeId: z.string().min(1),
  specializationId: z.string().min(1),
  subjectId: z.string().min(1),
  difficulty: LabDifficultySchema,
  labType: LabTypeSchema,
  topicFocus: z.string().trim().max(240).optional(),
  publishImmediately: z.boolean().optional(),
});

const UpdatePublicationSchema = z.object({
  status: LabPublicationStatusSchema,
});

/**
 * GET /api/labs/catalog
 * Returns all database-driven academic categories, degrees, specializations, subjects, and 12 lab types.
 */
router.get('/catalog', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const catalog = await loadLabsCatalog(identity, forceRefresh);
    const categories = Array.from(new Set(catalog.degrees.map((d) => d.category)));

    res.json({
      categories,
      degrees: catalog.degrees,
      specializations: catalog.specializations,
      subjects: catalog.subjects,
      labTypes: LAB_TYPE_LABELS,
      totalPublishedLabs: catalog.labs.length,
      storageStatus: catalog.storageStatus,
    });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to load universal labs catalog.');
  }
});

/**
 * GET /api/labs/analytics
 * Real database-backed analytics across enrollments, progress, submissions, and assessment results.
 */
router.get('/analytics', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const [catalog, studentRecords] = await Promise.all([
      loadLabsCatalog(identity, forceRefresh),
      loadStudentLabRecords(identity),
    ]);

    const labById = new Map(catalog.labs.map((l) => [l.id, l]));
    const degreeById = new Map(catalog.degrees.map((d) => [d.id, d]));
    const specById = new Map(catalog.specializations.map((s) => [s.id, s]));
    const subjectById = new Map(catalog.subjects.map((s) => [s.id, s]));

    const enrollmentByLabId = new Map(studentRecords.enrollments.map((e) => [e.labId, e]));
    const progressByLabId = new Map(studentRecords.progress.map((p) => [p.labId, p]));

    const bestScoreByLabId = new Map<string, number>();
    for (const r of studentRecords.assessmentResults) {
      const prev = bestScoreByLabId.get(r.labId) ?? -1;
      if (r.score > prev) bestScoreByLabId.set(r.labId, r.score);
    }

    const labsStarted = studentRecords.enrollments.filter((e) => e.status !== 'not_started').length;
    const labsCompleted = studentRecords.enrollments.filter((e) => e.status === 'completed').length;
    const labsInProgress = studentRecords.enrollments.filter(
      (e) => e.status === 'in_progress' || e.status === 'submitted'
    ).length;

    const scores = studentRecords.assessmentResults.map((r) => r.score);
    const averageAssessmentScore =
      scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

    // Skills practised strictly from real started/submitted/completed labs
    const skillsMap = new Map<
      string,
      { skill: string; category: string; bestScore: number | null; status: LabEnrollmentStatus }
    >();
    for (const enr of studentRecords.enrollments) {
      const lab = labById.get(enr.labId);
      if (!lab) continue;
      const subject = subjectById.get(lab.subjectId);
      const spec = specById.get(lab.specializationId);
      const deg = degreeById.get(lab.degreeId);
      const skillName = subject?.name || spec?.name || lab.title;
      const bestScore = bestScoreByLabId.get(lab.id) ?? null;
      const prev = skillsMap.get(skillName);
      if (!prev || (bestScore ?? -1) > (prev.bestScore ?? -1)) {
        skillsMap.set(skillName, {
          skill: skillName,
          category: deg?.category ?? 'General',
          bestScore,
          status: enr.status,
        });
      }
    }

    const recentAchievements = studentRecords.enrollments
      .filter((e) => e.status === 'completed')
      .sort((a, b) => (b.completedAt || b.lastAccessedAt).localeCompare(a.completedAt || a.lastAccessedAt))
      .slice(0, 6)
      .map((e) => {
        const lab = labById.get(e.labId);
        const deg = lab ? degreeById.get(lab.degreeId) : undefined;
        const subject = lab ? subjectById.get(lab.subjectId) : undefined;
        return {
          labId: e.labId,
          labTitle: lab?.title ?? 'Practical Lab',
          degreeCategory: deg?.category ?? 'General',
          subjectName: subject?.name ?? '',
          score: bestScoreByLabId.get(e.labId) ?? 0,
          completedAt: e.completedAt ?? e.lastAccessedAt,
        };
      });

    // Degree-wise progress summary
    const categoryStats = new Map<
      string,
      {
        category: string;
        degreeId: string;
        degreeName: string;
        totalLabs: number;
        startedLabs: number;
        completedLabs: number;
        scores: number[];
      }
    >();
    for (const deg of catalog.degrees) {
      categoryStats.set(deg.id, {
        category: deg.category,
        degreeId: deg.id,
        degreeName: deg.name,
        totalLabs: 0,
        startedLabs: 0,
        completedLabs: 0,
        scores: [],
      });
    }
    for (const lab of catalog.labs) {
      const stat = categoryStats.get(lab.degreeId);
      if (!stat) continue;
      stat.totalLabs += 1;
      const enr = enrollmentByLabId.get(lab.id);
      if (enr && enr.status !== 'not_started') {
        stat.startedLabs += 1;
      }
      if (enr?.status === 'completed') {
        stat.completedLabs += 1;
      }
      const best = bestScoreByLabId.get(lab.id);
      if (best !== undefined) {
        stat.scores.push(best);
      }
    }

    const degreeWiseProgress = Array.from(categoryStats.values()).map((s) => ({
      category: s.category,
      degreeId: s.degreeId,
      degreeName: s.degreeName,
      totalLabs: s.totalLabs,
      startedLabs: s.startedLabs,
      completedLabs: s.completedLabs,
      averageScore:
        s.scores.length > 0
          ? Math.round(s.scores.reduce((a, b) => a + b, 0) / s.scores.length)
          : null,
    }));

    const recentlyAccessedLabs = studentRecords.enrollments
      .sort((a, b) => b.lastAccessedAt.localeCompare(a.lastAccessedAt))
      .slice(0, 5)
      .map((e) => {
        const lab = labById.get(e.labId);
        const prog = progressByLabId.get(e.labId);
        const deg = lab ? degreeById.get(lab.degreeId) : undefined;
        const subject = lab ? subjectById.get(lab.subjectId) : undefined;
        return {
          labId: e.labId,
          title: lab?.title ?? 'Practical Lab',
          degreeCategory: deg?.category ?? 'General',
          subjectName: subject?.name ?? '',
          status: e.status,
          progressPercentage: prog?.progressPercentage ?? 0,
          bestScore: bestScoreByLabId.get(e.labId) ?? null,
          lastAccessedAt: e.lastAccessedAt,
        };
      });

    res.json({
      studentId: identity.studentId,
      totalAvailableLabs: catalog.labs.length,
      labsStarted,
      labsInProgress,
      labsCompleted,
      totalSubmissions: studentRecords.submissions.length,
      averageAssessmentScore,
      skillsPractised: Array.from(skillsMap.values()),
      recentAchievements,
      degreeWiseProgress,
      recentlyAccessedLabs,
      storageStatus: catalog.storageStatus,
    });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to compute labs analytics.');
  }
});

/**
 * GET /api/labs
 * Personalized discovery + filtering + search + pagination across all degree programmes.
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const [catalog, studentRecords, agentSession] = await Promise.all([
      loadLabsCatalog(identity, forceRefresh),
      loadStudentLabRecords(identity),
      loadAgentSession(identity.studentId, identity.userId, identity.accessToken),
    ]);

    const profile = agentSession.studentIntelligence?.profile ?? null;
    const profileMatch = matchStudentProfileToCatalog({
      profile,
      degrees: catalog.degrees,
      specializations: catalog.specializations,
    });

    const degreeById = new Map(catalog.degrees.map((d) => [d.id, d]));
    const specById = new Map(catalog.specializations.map((s) => [s.id, s]));
    const subjectById = new Map(catalog.subjects.map((s) => [s.id, s]));
    const enrollmentByLabId = new Map(studentRecords.enrollments.map((e) => [e.labId, e]));
    const progressByLabId = new Map(studentRecords.progress.map((p) => [p.labId, p]));

    const bestScoreByLabId = new Map<string, number>();
    for (const r of studentRecords.assessmentResults) {
      const prev = bestScoreByLabId.get(r.labId) ?? -1;
      if (r.score > prev) bestScoreByLabId.set(r.labId, r.score);
    }

    const qDegreeId = String(req.query.degreeId || '').trim();
    const qSpecId = String(req.query.specializationId || '').trim();
    const qSubjectId = String(req.query.subjectId || '').trim();
    const qDifficulty = String(req.query.difficulty || '').trim();
    const qLabType = String(req.query.labType || '').trim();
    const qStatus = String(req.query.status || 'all').trim();
    const qSearch = String(req.query.search || '').trim().toLowerCase();
    const qTab = String(req.query.tab || 'all').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(36, Math.max(4, Number(req.query.pageSize) || 12));

    const careerTokens = profileMatch.detectedTargetCareer
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !['not', 'set', 'update', 'profile', 'general'].includes(t));

    let enriched = catalog.labs.map((lab) => {
      const degree = degreeById.get(lab.degreeId);
      const spec = specById.get(lab.specializationId);
      const subject = subjectById.get(lab.subjectId);
      const enrollment = enrollmentByLabId.get(lab.id) ?? null;
      const progress = progressByLabId.get(lab.id) ?? null;
      const bestScore = bestScoreByLabId.get(lab.id) ?? null;
      const enrollmentStatus: LabEnrollmentStatus = enrollment?.status ?? 'not_started';

      // Personalization relevance score strictly grounded in the student's actual profile
      let relevanceScore = 0;
      const reasons: string[] = [];
      if (profileMatch.matchedSpecializationId && lab.specializationId === profileMatch.matchedSpecializationId) {
        relevanceScore += 50;
        reasons.push(`Matches ${spec?.name || profileMatch.detectedSpecializationLabel}`);
      }
      if (profileMatch.matchedDegreeId && lab.degreeId === profileMatch.matchedDegreeId) {
        relevanceScore += 30;
        if (reasons.length === 0) {
          reasons.push(`Matches ${degree?.category || profileMatch.detectedDegreeLabel}`);
        }
      }
      if (lab.difficulty === profileMatch.detectedLearningLevel) {
        relevanceScore += 15;
        reasons.push(`${profileMatch.detectedLearningLevel} level`);
      }
      const labText = `${lab.title} ${lab.description} ${subject?.name ?? ''} ${spec?.name ?? ''}`.toLowerCase();
      for (const token of careerTokens) {
        if (labText.includes(token)) {
          relevanceScore += 8;
        }
      }

      return {
        id: lab.id,
        slug: lab.slug,
        title: lab.title,
        description: lab.description,
        degreeId: lab.degreeId,
        degreeName: degree?.name ?? 'General',
        degreeCategory: degree?.category ?? 'General',
        specializationId: lab.specializationId,
        specializationName: spec?.name ?? 'General',
        subjectId: lab.subjectId,
        subjectName: subject?.name ?? 'General',
        semester: subject?.semester ?? '',
        difficulty: lab.difficulty,
        labType: lab.labType,
        labTypeLabel: LAB_TYPE_LABELS[lab.labType],
        estimatedDuration: lab.estimatedDuration,
        toolsRequired: lab.toolsRequired,
        learningObjectives: lab.learningObjectives,
        interactiveMode: lab.interactiveConfig.mode,
        generatedByAi: lab.generatedByAi,
        publicationStatus: lab.publicationStatus,
        enrollmentStatus,
        progressPercentage: progress?.progressPercentage ?? 0,
        bestScore,
        lastAccessedAt: enrollment?.lastAccessedAt ?? null,
        completedAt: enrollment?.completedAt ?? null,
        relevanceScore,
        isRecommended: relevanceScore >= 30,
        recommendationReason: reasons.slice(0, 2).join(' · ') || null,
      };
    });

    // Apply view tab filters
    if (qTab === 'recommended') {
      const matched = enriched.filter((l) => l.relevanceScore >= 30);
      enriched = (matched.length > 0 ? matched : enriched).sort(
        (a, b) => b.relevanceScore - a.relevanceScore
      );
    } else if (qTab === 'in_progress') {
      enriched = enriched.filter(
        (l) => l.enrollmentStatus === 'in_progress' || l.enrollmentStatus === 'submitted'
      );
    } else if (qTab === 'completed') {
      enriched = enriched.filter((l) => l.enrollmentStatus === 'completed');
    } else if (qTab === 'recent') {
      enriched = enriched
        .filter((l) => Boolean(l.lastAccessedAt))
        .sort((a, b) => (b.lastAccessedAt || '').localeCompare(a.lastAccessedAt || ''));
    } else {
      enriched = enriched.sort((a, b) => b.relevanceScore - a.relevanceScore);
    }

    // Apply explicit facet filters
    if (qDegreeId) {
      enriched = enriched.filter((l) => l.degreeId === qDegreeId);
    }
    if (qSpecId) {
      enriched = enriched.filter((l) => l.specializationId === qSpecId);
    }
    if (qSubjectId) {
      enriched = enriched.filter((l) => l.subjectId === qSubjectId);
    }
    if (qDifficulty && qDifficulty !== 'all') {
      enriched = enriched.filter((l) => l.difficulty === qDifficulty);
    }
    if (qLabType && qLabType !== 'all') {
      enriched = enriched.filter((l) => l.labType === qLabType);
    }
    if (qStatus && qStatus !== 'all') {
      enriched = enriched.filter((l) => l.enrollmentStatus === qStatus);
    }
    if (qSearch) {
      enriched = enriched.filter((l) =>
        `${l.title} ${l.description} ${l.degreeName} ${l.degreeCategory} ${l.specializationName} ${l.subjectName} ${l.labTypeLabel}`
          .toLowerCase()
          .includes(qSearch)
      );
    }

    const totalCount = enriched.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;
    const paginated = enriched.slice(offset, offset + pageSize);

    res.json({
      labs: paginated,
      totalCount,
      page: safePage,
      pageSize,
      totalPages,
      profileContext: profileMatch,
      storageStatus: catalog.storageStatus,
    });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to fetch labs list.');
  }
});

/**
 * POST /api/labs/generate
 * Generates a structured practical lab with Gemini AI, validates with Zod, deduplicates, and saves to Supabase.
 */
router.post('/generate', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const parsed = GenerateLabInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid lab generation parameters.',
      });
      return;
    }

    const [catalog, agentSession] = await Promise.all([
      loadLabsCatalog(identity),
      loadAgentSession(identity.studentId, identity.userId, identity.accessToken),
    ]);

    const degree = catalog.degrees.find((d) => d.id === parsed.data.degreeId);
    const specialization = catalog.specializations.find((s) => s.id === parsed.data.specializationId);
    const subject = catalog.subjects.find((s) => s.id === parsed.data.subjectId);

    if (!degree || !specialization || !subject) {
      res.status(404).json({
        error: 'Selected degree, specialization, or subject was not found in the catalog.',
      });
      return;
    }

    const targetCareerRole =
      agentSession.studentIntelligence?.profile?.targetCareerRole ||
      agentSession.studentIntelligence?.profile?.careerAspirations?.desiredJobRoles?.[0] ||
      undefined;

    const { data: generated, modelUsed } = await generateStructuredLabWithGemini({
      degree,
      specialization,
      subject,
      difficulty: parsed.data.difficulty,
      labType: parsed.data.labType,
      topicFocus: parsed.data.topicFocus,
      targetCareerRole,
    });

    const labId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const totalMarks = generated.questions.reduce((acc, q) => acc + q.marks, 0) || 100;

    const newLab: LabRecord = {
      id: labId,
      slug: buildGeneratedLabSlug(generated.title, specialization.slug),
      title: generated.title,
      description: generated.description,
      degreeId: degree.id,
      specializationId: specialization.id,
      subjectId: subject.id,
      difficulty: parsed.data.difficulty,
      labType: parsed.data.labType,
      learningObjectives: generated.learningObjectives,
      instructions: generated.instructions,
      practicalTask: generated.practicalTask,
      expectedOutcome: generated.expectedOutcome,
      toolsRequired: generated.toolsRequired,
      hints: generated.hints,
      interactiveConfig: generated.interactiveConfig,
      assessmentConfig: {
        passingScore: 60,
        totalMarks,
        hasObjectiveQuestions: generated.questions.some((q) => q.type === 'mcq'),
        hasPracticalRubric: true,
      },
      estimatedDuration: generated.estimatedDuration,
      generatedByAi: true,
      publicationStatus: parsed.data.publishImmediately === false ? 'pending_review' : 'published',
      createdBy: identity.userId ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const newSteps: LabStepRecord[] = generated.steps.map((s, idx) => ({
      id: crypto.randomUUID(),
      labId,
      stepNumber: idx + 1,
      title: s.title,
      instructions: s.instructions,
      expectedOutcome: s.expectedOutcome,
      hint: s.hint,
    }));

    const newAssessment: LabAssessmentRecord = {
      id: crypto.randomUUID(),
      labId,
      questions: generated.questions,
      evaluationRubric: generated.evaluationRubric,
      totalMarks,
      passingScore: 60,
    };

    const { savedLab, deduplicated } = await saveGeneratedLabRecord({
      lab: newLab,
      steps: newSteps,
      assessment: newAssessment,
    });

    res.status(deduplicated ? 200 : 201).json({
      lab: savedLab,
      steps: newSteps,
      assessment: sanitizeAssessmentForStudent(newAssessment),
      degree,
      specialization,
      subject,
      deduplicated,
      modelUsed,
    });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to generate custom practical lab.');
  }
});

/**
 * GET /api/labs/:labId
 * Returns complete lab workspace details with sanitized assessment (answer keys stripped).
 */
router.get('/:labId', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const labId = String(req.params.labId || '').trim();
    if (!labId) {
      res.status(400).json({ error: 'Lab ID is required.' });
      return;
    }

    const detail = await loadLabDetailById(labId, identity);
    if (!detail) {
      res.status(404).json({ error: 'Requested laboratory was not found.' });
      return;
    }

    res.json({
      lab: detail.lab,
      steps: detail.steps,
      assessment: sanitizeAssessmentForStudent(detail.assessment),
      degree: detail.degree,
      specialization: detail.specialization,
      subject: detail.subject,
      enrollment: detail.enrollment,
      progress: detail.progress,
      submissions: detail.submissions,
      assessmentResults: detail.assessmentResults,
      storageStatus: await checkSupabaseLabsReady(),
    });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to load laboratory details.');
  }
});

/**
 * POST /api/labs/:labId/start
 * Enrolls student in a lab (status = 'in_progress', NEVER marks completed just for opening).
 */
router.post('/:labId/start', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const labId = String(req.params.labId || '').trim();
    const detail = await loadLabDetailById(labId, identity);
    if (!detail) {
      res.status(404).json({ error: 'Laboratory not found.' });
      return;
    }

    const { enrollment, progress } = await startOrTouchLabEnrollment(detail.lab.id, identity);
    res.json({ enrollment, progress });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to start laboratory enrollment.');
  }
});

/**
 * POST /api/labs/:labId/progress
 * Persists completed step indices and interactive workspace state (caps at 90% until passed).
 */
router.post('/:labId/progress', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const labId = String(req.params.labId || '').trim();
    const parsed = ProgressUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid progress payload.',
      });
      return;
    }

    const detail = await loadLabDetailById(labId, identity);
    if (!detail) {
      res.status(404).json({ error: 'Laboratory not found.' });
      return;
    }

    const { progress, enrollment } = await saveStudentLabProgress({
      labId: detail.lab.id,
      totalSteps: detail.steps.length,
      completedSteps: parsed.data.completedSteps,
      workspaceState: parsed.data.workspaceState,
      identity,
    });

    res.json({ progress, enrollment });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to save laboratory progress.');
  }
});

/**
 * POST /api/labs/:labId/assistant
 * Contextual Gemini AI Lab Assistant (Socratic guidance, hints without spoiling final answer).
 */
router.post('/:labId/assistant', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const labId = String(req.params.labId || '').trim();
    const parsed = AssistantRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please enter a valid question for the Lab Assistant.',
      });
      return;
    }

    const [detail, agentSession] = await Promise.all([
      loadLabDetailById(labId, identity),
      loadAgentSession(identity.studentId, identity.userId, identity.accessToken),
    ]);
    if (!detail) {
      res.status(404).json({ error: 'Laboratory not found.' });
      return;
    }

    const prof = agentSession.studentIntelligence?.profile;
    const studentLearningLevel =
      prof?.learningLevelPreference || prof?.currentSkillLevel || detail.lab.difficulty;
    const targetCareerRole =
      prof?.targetCareerRole || prof?.careerAspirations?.desiredJobRoles?.[0] || undefined;

    const { reply, modelUsed } = await askLabAssistantWithGemini({
      lab: detail.lab,
      degreeName: detail.degree?.name ?? 'General Degree',
      specializationName: detail.specialization?.name ?? 'General Specialization',
      subjectName: detail.subject?.name ?? 'General Subject',
      steps: detail.steps,
      activeStepNumber: parsed.data.activeStepNumber,
      studentMessage: parsed.data.message,
      chatHistory: parsed.data.chatHistory,
      workspaceDraft: parsed.data.workspaceDraft,
      studentLearningLevel,
      targetCareerRole,
    });

    res.json({ reply, modelUsed });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Lab Assistant could not respond right now.');
  }
});

/**
 * POST /api/labs/:labId/submit
 * Grades deterministic MCQs + Gemini practical rubric evaluation, prevents duplicate submissions,
 * marks completed ONLY when passed >= passingScore, and syncs verified/demonstrated skill progress.
 */
router.post('/:labId/submit', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const labId = String(req.params.labId || '').trim();
    const parsed = LabSubmissionInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid lab submission payload.',
      });
      return;
    }

    const detail = await loadLabDetailById(labId, identity);
    if (!detail || !detail.assessment) {
      res.status(404).json({ error: 'Laboratory or its assessment was not found.' });
      return;
    }

    const fingerprint = computeLabSubmissionFingerprint({
      labId: detail.lab.id,
      practicalResponse: parsed.data.practicalResponse,
      mcqAnswers: parsed.data.mcqAnswers,
      shortAnswers: parsed.data.shortAnswers,
    });

    // Check duplicate submission FIRST before invoking Gemini AI
    const existingDup = detail.submissions.find((s) => s.submissionFingerprint === fingerprint);
    if (existingDup) {
      const existingResult = detail.assessmentResults[0] ?? null;
      res.json({
        duplicate: true,
        message: 'Identical submission already graded. Modify your solution to submit a new attempt.',
        submission: existingDup,
        assessmentResult: existingResult,
        enrollment: detail.enrollment,
        progress: detail.progress,
      });
      return;
    }

    const evaluation = await evaluateLabSubmissionAndAssessment({
      lab: detail.lab,
      assessment: detail.assessment,
      degreeName: detail.degree?.name ?? 'General Degree',
      specializationName: detail.specialization?.name ?? 'General Specialization',
      mcqAnswers: parsed.data.mcqAnswers,
      shortAnswers: parsed.data.shortAnswers,
      practicalResponse: parsed.data.practicalResponse,
      workspaceSnapshot: parsed.data.workspaceSnapshot,
    });

    const nowIso = new Date().toISOString();
    const submission: LabSubmissionRecord = {
      id: crypto.randomUUID(),
      userId: identity.userId ?? null,
      studentId: identity.studentId,
      labId: detail.lab.id,
      submissionContent: {
        practicalResponse: parsed.data.practicalResponse,
        workspaceSnapshot: parsed.data.workspaceSnapshot,
        shortAnswers: parsed.data.shortAnswers,
      },
      submissionFingerprint: fingerprint,
      score: evaluation.totalScore,
      passed: evaluation.passed,
      feedback: evaluation.feedback,
      rubricBreakdown: evaluation.rubricBreakdown,
      submittedAt: nowIso,
    };

    const assessmentResult: LabAssessmentResultRecord = {
      id: crypto.randomUUID(),
      userId: identity.userId ?? null,
      studentId: identity.studentId,
      labId: detail.lab.id,
      answers: {
        mcqAnswers: parsed.data.mcqAnswers,
        shortAnswers: parsed.data.shortAnswers,
        practicalResponse: parsed.data.practicalResponse,
      },
      objectiveScore: evaluation.objectiveScore,
      subjectiveScore: evaluation.subjectiveScore,
      score: evaluation.totalScore,
      totalMarks: evaluation.totalMarks,
      passed: evaluation.passed,
      feedback: evaluation.feedback,
      questionBreakdown: evaluation.questionBreakdown,
      areasForImprovement: evaluation.areasForImprovement,
      completedAt: nowIso,
    };

    const persisted = await persistGradedLabSubmission({
      identity,
      labId: detail.lab.id,
      totalSteps: detail.steps.length,
      submission,
      assessmentResult,
    });

    // Sync real verified/demonstrated skill progress into unified student intelligence session
    let updatedSession = await loadAgentSession(
      identity.studentId,
      identity.userId,
      identity.accessToken
    );
    const intel = updatedSession.studentIntelligence ?? createEmptyStudentIntelligence();
    const skillName = detail.subject?.name || detail.specialization?.name || detail.lab.title;

    const nextSkills = upsertStudentSkills(intel.skillProfile, [
      {
        skillName,
        category: detail.degree?.category || 'Practical Lab',
        engineeringBranch: intel.profile?.engineeringBranch,
        demonstratedScore: evaluation.totalScore,
        verifiedScore: evaluation.passed && evaluation.totalScore >= 72 ? evaluation.totalScore : 0,
        status:
          evaluation.passed && evaluation.totalScore >= 72
            ? 'verified'
            : evaluation.totalScore >= 60
              ? 'demonstrated'
              : 'developing',
        evidenceSource: `Lab: ${detail.lab.title} (${evaluation.totalScore}%)`,
      },
    ]);

    updatedSession.studentIntelligence = {
      ...intel,
      skillProfile: nextSkills,
    };

    const snapshot = computeAutonomousProgressSnapshot(
      updatedSession,
      `Lab Submission: ${detail.lab.title}`
    );
    updatedSession.studentIntelligence.latestProgress = snapshot;
    updatedSession.studentIntelligence.progressSnapshots = [
      snapshot,
      ...(updatedSession.studentIntelligence.progressSnapshots ?? []),
    ].slice(0, 20);

    updatedSession = appendSessionActivity(
      updatedSession,
      'practical_assessment',
      `Lab Graded: ${detail.lab.title} (${evaluation.totalScore}%)`,
      evaluation.passed
        ? `Passed practical lab in ${detail.degree?.category ?? 'General'} · ${detail.subject?.name ?? ''}.`
        : `Submitted practical lab (${evaluation.totalScore}%). Review rubric feedback and revise.`,
      evaluation.passed ? 'completed' : 'warning',
      'evaluateLabSubmissionAndAssessment'
    );

    await saveAgentSession(updatedSession, identity.accessToken);

    // Non-blocking n8n workflow orchestration hooks
    const n8nStudentContext = buildN8nStudentContext({
      studentId: identity.studentId,
      profile: updatedSession.studentIntelligence?.profile ?? undefined,
      explicitTargetCareerRole:
        updatedSession.studentIntelligence?.profile?.targetCareerRole ||
        detail.specialization?.name,
      explicitLearningLevel: detail.lab.difficulty,
    });

    dispatchN8nWorkflowBackground({
      workflowType: 'practical_assessment',
      eventType: 'universal_lab_graded',
      studentContext: n8nStudentContext,
      summary: `Universal Lab "${detail.lab.title}" graded at ${evaluation.totalScore}% (${evaluation.passed ? 'Passed' : 'Needs Revision'}).`,
      dedupKey: `lab:${detail.lab.id}:${fingerprint}`,
      payload: {
        labId: detail.lab.id,
        labTitle: detail.lab.title,
        degree: detail.degree?.name,
        specialization: detail.specialization?.name,
        subject: detail.subject?.name,
        score: evaluation.totalScore,
        passed: evaluation.passed,
      },
    });

    dispatchN8nWorkflowBackground({
      workflowType: 'student_notification',
      eventType: 'lab_feedback_ready',
      studentContext: n8nStudentContext,
      summary: `Lab feedback ready for "${detail.lab.title}" (${evaluation.totalScore}%).`,
      dedupKey: `lab-notify:${detail.lab.id}:${fingerprint}`,
      payload: {
        labId: detail.lab.id,
        labTitle: detail.lab.title,
        score: evaluation.totalScore,
        passed: evaluation.passed,
      },
    });

    res.json({
      duplicate: false,
      submission,
      assessmentResult,
      enrollment: persisted.enrollment,
      progress: persisted.progress,
      modelUsed: evaluation.modelUsed,
      session: updatedSession,
    });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to evaluate laboratory submission.');
  }
});

/**
 * PATCH /api/labs/:labId/publication
 * Admin-only workflow to publish, archive, or mark a lab pending review.
 */
router.patch('/:labId/publication', async (req: Request, res: Response) => {
  try {
    const identity = await resolveAuthenticatedStudent(req);
    const parsed = UpdatePublicationSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid publication status.' });
      return;
    }

    // Strict admin check: verify app_metadata.role === 'admin' from Supabase Auth
    let isAdmin = false;
    if (identity.authenticated && identity.accessToken) {
      const admin = getSupabaseAdminClient();
      if (admin) {
        const { data } = await admin.auth.getUser(identity.accessToken);
        const role = data.user?.app_metadata?.role;
        if (role === 'admin' || role === 'super_admin') {
          isAdmin = true;
        }
      }
    }

    if (!isAdmin) {
      res.status(403).json({
        error: 'Admin privileges are required to modify laboratory publication status.',
      });
      return;
    }

    const labId = String(req.params.labId || '').trim();
    const updated = await updateLabPublicationStatus({
      labId,
      status: parsed.data.status,
    });
    if (!updated) {
      res.status(404).json({ error: 'Laboratory not found.' });
      return;
    }

    res.json({ lab: updated });
  } catch (err) {
    sendAuthOrServerError(res, err, 'Failed to update laboratory publication status.');
  }
});

export default router;
