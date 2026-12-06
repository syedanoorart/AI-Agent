import React, { useRef, useState } from 'react';
import {
  Upload,
  FileText,
  CheckCircle2,
  Plus,
  X,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  Bot,
  Download,
} from 'lucide-react';
import {
  AgentSessionState,
  CareerRoleId,
  ClaimedSkill,
  PageId,
  ResumeData,
  StudentProfile,
} from '../types';
import { analyzeResumeViaAgent } from '../services/agentApiClient';
import { generateAndDownloadResumePdf } from '../services/resumePdfGenerator';
import { useStudentProfile } from '../context/StudentProfileContext';
import { JourneyBar } from '../components/JourneyBar';

interface ResumePageProps {
  resume: ResumeData;
  profile: StudentProfile;
  roleId: CareerRoleId;
  onUpdateResume: (updated: ResumeData, logMessage?: string) => void;
  onSyncAgentSession: (session: AgentSessionState) => void;
  onNavigate: (page: PageId) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file bytes'));
    reader.readAsDataURL(file);
  });
}

export function ResumePage({
  resume,
  profile,
  roleId,
  onUpdateResume,
  onSyncAgentSession,
  onNavigate,
}: ResumePageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] =
    useState<ClaimedSkill['category']>('Core Engineering');

  const { profile: ctxProfile, identity } = useStudentProfile();
  const activeProfile = ctxProfile ?? profile;
  const roleTitle = identity.targetCareerRole || identity.displayDiscipline || 'Target Career Not Set';

  const handleDownloadResumePdf = () => {
    setUploadError(null);
    try {
      generateAndDownloadResumePdf(resume, activeProfile, roleId);
      setDownloadSuccess(true);
      window.setTimeout(() => setDownloadSuccess(false), 2600);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to generate PDF resume. Please try again.'
      );
    }
  };

  const applyAiResumeAnalysis = (
    analysis: NonNullable<AgentSessionState['memory']['resumeAnalysis']>,
    fileMeta: { fileName: string; fileSizeBytes: number; previewObjectUrl: string | null }
  ) => {
    const formattedTime = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const updated: ResumeData = {
      ...resume,
      fileName: fileMeta.fileName,
      fileSizeBytes: fileMeta.fileSizeBytes,
      uploadedAt: formattedTime,
      status: 'Analyzed',
      previewObjectUrl: fileMeta.previewObjectUrl,
      education: analysis.education.length > 0 ? analysis.education : resume.education,
      experience: analysis.experience.length > 0 ? analysis.experience : resume.experience,
      // Agent 1 rule: NEVER classify resume claims as automatically verified
      claimedSkills: analysis.claimedTechnicalSkills.map((s) => ({
        ...s,
        verified: false,
      })),
      claimedSoftSkills: analysis.claimedSoftSkills,
      missingEvidence: analysis.missingEvidenceAndAmbiguities,
      recommendedAssessmentFocus: analysis.recommendedAssessmentFocus,
      extractionNotes: analysis.extractionSummary,
    };

    onUpdateResume(
      updated,
      `Resume Intelligence Agent extracted ${updated.claimedSkills.length} claimed skills and flagged ${analysis.missingEvidenceAndAmbiguities.length} evidence gaps from "${fileMeta.fileName}".`
    );
  };

  const handleProcessFile = async (file: File) => {
    setUploadError(null);
    const validExtensions = ['.pdf', '.txt', '.md'];
    const lowerName = file.name.toLowerCase();
    const isValidType =
      file.type === 'application/pdf' ||
      file.type === 'text/plain' ||
      validExtensions.some((ext) => lowerName.endsWith(ext));

    if (!isValidType) {
      setUploadError('Please upload a PDF, TXT, or Markdown resume document for AI extraction.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File exceeds the 5 MB PDF upload limit.');
      return;
    }

    setIsParsing(true);
    try {
      const objectUrl = file.type === 'application/pdf' ? URL.createObjectURL(file) : null;
      const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');

      const payload = isPdf
        ? {
            fileName: file.name,
            targetRoleTitle: roleTitle,
            pdfBase64: await fileToBase64(file),
            mimeType: 'application/pdf',
          }
        : {
            fileName: file.name,
            targetRoleTitle: roleTitle,
            resumeText: await file.text(),
          };

      const { analysis, session } = await analyzeResumeViaAgent(payload);
      onSyncAgentSession(session);
      applyAiResumeAnalysis(analysis, {
        fileName: file.name,
        fileSizeBytes: file.size,
        previewObjectUrl: objectUrl,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Unable to run Resume Intelligence Agent on the uploaded file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleAnalyzeCurrentResumeWithAgent = async () => {
    setUploadError(null);
    setIsParsing(true);
    try {
      const { analysis, session } = await analyzeResumeViaAgent({
        fileName: resume.fileName,
        targetRoleTitle: roleTitle,
        resumeText: resume.rawTextExcerpt,
      });
      onSyncAgentSession(session);
      applyAiResumeAnalysis(analysis, {
        fileName: resume.fileName,
        fileSizeBytes: resume.fileSizeBytes,
        previewObjectUrl: resume.previewObjectUrl,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to analyze resume with Gemini backend.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleProcessFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleProcessFile(file);
    }
    e.target.value = '';
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (resume.claimedSkills.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkillName('');
      return;
    }

    const updated: ResumeData = {
      ...resume,
      claimedSkills: [
        ...resume.claimedSkills,
        {
          name: trimmed,
          category: newSkillCategory,
          claimedConfidence: 75,
          sourceSection: 'Skills Section',
          verified: false,
        },
      ],
    };
    onUpdateResume(
      updated,
      `Added claimed resume skill "${trimmed}" (unverified until practical testing).`
    );
    setNewSkillName('');
  };

  const handleRemoveSkill = (name: string) => {
    const updated: ResumeData = {
      ...resume,
      claimedSkills: resume.claimedSkills.filter((s) => s.name !== name),
    };
    onUpdateResume(updated, `Removed "${name}" from extracted resume claims.`);
  };

  const formattedSize =
    resume.fileSizeBytes >= 1024 * 1024
      ? `${(resume.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(resume.fileSizeBytes / 1024))} KB`;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14B8A6]">
            Agent 01 · Resume Intelligence
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9]">
            Resume Upload & Claimed Skill Extraction
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
            Upload a PDF or text resume for live Gemini extraction. Extracted skills are strictly
            classified as unverified claims alongside missing-evidence flags until confirmed through
            practical assessment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={handleDownloadResumePdf}
            className="sp-btn-secondary px-4 py-2.5 text-sm cursor-pointer"
          >
            {downloadSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-[#F5B942]" />
            ) : (
              <Download className="w-4 h-4 text-[#22D3EE]" />
            )}
            <span>{downloadSuccess ? 'Resume Downloaded' : 'Download Resume'}</span>
          </button>

          <button
            type="button"
            disabled={isParsing}
            onClick={() => void handleAnalyzeCurrentResumeWithAgent()}
            className="sp-btn-primary px-4 py-2.5 text-sm cursor-pointer"
          >
            {isParsing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Bot className="w-4 h-4" />
            )}
            <span>{isParsing ? 'Analyzing with Gemini…' : 'Run AI Resume Audit'}</span>
          </button>
        </div>
      </div>

      {/* Upload Dropzone + File Preview Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 sp-card-hover p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#F1F5F9]">Upload Resume File</h2>
            <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
              Drag and drop a PDF or text resume. Sent securely to the server-side Gemini Resume
              Intelligence Agent for structured extraction.
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`mt-5 rounded-[14px] border-2 border-dashed p-7 text-center transition-all duration-200 ${
                isDragging
                  ? 'border-[#14B8A6] bg-[#14B8A6]/10'
                  : 'border-[#1E3A5F] bg-[#0B1A2E]/75 hover:border-[#14B8A6]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Browse resume file"
              />

              <div className="w-11 h-11 rounded-[10px] bg-[#132741] border border-[#1E3A5F] mx-auto flex items-center justify-center text-[#22D3EE]">
                {isParsing ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <Upload className="w-5 h-5" />
                )}
              </div>

              <p className="mt-4 text-sm font-semibold text-[#F1F5F9]">
                {isParsing ? 'Agent 01 analysing resume…' : 'Drop your PDF resume here'}
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Supports PDF, TXT, or Markdown · Max 5 MB
              </p>

              <button
                type="button"
                disabled={isParsing}
                onClick={() => fileInputRef.current?.click()}
                className="mt-5 sp-btn-primary px-4 py-2 text-sm cursor-pointer"
              >
                Browse & Analyze File
              </button>
            </div>

            {uploadError && (
              <div className="mt-4 p-3 rounded-[10px] bg-red-950/60 border border-red-400/40 flex items-start gap-2 text-xs text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-[#1E3A5F]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <FileText className="w-5 h-5 text-[#22D3EE] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F1F5F9] truncate">{resume.fileName}</p>
                  <p className="text-xs text-[#94A3B8] tabular-nums mt-0.5">
                    {formattedSize} · Updated {resume.uploadedAt}
                  </p>
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-[#F5B942] shrink-0" />
            </div>

            <p className="mt-3 text-xs text-[#94A3B8] leading-relaxed">
              {resume.extractionNotes}
            </p>
          </div>
        </div>

        {/* Uploaded File Preview */}
        <div className="lg:col-span-7 sp-card-hover p-6 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-[#1E3A5F]">
            <div>
              <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                Uploaded Document Preview
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                {resume.previewObjectUrl
                  ? 'Live browser PDF render of your uploaded document'
                  : 'Structured resume view (upload a local PDF to inspect live browser preview)'}
              </p>
            </div>
            <span className="font-mono text-xs text-[#22D3EE] tabular-nums">
              {resume.claimedSkills.length} Claims
            </span>
          </div>

          {resume.previewObjectUrl ? (
            <div className="mt-4 flex-1 min-h-[380px] rounded-[12px] overflow-hidden border border-[#1E3A5F] bg-[#0B1A2E]">
              <iframe
                src={resume.previewObjectUrl}
                title="Uploaded Resume PDF Preview"
                className="w-full h-[380px]"
              />
            </div>
          ) : (
            <div className="mt-4 flex-1 rounded-[12px] border border-[#1E3A5F] bg-[#0B1A2E]/80 p-6 space-y-5">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                  Education
                </h3>
                {resume.education.map((edu) => (
                  <div key={`${edu.institution}-${edu.degree}`} className="mt-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-[#F1F5F9]">{edu.institution}</p>
                      <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                        {edu.period}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
                      {edu.degree} · GPA {edu.gpa}
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-[#94A3B8]">
                      {edu.highlights.map((h) => (
                        <li key={h}>• {h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#14B8A6]">
                  Engineering Experience
                </h3>
                <div className="mt-2 space-y-3.5">
                  {resume.experience.map((exp) => (
                    <div key={`${exp.organization}-${exp.role}`}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-[#F1F5F9]">
                          {exp.role} — {exp.organization}
                        </p>
                        <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
                          {exp.period}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{exp.summary}</p>
                      <p className="text-[11px] font-mono text-[#22D3EE] mt-1">
                        Stack: {exp.technologies.join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Agent 1 Output: Missing Evidence & Ambiguous Claims */}
      {resume.missingEvidence && resume.missingEvidence.length > 0 && (
        <section className="sp-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1E3A5F]">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#F5B942] shrink-0" />
              <div>
                <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                  Missing Evidence & Ambiguous Claims Detected by Agent 01
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Resume mentions flagged for practical verification before technical interviews
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assessment')}
              className="text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
            >
              Verify in Assessment →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {resume.missingEvidence.map((item) => (
              <div
                key={item.claim}
                className="p-4 rounded-[12px] border border-[#1E3A5F] bg-[#0B1A2E]/80"
              >
                <p className="text-sm font-bold text-[#F1F5F9]">{item.claim}</p>
                <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">{item.issue}</p>
                <p className="mt-2 text-xs text-[#14B8A6] font-medium">
                  Verification step: {item.recommendedVerification}
                </p>
              </div>
            ))}
          </div>

          {resume.recommendedAssessmentFocus && resume.recommendedAssessmentFocus.length > 0 && (
            <p className="pt-3 border-t border-[#1E3A5F] text-xs text-[#94A3B8]">
              <span className="font-semibold text-[#F1F5F9]">Prepared Assessment Focus: </span>
              {resume.recommendedAssessmentFocus.join(' · ')}
            </p>
          )}
        </section>
      )}

      {/* Extracted Claimed Technical Skills Table + Manual Refinement */}
      <section className="sp-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#1E3A5F]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
              Claimed Technical Skills (Dataset A — Never Auto-Verified)
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Skills extracted from your resume. Practical verification occurs only in Agent 02.
            </p>
          </div>

          <form onSubmit={handleAddSkill} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Add claimed skill (e.g. Redis)"
              className="sp-input px-3 py-2 text-sm min-w-[210px]"
            />
            <select
              value={newSkillCategory}
              onChange={(e) => setNewSkillCategory(e.target.value as ClaimedSkill['category'])}
              className="sp-input px-3 py-2 text-xs font-medium"
              aria-label="Skill category"
            >
              <option value="Core Engineering">Core Engineering</option>
              <option value="Backend & Data">Backend & Data</option>
              <option value="Infrastructure">Infrastructure</option>
              <option value="Architecture & Testing">Architecture & Testing</option>
            </select>
            <button
              type="submit"
              className="sp-btn-primary px-3.5 py-2 text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Claim</span>
            </button>
          </form>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E3A5F] text-xs font-medium text-[#94A3B8]">
                <th className="py-3 pr-4">Skill Name</th>
                <th className="py-3 px-4">Domain</th>
                <th className="py-3 px-4">Resume Source</th>
                <th className="py-3 px-4 text-right">Claim Strength</th>
                <th className="py-3 px-4">Verification Status</th>
                <th className="py-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F] text-sm">
              {resume.claimedSkills.map((skill) => (
                <tr key={skill.name} className="hover:bg-[#183252]/60 transition-colors">
                  <td className="py-3.5 pr-4 font-semibold text-[#F1F5F9]">{skill.name}</td>
                  <td className="py-3.5 px-4 text-[#94A3B8] text-xs">{skill.category}</td>
                  <td className="py-3.5 px-4 text-[#94A3B8] text-xs">{skill.sourceSection}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-[#F1F5F9] tabular-nums">
                    {skill.claimedConfidence}%
                  </td>
                  <td className="py-3.5 px-4 text-xs font-medium">
                    <span
                      className={
                        skill.verified
                          ? 'inline-flex items-center gap-1.5 text-[#F5B942] font-semibold'
                          : 'text-[#94A3B8]'
                      }
                    >
                      {skill.verified && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {skill.verified ? 'Verified via Assessment' : 'Unverified Resume Claim'}
                    </span>
                  </td>
                  <td className="py-3.5 pl-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill.name)}
                      className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-red-300 transition-colors cursor-pointer"
                      aria-label={`Remove ${skill.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {resume.claimedSoftSkills && resume.claimedSoftSkills.length > 0 && (
          <p className="mt-4 pt-3 border-t border-[#1E3A5F] text-xs text-[#94A3B8]">
            <span className="font-semibold text-[#F1F5F9]">Claimed Soft Skills: </span>
            {resume.claimedSoftSkills.join(' · ')}
          </p>
        )}

        <div className="mt-5 pt-4 border-t border-[#1E3A5F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#94A3B8]">
          <span>
            Live Backend Endpoint:{' '}
            <span className="font-mono text-[#CBD5E1]">POST /api/agent/resume/analyze</span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('assessment')}
            className="font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors text-left sm:text-right cursor-pointer"
          >
            Verify these claims in Practical Assessment →
          </button>
        </div>
      </section>

      <JourneyBar currentPage="resume" onNavigate={onNavigate} />
    </div>
  );
}
