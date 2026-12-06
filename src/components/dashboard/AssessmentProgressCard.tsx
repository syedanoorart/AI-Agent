import { ArrowRight, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { AssessmentResult, PageId } from '../../types';

interface AssessmentProgressCardProps {
  assessment: AssessmentResult | null;
  onNavigate: (page: PageId) => void;
}

export function AssessmentProgressCard({
  assessment,
  onNavigate,
}: AssessmentProgressCardProps) {
  const skillEntries = assessment
    ? Object.entries(assessment.demonstratedBySkill).slice(0, 4)
    : [];

  const verifiedSkillCount = assessment
    ? Object.values(assessment.demonstratedBySkill).filter((score) => score >= 72).length
    : 0;

  const totalTested = assessment
    ? Object.keys(assessment.demonstratedBySkill).length
    : 0;

  return (
    <article className="sp-card-hover p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#F1F5F9]">
              Assessment Progress
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Practical coding, debugging, and architecture evaluation
            </p>
          </div>
          <ClipboardCheck className="w-4 h-4 text-[#14B8A6] shrink-0" />
        </div>

        {assessment ? (
          <>
            <div className="mt-5 pb-4 border-b border-[#1E3A5F] flex items-baseline justify-between gap-4">
              <div>
                <p className="font-mono text-3xl font-bold text-[#F1F5F9] tabular-nums">
                  {assessment.percentage}%
                </p>
                <p className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
                  {assessment.totalScore}/{assessment.maxScore} pts ·{' '}
                  <span className="text-[#F5B942] font-semibold">{verifiedSkillCount}</span> of{' '}
                  {totalTested} skills above hiring bar
                </p>
              </div>
              <span className="font-mono text-xs text-[#94A3B8] tabular-nums shrink-0">
                {assessment.completedAt.split('·')[0].trim()}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {skillEntries.map(([skill, score]) => {
                const meetsBar = score >= 72;
                return (
                  <div key={skill}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#F1F5F9] truncate pr-2">
                        {meetsBar && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B942] shrink-0" />
                        )}
                        <span className="truncate">{skill}</span>
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums shrink-0 ${
                          meetsBar ? 'text-[#22D3EE]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {score}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-[#0B1A2E] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
                        style={{ width: `${score}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="mt-6 py-6 text-center border border-dashed border-[#1E3A5F] rounded-[12px] bg-[#0B1A2E]/60">
            <p className="text-sm font-semibold text-[#F1F5F9]">No Practical Assessment Yet</p>
            <p className="mt-1 text-xs text-[#94A3B8] max-w-xs mx-auto">
              Complete the role-based evaluation to verify your resume claims with objective scores.
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 pt-4 border-t border-[#1E3A5F] flex items-center justify-between text-xs">
        <span className="text-[#94A3B8]">4 formats · Role calibrated</span>
        <button
          type="button"
          onClick={() => onNavigate('assessment')}
          className="inline-flex items-center gap-1 font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors whitespace-nowrap cursor-pointer"
        >
          <span>{assessment ? 'Retake or expand' : 'Start assessment'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </article>
  );
}
