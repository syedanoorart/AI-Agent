import { useState } from 'react';
import { ArrowRight, Activity } from 'lucide-react';
import { ActivityEntry, PageId } from '../../types';

interface RecentActivitiesCardProps {
  activities: ActivityEntry[];
  onNavigate: (page: PageId) => void;
}

const CATEGORY_TO_PAGE: Record<ActivityEntry['category'], PageId> = {
  Resume: 'resume',
  Assessment: 'assessment',
  'Skill Gap': 'skill-gap',
  Project: 'projects',
  Roadmap: 'roadmap',
};

export function RecentActivitiesCard({
  activities,
  onNavigate,
}: RecentActivitiesCardProps) {
  const [filter, setFilter] = useState<'All' | ActivityEntry['category']>('All');

  const visibleActivities =
    filter === 'All'
      ? activities.slice(0, 5)
      : activities.filter((a) => a.category === filter).slice(0, 5);

  return (
    <article className="sp-card-hover p-6 flex flex-col justify-between">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E3A5F]">
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-[#14B8A6] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#F1F5F9]">
                Recent Activities
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Latest resume scans, assessments, and roadmap milestones
              </p>
            </div>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0B1A2E] border border-[#1E3A5F] rounded-[10px] self-start sm:self-auto"
            role="tablist"
            aria-label="Filter recent activities"
          >
            {(['All', 'Assessment', 'Resume', 'Roadmap'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab
                    ? 'bg-[#14B8A6] text-[#061A26]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {visibleActivities.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-[#94A3B8]">No recent activities in this category yet.</p>
            <button
              type="button"
              onClick={() => setFilter('All')}
              className="mt-2 text-xs font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
            >
              Show all activities
            </button>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-[#1E3A5F]/80">
            {visibleActivities.map((activity) => (
              <li
                key={activity.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#94A3B8]">
                    <span className="font-semibold text-[#14B8A6]">{activity.category}</span>
                    <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                    <span className="tabular-nums">{activity.timestamp}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-[#F1F5F9]">{activity.title}</p>
                  <p className="mt-0.5 text-xs text-[#94A3B8] leading-relaxed">
                    {activity.detail}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(CATEGORY_TO_PAGE[activity.category])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#22D3EE] hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 self-start sm:mt-1 cursor-pointer"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
