import { useState } from 'react';
import {
  ArrowRight,
  Check,
  FileSearch,
  Terminal,
  BarChart3,
  GitCompare,
  Layers,
  CalendarClock,
  Menu,
  X,
  Compass,
  Wrench,
  Trophy,
} from 'lucide-react';
import { PageId } from '../types';
import { ASSETS } from '../data/demoData';
import { SkillPilotLogoMark } from '../components/AgentMascotArt';

interface LandingPageProps {
  onNavigate: (page: PageId) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0B1A2E] text-[#F1F5F9] flex flex-col">
      {/* Sticky Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#0B1A2E]/92 backdrop-blur-md border-b border-[#1E3A5F]">
        <div className="max-w-7xl mx-auto h-[72px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          {/* Left: SkillPilot AI Logo */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-3 font-display text-lg font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer rounded-[10px]"
          >
            <SkillPilotLogoMark className="w-8 h-8 shrink-0" />
            <span>
              SkillPilot <span className="text-[#22D3EE]">AI</span>
            </span>
          </button>

          {/* Right: Clean Desktop Navigation Links + Primary CTA */}
          <div className="hidden md:flex items-center gap-7">
            <nav
              className="flex items-center gap-7 text-sm font-medium text-[#94A3B8]"
              aria-label="Primary navigation"
            >
              <button
                type="button"
                onClick={() => scrollToSection('platform')}
                className="hover:text-[#F1F5F9] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Platform
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="hover:text-[#F1F5F9] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('skill-gap-engine')}
                className="hover:text-[#F1F5F9] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Skill Gap
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('project-recommendation')}
                className="hover:text-[#F1F5F9] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Projects
              </button>
            </nav>

            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="sp-btn-primary px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>

          {/* Mobile Hamburger Trigger */}
          <div className="flex md:hidden items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="sp-btn-primary px-3.5 py-2 text-xs whitespace-nowrap cursor-pointer"
            >
              Get Started
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="p-2 rounded-[10px] text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#132741] border border-[#1E3A5F] transition-colors cursor-pointer"
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Menu */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-[#1E3A5F] bg-[#071322] px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => scrollToSection('platform')}
              className="w-full text-left px-3.5 py-2.5 text-sm font-medium text-[#F1F5F9] hover:bg-[#132741] rounded-[10px] transition-colors cursor-pointer"
            >
              Platform
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="w-full text-left px-3.5 py-2.5 text-sm font-medium text-[#F1F5F9] hover:bg-[#132741] rounded-[10px] transition-colors cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('skill-gap-engine')}
              className="w-full text-left px-3.5 py-2.5 text-sm font-medium text-[#F1F5F9] hover:bg-[#132741] rounded-[10px] transition-colors cursor-pointer"
            >
              Skill Gap
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('project-recommendation')}
              className="w-full text-left px-3.5 py-2.5 text-sm font-medium text-[#F1F5F9] hover:bg-[#132741] rounded-[10px] transition-colors cursor-pointer"
            >
              Projects
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section with Faint Cockpit Grid & 3 Distinct Tagline Lines */}
        <section className="relative sp-hero-grid pt-14 pb-16 lg:pt-20 lg:pb-24 border-b border-[#1E3A5F] overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-[#14B8A6]/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-1/4 w-96 h-96 rounded-full bg-[#22D3EE]/8 blur-3xl"
          />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-[#14B8A6] mb-4 tracking-wide">
                  Your Personal AI Career & Skill Flight Path
                </p>

                {/* Three Visually Distinct Tagline Lines — 3rd line uses Warm Amber #F5B942 */}
                <h1 className="font-display font-extrabold tracking-tight text-[clamp(2.25rem,4.3vw,3.75rem)] leading-[1.08] space-y-1">
                  <span className="block text-[#F1F5F9]">Discover Your Potential.</span>
                  <span className="block bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] bg-clip-text text-transparent">
                    Build Your Skills.
                  </span>
                  <span className="block text-[#F5B942]">Prove Your Abilities.</span>
                </h1>

                <p className="mt-6 text-base text-[#94A3B8] leading-[1.65] max-w-xl">
                  SkillPilot AI compares the skills claimed on your resume, the abilities you
                  demonstrate in practical assessments, and what employers actually hire for—then
                  charts your highest-impact capstone project and 90-day career roadmap.
                </p>

                {/* Three-Pillar Flight Strip */}
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[12px] bg-[#132741]/85 border border-[#1E3A5F]">
                    <Compass className="w-4 h-4 text-[#14B8A6] shrink-0" />
                    <span className="font-semibold text-[#F1F5F9]">Discover Potential</span>
                  </div>
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[12px] bg-[#132741]/85 border border-[#1E3A5F]">
                    <Wrench className="w-4 h-4 text-[#22D3EE] shrink-0" />
                    <span className="font-semibold text-[#F1F5F9]">Build Skills</span>
                  </div>
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-[12px] bg-[#132741]/85 border border-[#F5B942]/35">
                    <Trophy className="w-4 h-4 text-[#F5B942] shrink-0" />
                    <span className="font-semibold text-[#F5B942]">Prove Abilities</span>
                  </div>
                </div>

                {/* Primary Teal-Cyan Gradient CTA + Secondary Outlined Button */}
                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="sp-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('platform')}
                    className="sp-btn-secondary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Explore Features</span>
                  </button>
                </div>

                <div className="mt-8 pt-6 border-t border-[#1E3A5F] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#94A3B8]">
                  <span>Resume Extraction</span>
                  <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                  <span>Practical Assessments</span>
                  <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                  <span>Three-Way Gap Analytics</span>
                  <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
                  <span>90-Day Career Roadmap</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative w-full h-full min-h-[320px] lg:min-h-[440px] rounded-[16px] overflow-hidden border border-[#1E3A5F] bg-[#132741] shadow-2xl">
                  <img
                    src={ASSETS.heroWorkspace}
                    alt="SkillPilot AI cockpit trajectory overlooking an engineering horizon"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A2E]/92 via-[#0B1A2E]/25 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-6">
                    <p className="text-xs font-semibold text-[#22D3EE]">
                      Built for Students, Graduates & Technical Recruiters
                    </p>
                    <p className="mt-1.5 font-display text-lg font-bold text-[#F1F5F9]">
                      Replace self-reported bullet points with verifiable engineering proof.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width Quantitative Evidence Strip */}
            <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 sp-card divide-y sm:divide-y-0 sm:divide-x divide-[#1E3A5F] overflow-hidden">
              <div className="p-5">
                <p className="font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">3-Way</p>
                <p className="mt-1 text-sm font-semibold text-[#F1F5F9]">Triangulated Skill Model</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Claimed vs Demonstrated vs Market Demand
                </p>
              </div>
              <div className="p-5">
                <p className="font-mono text-2xl font-bold text-[#14B8A6] tabular-nums">4 Formats</p>
                <p className="mt-1 text-sm font-semibold text-[#F1F5F9]">Practical Evaluation</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  MCQ, live coding, debugging, and hardware labs
                </p>
              </div>
              <div className="p-5">
                <p className="font-mono text-2xl font-bold text-[#22D3EE] tabular-nums">90 Days</p>
                <p className="mt-1 text-sm font-semibold text-[#F1F5F9]">Structured Progression</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Foundations, applied labs, and portfolio capstone
                </p>
              </div>
              <div className="p-5">
                <p className="font-mono text-2xl font-bold text-[#F5B942] tabular-nums">Verified</p>
                <p className="mt-1 text-sm font-semibold text-[#F1F5F9]">Audit-Ready Evidence</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Proven scores paired with deployed deliverables
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Explanation & Three Core Pillars */}
        <section id="platform" className="py-20 bg-[#0B1A2E] border-b border-[#1E3A5F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#14B8A6]">Why SkillPilot AI</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F1F5F9] text-balance">
                Three intelligence layers working as one career cockpit.
              </h2>
              <p className="mt-4 text-base text-[#94A3B8] leading-[1.65]">
                Most students apply with unverified resumes while guessing which skills matter.
                SkillPilot AI structures your career readiness around evidence instead of assumptions.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Pillar 01 */}
              <div className="lg:col-span-7 sp-card-hover p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#14B8A6]">01</span>
                    <FileSearch className="w-5 h-5 text-[#14B8A6]" />
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-bold text-[#F1F5F9]">
                    Resume Intelligence
                  </h3>
                  <p className="mt-3 text-base text-[#94A3B8] leading-[1.65] max-w-xl">
                    Upload your PDF resume to extract education, engineering experience, and every
                    claimed technical skill. Each claim is mapped to its resume section and flagged
                    until verified through practical performance.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-[#1E3A5F] flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-[#94A3B8]">
                    PDF Upload & Preview · Claimed Skill Extraction · AI Ready
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('resume')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors cursor-pointer"
                  >
                    <span>Try Resume Upload</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Pillar 02 */}
              <div className="lg:col-span-5 sp-card-hover p-8 flex flex-col justify-between bg-gradient-to-br from-[#132741] to-[#0E2038]">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#22D3EE]">02</span>
                    <Terminal className="w-5 h-5 text-[#22D3EE]" />
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-bold text-[#F1F5F9]">
                    Practical Assessment
                  </h3>
                  <p className="mt-3 text-base text-[#94A3B8] leading-[1.65]">
                    Go beyond self-reported skill bars. Complete role-specific coding tasks,
                    debugging scenarios, hardware labs, and design trade-offs that score real
                    execution ability.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-[#1E3A5F] flex items-center justify-between">
                  <span className="text-xs text-[#94A3B8]">MCQ · Coding · Debugging · Labs</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('assessment')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22D3EE] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    <span>Take Assessment</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Pillar 03 */}
              <div className="lg:col-span-5 sp-card-hover p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#14B8A6]">03</span>
                    <BarChart3 className="w-5 h-5 text-[#14B8A6]" />
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-bold text-[#F1F5F9]">
                    Market Intelligence
                  </h3>
                  <p className="mt-3 text-base text-[#94A3B8] leading-[1.65]">
                    Benchmark your target role against real hiring specifications—technical and
                    soft skill frequencies, compensation ranges, and hiring company stacks—ready
                    for live Olostep and Crustdata feeds.
                  </p>
                </div>
                <div className="mt-8 pt-5 border-t border-[#1E3A5F] flex items-center justify-between">
                  <span className="text-xs text-[#94A3B8]">Role Demand · Company Intel</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('market')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22D3EE] hover:text-[#14B8A6] transition-colors cursor-pointer"
                  >
                    <span>Explore Market</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Central Engine Preview: Three-Way Skill Gap Analysis */}
              <div
                id="skill-gap-engine"
                className="lg:col-span-7 sp-card-hover p-8 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#22D3EE]">
                      Core Analytical Engine
                    </span>
                    <GitCompare className="w-5 h-5 text-[#22D3EE]" />
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-bold text-[#F1F5F9]">
                    Three-Way Skill Gap Analysis
                  </h3>
                  <p className="mt-2.5 text-base text-[#94A3B8] leading-[1.65]">
                    Every skill is evaluated simultaneously across Claimed (Resume), Demonstrated
                    (Assessment), and Market Demand (Job Postings) to isolate exactly what to learn
                    next.
                  </p>

                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[#1E3A5F]">
                    <div>
                      <p className="text-xs font-semibold text-[#F5B942]">Proven and In Demand</p>
                      <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                        Verified skills aligned with employer postings—ready for recruiter review.
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#22D3EE]">Claimed, Not Proven</p>
                      <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                        Resume bullet points that fell short in practical coding or debugging tests.
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#14B8A6]">In Demand, Untested</p>
                      <p className="mt-1 text-xs text-[#94A3B8] leading-relaxed">
                        High-frequency hiring requirements missing from your verified profile.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('skill-gap')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22D3EE] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    <span>Inspect Live Gap Matrix</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="how-it-works" className="py-20 bg-[#071322] border-b border-[#1E3A5F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#14B8A6]">Flight Plan · How It Works</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F1F5F9] text-balance">
                A clear flight path from unverified resume to job-ready proof.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-5 gap-5">
              {[
                {
                  step: '01',
                  title: 'Upload Resume',
                  desc: 'Drop your PDF to map claimed technical skills, roles, and coursework.',
                  target: 'resume' as PageId,
                },
                {
                  step: '02',
                  title: 'Prove Ability',
                  desc: 'Complete practical coding, debugging, and design questions for your track.',
                  target: 'assessment' as PageId,
                },
                {
                  step: '03',
                  title: 'Benchmark Market',
                  desc: 'Inspect role demand frequencies, job specifications, and hiring employers.',
                  target: 'market' as PageId,
                },
                {
                  step: '04',
                  title: 'Pinpoint Gaps',
                  desc: 'Compare Claimed vs Demonstrated vs Market scores in a three-way diagnostic.',
                  target: 'skill-gap' as PageId,
                },
                {
                  step: '05',
                  title: 'Build & Execute',
                  desc: 'Launch a targeted capstone project and follow a milestone-driven 90-day plan.',
                  target: 'roadmap' as PageId,
                },
              ].map((item) => (
                <div key={item.step} className="sp-card-hover p-6 flex flex-col justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#14B8A6]">
                      Step {item.step}
                    </span>
                    <h3 className="mt-3 font-display text-lg font-bold text-[#F1F5F9]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.target)}
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE] hover:text-[#F1F5F9] transition-colors cursor-pointer"
                  >
                    <span>Open step</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Personalized Project Recommendation Spotlight */}
        <section id="project-recommendation" className="py-20 bg-[#0B1A2E] border-b border-[#1E3A5F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-[16px] overflow-hidden border border-[#1E3A5F] bg-[#132741] shadow-xl">
                  <img
                    src={ASSETS.projectArchitecture}
                    alt="Engineering lab hardware microchip and circuit architecture visual"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-[#14B8A6]">
                  Personalized Project Recommendation
                </p>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F1F5F9] text-balance">
                  Turn your biggest skill gap into your strongest portfolio artifact.
                </h2>
                <p className="mt-4 text-base text-[#94A3B8] leading-[1.65]">
                  Instead of generic to-do apps, SkillPilot AI prescribes a production-grade
                  project tied directly to your highest-priority gap—complete with technical
                  deliverables, evaluation rubrics, and a 90-day execution schedule.
                </p>

                <ul className="mt-6 space-y-3 text-sm text-[#F1F5F9]">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#F5B942] mt-1 shrink-0" />
                    <span>
                      Directly targets gaps between resume claims and practical assessment scores.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#F5B942] mt-1 shrink-0" />
                    <span>
                      Includes weekly milestones, architecture benchmarks, and recruiter evaluation
                      criteria.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#F5B942] mt-1 shrink-0" />
                    <span>
                      Syncs seamlessly into your Days 1–30, 31–60, and 61–90 learning roadmap.
                    </span>
                  </li>
                </ul>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="sp-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Inspect Recommended Project</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('roadmap')}
                    className="sp-btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CalendarClock className="w-4 h-4" />
                    <span>View 90-Day Roadmap</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Conversion Band */}
        <section className="py-16 bg-[#132741] border-b border-[#1E3A5F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F5F9] text-balance">
                Ready to take command of your career readiness?
              </h2>
              <p className="mt-2 text-base text-[#94A3B8]">
                Explore the full interactive student dashboard, resume analyzer, practical
                assessment, three-way skill gap engine, and 90-day roadmap.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="sp-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Enter Student Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Editorial Cockpit Footer */}
      <footer className="bg-[#071322] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display font-bold text-sm text-[#F1F5F9]">
              SkillPilot <span className="text-[#22D3EE]">AI</span>
            </span>
            <span aria-hidden="true" className="text-[#1E3A5F]">·</span>
            <span>Discover Your Potential. Build Your Skills. Prove Your Abilities.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-[#F1F5F9] transition-colors cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('skill-gap')}
              className="hover:text-[#F1F5F9] transition-colors cursor-pointer"
            >
              Skill Gap Analysis
            </button>
            <button
              type="button"
              onClick={() => onNavigate('employer')}
              className="hover:text-[#F1F5F9] transition-colors cursor-pointer"
            >
              Employer Intelligence
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="hover:text-[#F1F5F9] transition-colors cursor-pointer"
            >
              API Integration Readiness
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
