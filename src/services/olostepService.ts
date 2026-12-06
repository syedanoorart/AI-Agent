import {
  CareerRoleId,
  MarketJobPosting,
  MarketSkillBenchmark,
  StudentProfile,
} from '../types';
import { MARKET_JOB_POSTINGS, MARKET_SKILLS_BY_ROLE } from '../data/demoData';
import { getDomainMarketFallbackForProfile } from '../data/domainAssessmentsCatalog';
import { resolveAcademicIdentity } from '../utils/academicProfileResolver';

/**
 * Dedicated Olostep Integration Module (Market & Job Posting Intelligence)
 *
 * Kept strictly separate from Crustdata employer intelligence.
 * Returns discipline-authentic benchmarks matching the student's actual degree,
 * engineering branch, or target career role across ALL non-medical fields
 * (ECE, EEE, Mechanical, Civil, Commerce, Management, Arts, Law, Science, BCA/IT, CSE)
 * instead of defaulting non-CS students to Full-Stack software benchmarks.
 */

export interface OlostepMarketSnapshot {
  sourceStatus: 'Demonstration Benchmark Dataset' | 'Live Olostep Sync';
  integrationNote: string;
  roleId: CareerRoleId;
  disciplineLabel: string;
  isBranchMatched: boolean;
  skills: MarketSkillBenchmark[];
  postings: MarketJobPosting[];
  lastSnapshotLabel: string;
}

export function getOlostepIntegrationMeta() {
  const proxyPath =
    (import.meta.env.VITE_OLOSTEP_PROXY_PATH as string | undefined) ||
    '/api/v1/integrations/olostep';
  return {
    provider: 'Olostep',
    domain: 'Job Postings & Market Skill Demand',
    connected: false,
    mode: 'Discipline Benchmark + Live Olostep Query',
    proxyPath,
    plannedOperations: [
      'Extract structured job requirements from career boards',
      'Normalize technical & soft skill frequency by role',
      'Refresh salary bands & regional hiring volume',
    ],
  };
}

export function fetchMarketIntelligenceSnapshot(
  roleId: CareerRoleId,
  profile?: StudentProfile
): OlostepMarketSnapshot {
  const identity = resolveAcademicIdentity(profile);
  const careerLabel =
    identity.targetCareerRole ||
    (identity.hasDegreeOrDiscipline ? identity.displayDiscipline : 'Selected Track');

  if (identity.hasDegreeOrDiscipline || identity.hasTargetCareerRole) {
    const fallback = getDomainMarketFallbackForProfile(identity);
    return {
      sourceStatus: 'Demonstration Benchmark Dataset',
      integrationNote: `Showing ${careerLabel} (${identity.displayDiscipline}) market benchmarks. Click "Query Live Olostep" to pull live job-board evidence for ${careerLabel}.`,
      roleId,
      disciplineLabel: careerLabel,
      isBranchMatched: true,
      skills: fallback.skills,
      postings: fallback.postings,
      lastSnapshotLabel: `${identity.displayShortLabel} Benchmark Dataset`,
    };
  }

  const skills = MARKET_SKILLS_BY_ROLE[roleId] ?? MARKET_SKILLS_BY_ROLE.fullstack;
  const rolePostings = MARKET_JOB_POSTINGS.filter((p) => p.roleId === roleId);
  const allPostings =
    rolePostings.length >= 2
      ? rolePostings
      : [...rolePostings, ...MARKET_JOB_POSTINGS.filter((p) => p.roleId !== roleId).slice(0, 2)];

  return {
    sourceStatus: 'Demonstration Benchmark Dataset',
    integrationNote:
      'Complete your academic profile to view discipline-specific benchmarks, or click "Query Live Olostep" to pull live external job-board evidence.',
    roleId,
    disciplineLabel: careerLabel,
    isBranchMatched: false,
    skills,
    postings: allPostings,
    lastSnapshotLabel: 'General Benchmark Dataset',
  };
}
