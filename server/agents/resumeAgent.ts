import { Type } from '@google/genai';
import { createGeminiClient, generateValidatedJson } from '../lib/geminiClient.ts';
import { type ResumeAnalysisOutput, ResumeAnalysisOutputSchema } from '../lib/schemas.ts';

/**
 * Agent 1: Resume Intelligence
 *
 * Accepts either a base64-encoded PDF resume (processed natively by Gemini multimodal)
 * or raw text resume excerpt. Classifies all extracted skills strictly as CLAIMED skills
 * (never automatically verified), flags missing evidence/ambiguities, and prepares
 * targeted practical assessment focus areas.
 */
export async function runResumeIntelligenceAgent(params: {
  fileName: string;
  targetRoleTitle: string;
  resumeText?: string;
  pdfBase64?: string;
  mimeType?: string;
}): Promise<ResumeAnalysisOutput> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure your Gemini API key in Settings > Secrets to run Resume Intelligence.'
    );
  }

  const systemInstruction = [
    'You are Agent 1 (Resume Intelligence) inside SkillPilot AI.',
    'Extract structured education, engineering experience, claimed technical skills, and claimed soft skills from the provided student resume.',
    'CRITICAL RULES:',
    '1. Every extracted skill is strictly a CLAIMED skill — NEVER classify a resume mention as verified ability.',
    '2. Identify specific missing evidence and ambiguous claims (for example: listing "PostgreSQL" or "Docker" without metrics, scale, query optimization, or production scope).',
    '3. Propose 3–5 concrete practical assessment topics tailored to verify the highest-risk claimed skills for the student target role.',
    '4. Never invent employers, degrees, GPAs, or skills that are not present in the resume.',
  ].join('\n');

  const promptText = [
    `Target Role: ${params.targetRoleTitle}`,
    `Uploaded File Name: ${params.fileName}`,
    params.resumeText ? `\nRESUME TEXT:\n${params.resumeText.slice(0, 16000)}` : '',
    '\nReturn strictly valid JSON matching the schema.',
  ]
    .filter(Boolean)
    .join('\n');

  const contents =
    params.pdfBase64 && params.mimeType === 'application/pdf'
      ? {
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: params.pdfBase64,
              },
            },
            { text: promptText },
          ],
        }
      : promptText;

  return generateValidatedJson({
    ai,
    systemInstruction,
    contents,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        education: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              institution: { type: Type.STRING },
              degree: { type: Type.STRING },
              period: { type: Type.STRING },
              gpa: { type: Type.STRING },
              highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['institution', 'degree', 'period', 'gpa', 'highlights'],
          },
        },
        experience: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              organization: { type: Type.STRING },
              role: { type: Type.STRING },
              period: { type: Type.STRING },
              location: { type: Type.STRING },
              summary: { type: Type.STRING },
              technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['organization', 'role', 'period', 'location', 'summary', 'technologies'],
          },
        },
        claimedTechnicalSkills: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              category: {
                type: Type.STRING,
                enum: [
                  'Core Engineering',
                  'Backend & Data',
                  'Infrastructure',
                  'Architecture & Testing',
                  'Soft Skills',
                ],
              },
              claimedConfidence: {
                type: Type.INTEGER,
                description: 'Inferred resume claim prominence from 20 to 95 (NOT verified proficiency).',
              },
              sourceSection: {
                type: Type.STRING,
                enum: ['Experience', 'Projects', 'Skills Section', 'Coursework'],
              },
            },
            required: ['name', 'category', 'claimedConfidence', 'sourceSection'],
          },
        },
        claimedSoftSkills: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        missingEvidenceAndAmbiguities: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              claim: { type: Type.STRING },
              issue: { type: Type.STRING },
              recommendedVerification: { type: Type.STRING },
            },
            required: ['claim', 'issue', 'recommendedVerification'],
          },
        },
        recommendedAssessmentFocus: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        extractionSummary: { type: Type.STRING },
      },
      required: [
        'education',
        'experience',
        'claimedTechnicalSkills',
        'claimedSoftSkills',
        'missingEvidenceAndAmbiguities',
        'recommendedAssessmentFocus',
        'extractionSummary',
      ],
    },
    zodSchema: ResumeAnalysisOutputSchema,
  });
}
