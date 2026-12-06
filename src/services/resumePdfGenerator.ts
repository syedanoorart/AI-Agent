import { jsPDF } from 'jspdf';
import { CareerRoleId, ResumeData, StudentProfile } from '../types';
import { resolveAcademicIdentity } from '../utils/academicProfileResolver';

const PAGE_MARGIN_X = 16;
const PAGE_MARGIN_TOP = 16;
const PAGE_MARGIN_BOTTOM = 18;
const NAVY: [number, number, number] = [10, 22, 40];
const BLUE: [number, number, number] = [37, 99, 235];
const SLATE_DARK: [number, number, number] = [30, 41, 59];
const SLATE_MUTED: [number, number, number] = [100, 116, 139];
const RULE_COLOR: [number, number, number] = [203, 213, 225];

function sanitizePdfFilename(fullName: string): string {
  const cleaned = fullName
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .replace(/\s+/g, '_');
  return `${cleaned || 'Student'}_Resume.pdf`;
}

function formatLinkLabel(url: string): string {
  return url.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

/**
 * Generates and downloads a clean, ATS-friendly multi-page PDF resume
 * from the student's current profile and extracted/edited resume data.
 */
export function generateAndDownloadResumePdf(
  resume: ResumeData,
  profile: StudentProfile,
  roleId: CareerRoleId
): string {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - PAGE_MARGIN_X * 2;
  let y = PAGE_MARGIN_TOP;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - PAGE_MARGIN_BOTTOM) {
      doc.addPage();
      y = PAGE_MARGIN_TOP;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...BLUE);
    doc.text(title.toUpperCase(), PAGE_MARGIN_X, y);
    y += 2;
    doc.setDrawColor(...RULE_COLOR);
    doc.setLineWidth(0.35);
    doc.line(PAGE_MARGIN_X, y, pageWidth - PAGE_MARGIN_X, y);
    y += 5;
  };

  const writeWrappedText = (
    text: string,
    options: {
      fontSize?: number;
      fontStyle?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
      indentX?: number;
      lineHeight?: number;
      afterSpacing?: number;
    } = {}
  ) => {
    const {
      fontSize = 9.5,
      fontStyle = 'normal',
      color = SLATE_DARK,
      indentX = 0,
      lineHeight = 4.6,
      afterSpacing = 1.5,
    } = options;

    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);

    const maxWidth = contentWidth - indentX;
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight + 1);
      doc.text(line, PAGE_MARGIN_X + indentX, y);
      y += lineHeight;
    }
    y += afterSpacing;
  };

  // --- Header ---
  const identity = resolveAcademicIdentity(profile);
  const displayName = profile.fullName.trim() || 'Student';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...NAVY);
  doc.text(displayName, PAGE_MARGIN_X, y);
  y += 6.5;

  const subtitleParts = [
    identity.targetCareerRole,
    identity.degree || profile.degree?.trim(),
    identity.hasDegreeOrDiscipline ? identity.displayDiscipline : undefined,
    profile.semester?.trim(),
  ].filter(Boolean);

  if (subtitleParts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(...BLUE);
    const subtitleLines = doc.splitTextToSize(subtitleParts.join('  •  '), contentWidth) as string[];
    for (const line of subtitleLines) {
      doc.text(line, PAGE_MARGIN_X, y);
      y += 4.8;
    }
  }

  const contactItems = [
    profile.email?.trim(),
    profile.location?.trim(),
    profile.linkedinUrl ? formatLinkLabel(profile.linkedinUrl) : '',
    profile.githubUrl ? formatLinkLabel(profile.githubUrl) : '',
    profile.portfolioUrl ? formatLinkLabel(profile.portfolioUrl) : '',
  ].filter(Boolean);

  if (contactItems.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...SLATE_MUTED);
    const contactLines = doc.splitTextToSize(contactItems.join('  |  '), contentWidth) as string[];
    for (const line of contactLines) {
      doc.text(line, PAGE_MARGIN_X, y);
      y += 4.2;
    }
  }

  y += 1;
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.6);
  doc.line(PAGE_MARGIN_X, y, pageWidth - PAGE_MARGIN_X, y);
  y += 3;

  // --- Summary / Career Objective ---
  const summaryText = (profile.bio?.trim() || profile.careerGoals?.trim() || '').trim();
  if (summaryText) {
    drawSectionHeading('Summary');
    writeWrappedText(summaryText, { fontSize: 9.5, color: SLATE_DARK, afterSpacing: 2 });
  }

  // --- Education ---
  if (resume.education.length > 0) {
    drawSectionHeading('Education');
    for (const edu of resume.education) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.2);
      doc.setTextColor(...NAVY);
      doc.text(edu.institution || 'University', PAGE_MARGIN_X, y);

      if (edu.period) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...SLATE_MUTED);
        doc.text(edu.period, pageWidth - PAGE_MARGIN_X, y, { align: 'right' });
      }
      y += 4.8;

      const degreeLine = [edu.degree, edu.gpa ? `GPA: ${edu.gpa}` : ''].filter(Boolean).join('  |  ');
      if (degreeLine) {
        writeWrappedText(degreeLine, {
          fontSize: 9.3,
          fontStyle: 'italic',
          color: SLATE_DARK,
          afterSpacing: 1.2,
        });
      }

      for (const highlight of edu.highlights) {
        if (!highlight.trim()) continue;
        ensureSpace(5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        doc.setTextColor(...SLATE_DARK);
        const bulletLines = doc.splitTextToSize(highlight.trim(), contentWidth - 5) as string[];
        bulletLines.forEach((line, idx) => {
          ensureSpace(4.6);
          if (idx === 0) {
            doc.text('•', PAGE_MARGIN_X + 1.5, y);
          }
          doc.text(line, PAGE_MARGIN_X + 5, y);
          y += 4.4;
        });
      }
      y += 2;
    }
  }

  // --- Engineering Experience ---
  if (resume.experience.length > 0) {
    drawSectionHeading('Engineering Experience & Projects');
    for (const exp of resume.experience) {
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.2);
      doc.setTextColor(...NAVY);
      const titleText = exp.organization ? `${exp.role} — ${exp.organization}` : exp.role;
      const rightMeta = [exp.location, exp.period].filter(Boolean).join(' · ');

      if (rightMeta) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        const metaWidth = doc.getTextWidth(rightMeta) + 4;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.2);
        const titleLines = doc.splitTextToSize(titleText, Math.max(60, contentWidth - metaWidth)) as string[];
        doc.text(titleLines[0] || titleText, PAGE_MARGIN_X, y);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(...SLATE_MUTED);
        doc.text(rightMeta, pageWidth - PAGE_MARGIN_X, y, { align: 'right' });
        y += 4.8;
        for (let i = 1; i < titleLines.length; i++) {
          ensureSpace(4.8);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.2);
          doc.setTextColor(...NAVY);
          doc.text(titleLines[i], PAGE_MARGIN_X, y);
          y += 4.8;
        }
      } else {
        writeWrappedText(titleText, { fontSize: 10.2, fontStyle: 'bold', color: NAVY, afterSpacing: 0.5 });
      }

      if (exp.summary?.trim()) {
        writeWrappedText(exp.summary.trim(), {
          fontSize: 9.3,
          color: SLATE_DARK,
          afterSpacing: 1,
        });
      }

      if (exp.technologies.length > 0) {
        writeWrappedText(`Technologies: ${exp.technologies.join(', ')}`, {
          fontSize: 8.6,
          fontStyle: 'italic',
          color: SLATE_MUTED,
          afterSpacing: 2.5,
        });
      } else {
        y += 1.5;
      }
    }
  }

  // --- Technical & Soft Skills ---
  if (resume.claimedSkills.length > 0 || (resume.claimedSoftSkills && resume.claimedSoftSkills.length > 0)) {
    drawSectionHeading('Skills');

    const grouped = new Map<string, string[]>();
    for (const skill of resume.claimedSkills) {
      const cat = skill.category || 'Core Engineering';
      const label = skill.verified ? `${skill.name} (Verified)` : skill.name;
      const existing = grouped.get(cat) ?? [];
      if (!existing.includes(label)) {
        existing.push(label);
      }
      grouped.set(cat, existing);
    }

    for (const [category, skills] of grouped.entries()) {
      ensureSpace(6);
      const prefix = `${category}: `;
      const fullLine = `${prefix}${skills.join(', ')}`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.3);
      doc.setTextColor(...NAVY);
      const prefixWidth = doc.getTextWidth(prefix);

      doc.setFont('helvetica', 'normal');
      const wrapped = doc.splitTextToSize(fullLine, contentWidth) as string[];
      wrapped.forEach((line, idx) => {
        ensureSpace(4.6);
        if (idx === 0) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(...NAVY);
          doc.text(prefix, PAGE_MARGIN_X, y);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...SLATE_DARK);
          doc.text(line.slice(prefix.length), PAGE_MARGIN_X + prefixWidth, y);
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...SLATE_DARK);
          doc.text(line, PAGE_MARGIN_X, y);
        }
        y += 4.5;
      });
      y += 0.8;
    }

    if (resume.claimedSoftSkills && resume.claimedSoftSkills.length > 0) {
      ensureSpace(6);
      const prefix = 'Soft Skills: ';
      const fullLine = `${prefix}${resume.claimedSoftSkills.join(', ')}`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.3);
      const prefixWidth = doc.getTextWidth(prefix);
      doc.setFont('helvetica', 'normal');
      const wrapped = doc.splitTextToSize(fullLine, contentWidth) as string[];
      wrapped.forEach((line, idx) => {
        ensureSpace(4.6);
        if (idx === 0) {
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(...NAVY);
          doc.text(prefix, PAGE_MARGIN_X, y);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...SLATE_DARK);
          doc.text(line.slice(prefix.length), PAGE_MARGIN_X + prefixWidth, y);
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...SLATE_DARK);
          doc.text(line, PAGE_MARGIN_X, y);
        }
        y += 4.5;
      });
      y += 0.8;
    }

    if (profile.technicalInterests && profile.technicalInterests.length > 0) {
      ensureSpace(6);
      writeWrappedText(`Technical Interests: ${profile.technicalInterests.join(', ')}`, {
        fontSize: 9,
        color: SLATE_MUTED,
        afterSpacing: 1.5,
      });
    }
  }

  // --- Footer on Every Page ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `SkillPilot AI Resume Export  •  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 9,
      { align: 'center' }
    );
  }

  const filename = sanitizePdfFilename(displayName);
  doc.save(filename);
  return filename;
}
