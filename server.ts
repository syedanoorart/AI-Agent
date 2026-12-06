import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { Type } from '@google/genai';
import agentRoutes from './server/routes/agentRoutes.ts';
import otpAuthRoutes from './server/routes/otpAuthRoutes.ts';
import roadmapRoutes from './server/routes/roadmapRoutes.ts';
import n8nRoutes from './server/routes/n8nRoutes.ts';
import labsRoutes from './server/routes/labsRoutes.ts';
import {
  buildN8nStudentContext,
  dispatchN8nWorkflowBackground,
} from './server/services/n8nClient.ts';
import {
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL,
  createGeminiClient,
  generateContentWithFallback,
  mapGeminiError,
  safeParseJsonResponse,
} from './server/lib/geminiClient.ts';
import {
  buildDifficultyGuidanceBlock,
  resolveEffectiveSkillLevel,
  skillLevelToLabDifficulty,
} from './server/lib/learningLevel.ts';
import type { SkillLevel } from './server/lib/schemas.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(
    express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Mount modular SkillPilot Agentic API routes, OTP Auth routes, Roadmap Verification/Adapt routes, n8n Automation routes & Universal Labs routes
  app.use('/api/agent', agentRoutes);
  app.use('/api/auth/otp', otpAuthRoutes);
  app.use('/api/roadmap', roadmapRoutes);
  app.use('/api/n8n', n8nRoutes);
  app.use('/api/labs', labsRoutes);

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      aiConfigured: Boolean(createGeminiClient()),
      model: GEMINI_MODEL,
      fallbackModel: GEMINI_FALLBACK_MODEL,
    });
  });

  // AI Career Mentor conversational endpoint
  app.post('/api/mentor/chat', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to enable live AI Career Mentor responses.',
      });
      return;
    }

    const { messages, studentContext } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'A non-empty messages array is required.' });
      return;
    }

    const sanitizedHistory = messages
      .slice(-12)
      .map((m: { role?: string; content?: string }) => {
        const speaker = m.role === 'assistant' ? 'SkillPilot Mentor' : 'Student';
        return `${speaker}: ${String(m.content ?? '').slice(0, 2500)}`;
      })
      .join('\n\n');

    const parseLevel = (value: unknown): SkillLevel | undefined =>
      value === 'Beginner' || value === 'Intermediate' || value === 'Advanced' ? value : undefined;

    const ctxObj =
      studentContext && typeof studentContext === 'object'
        ? (studentContext as Record<string, unknown>)
        : undefined;
    const effectiveLevel = resolveEffectiveSkillLevel(
      ctxObj
        ? {
            learningLevelPreference: parseLevel(ctxObj.learningLevelPreference),
            currentSkillLevel: parseLevel(ctxObj.currentSkillLevel),
          }
        : undefined
    );
    const levelGuidance = buildDifficultyGuidanceBlock(
      skillLevelToLabDifficulty(effectiveLevel),
      'roadmap'
    );

    const systemInstruction = [
      'You are SkillPilot AI Mentor, a sharp, practical, encouraging personal AI career and engineering coach.',
      'Your tagline is: "Discover your potential. Build your skills. Prove your abilities."',
      levelGuidance,
      'Rules:',
      '1. Ground every recommendation strictly in the student context provided below. NEVER invent assessment scores, achievements, or career predictions that are not present in the context.',
      '2. If the student has not completed an assessment or uploaded a resume yet, clearly note that and guide them on their best immediate next action.',
      '3. Give concrete, engineering-focused guidance strictly matching the student learning level above: specific skills to close, level-appropriate projects to build, circuit/system exercises to try, and clear steps.',
      '4. Keep responses concise, structured, and scannable (under 240 words unless the student requests a deep dive). Use short bullet points where helpful.',
      '',
      'CURRENT STUDENT CONTEXT (JSON):',
      JSON.stringify(studentContext ?? {}, null, 2),
    ].join('\n');

    try {
      const { response, modelUsed } = await generateContentWithFallback({
        ai,
        contents: `Conversation so far:\n\n${sanitizedHistory}\n\nRespond as SkillPilot Mentor to the student's latest message:`,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const lastUserMessage = [...messages]
        .reverse()
        .find((m: { role?: string; content?: string }) => m.role !== 'assistant');
      const mentorStudentId =
        req.header('x-student-id')?.trim() ||
        req.header('x-skillpilot-student-id')?.trim() ||
        (typeof ctxObj?.studentId === 'string' && ctxObj.studentId.trim()) ||
        'anonymous-mentor-student';
      const mentorTargetCareer =
        (typeof ctxObj?.targetCareerRole === 'string' && ctxObj.targetCareerRole.trim()) ||
        (typeof ctxObj?.targetCareer === 'string' && ctxObj.targetCareer.trim()) ||
        (typeof ctxObj?.discipline === 'string' && ctxObj.discipline.trim()) ||
        undefined;
      const mentorBranch =
        (typeof ctxObj?.engineeringBranch === 'string' && ctxObj.engineeringBranch.trim()) ||
        'general';

      dispatchN8nWorkflowBackground({
        workflowType: 'ai_companion',
        eventType: 'mentor_chat_answered',
        studentContext: buildN8nStudentContext({
          studentId: mentorStudentId,
          fallbackBranch: mentorBranch,
          explicitTargetCareerRole: mentorTargetCareer,
          explicitLearningLevel: effectiveLevel,
          profile: {
            fullName: typeof ctxObj?.fullName === 'string' ? ctxObj.fullName : undefined,
            discipline: typeof ctxObj?.discipline === 'string' ? ctxObj.discipline : undefined,
            engineeringBranch: mentorBranch as 'cse',
          },
        }),
        summary: `Mentor query answered for ${mentorTargetCareer || mentorBranch} (${effectiveLevel}).`,
        dedupKey: `mentor:${String(lastUserMessage?.content ?? '').slice(0, 120)}`,
        payload: {
          query: String(lastUserMessage?.content ?? '').slice(0, 500),
          replyPreview: reply.slice(0, 400),
          modelUsed,
        },
      });

      res.json({ reply, model: modelUsed });
    } catch (err) {
      const parsed = mapGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // Project Arena AI Feedback endpoint
  app.post('/api/projects/feedback', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to receive live AI project reviews.',
      });
      return;
    }

    const {
      projectTitle,
      targetGapSkill,
      repoUrl,
      summaryNotes,
      artifactName,
      artifactExcerpt,
      evaluationCriteria,
    } = req.body ?? {};

    if (!projectTitle || !summaryNotes || String(summaryNotes).trim().length < 15) {
      res.status(400).json({
        error: 'Please provide your project title and at least a short implementation summary.',
      });
      return;
    }

    const prompt = [
      `Review this student's practical project submission for SkillPilot AI Project Arena.`,
      `Project Title: ${String(projectTitle).slice(0, 200)}`,
      `Target Skill Gap: ${String(targetGapSkill ?? 'General Engineering').slice(0, 120)}`,
      `Repository / Demo Link: ${String(repoUrl || 'Not provided').slice(0, 300)}`,
      `Uploaded Artifact: ${String(artifactName || 'None attached').slice(0, 200)}`,
      artifactExcerpt
        ? `Artifact Excerpt:\n${String(artifactExcerpt).slice(0, 2000)}`
        : '',
      `Student Implementation Notes:\n${String(summaryNotes).slice(0, 3000)}`,
      Array.isArray(evaluationCriteria)
        ? `Rubric Criteria: ${JSON.stringify(evaluationCriteria)}`
        : '',
      '',
      'Evaluate honestly based strictly on what the student actually described or uploaded. Do not fabricate metrics or claim you executed external URLs. Give constructive engineering review feedback.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const { response, modelUsed } = await generateContentWithFallback({
        ai,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior staff software and systems engineer reviewing a student capstone submission. Be rigorous, fair, concrete, and actionable.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              readinessScore: {
                type: Type.INTEGER,
                description: 'Score from 1 to 100 based on completeness and engineering rigor shown.',
              },
              verdict: {
                type: Type.STRING,
                description: 'Short 3-6 word engineering verdict (e.g. Strong Architecture, Needs Benchmarks).',
              },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 specific strengths observed in the submission.',
              },
              improvements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 concrete technical improvements to strengthen recruiter proof.',
              },
              nextMilestone: {
                type: Type.STRING,
                description: 'One clear immediate next engineering step.',
              },
              recruiterReadinessNote: {
                type: Type.STRING,
                description: '1-2 sentence assessment of how a technical recruiter would view this artifact.',
              },
            },
            required: [
              'readinessScore',
              'verdict',
              'strengths',
              'improvements',
              'nextMilestone',
              'recruiterReadinessNote',
            ],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty project review.' });
        return;
      }

      const feedback = safeParseJsonResponse(rawText);
      res.json({ feedback, model: modelUsed });
    } catch (err) {
      const parsed = mapGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SkillPilot AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SkillPilot AI server:', err);
  process.exit(1);
});
