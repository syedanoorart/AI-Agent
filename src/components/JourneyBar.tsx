import { ArrowRight, ArrowLeft } from 'lucide-react';
import { PageId } from '../types';

export interface JourneyStep {
  id: PageId;
  stepNumber: number;
  label: string;
  nextPrompt: string;
}

export const JOURNEY_STEPS: JourneyStep[] = [
  {
    id: 'dashboard',
    stepNumber: 1,
    label: 'Dashboard',
    nextPrompt: 'Upload or review your extracted resume claims',
  },
  {
    id: 'resume',
    stepNumber: 2,
    label: 'Resume Intelligence',
    nextPrompt: 'Validate your claimed skills through practical testing',
  },
  {
    id: 'assessment',
    stepNumber: 3,
    label: 'Practical Assessment',
    nextPrompt: 'Compare your target role with industry hiring demand',
  },
  {
    id: 'market',
    stepNumber: 4,
    label: 'Market Intelligence',
    nextPrompt: 'Inspect your Three-Way Skill Gap Analysis',
  },
  {
    id: 'skill-gap',
    stepNumber: 5,
    label: 'Skill Gap Analysis',
    nextPrompt: 'Explore actively hiring employers matched to your target role',
  },
  {
    id: 'employer',
    stepNumber: 6,
    label: 'Employer Intelligence',
    nextPrompt: 'Review your AI-recommended practical capstone project',
  },
  {
    id: 'projects',
    stepNumber: 7,
    label: 'Project Recommendation',
    nextPrompt: 'Follow your structured 90-Day Learning Roadmap',
  },
  {
    id: 'roadmap',
    stepNumber: 8,
    label: '90-Day Roadmap',
    nextPrompt: 'Review your recruiter-ready profile summary',
  },
];

interface JourneyBarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

export function JourneyBar({ currentPage, onNavigate }: JourneyBarProps) {
  const idx = JOURNEY_STEPS.findIndex((s) => s.id === currentPage);
  if (idx === -1) return null;

  const current = JOURNEY_STEPS[idx];
  const prev = idx > 0 ? JOURNEY_STEPS[idx - 1] : null;
  const next = idx < JOURNEY_STEPS.length - 1 ? JOURNEY_STEPS[idx + 1] : null;

  return (
    <div className="mt-10 pt-6 border-t border-[#1E3A5F] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
      <div className="min-w-0">
        <p className="text-xs font-mono font-semibold text-[#14B8A6] tabular-nums">
          Flight Path · Step {current.stepNumber} of {JOURNEY_STEPS.length}
        </p>
        <p className="text-sm text-[#94A3B8] mt-1">
          {next ? current.nextPrompt : 'You have completed all stages of the SkillPilot AI workflow.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 shrink-0">
        {prev && (
          <button
            type="button"
            onClick={() => onNavigate(prev.id)}
            className="sp-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{prev.label}</span>
          </button>
        )}
        {next ? (
          <button
            type="button"
            onClick={() => onNavigate(next.id)}
            className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Continue to {next.label}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="sp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Recruiter Profile</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
