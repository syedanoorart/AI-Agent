import crypto from 'crypto';
import type {
  AiRecommendationRecord,
  AssessmentHistoryRecord,
  CircuitSubmissionRecord,
  CoreLabSubmissionRecord,
  EngineeringBranchId,
  LearningResourceItem,
  LearningTaskRecord,
  PersistedAgentSession,
  ProgressSnapshot,
  ProjectSubmissionRecord,
  SkillVerificationStatus,
  StudentIntelligenceState,
  StudentSkillRecord,
} from '../lib/schemas.ts';
import { resolveBranchContext } from '../lib/engineeringBranches.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';

/**
 * Student Memory, 4-Tier Epistemic Skill Reconciliation & Autonomous Progress Monitor
 *
 * Implements the Observe, Remember, and Autonomous Progress Monitoring pillars:
 * - Strictly separates Verified (evaluated project/circuit proof), Demonstrated
 *   (practical assessment score >= 70), Self-Reported (resume/profile claim only),
 *   and Developing (tested < 70 or actively targeted by tasks/gaps).
 * - Never invents completed projects, assessment attempts, or verified skills.
 * - Continuously compares historical vs current performance to compute real deltas.
 */

export function createEmptyStudentIntelligence(): StudentIntelligenceState {
  return {
    profile: null,
    skillProfile: [],
    assessmentHistory: [],
    projectSubmissions: [],
    circuitSubmissions: [],
    coreLabSubmissions: [],
    savedResources: [],
    roadmapProgress: null,
    activeProjectMilestones: {},
    learningTasks: [],
    aiRecommendations: [],
    progressSnapshots: [],
    latestProgress: null,
    careerReadinessReport: null,
  };
}

export function computeDedupFingerprint(parts: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(parts))
    .digest('hex')
    .slice(0, 32);
}

export function normalizeSkillKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Reconciles incoming skill evidence into the student's 4-tier skill profile without
 * duplicating skills or fabricating verification.
 */
export function upsertStudentSkills(
  existing: StudentSkillRecord[],
  updates: Array<{
    skillName: string;
    category?: string;
    engineeringBranch?: EngineeringBranchId;
    status?: SkillVerificationStatus;
    claimedScore?: number;
    demonstratedScore?: number;
    verifiedScore?: number;
    evidenceSource: string;
  }>
): StudentSkillRecord[] {
  const byKey = new Map<string, StudentSkillRecord>();
  for (const item of existing) {
    byKey.set(normalizeSkillKey(item.skillName), { ...item });
  }

  const now = new Date().toISOString();

  for (const incoming of updates) {
    const trimmed = incoming.skillName.trim();
    if (!trimmed) continue;
    const key = normalizeSkillKey(trimmed);
    const prev = byKey.get(key);

    // Never assign arbitrary percentages to unassessed self-reported or learning-interest skills
    const demonstratedScore =
      incoming.demonstratedScore !== undefined
        ? incoming.demonstratedScore
        : (prev?.demonstratedScore ?? 0);
    const verifiedScore = Math.max(prev?.verifiedScore ?? 0, incoming.verifiedScore ?? 0);
    const claimedScore = 0;

    // Epistemic promotion rule:
    // 1. verified: proven via evaluated practical project submission (>= 72)
    // 2. demonstrated: proven in a graded practical assessment (>= 70)
    // 3. developing: tested below 70 OR flagged as an active gap/learning target
    // 4. self_reported: claimed on resume/profile with no practical test yet
    let resolvedStatus: SkillVerificationStatus = incoming.status ?? prev?.status ?? 'self_reported';
    if (verifiedScore >= 72) {
      resolvedStatus = 'verified';
    } else if (demonstratedScore >= 70) {
      resolvedStatus = prev?.status === 'verified' ? 'verified' : 'demonstrated';
    } else if (demonstratedScore > 0 && demonstratedScore < 70) {
      resolvedStatus = 'developing';
    } else if (incoming.status === 'developing') {
      resolvedStatus = prev?.status === 'verified' || prev?.status === 'demonstrated'
        ? prev.status
        : 'developing';
    } else if (!prev) {
      resolvedStatus = incoming.status ?? 'self_reported';
    }

    byKey.set(key, {
      skillName: prev?.skillName ?? trimmed,
      category: incoming.category ?? prev?.category ?? 'General',
      engineeringBranch: incoming.engineeringBranch ?? prev?.engineeringBranch,
      status: resolvedStatus,
      claimedScore: Math.round(Math.min(100, Math.max(0, claimedScore))),
      demonstratedScore: Math.round(Math.min(100, Math.max(0, demonstratedScore))),
      verifiedScore: Math.round(Math.min(100, Math.max(0, verifiedScore))),
      evidenceSource: incoming.evidenceSource || prev?.evidenceSource || 'Workspace record',
      lastEvaluatedAt: now,
    });
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const rank: Record<SkillVerificationStatus, number> = {
      verified: 0,
      demonstrated: 1,
      developing: 2,
      self_reported: 3,
    };
    return rank[a.status] - rank[b.status] || b.verifiedScore - a.verifiedScore || b.demonstratedScore - a.demonstratedScore;
  });
}

/**
 * Computes an autonomous longitudinal progress snapshot from REAL persisted history.
 */
export function computeAutonomousProgressSnapshot(
  session: PersistedAgentSession,
  triggerEvent: string
): ProgressSnapshot {
  const intel = session.studentIntelligence ?? createEmptyStudentIntelligence();
  const history = intel.assessmentHistory;

  const latestAttempt = history[0] ?? null;
  const previousAttempt = history[1] ?? null;

  const currentAssessmentScore = latestAttempt ? latestAttempt.percentage : null;
  const previousAssessmentScore = previousAttempt ? previousAttempt.percentage : null;
  const scoreDelta =
    currentAssessmentScore !== null && previousAssessmentScore !== null
      ? currentAssessmentScore - previousAssessmentScore
      : null;

  let trend: ProgressSnapshot['trend'] = 'baseline';
  if (scoreDelta !== null) {
    if (scoreDelta >= 3) trend = 'improving';
    else if (scoreDelta <= -3) trend = 'declining';
    else trend = 'steady';
  }

  // Compare per-skill improvement between earliest/previous attempt and latest attempt
  const weakAreaImprovements: ProgressSnapshot['weakAreaImprovements'] = [];
  if (latestAttempt && history.length >= 2) {
    const priorSkillScores = new Map<string, number>();
    for (let i = history.length - 1; i >= 1; i--) {
      for (const s of history[i].demonstratedSkills) {
        priorSkillScores.set(normalizeSkillKey(s.skill), s.score);
      }
    }
    for (const currentSkill of latestAttempt.demonstratedSkills) {
      const prevScore = priorSkillScores.get(normalizeSkillKey(currentSkill.skill));
      if (prevScore !== undefined && (prevScore < 72 || currentSkill.score !== prevScore)) {
        weakAreaImprovements.push({
          skill: currentSkill.skill,
          previousScore: prevScore,
          currentScore: currentSkill.score,
          delta: currentSkill.score - prevScore,
        });
      }
    }
  }

  const skills = intel.skillProfile;
  const verifiedSkillsCount = skills.filter((s) => s.status === 'verified').length;
  const demonstratedSkillsCount = skills.filter((s) => s.status === 'demonstrated').length;
  const selfReportedSkillsCount = skills.filter((s) => s.status === 'self_reported').length;
  const developingSkillsCount = skills.filter((s) => s.status === 'developing').length;

  const completedProjectsCount = intel.projectSubmissions.filter(
    (p) => p.evaluation.passedVerificationBar
  ).length;

  const remainingGaps = new Set<string>();
  for (const s of skills) {
    if (s.status === 'developing') remainingGaps.add(s.skillName);
  }
  if (session.memory.skillGapReport?.items) {
    for (const g of session.memory.skillGapReport.items) {
      if (g.category !== 'proven-in-demand') remainingGaps.add(g.skill);
    }
  }
  if (latestAttempt?.weaknesses) {
    for (const w of latestAttempt.weaknesses) {
      remainingGaps.add(w);
    }
  }

  return {
    id: `prog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    triggerEvent,
    previousAssessmentScore,
    currentAssessmentScore,
    scoreDelta,
    trend,
    verifiedSkillsCount,
    demonstratedSkillsCount,
    selfReportedSkillsCount,
    developingSkillsCount,
    completedProjectsCount,
    weakAreaImprovements: weakAreaImprovements.slice(0, 6),
    remainingGaps: Array.from(remainingGaps).slice(0, 8),
    recordedAt: new Date().toISOString(),
  };
}

/**
 * Determines the recommended adaptive difficulty for the student's next assessment
 * based strictly on real previous assessment performance and skill level.
 */
export function determineAdaptiveDifficulty(
  session: PersistedAgentSession
): {
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  rationale: string;
} {
  const intel = session.studentIntelligence ?? createEmptyStudentIntelligence();
  const latest = intel.assessmentHistory[0];

  if (latest) {
    if (latest.percentage >= 82) {
      return {
        difficulty: 'Advanced',
        rationale: `Increasing difficulty to Advanced because the student scored ${latest.percentage}% on their most recent assessment (${latest.completedAt}).`,
      };
    }
    if (latest.percentage < 58) {
      return {
        difficulty: 'Foundational',
        rationale: `Adjusting difficulty to Foundational to reinforce core concepts after scoring ${latest.percentage}% on the previous assessment.`,
      };
    }
    return {
      difficulty: 'Intermediate',
      rationale: `Maintaining Intermediate practical rigor based on the student's ${latest.percentage}% score while probing identified weak skills.`,
    };
  }

  const level = intel.profile?.currentSkillLevel ?? 'Intermediate';
  if (level === 'Beginner') {
    return {
      difficulty: 'Foundational',
      rationale: 'Starting at Foundational difficulty aligned to the student profile skill level (no prior assessments yet).',
    };
  }
  if (level === 'Advanced') {
    return {
      difficulty: 'Advanced',
      rationale: 'Starting at Advanced difficulty aligned to the student profile skill level (no prior assessments yet).',
    };
  }
  return {
    difficulty: 'Intermediate',
    rationale: 'Starting at Intermediate baseline difficulty (no prior assessment history recorded yet).',
  };
}

export function appendAssessmentHistoryDedup(
  history: AssessmentHistoryRecord[],
  record: AssessmentHistoryRecord
): { history: AssessmentHistoryRecord[]; inserted: boolean } {
  if (history.some((h) => h.fingerprint === record.fingerprint)) {
    return { history, inserted: false };
  }
  return {
    history: [record, ...history].slice(0, 20),
    inserted: true,
  };
}

export function appendProjectSubmissionDedup(
  submissions: ProjectSubmissionRecord[],
  record: ProjectSubmissionRecord
): { submissions: ProjectSubmissionRecord[]; inserted: boolean } {
  if (submissions.some((s) => s.fingerprint === record.fingerprint)) {
    return { submissions, inserted: false };
  }
  return {
    submissions: [record, ...submissions].slice(0, 20),
    inserted: true,
  };
}

export function appendCircuitSubmissionDedup(
  submissions: CircuitSubmissionRecord[],
  record: CircuitSubmissionRecord
): { submissions: CircuitSubmissionRecord[]; inserted: boolean } {
  if (submissions.some((s) => s.fingerprint === record.fingerprint)) {
    return { submissions, inserted: false };
  }
  return {
    submissions: [record, ...submissions].slice(0, 20),
    inserted: true,
  };
}

export function appendCoreLabSubmissionDedup(
  submissions: CoreLabSubmissionRecord[],
  record: CoreLabSubmissionRecord
): { submissions: CoreLabSubmissionRecord[]; inserted: boolean } {
  if (submissions.some((s) => s.fingerprint === record.fingerprint)) {
    return { submissions, inserted: false };
  }
  return {
    submissions: [record, ...submissions].slice(0, 20),
    inserted: true,
  };
}

export function toggleSavedResourceDedup(
  existing: LearningResourceItem[],
  item: LearningResourceItem
): { resources: LearningResourceItem[]; saved: boolean } {
  const key =
    item.resourceKey ||
    `${normalizeSkillKey(item.title)}::${item.url.trim().toLowerCase()}`;
  const alreadyExists = existing.some(
    (r) =>
      (r.resourceKey && r.resourceKey === key) ||
      (normalizeSkillKey(r.title) === normalizeSkillKey(item.title) &&
        r.url.trim().toLowerCase() === item.url.trim().toLowerCase())
  );
  if (alreadyExists) {
    return {
      resources: existing.filter(
        (r) =>
          !(
            (r.resourceKey && r.resourceKey === key) ||
            (normalizeSkillKey(r.title) === normalizeSkillKey(item.title) &&
              r.url.trim().toLowerCase() === item.url.trim().toLowerCase())
          )
      ),
      saved: false,
    };
  }
  return {
    resources: [
      { ...item, resourceKey: key, savedAt: new Date().toISOString() },
      ...existing,
    ].slice(0, 40),
    saved: true,
  };
}

export function upsertLearningTasksDedup(
  existing: LearningTaskRecord[],
  incoming: Array<{
    title: string;
    description?: string;
    skillFocus: string;
    engineeringBranch?: EngineeringBranchId;
    priority?: 'Critical' | 'High' | 'Moderate';
    estimatedHours?: string;
  }>
): { tasks: LearningTaskRecord[]; addedCount: number } {
  const byKey = new Map<string, LearningTaskRecord>();
  for (const t of existing) {
    byKey.set(t.taskKey, t);
  }

  let addedCount = 0;
  const now = new Date().toISOString();

  for (const item of incoming) {
    const taskKey = normalizeSkillKey(`${item.skillFocus}::${item.title}`).slice(0, 120);
    if (byKey.has(taskKey)) continue;
    byKey.set(taskKey, {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      taskKey,
      title: item.title.trim(),
      description: (item.description ?? '').trim(),
      skillFocus: item.skillFocus.trim(),
      engineeringBranch: item.engineeringBranch,
      priority: item.priority ?? 'High',
      estimatedHours: item.estimatedHours ?? '2-4 hrs',
      status: 'pending',
      createdByAgent: true,
      createdAt: now,
    });
    addedCount += 1;
  }

  return {
    tasks: Array.from(byKey.values()).slice(0, 40),
    addedCount,
  };
}

export function recordAiRecommendation(
  existing: AiRecommendationRecord[],
  entry: Omit<AiRecommendationRecord, 'id' | 'createdAt'>
): AiRecommendationRecord[] {
  const rec: AiRecommendationRecord = {
    ...entry,
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  return [rec, ...existing].slice(0, 30);
}

/**
 * Builds the strictly factual persistent memory context injected into Gemini
 * before reasoning or recommending actions.
 */
export function buildAgentMemoryContext(session: PersistedAgentSession): Record<string, unknown> {
  const intel = session.studentIntelligence ?? createEmptyStudentIntelligence();
  const branchCtx = resolveBranchContext(
    intel.profile?.engineeringBranch ?? session.memory.engineeringBranch,
    intel.profile?.customBranchName,
    intel.profile?.customSkillCategories
  );
  const adaptiveDiff = determineAdaptiveDifficulty(session);

  const verifiedSkills = intel.skillProfile
    .filter((s) => s.status === 'verified')
    .map((s) => ({ skill: s.skillName, verifiedScore: s.verifiedScore, evidence: s.evidenceSource }));
  const demonstratedSkills = intel.skillProfile
    .filter((s) => s.status === 'demonstrated')
    .map((s) => ({ skill: s.skillName, demonstratedScore: s.demonstratedScore }));
  const selfReportedSkills = intel.skillProfile
    .filter((s) => s.status === 'self_reported')
    .map((s) => ({ skill: s.skillName, claimedScore: s.claimedScore }));
  const developingSkills = intel.skillProfile
    .filter((s) => s.status === 'developing')
    .map((s) => ({
      skill: s.skillName,
      demonstratedScore: s.demonstratedScore,
      evidence: s.evidenceSource,
    }));

  const academicCtx = resolveUniversalAcademicContext(intel.profile);

  return {
    universalAcademicProfile: {
      academicCategory: academicCtx.categoryName,
      degree: academicCtx.degree,
      discipline: academicCtx.discipline,
      specialisation: academicCtx.specialisation || 'General',
      isEngineering: academicCtx.isEngineering,
      skillCategories: academicCtx.skillCategories,
      typicalTools: academicCtx.typicalTools,
      targetCareerRoles: academicCtx.targetCareerRoles,
      existingSelfReportedSkills: academicCtx.existingSkills,
      learningInterests: academicCtx.learningInterests,
      careerAspirations: intel.profile?.careerAspirations ?? null,
    },
    engineeringDiscipline: {
      branchId: branchCtx.id,
      branchName: academicCtx.isEngineering ? branchCtx.displayName : academicCtx.displayLabel,
      skillCategories: academicCtx.skillCategories,
      typicalToolsAndHardware: academicCtx.typicalTools,
    },
    studentProfile: intel.profile
      ? {
          fullName: intel.profile.fullName,
          degree: intel.profile.degree,
          academicCategory: academicCtx.categoryName,
          discipline: academicCtx.discipline,
          specialisation: academicCtx.specialisation,
          academicYear: intel.profile.academicYear || intel.profile.semester || 'Not specified',
          graduationStatus: intel.profile.graduationStatus || 'Studying',
          semester: intel.profile.semester || 'Not specified',
          university: intel.profile.university,
          country: intel.profile.country || 'Not specified',
          currentSkillLevel: intel.profile.currentSkillLevel,
          technicalInterests: intel.profile.technicalInterests,
          learningInterests: intel.profile.learningInterests ?? [],
          careerGoals: academicCtx.careerGoalsSummary || intel.profile.careerGoals,
          weeklyStudyHours: intel.profile.weeklyStudyHours,
          onboardingCompleted: Boolean(intel.profile.onboardingCompleted),
        }
      : 'Not yet persisted in student_profiles',
    epistemicSkillInventory: {
      verifiedSkills,
      demonstratedInAssessments: demonstratedSkills,
      selfReportedOnly: selfReportedSkills,
      stillDeveloping: developingSkills,
    },
    assessmentHistorySummary: {
      totalCompletedAttempts: intel.assessmentHistory.length,
      adaptiveNextDifficulty: adaptiveDiff,
      recentAttempts: intel.assessmentHistory.slice(0, 4).map((a) => ({
        completedAt: a.completedAt,
        branch: a.engineeringBranch,
        difficulty: a.difficultyLevel,
        percentage: a.percentage,
        dimensionScores: a.dimensionScores,
        strengths: a.strengths,
        weaknesses: a.weaknesses,
      })),
    },
    projectHistorySummary: {
      evaluatedSubmissionsCount: intel.projectSubmissions.length,
      completedAndPassedProjects: intel.projectSubmissions
        .filter((p) => p.evaluation.passedVerificationBar)
        .map((p) => ({
          title: p.projectTitle,
          score: p.evaluation.overallScore,
          verifiedSkills: p.evaluation.verifiedSkillsEarned.map((v) => v.skill),
          evaluatedAt: p.evaluatedAt,
        })),
      activeMilestoneCompletion: intel.activeProjectMilestones,
    },
    hardwareCircuitLabsSummary: {
      evaluatedCircuitSubmissionsCount: (intel.circuitSubmissions ?? []).length,
      recentLabs: (intel.circuitSubmissions ?? []).slice(0, 3).map((c) => ({
        exerciseTitle: c.exerciseTitle,
        category: c.circuitCategory,
        score: c.evaluation.overallScore,
        passedBar: c.evaluation.passedVerificationBar,
        detectedErrorCount: c.evaluation.detectedErrors.length,
        evaluatedAt: c.evaluatedAt,
      })),
    },
    coreEngineeringLabsSummary: {
      evaluatedCoreLabsCount: (intel.coreLabSubmissions ?? []).length,
      recentLabs: (intel.coreLabSubmissions ?? []).slice(0, 3).map((c) => ({
        exerciseTitle: c.exerciseTitle,
        category: c.labCategory,
        score: c.evaluation.overallScore,
        passedBar: c.evaluation.passedVerificationBar,
        detectedErrorCount: c.evaluation.detectedErrors.length,
        evaluatedAt: c.evaluatedAt,
      })),
    },
    savedLearningResourcesCount: (intel.savedResources ?? []).length,
    learningTasksSummary: {
      pendingCount: intel.learningTasks.filter((t) => t.status !== 'completed').length,
      completedCount: intel.learningTasks.filter((t) => t.status === 'completed').length,
      activeTasks: intel.learningTasks.slice(0, 6).map((t) => ({
        title: t.title,
        skillFocus: t.skillFocus,
        status: t.status,
        priority: t.priority,
      })),
    },
    previousAiRecommendations: intel.aiRecommendations.slice(0, 6).map((r) => ({
      type: r.recommendationType,
      title: r.title,
      outcome: r.outcome,
      createdAt: r.createdAt,
    })),
    careerReadinessSummary: intel.careerReadinessReport
      ? {
          overallReadinessScore: intel.careerReadinessReport.overallReadinessScore,
          readinessBand: intel.careerReadinessReport.readinessBand,
          generatedAt: intel.careerReadinessReport.generatedAt,
          topRoleMatches: intel.careerReadinessReport.targetRoleMatches.map((m) => ({
            roleTitle: m.roleTitle,
            fitPercentage: m.fitPercentage,
          })),
        }
      : null,
    autonomousProgressMonitor: intel.latestProgress,
  };
}
