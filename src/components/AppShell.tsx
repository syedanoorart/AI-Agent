import React, { useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  ClipboardCheck,
  TrendingUp,
  GitCompare,
  Building2,
  FolderKanban,
  Map,
  User,
  Settings,
  Menu,
  X,
  ChevronRight,
  ExternalLink,
  Bot,
  Bell,
  Zap,
  CheckCircle2,
  Play,
  LogIn,
  LogOut,
  UserCheck,
  Layers,
  BookOpen,
  Flame,
  Briefcase,
  Award,
  Sparkles,
  CheckCheck,
  AlertCircle,
  Info,
  FlaskConical,
  ChevronDown,
  Compass,
  Check,
  Search,
} from 'lucide-react';
import { AppNotification, BackendHealthReport, CareerRoleId, PageId, StudentProfile } from '../types';
import { useStudentProfile } from '../context/StudentProfileContext';
import { SkillPilotLogoMark } from './AgentMascotArt';
import { StudentAvatar } from './StudentAvatar';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: 'core' | 'tools' | 'account';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, section: 'core' },
  { id: 'skills', label: 'My Skills', icon: Layers, section: 'core' },
  { id: 'assessment', label: 'Assessments', icon: ClipboardCheck, section: 'core' },
  { id: 'learning-hub', label: 'Learning Hub', icon: BookOpen, section: 'core' },
  { id: 'labs', label: 'Labs', icon: FlaskConical, section: 'core' },
  { id: 'challenges', label: 'Challenges', icon: Flame, section: 'core' },
  { id: 'projects', label: 'Project Studio', icon: FolderKanban, section: 'core' },
  { id: 'roadmap', label: 'Career Roadmap', icon: Map, section: 'core' },
  { id: 'portfolio', label: 'Portfolio', icon: Briefcase, section: 'core' },
  { id: 'readiness', label: 'Career Readiness', icon: Award, section: 'core' },
  { id: 'agent', label: 'AI Career Companion', icon: Bot, section: 'core' },

  { id: 'resume', label: 'My Resume', icon: FileText, section: 'tools' },
  { id: 'skill-gap', label: 'Skill Insights', icon: GitCompare, section: 'tools' },
  { id: 'market', label: 'Market Trends', icon: TrendingUp, section: 'tools' },
  { id: 'employer', label: 'Companies', icon: Building2, section: 'tools' },

  { id: 'profile', label: 'My Profile', icon: User, section: 'account' },
  { id: 'settings', label: 'Settings', icon: Settings, section: 'account' },
];

const PAGE_TITLES: Record<PageId, string> = {
  landing: 'Overview',
  onboarding: 'Guided Student Onboarding',
  agent: 'AI Career Companion',
  dashboard: 'Student Dashboard',
  skills: 'My Skills & Verification Ledger',
  'learning-hub': 'Universal Learning Hub',
  labs: 'Universal Degree-Wise Practical Labs',
  challenges: 'Practical Challenges & Labs',
  portfolio: 'Verified Career Portfolio',
  readiness: 'Career Readiness Intelligence',
  resume: 'My Resume & Intelligence',
  assessment: 'Practical Skill Assessment',
  market: 'Market Trends & Intelligence',
  'skill-gap': 'Skill Insights & Gap Analysis',
  employer: 'Companies & Employer Intelligence',
  projects: 'Project Studio & Evaluation',
  roadmap: '90-Day Career Roadmap',
  profile: 'My Profile & Academic Identity',
  settings: 'Platform Settings & Integrations',
};

interface AppShellProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  profile: StudentProfile;
  onRoleChange: (roleId: CareerRoleId) => void;
  onTargetCareerRoleChange?: (roleTitle: string) => void;
  readinessScore: number;
  pendingApprovalsCount?: number;
  notifications?: AppNotification[];
  activeToast?: AppNotification | null;
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onDismissToast?: () => void;
  health?: BackendHealthReport | null;
  authUser?: { id: string; email: string } | null;
  activeStudentId?: string;
  onOpenAccountModal?: () => void;
  onSignOut?: () => void;
  onQuickRunWorkflow?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  currentPage,
  onNavigate,
  profile,
  onTargetCareerRoleChange,
  readinessScore,
  pendingApprovalsCount = 0,
  notifications = [],
  activeToast = null,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onDismissToast,
  health,
  authUser,
  onOpenAccountModal,
  onSignOut,
  onQuickRunWorkflow,
  children,
}: AppShellProps) {
  const { identity, updateTargetCareerRole } = useStudentProfile();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [showCrossDisciplinary, setShowCrossDisciplinary] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const badgeCount = unreadCount + pendingApprovalsCount;

  const isAgentView = currentPage === 'agent';
  const backendOnline = Boolean(health?.gemini.configured);
  const disciplineLabel = identity.displayDiscipline;

  const handlePickTargetRole = (nextRole: string) => {
    setRoleMenuOpen(false);
    setRoleSearch('');
    if (onTargetCareerRoleChange) {
      onTargetCareerRoleChange(nextRole);
    } else {
      void updateTargetCareerRole(nextRole);
    }
  };

  const handleSelectPage = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const initials = profile.fullName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const coreItems = NAV_ITEMS.filter((i) => i.section === 'core');
  const toolItems = NAV_ITEMS.filter((i) => i.section === 'tools');
  const accountItems = NAV_ITEMS.filter((i) => i.section === 'account');

  const renderNavButton = (item: NavItem) => {
    const Icon = item.icon;
    const active = currentPage === item.id;
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => handleSelectPage(item.id)}
          aria-current={active ? 'page' : undefined}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-semibold rounded-[10px] transition-all duration-200 whitespace-nowrap cursor-pointer ${
            active
              ? 'bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] text-[#061A26] shadow-md shadow-[#14B8A6]/20'
              : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#132741]/80 border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Icon
              className={`w-4 h-4 shrink-0 ${
                active ? 'text-[#061A26]' : 'text-[#94A3B8]'
              }`}
            />
            <span className="truncate">{item.label}</span>
          </span>
          {item.id === 'agent' && pendingApprovalsCount > 0 && (
            <span
              className={`font-mono text-[10px] font-bold tabular-nums shrink-0 px-1.5 py-0.5 rounded-md ${
                active
                  ? 'bg-[#061A26]/15 text-[#061A26]'
                  : 'bg-[#F5B942]/15 text-[#F5B942]'
              }`}
            >
              {pendingApprovalsCount}
            </span>
          )}
        </button>
      </li>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#071322] text-[#F1F5F9] border-r border-[#1E3A5F] select-none">
      {/* Brand Lockup */}
      <div className="px-5 py-4 flex items-center justify-between border-b border-[#1E3A5F] shrink-0">
        <button
          type="button"
          onClick={() => handleSelectPage('dashboard')}
          className="flex items-center gap-3 text-left group cursor-pointer rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6]"
        >
          <SkillPilotLogoMark className="w-8 h-8 shrink-0" />
          <div className="leading-tight min-w-0">
            <span className="font-display font-bold text-base tracking-tight text-[#F1F5F9] whitespace-nowrap block">
              SkillPilot <span className="text-[#22D3EE]">AI</span>
            </span>
            <span className="text-[11px] text-[#94A3B8] whitespace-nowrap truncate block max-w-[140px]">
              {identity.displayShortLabel} Flight Path
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] rounded-[10px] hover:bg-[#132741] transition-colors cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3.5 space-y-4" aria-label="Workspace Navigation">
        <div>
          <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
            Workspace
          </p>
          <ul className="space-y-0.5">{coreItems.map(renderNavButton)}</ul>
        </div>

        <div className="pt-3 border-t border-[#1E3A5F]">
          <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
            Career Intelligence
          </p>
          <ul className="space-y-0.5">{toolItems.map(renderNavButton)}</ul>
        </div>

        <div className="pt-3 border-t border-[#1E3A5F]">
          <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
            Account
          </p>
          <ul className="space-y-0.5">
            {accountItems.map(renderNavButton)}
            <li>
              <button
                type="button"
                onClick={() => handleSelectPage('onboarding')}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-semibold rounded-[10px] text-[#F5B942] hover:bg-[#132741]/80 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="truncate">Guided Onboarding</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>

      {/* Bottom Readiness Telemetry Card */}
      <div className="p-3.5 border-t border-[#1E3A5F] space-y-2 shrink-0">
        <div className="relative overflow-hidden rounded-[16px] p-3.5 bg-[#132741] border border-[#1E3A5F]">
          <div className="flex items-center justify-between text-xs text-[#F1F5F9]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Zap className="w-3.5 h-3.5 text-[#F5B942]" />
              Career Readiness
            </span>
            <span className="font-mono font-bold text-[#22D3EE] tabular-nums">
              {readinessScore}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full bg-[#0B1A2E] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] transition-all duration-300"
              style={{ width: `${readinessScore}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[#94A3B8] leading-snug truncate">
            13 Academic Categories · 4-Tier Proof
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectPage('landing')}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] rounded-[10px] hover:bg-[#132741] transition-colors cursor-pointer"
          >
            <span>Overview</span>
            <ExternalLink className="w-3 h-3" />
          </button>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F5B942] rounded-[10px] hover:bg-[#132741] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{authUser ? 'Sign Out' : 'Exit Demo'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#0B1A2E] text-[#F1F5F9] agent-canvas-bg">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen print:hidden">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-[#040B16]/80 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[82vw] h-full shadow-2xl z-10">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Cockpit Header */}
        <header className="h-[72px] bg-[#0B1A2E]/90 backdrop-blur-md border-b border-[#1E3A5F] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#94A3B8] hover:text-[#F1F5F9] rounded-[10px] hover:bg-[#132741] transition-colors cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {isAgentView ? (
              <>
                <div className="flex items-center gap-2 sm:gap-3 bg-[#132741] border border-[#1E3A5F] rounded-[10px] p-1 pr-3.5">
                  <button
                    type="button"
                    onClick={onQuickRunWorkflow}
                    className="sp-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#061A26]" />
                    <span>Agent Mode</span>
                  </button>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F1F5F9] whitespace-nowrap">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        backendOnline ? 'bg-[#14B8A6]' : 'bg-[#F5B942]'
                      }`}
                    />
                    <span>{backendOnline ? 'Online' : 'Checking'}</span>
                  </span>
                </div>

                {onQuickRunWorkflow && (
                  <button
                    type="button"
                    onClick={onQuickRunWorkflow}
                    className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold sp-btn-secondary whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3 h-3 text-[#22D3EE]" />
                    <span>Run Pipeline</span>
                  </button>
                )}
              </>
            ) : (
              <div className="flex items-center gap-1.5 text-sm min-w-0">
                <button
                  type="button"
                  onClick={() => handleSelectPage('agent')}
                  className="text-[#94A3B8] hover:text-[#22D3EE] transition-colors hidden sm:inline whitespace-nowrap cursor-pointer"
                >
                  Workspace
                </button>
                <ChevronRight className="w-4 h-4 text-[#94A3B8]/60 hidden sm:inline shrink-0" />
                <span className="font-display font-bold text-[#F1F5F9] truncate">
                  {PAGE_TITLES[currentPage]}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setRoleMenuOpen((prev) => !prev)}
                aria-expanded={roleMenuOpen}
                aria-haspopup="listbox"
                title="Switch your Target Career Role (degree-matched + cross-disciplinary)"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-[#0B1A2E] border border-[#1E3A5F] hover:border-[#14B8A6]/60 text-xs transition-colors cursor-pointer"
              >
                <span className="text-[#94A3B8] whitespace-nowrap">Target Career:</span>
                <span className="font-semibold text-[#22D3EE] max-w-[175px] truncate">
                  {identity.targetCareerRole || 'Select Role'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
                    roleMenuOpen ? 'rotate-180 text-[#22D3EE]' : ''
                  }`}
                />
              </button>

              {roleMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setRoleMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[14px] bg-[#0F2138] border border-[#1E3A5F] shadow-2xl z-50 overflow-hidden">
                    <div className="p-3 border-b border-[#1E3A5F] bg-[#132741]/80 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#F1F5F9] truncate">
                          {identity.displayShortLabel} Roles
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowCrossDisciplinary((prev) => !prev)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                            showCrossDisciplinary
                              ? 'bg-[#22D3EE]/20 text-[#22D3EE] border border-[#22D3EE]/40'
                              : 'bg-[#0B1A2E] text-[#CBD5E1] border border-[#1E3A5F] hover:border-[#14B8A6]/60'
                          }`}
                        >
                          <Compass className="w-3 h-3" />
                          <span>
                            {showCrossDisciplinary
                              ? 'Degree-Matched Only'
                              : 'Explore Cross-Disciplinary'}
                          </span>
                        </button>
                      </div>
                      <div className="relative flex items-center">
                        <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 pointer-events-none" />
                        <input
                          type="text"
                          value={roleSearch}
                          onChange={(e) => setRoleSearch(e.target.value)}
                          placeholder="Search any non-medical career role..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-[8px] bg-[#0B1A2E] border border-[#1E3A5F] text-[#F1F5F9] placeholder-[#94A3B8] focus:outline-none focus:border-[#14B8A6]"
                        />
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#22D3EE]">
                        Recommended for {identity.displayShortLabel}
                      </p>
                      {identity.matchedRoles
                        .filter(
                          (r) =>
                            !roleSearch.trim() ||
                            r.toLowerCase().includes(roleSearch.trim().toLowerCase())
                        )
                        .map((roleName) => {
                          const active =
                            identity.targetCareerRole?.toLowerCase() === roleName.toLowerCase();
                          return (
                            <button
                              key={`hdr-match-${roleName}`}
                              type="button"
                              onClick={() => handlePickTargetRole(roleName)}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-[8px] text-left cursor-pointer ${
                                active
                                  ? 'bg-[#14B8A6]/20 text-[#22D3EE] font-semibold'
                                  : 'text-[#F1F5F9] hover:bg-[#132741]'
                              }`}
                            >
                              <span className="truncate">{roleName}</span>
                              {active && <Check className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />}
                            </button>
                          );
                        })}

                      {(showCrossDisciplinary || roleSearch.trim().length > 0) &&
                        identity.crossDisciplinaryGroups.map((grp) => {
                          const q = roleSearch.trim().toLowerCase();
                          const roles = q
                            ? grp.roles.filter((r) => r.toLowerCase().includes(q))
                            : grp.roles;
                          if (roles.length === 0) return null;
                          return (
                            <div key={grp.id} className="pt-1.5 border-t border-[#1E3A5F]/60">
                              <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#14B8A6]">
                                {grp.label}
                              </p>
                              {roles.map((roleName) => {
                                const active =
                                  identity.targetCareerRole?.toLowerCase() ===
                                  roleName.toLowerCase();
                                return (
                                  <button
                                    key={`hdr-all-${grp.id}-${roleName}`}
                                    type="button"
                                    onClick={() => handlePickTargetRole(roleName)}
                                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-[8px] text-left cursor-pointer ${
                                      active
                                        ? 'bg-[#14B8A6]/20 text-[#22D3EE] font-semibold'
                                        : 'text-[#CBD5E1] hover:bg-[#132741]'
                                    }`}
                                  >
                                    <span className="truncate">{roleName}</span>
                                    {active && (
                                      <Check className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label={
                  badgeCount > 0
                    ? `${badgeCount} notifications and pending approvals`
                    : 'Open notifications'
                }
                aria-expanded={notificationsOpen}
                className="relative p-2 text-[#94A3B8] hover:text-[#F1F5F9] rounded-[10px] hover:bg-[#132741] border border-transparent hover:border-[#1E3A5F] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {badgeCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F5B942] text-[#061A26] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotificationsOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[14px] bg-[#0F2138] border border-[#1E3A5F] shadow-2xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#1E3A5F] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-[#22D3EE]" />
                        <span className="font-display text-xs font-bold text-[#F1F5F9]">
                          Workspace Notifications
                        </span>
                      </div>
                      {unreadCount > 0 && onMarkAllNotificationsRead && (
                        <button
                          type="button"
                          onClick={() => onMarkAllNotificationsRead()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#22D3EE] hover:text-[#14B8A6] cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Mark all read</span>
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#1E3A5F]/70">
                      {pendingApprovalsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            handleSelectPage('agent');
                          }}
                          className="w-full text-left px-4 py-3 bg-[#F5B942]/10 hover:bg-[#F5B942]/15 transition-colors flex items-start gap-2.5 cursor-pointer"
                        >
                          <Zap className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F5B942]">
                              {pendingApprovalsCount} pending AI proposal
                              {pendingApprovalsCount === 1 ? '' : 's'} awaiting review
                            </p>
                            <p className="text-[11px] text-[#CBD5E1] mt-0.5">
                              Open AI Career Companion to review and approve changes.
                            </p>
                          </div>
                        </button>
                      )}

                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[#94A3B8]">
                          No recent notifications. Updates from assessments, labs, projects, and
                          roadmaps appear here automatically.
                        </div>
                      ) : (
                        notifications.slice(0, 12).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onMarkNotificationRead?.(item.id);
                              setNotificationsOpen(false);
                              if (item.targetPage) {
                                handleSelectPage(item.targetPage);
                              }
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-[#132741]/80 transition-colors flex items-start gap-2.5 cursor-pointer ${
                              item.read ? 'opacity-75' : 'bg-[#132741]/40'
                            }`}
                          >
                            {item.kind === 'error' ? (
                              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                            ) : item.kind === 'success' ? (
                              <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0 mt-0.5" />
                            ) : item.kind === 'warning' ? (
                              <Zap className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
                            ) : (
                              <Info className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-[#F1F5F9] truncate">
                                  {item.title}
                                </p>
                                {!item.read && (
                                  <span className="w-2 h-2 rounded-full bg-[#22D3EE] shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-[#94A3B8] mt-0.5 line-clamp-2">
                                {item.message}
                              </p>
                              <p className="text-[10px] font-mono text-[#64748B] mt-1">
                                {item.createdAt}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {onOpenAccountModal && (
              <button
                type="button"
                onClick={onOpenAccountModal}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold sp-btn-secondary whitespace-nowrap cursor-pointer"
              >
                {authUser ? (
                  <UserCheck className="w-3.5 h-3.5 text-[#F5B942]" />
                ) : (
                  <LogIn className="w-3.5 h-3.5 text-[#22D3EE]" />
                )}
                <span className="max-w-[150px] truncate">
                  {authUser ? authUser.email : 'Demo · Switch / Sign In'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSelectPage('profile')}
              className="flex items-center gap-2.5 py-1 px-2 rounded-[10px] hover:bg-[#132741] border border-transparent hover:border-[#1E3A5F] transition-colors cursor-pointer"
            >
              {isAgentView ? (
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#14B8A6] to-[#22D3EE] text-[#061A26] text-xs font-bold flex items-center justify-center shrink-0">
                  {initials || (authUser?.email?.slice(0, 2).toUpperCase() ?? 'SP')}
                </span>
              ) : (
                <StudentAvatar
                  src={profile.profileImageUrl || profile.avatarUrl}
                  fullName={profile.fullName}
                  email={profile.email || authUser?.email}
                  sizeClass="w-8 h-8"
                  textClass="text-xs"
                  borderClass="border border-[#1E3A5F]"
                />
              )}
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs font-semibold text-[#F1F5F9] whitespace-nowrap">
                  {profile.fullName?.trim() || authUser?.email || 'Student Profile'}
                </p>
                {!isAgentView && (
                  <p className="text-[11px] text-[#94A3B8] whitespace-nowrap max-w-[160px] truncate">
                    {disciplineLabel}
                  </p>
                )}
              </div>
            </button>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main
          className={`flex-1 w-full mx-auto ${
            isAgentView
              ? 'max-w-[1440px] px-4 sm:px-6 lg:px-7 py-6'
              : 'max-w-[1320px] px-4 sm:px-6 lg:px-8 py-7'
          }`}
        >
          <div key={currentPage} className="sp-page-transition">
            {children}
          </div>
        </main>
      </div>

      {/* Transient In-App Notification Toast */}
      {activeToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-[14px] px-4 py-3 shadow-2xl border flex items-start gap-3 print:hidden ${
            activeToast.kind === 'error'
              ? 'bg-[#2A1215] border-red-400/50 text-red-100'
              : activeToast.kind === 'warning'
                ? 'bg-[#261E0D] border-[#F5B942]/50 text-[#FEF3C7]'
                : 'bg-[#0F2138] border-[#14B8A6]/55 text-[#F1F5F9]'
          }`}
        >
          {activeToast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          ) : activeToast.kind === 'warning' ? (
            <Zap className="w-4 h-4 text-[#F5B942] shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#14B8A6] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold">{activeToast.title}</p>
            <p className="text-[#CBD5E1] mt-0.5 leading-snug">{activeToast.message}</p>
          </div>
          {onDismissToast && (
            <button
              type="button"
              onClick={onDismissToast}
              aria-label="Dismiss notification"
              className="text-[#94A3B8] hover:text-[#F1F5F9] p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
