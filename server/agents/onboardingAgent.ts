import { Type } from '@google/genai';
import { createGeminiClient, generateValidatedJson } from '../lib/geminiClient.ts';
import { resolveUniversalAcademicContext } from '../lib/academicDisciplines.ts';
import {
  buildDifficultyGuidanceBlock,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from '../lib/learningLevel.ts';
import {
  type OnboardingPersonalisationPlan,
  OnboardingPersonalisationPlanSchema,
  type SkillLevel,
  type StudentProfileRecord,
  type UniversalChallengeEvaluation,
  UniversalChallengeEvaluationSchema,
  type UniversalPracticalChallenge,
  UniversalPracticalChallengeSchema,
} from '../lib/schemas.ts';

/**
 * Universal Onboarding Personalisation & Discipline-Specific Challenge Agent
 *
 * Powers:
 *   1. Step 6 Onboarding AI Personalisation across ALL 13 supported academic categories
 *      (Engineering, Computer/IT, Commerce/Finance, Business/Management, Science/Research,
 *      Arts/Humanities, Law, Design, Architecture, Education, Agriculture/Environment,
 *      Vocational/Professional, Custom/Interdisciplinary — excluding clinical/medical tracks).
 *   2. Universal Practical Challenges (generation & evidence-based rubric evaluation)
 *      tailored to the student's real discipline.
 */

export async function runOnboardingPersonalisationAgent(
  profile: StudentProfileRecord
): Promise<OnboardingPersonalisationPlan> {
  const ctx = resolveUniversalAcademicContext(profile);
  const effectiveLevel = resolveEffectiveSkillLevel(profile);
  const targetDifficulty = skillLevelToLabDifficulty(effectiveLevel);
  const ai = createGeminiClient();

  if (!ai) {
    // Honest deterministic fallback ONLY when GEMINI_API_KEY is not configured in environment
    const primaryInterest = ctx.learningInterests[0] || ctx.skillCategories[0] || ctx.displayLabel;
    const secondaryInterest = ctx.learningInterests[1] || ctx.skillCategories[1] || 'Practical Portfolio Delivery';
    return {
      welcomeHeadline: `Personalised ${ctx.displayLabel} Flight Plan for ${profile.fullName}`,
      disciplineSummary: `Configured for ${ctx.degree} in ${ctx.displayLabel} (${ctx.categoryName}) at ${effectiveLevel} (${targetDifficulty}) level. Your self-reported strengths are logged as Self-Reported until proven through practical assessments and projects.`,
      learningPriorities: [
        {
          skill: primaryInterest,
          priority: 'Critical',
          rationale: `Core competency for ${ctx.targetCareerRoles[0] ?? ctx.displayLabel} aligned with your ${effectiveLevel} learning goals.`,
        },
        {
          skill: secondaryInterest,
          priority: 'High',
          rationale: 'Strengthens practical execution and differentiates your verified portfolio.',
        },
        {
          skill: ctx.skillCategories[2] || 'Applied Problem-Solving',
          priority: 'Moderate',
          rationale: 'Builds employer-verifiable evidence beyond academic coursework.',
        },
      ],
      recommendedAssessments: [
        {
          title: `${ctx.displayLabel} ${targetDifficulty} Diagnostic Assessment`,
          focusSkills: [primaryInterest, ...(ctx.existingSkills.slice(0, 2))],
          difficulty: targetDifficulty,
        },
      ],
      initialSkillGapOverview: `You logged ${ctx.existingSkills.length} self-reported skill(s) and ${ctx.learningInterests.length} learning interest(s). Complete your first practical assessment or discipline challenge to earn Verified and Demonstrated evidence.`,
      suggestedPracticalProject: {
        title:
          targetDifficulty === 'Foundational'
            ? `Guided ${ctx.displayLabel} Fundamentals Starter Project`
            : `Applied ${ctx.displayLabel} Portfolio Capstone`,
        targetSkill: primaryInterest,
        summary: `Deliver a realistic, ${targetDifficulty.toLowerCase()}-level ${ctx.categoryName.toLowerCase()} work sample targeting ${ctx.targetCareerRoles[0] ?? 'your desired role'}.`,
        deliverable: `Documented analysis, practical artifacts using ${ctx.typicalTools.slice(0, 2).join(' & ')}, and rubric-verified executive summary.`,
      },
      roadmapFocus306090: {
        days1to30: `Establish baseline diagnostic proof for ${primaryInterest} and close core conceptual gaps.`,
        days31to60: `Complete 2 ${targetDifficulty.toLowerCase()}-level discipline practical challenges and build core tool fluency (${ctx.typicalTools.slice(0, 2).join(', ')}).`,
        days61to90: `Ship and verify your ${ctx.displayLabel} portfolio project and publish your Career Readiness dossier.`,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  const difficultyBlock = buildDifficultyGuidanceBlock(targetDifficulty, 'roadmap');
  const systemInstruction = [
    'You are the SkillPilot AI Universal Academic & Career Personalisation Architect.',
    `Personalise an onboarding flight plan strictly for this student's academic category (${ctx.categoryName}), degree (${ctx.degree}), discipline (${ctx.displayLabel}), learning level (${effectiveLevel} / ${targetDifficulty}), and their own stated career aspirations and opportunity preferences.`,
    difficultyBlock,
    'IMPORTANT RULES:',
    '1. Adapt completely to the student’s actual discipline and selected learning level.',
    '2. NEVER treat self-reported existing skills as verified — explicitly treat them as skills to verify through assessments or practical challenges.',
    '3. Students are NOT required to pick a predefined job role during onboarding. Interpret their free-text career description and opportunity interests to proactively suggest relevant career directions they can explore.',
    '4. Support interdisciplinary goals when learning interests cross academic fields.',
    '5. Never invent fake credentials or claim assessments are already completed.',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      studentName: profile.fullName,
      academicCategory: ctx.categoryName,
      degree: ctx.degree,
      discipline: ctx.discipline,
      specialisation: ctx.specialisation,
      academicYear: profile.academicYear || profile.semester || 'Not specified',
      graduationStatus: profile.graduationStatus || 'Studying',
      graduationYear: profile.graduationYear || 'Not specified',
      institution: profile.university || 'Not specified',
      country: profile.country || 'Not specified',
      selfReportedExistingSkills: ctx.existingSkills,
      learningInterests: ctx.learningInterests,
      learningLevelPreference: effectiveLevel,
      targetDifficulty,
      freeTextCareerAspirations:
        profile.careerAspirations?.freeTextGoals?.trim() || profile.careerGoals?.trim() || 'Student has not written specific career aspirations yet — suggest relevant career paths aligned with their discipline and interests.',
      preferredOpportunities: {
        internships: Boolean(profile.careerAspirations?.interestedInInternships),
        fullTimeEmployment: Boolean(profile.careerAspirations?.interestedInEmployment),
        freelancing: Boolean(profile.careerAspirations?.interestedInFreelancing),
        entrepreneurship: Boolean(profile.careerAspirations?.interestedInEntrepreneurship),
        higherStudies: Boolean(profile.careerAspirations?.interestedInHigherEducation),
        research: Boolean(profile.careerAspirations?.interestedInResearch),
        notSureYet: Boolean(profile.careerAspirations?.notSureYet),
      },
      careerGoalsSummary: ctx.careerGoalsSummary,
      disciplineCoreTools: ctx.typicalTools,
    },
    null,
    2
  );

  const generated = await generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Generate a tailored ${targetDifficulty} onboarding personalisation plan for this student:\n${prompt}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        welcomeHeadline: { type: Type.STRING },
        disciplineSummary: { type: Type.STRING },
        learningPriorities: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              priority: { type: Type.STRING, enum: ['Critical', 'High', 'Moderate'] },
              rationale: { type: Type.STRING },
            },
            required: ['skill', 'priority', 'rationale'],
          },
        },
        recommendedAssessments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              focusSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              difficulty: {
                type: Type.STRING,
                enum: ['Foundational', 'Intermediate', 'Advanced'],
              },
            },
            required: ['title', 'focusSkills', 'difficulty'],
          },
        },
        initialSkillGapOverview: { type: Type.STRING },
        suggestedPracticalProject: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            targetSkill: { type: Type.STRING },
            summary: { type: Type.STRING },
            deliverable: { type: Type.STRING },
          },
          required: ['title', 'targetSkill', 'summary', 'deliverable'],
        },
        roadmapFocus306090: {
          type: Type.OBJECT,
          properties: {
            days1to30: { type: Type.STRING },
            days31to60: { type: Type.STRING },
            days61to90: { type: Type.STRING },
          },
          required: ['days1to30', 'days31to60', 'days61to90'],
        },
      },
      required: [
        'welcomeHeadline',
        'disciplineSummary',
        'learningPriorities',
        'recommendedAssessments',
        'initialSkillGapOverview',
        'suggestedPracticalProject',
        'roadmapFocus306090',
      ],
    },
    zodSchema: OnboardingPersonalisationPlanSchema,
  });

  return {
    ...generated,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateUniversalChallengeAgent(params: {
  profile: Partial<StudentProfileRecord> | null;
  topicFocus?: string;
  difficulty?: 'Foundational' | 'Intermediate' | 'Advanced';
}): Promise<UniversalPracticalChallenge> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets to generate AI practical challenges.'
    );
  }

  const ctx = resolveUniversalAcademicContext(params.profile);
  const effectiveLevel = resolveEffectiveSkillLevel(params.profile);
  const difficulty: 'Foundational' | 'Intermediate' | 'Advanced' =
    params.difficulty ?? skillLevelToLabDifficulty(effectiveLevel);
  const difficultyBlock = buildDifficultyGuidanceBlock(difficulty, 'challenge');

  const systemInstruction = [
    'You are the SkillPilot AI Universal Practical Challenge Architect.',
    `Create ONE realistic, hands-on practical challenge or real-world case study strictly tailored to ${ctx.categoryName} — ${ctx.displayLabel} (${ctx.degree}).`,
    `Difficulty level: ${difficulty} (student level: ${effectiveLevel}).`,
    difficultyBlock,
    'Examples by domain:',
    '- Commerce & Finance: Financial statement ratio diagnosis, cash-flow anomaly detection, DCF assumptions critique, or tax/audit compliance case.',
    '- Business & Management: Market-entry strategy, pricing/unit-economics diagnosis, GTM funnel audit, or supply-chain bottleneck case.',
    '- Arts & Humanities: Policy brief analysis, primary-source critique, qualitative research methodology design, or structured argumentation.',
    '- Law & Legal Studies: Commercial contract clause redlining, IRAC case analysis, or regulatory compliance memo.',
    '- Design & Creative Arts: UX heuristic & WCAG accessibility audit, information hierarchy critique, or design system specification.',
    '- Science / Education / Architecture / Agriculture / Vocational / Engineering / IT: Realistic quantitative, studio, or applied workplace scenario strictly calibrated to the selected difficulty level.',
    'Include concrete data, figures, clauses, or design constraints in `scenario` so the student must apply real analytical reasoning.',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      academicCategory: ctx.categoryName,
      discipline: ctx.displayLabel,
      degree: ctx.degree,
      currentSkillLevel: effectiveLevel,
      difficulty,
      topicFocus: params.topicFocus || ctx.learningInterests[0] || ctx.skillCategories[0],
      typicalTools: ctx.typicalTools,
      targetCareerRoles: ctx.targetCareerRoles,
      careerGoals: ctx.careerGoalsSummary,
    },
    null,
    2
  );

  return generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Generate a discipline-specific practical challenge:\n${prompt}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING },
        academicCategory: { type: Type.STRING },
        discipline: { type: Type.STRING },
        difficulty: { type: Type.STRING, enum: ['Foundational', 'Intermediate', 'Advanced'] },
        title: { type: Type.STRING },
        scenario: { type: Type.STRING },
        taskPrompt: { type: Type.STRING },
        evaluationChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
        skillsTested: { type: Type.ARRAY, items: { type: Type.STRING } },
        expectedDeliverableFormat: { type: Type.STRING },
      },
      required: [
        'id',
        'academicCategory',
        'discipline',
        'difficulty',
        'title',
        'scenario',
        'taskPrompt',
        'evaluationChecklist',
        'skillsTested',
        'expectedDeliverableFormat',
      ],
    },
    zodSchema: UniversalPracticalChallengeSchema,
  });
}

export async function evaluateUniversalChallengeAgent(params: {
  profile: Partial<StudentProfileRecord> | null;
  challengeTitle: string;
  scenario: string;
  skillsTested: string[];
  evaluationChecklist: string[];
  studentSubmission: string;
  skillLevel?: SkillLevel;
}): Promise<UniversalChallengeEvaluation> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets to evaluate practical challenges.'
    );
  }

  const ctx = resolveUniversalAcademicContext(params.profile);

  const systemInstruction = [
    'You are the SkillPilot AI Universal Practical Challenge Evaluator.',
    `Evaluate the student's actual submitted work for ${ctx.categoryName} — ${ctx.displayLabel} rigorously against the checklist.`,
    'INTEGRITY RULES:',
    '1. Grade ONLY on concrete reasoning, calculations, analysis, structure, or deliverables present in `studentSubmission`.',
    '2. Set `passedVerificationBar = true` ONLY if `overallScore >= 72` and the response demonstrates substantive practical competence.',
    '3. Include ONLY skills genuinely evidenced by the submission in `verifiedSkillsEarned` with honest scores (0–100).',
  ].join('\n');

  const prompt = JSON.stringify(
    {
      academicCategory: ctx.categoryName,
      discipline: ctx.displayLabel,
      challengeTitle: params.challengeTitle,
      scenario: params.scenario,
      skillsTested: params.skillsTested,
      evaluationChecklist: params.evaluationChecklist,
      studentSubmission: params.studentSubmission,
    },
    null,
    2
  );

  return generateValidatedJson({
    ai,
    systemInstruction,
    contents: `Evaluate this student practical challenge submission:\n${prompt}`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        overallScore: { type: Type.INTEGER },
        passedVerificationBar: { type: Type.BOOLEAN },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
        improvementAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
        rubricScores: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              criterion: { type: Type.STRING },
              score: { type: Type.INTEGER },
              notes: { type: Type.STRING },
            },
            required: ['criterion', 'score', 'notes'],
          },
        },
        verifiedSkillsEarned: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              skill: { type: Type.STRING },
              score: { type: Type.INTEGER },
              evidence: { type: Type.STRING },
            },
            required: ['skill', 'score', 'evidence'],
          },
        },
        evaluatorFeedback: { type: Type.STRING },
        nextRecommendedChallenge: { type: Type.STRING },
      },
      required: [
        'overallScore',
        'passedVerificationBar',
        'strengths',
        'improvementAreas',
        'rubricScores',
        'verifiedSkillsEarned',
        'evaluatorFeedback',
        'nextRecommendedChallenge',
      ],
    },
    zodSchema: UniversalChallengeEvaluationSchema,
  });
}
