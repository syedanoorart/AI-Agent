import { ArrowRight, CheckCircle2, Target } from 'lucide-react';
import { PageId } from '../../types';

interface CareerReadinessCardProps {
  readinessScore: number;
  provenCount: number;
  totalTrackedSkills: number;
  resumeAnalyzed: boolean;
  roadmapPct: number;
  onNavigate: (page: PageId) => void;
}

export function CareerReadinessCard({
  readinessScore,
  provenCount,
  totalTrackedSkills,
  resumeAnalyzed,
  roadmapPct,
  onNavigate,
}: CareerReadinessCardProps) {
  const clampedScore = Math.min(100, Math.max(0, readinessScore));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  const readinessTier =
    clampedScore >= 82
      ? 'Interview Ready'
      : clampedScore >= 65
        ? 'Advancing Toward Benchmark'
        : 'Building Core Proof';

  return (
    <article className="sp-card-hover p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#F1F5F9]">
              Career Readiness Score
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Composite index of verified skills, resume, and roadmap
            </p>
          </div>
          <Target className="w-4 h-4 text-[#14B8A6] shrink-0" />
        </div>

        <div className="mt-6 flex items-center gap-6">
          {/* Teal-to-Cyan SVG Radial Progress Ring */}
          <div className="relative w-24 h-24 shrink-0">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
              <defs>
                <linearGradient id="sp-dash-readiness-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#14B8A6" />
                  <stop offset="100%" stopColor="#22D3EE" />
                </linearGradient>
              </defs>
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#0B1A2E"
                strokeWidth="8.5"
              />
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="url(#sp-dash-readiness-grad)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold text-[#F1F5F9] tabular-nums leading-none">
                {clampedScore}
              </span>
              <span className="text-[10px] font-medium text-[#94A3B8] mt-0.5">/ 100</span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2.5">
            <div>
              <p className="text-sm font-semibold text-[#F1F5F9]">{readinessTier}</p>
              <p className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
                <span className="text-[#F5B942] font-semibold">{provenCount}</span> of{' '}
                {totalTrackedSkills} market skills verified
              </p>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#94A3B8]">
                <span>Resume Baseline</span>
                <span
                  className={`inline-flex items-center gap-1 font-mono font-semibold ${
                    resumeAnalyzed ? 'text-[#F5B942]' : 'text-[#94A3B8]'
                  }`}
                >
                  {resumeAnalyzed && <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B942]" />}
                  {resumeAnalyzed ? 'Complete' : 'Pending'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#94A3B8]">
                <span>90-Day Roadmap</span>
                <span className="font-mono font-semibold text-[#22D3EE] tabular-nums">
                  {roadmapPct}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-[#1E3A5F] flex items-center justify-between text-xs">
        <span className="text-[#94A3B8]">Updated live from assessments</span>
        <button
          type="button"
          onClick={() => onNavigate('skill-gap')}
          className="inline-flex items-center gap-1 font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors whitespace-nowrap cursor-pointer"
        >
          <span>Improve score</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </article>
  );
}
