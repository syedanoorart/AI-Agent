import {
  ActivityEntry,
  AssessmentQuestion,
  AssessmentResult,
  CareerRoleId,
  EmployerProfile,
  MarketJobPosting,
  MarketSkillBenchmark,
  RecommendedProject,
  ResumeData,
  RoadmapPhase,
  RoleMetadata,
  StudentProfile,
  UserPreferences,
} from '../types';

export const ASSETS = {
  heroWorkspace: '/src/assets/images/hero_flight_path_cockpit_1795856123784.jpg',
  studentAvatar: '/src/assets/images/avatar_student_maya_1795800120353.jpg',
  projectArchitecture: '/src/assets/images/engineering_lab_circuit_1795856127600.jpg',
  aiCompanion: '/src/assets/images/ai_companion_pilot_1795856126661.jpg',
};

export const CAREER_ROLES: Record<CareerRoleId, RoleMetadata> = {
  fullstack: {
    id: 'fullstack',
    title: 'Full-Stack Software Engineer',
    shortTitle: 'Full-Stack Engineer',
    level: 'Early Career / New Grad (L3–L4)',
    demandGrowth: '+18.4% YoY (Sample Benchmark)',
    medianEntrySalary: '$118,000 – $142,000',
    openRolesEstimate: '4,280 sample benchmark listings',
    summary:
      'Designs end-to-end web applications combining typed frontend architectures, resilient REST/GraphQL APIs, relational databases, and containerized deployment workflows.',
  },
  'backend-ai': {
    id: 'backend-ai',
    title: 'Backend & AI Systems Engineer',
    shortTitle: 'Backend & AI Engineer',
    level: 'Early Career / New Grad (L3–L4)',
    demandGrowth: '+26.2% YoY (Sample Benchmark)',
    medianEntrySalary: '$128,000 – $156,000',
    openRolesEstimate: '3,190 sample benchmark listings',
    summary:
      'Builds high-throughput Python/FastAPI and distributed microservices, vector search pipelines, evaluation harnesses, and low-latency API gateways.',
  },
  'data-eng': {
    id: 'data-eng',
    title: 'Data & Analytics Engineer',
    shortTitle: 'Data Engineer',
    level: 'Early Career / New Grad (L3–L4)',
    demandGrowth: '+15.1% YoY (Sample Benchmark)',
    medianEntrySalary: '$114,000 – $138,000',
    openRolesEstimate: '2,840 sample benchmark listings',
    summary:
      'Architects reliable ETL/ELT pipelines, SQL warehouse models, automated data quality checks, and analytical telemetry systems.',
  },
};

export const INITIAL_STUDENT_PROFILE: StudentProfile = {
  fullName: 'Maya Patel',
  email: 'maya.patel@uw.edu',
  university: 'University of Washington, Seattle',
  degree: 'B.S. in Computer Science',
  graduationYear: 'June 2026',
  gpa: '3.74 / 4.00',
  location: 'Seattle, WA',
  targetRoleId: 'fullstack',
  bio: 'Final-year computer science student focused on typed web applications, backend API reliability, and database performance. Looking for full-time software engineering roles starting Summer 2026.',
  githubUrl: 'github.com/mayapatel-dev',
  linkedinUrl: 'linkedin.com/in/mayapatel-cs',
  portfolioUrl: 'mayapatel.dev',
  avatarUrl: ASSETS.studentAvatar,
  openToRecruiters: true,
};

export function isDemoStockAvatarUrl(url?: string): boolean {
  if (!url) return false;
  return url.includes('avatar_student_maya');
}

export const EMPTY_STUDENT_PROFILE: StudentProfile = {
  fullName: '',
  email: '',
  university: '',
  degree: '',
  graduationYear: '',
  gpa: '',
  location: '',
  country: '',
  academicCategory: undefined,
  discipline: '',
  specialisation: '',
  academicYear: '',
  semester: '',
  graduationStatus: 'Studying',
  existingSkills: [],
  learningInterests: [],
  learningLevelPreference: 'Beginner',
  currentSkillLevel: 'Beginner',
  technicalInterests: [],
  customSkillCategories: [],
  careerGoals: '',
  targetRoleId: 'fullstack',
  targetCareerRole: '',
  engineeringBranch: undefined,
  customBranchName: '',
  bio: '',
  githubUrl: '',
  linkedinUrl: '',
  portfolioUrl: '',
  avatarUrl: '',
  profileImageUrl: '',
  onboardingCompleted: false,
  openToRecruiters: true,
};

export const INITIAL_RESUME_DATA: ResumeData = {
  fileName: 'Maya_Patel_Software_Engineer_Resume_2026.pdf',
  fileSizeBytes: 248320,
  uploadedAt: 'Nov 24, 2026 · 14:18 PST',
  status: 'Analyzed',
  previewObjectUrl: null,
  rawTextExcerpt:
    'MAYA PATEL — Seattle, WA | B.S. Computer Science, University of Washington (GPA 3.74). Experience: Software Engineering Intern at Northwind Commerce (React, TypeScript, Node.js, PostgreSQL). Undergraduate Research Assistant at UW Systems Lab (Python, Docker, Automated Testing). Projects: Campus Transit Live Map (React, REST APIs, Redis).',
  education: [
    {
      institution: 'University of Washington, Seattle',
      degree: 'B.S. in Computer Science (Paul G. Allen School)',
      period: 'Sep 2022 – Jun 2026',
      gpa: '3.74 / 4.00',
      highlights: [
        'Coursework: Distributed Systems, Database Internals, Web Programming, Software Engineering',
        'Dean’s List (6 Quarters) · Teaching Assistant for CSE 331 Software Design',
      ],
    },
  ],
  experience: [
    {
      organization: 'Northwind Commerce',
      role: 'Software Engineering Intern',
      period: 'Jun 2025 – Sep 2025',
      location: 'Seattle, WA',
      summary:
        'Built reusable TypeScript checkout UI components, refactored 14 REST endpoints in Node.js, and collaborated on PostgreSQL order-history queries.',
      technologies: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'REST APIs'],
    },
    {
      organization: 'UW Distributed Systems Lab',
      role: 'Undergraduate Research Assistant',
      period: 'Oct 2024 – May 2025',
      location: 'Seattle, WA',
      summary:
        'Maintained Python telemetry scripts and containerized benchmark workloads using Docker for weekly lab experiments.',
      technologies: ['Python', 'Docker', 'Git & CI/CD'],
    },
  ],
  claimedSkills: [
    {
      name: 'TypeScript',
      category: 'Core Engineering',
      claimedConfidence: 88,
      sourceSection: 'Experience',
      verified: true,
    },
    {
      name: 'React Architecture',
      category: 'Core Engineering',
      claimedConfidence: 86,
      sourceSection: 'Experience',
      verified: true,
    },
    {
      name: 'REST API Design',
      category: 'Backend & Data',
      claimedConfidence: 80,
      sourceSection: 'Experience',
      verified: true,
    },
    {
      name: 'PostgreSQL & Indexing',
      category: 'Backend & Data',
      claimedConfidence: 76,
      sourceSection: 'Experience',
      verified: false,
    },
    {
      name: 'Python & FastAPI',
      category: 'Backend & Data',
      claimedConfidence: 74,
      sourceSection: 'Projects',
      verified: true,
    },
    {
      name: 'Docker & Containers',
      category: 'Infrastructure',
      claimedConfidence: 72,
      sourceSection: 'Experience',
      verified: false,
    },
    {
      name: 'Automated Testing',
      category: 'Architecture & Testing',
      claimedConfidence: 68,
      sourceSection: 'Coursework',
      verified: false,
    },
  ],
  extractionNotes:
    'Demonstration parser extracted 7 technical claims across 2 work entries and 1 degree. Ready to connect to FastAPI + PDF layout extraction pipeline.',
};

export const EMPTY_RESUME_DATA: ResumeData = {
  fileName: '',
  fileSizeBytes: 0,
  uploadedAt: '',
  status: 'Not Uploaded',
  previewObjectUrl: null,
  rawTextExcerpt: '',
  education: [],
  experience: [],
  claimedSkills: [],
  extractionNotes:
    'No resume uploaded yet. Drop a PDF or text resume to extract claimed technical skills.',
};

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'q-ts-react-1',
    roleIds: ['fullstack', 'backend-ai', 'data-eng'],
    skillTested: 'TypeScript',
    dnaAxis: 'logic',
    format: 'multiple-choice',
    difficulty: 'Intermediate',
    title: 'Discriminated Union Type Narrowing',
    prompt:
      'An API response helper returns either `{ status: "ok"; data: User[] }` or `{ status: "error"; message: string }`. Which TypeScript pattern guarantees exhaustive compile-time checks when a third status `"rate_limited"` is added later?',
    options: [
      {
        id: 'a',
        label: 'Use an `if / else` block casting the payload with `as User[]`.',
        detail: 'Bypasses compiler verification when union variants expand.',
      },
      {
        id: 'b',
        label: 'Switch on `response.status` with a `default` branch assigning the value to `never`.',
        detail: 'Forces TypeScript to flag unhandled union variants at compile time.',
      },
      {
        id: 'c',
        label: 'Annotate the function return type as `Record<string, unknown>`.',
        detail: 'Erases discriminant information across downstream callers.',
      },
      {
        id: 'd',
        label: 'Use optional chaining `response?.data?.map(...)` without checking status.',
        detail: 'Silently ignores error and rate-limit states at runtime.',
      },
    ],
    correctOptionId: 'b',
    rubricExplanation:
      'Exhaustiveness checking via the `never` type ensures any future union member triggers a TypeScript compile error instead of a silent runtime bug.',
    points: 20,
  },
  {
    id: 'q-react-perf-2',
    roleIds: ['fullstack'],
    skillTested: 'React Architecture',
    dnaAxis: 'problem-solving',
    format: 'debugging',
    difficulty: 'Intermediate',
    title: 'Fix Stale Closure & Race Condition in Search Hook',
    prompt:
      'Users report that typing quickly in the candidate search bar occasionally overwrites newer results with an older, slower network response. Identify the root cause in the snippet below.',
    codeSnippet: `useEffect(() => {
  fetch(\`/api/jobs?q=\${query}\`)
    .then((res) => res.json())
    .then((data) => setJobs(data.items));
}, [query]);`,
    options: [
      {
        id: 'a',
        label: 'Attach an `AbortController` inside `useEffect` and abort the in-flight request in the cleanup function.',
        detail: 'Cancels superseded network calls so stale responses cannot commit state.',
      },
      {
        id: 'b',
        label: 'Remove `query` from the dependency array so the effect only fires once.',
        detail: 'Prevents the search bar from updating when users type.',
      },
      {
        id: 'c',
        label: 'Wrap `fetch` inside `useMemo` instead of `useEffect`.',
        detail: 'Violates React purity rules by performing side effects during render.',
      },
      {
        id: 'd',
        label: 'Call `setJobs([])` synchronously after `fetch` without cleanup.',
        detail: 'Does not prevent out-of-order promise resolution.',
      },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Returning a cleanup callback that calls `controller.abort()` (or checks an `ignore` boolean flag) eliminates out-of-order response overwrites.',
    points: 20,
  },
  {
    id: 'q-coding-api-3',
    roleIds: ['fullstack', 'backend-ai', 'data-eng'],
    skillTested: 'REST API Design',
    dnaAxis: 'implementation',
    format: 'coding',
    difficulty: 'Intermediate',
    title: 'Implement Idempotent Rate-Limit Key & Retry Guard',
    prompt:
      'Complete the helper function `buildIdempotentRequest(userId, action, payload)` so it returns a deterministic `idempotencyKey` string combining `userId` and `action`, validates non-empty inputs (throwing an `Error`), and includes an `X-Idempotency-Key` header.',
    starterCode: `export function buildIdempotentRequest(
  userId: string,
  action: string,
  payload: Record<string, unknown>
) {
  // 1. Validate userId and action are non-empty strings
  // 2. Build idempotencyKey using userId and action
  // 3. Return { headers: { 'X-Idempotency-Key': idempotencyKey }, body: JSON.stringify(payload) }
  if (!userId || !action) {
    throw new Error('Missing required fields');
  }
  const idempotencyKey = \`\${userId}:\${action}\`;
  return {
    headers: {
      'Content-Type': 'application/json',
      'X-Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  };
}`,
    expectedCodeTokens: ['throw new Error', 'X-Idempotency-Key', 'JSON.stringify', 'return'],
    rubricExplanation:
      'Production API clients enforce input validation and pass explicit idempotency headers so retried POST mutations do not duplicate records.',
    points: 20,
  },
  {
    id: 'q-sql-index-4',
    roleIds: ['fullstack', 'backend-ai', 'data-eng'],
    skillTested: 'PostgreSQL & Indexing',
    dnaAxis: 'technical',
    format: 'problem-solving',
    difficulty: 'Advanced',
    title: 'Resolve Sequential Scan on Multi-Tenant Orders Table',
    prompt:
      'A 14-million-row `orders` table runs `SELECT id, total_cents FROM orders WHERE tenant_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT 25;` in 1,420ms. Currently only `PRIMARY KEY (id)` and `INDEX (created_at)` exist. Which index design best eliminates the sort and sequential scan?',
    options: [
      {
        id: 'a',
        label: 'Create a composite B-tree index on `(tenant_id, status, created_at DESC)`.',
        detail: 'Matches equality predicates first, then satisfies the `ORDER BY ... LIMIT 25` via index scan.',
      },
      {
        id: 'b',
        label: 'Add three separate single-column indexes on `tenant_id`, `status`, and `total_cents`.',
        detail: 'Forces bitmap heap scans and still requires sorting matching rows.',
      },
      {
        id: 'c',
        label: 'Create a composite index on `(created_at DESC, status, tenant_id)`.',
        detail: 'Leading with range/order column forces scanning unrelated tenants.',
      },
      {
        id: 'd',
        label: 'Increase `work_mem` to 2GB without adding indexes.',
        detail: 'Masks I/O overhead temporarily and risks OOM under concurrent load.',
      },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Placing equality filter columns (`tenant_id`, `status`) ahead of the sort column (`created_at DESC`) enables a fast backward/forward B-tree index scan with early termination at `LIMIT 25`.',
    points: 20,
  },
  {
    id: 'q-docker-ci-5',
    roleIds: ['fullstack', 'backend-ai'],
    skillTested: 'Docker & Containers',
    dnaAxis: 'adaptability',
    format: 'debugging',
    difficulty: 'Intermediate',
    title: 'Optimize Bloated Node/Python Container Build Cache',
    prompt:
      'Every one-line source code edit triggers a full 4-minute `npm ci` rebuild in CI. Look at the Dockerfile excerpt and select the structural fix.',
    codeSnippet: `FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run build
CMD ["node", "dist/server.js"]`,
    options: [
      {
        id: 'a',
        label: 'Copy `package.json` and `package-lock.json` first, run `npm ci`, then `COPY . .` and use a multi-stage build.',
        detail: 'Preserves Docker dependency layer cache whenever only source files change.',
      },
      {
        id: 'b',
        label: 'Switch from `npm ci` to `npm install --force` on every build.',
        detail: 'Breaks lockfile determinism and still invalidates cache after `COPY . .`.',
      },
      {
        id: 'c',
        label: 'Run `COPY . .` twice so Docker caches the second copy.',
        detail: 'Does not preserve dependency layer caching.',
      },
      {
        id: 'd',
        label: 'Remove `WORKDIR /app` to build inside root `/` directly.',
        detail: 'Has no impact on layer invalidation and degrades container hygiene.',
      },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Docker caches layers sequentially. Copying manifest files before installing dependencies isolates the dependency layer from routine source edits.',
    points: 20,
  },
  {
    id: 'q-testing-6',
    roleIds: ['fullstack', 'backend-ai', 'data-eng'],
    skillTested: 'Automated Testing',
    dnaAxis: 'communication',
    format: 'problem-solving',
    difficulty: 'Intermediate',
    title: 'Choose Test Strategy for Webhook Payment Processing',
    prompt:
      'Your team is shipping a billing webhook endpoint that verifies HMAC signatures, updates invoice records in PostgreSQL, and enqueues receipt emails. Which test combination gives the highest regression confidence without brittle mocks?',
    options: [
      {
        id: 'a',
        label: 'Snapshot tests on the raw JSON payload string only.',
        detail: 'Does not exercise signature verification or database transaction state.',
      },
      {
        id: 'b',
        label: 'Unit tests for signature verification + integration tests against an ephemeral Postgres DB with a stubbed email queue.',
        detail: 'Verifies real SQL constraints and idempotency while isolating external SMTP I/O.',
      },
      {
        id: 'c',
        label: 'Mock every ORM method and assert `db.query` was called twice.',
        detail: 'Passes even when SQL syntax, constraints, or migrations are broken.',
      },
      {
        id: 'd',
        label: 'Manual Postman checks in staging before every release.',
        detail: 'Not repeatable or enforced in pull requests.',
      },
    ],
    correctOptionId: 'b',
    rubricExplanation:
      'Testing real database persistence against an ephemeral instance catches schema, transaction, and idempotency bugs that mocked ORM calls hide.',
    points: 20,
  },
];

export const INITIAL_ASSESSMENT_RESULT: AssessmentResult = {
  roleId: 'fullstack',
  completedAt: 'Nov 25, 2026 · 10:42 PST',
  totalScore: 84,
  maxScore: 120,
  percentage: 70,
  demonstratedBySkill: {
    TypeScript: 88,
    'React Architecture': 85,
    'REST API Design': 82,
    'Python & FastAPI': 78,
    'PostgreSQL & Indexing': 46,
    'Docker & Containers': 42,
    'Automated Testing': 51,
  },
  answers: [],
};

export const MARKET_SKILLS_BY_ROLE: Record<CareerRoleId, MarketSkillBenchmark[]> = {
  fullstack: [
    { skill: 'TypeScript', type: 'Technical', demandFrequency: 94, trendDelta: '+9%', priority: 'Critical' },
    { skill: 'React Architecture', type: 'Technical', demandFrequency: 91, trendDelta: '+6%', priority: 'Critical' },
    { skill: 'PostgreSQL & Indexing', type: 'Technical', demandFrequency: 86, trendDelta: '+11%', priority: 'Critical' },
    { skill: 'REST API Design', type: 'Technical', demandFrequency: 89, trendDelta: '+4%', priority: 'Critical' },
    { skill: 'Docker & Containers', type: 'Technical', demandFrequency: 79, trendDelta: '+13%', priority: 'High' },
    { skill: 'Automated Testing', type: 'Technical', demandFrequency: 82, trendDelta: '+8%', priority: 'High' },
    { skill: 'System Design & Caching', type: 'Technical', demandFrequency: 84, trendDelta: '+15%', priority: 'Critical' },
    { skill: 'Cloud CI/CD Pipelines', type: 'Technical', demandFrequency: 76, trendDelta: '+10%', priority: 'High' },
    { skill: 'Technical Communication', type: 'Soft', demandFrequency: 88, trendDelta: '+5%', priority: 'High' },
    { skill: 'Code Review & Collaboration', type: 'Soft', demandFrequency: 83, trendDelta: '+7%', priority: 'High' },
    { skill: 'Debugging Under Ambiguity', type: 'Soft', demandFrequency: 78, trendDelta: '+9%', priority: 'Emerging' },
  ],
  'backend-ai': [
    { skill: 'Python & FastAPI', type: 'Technical', demandFrequency: 95, trendDelta: '+22%', priority: 'Critical' },
    { skill: 'PostgreSQL & Indexing', type: 'Technical', demandFrequency: 90, trendDelta: '+12%', priority: 'Critical' },
    { skill: 'REST API Design', type: 'Technical', demandFrequency: 92, trendDelta: '+6%', priority: 'Critical' },
    { skill: 'Docker & Containers', type: 'Technical', demandFrequency: 88, trendDelta: '+14%', priority: 'Critical' },
    { skill: 'System Design & Caching', type: 'Technical', demandFrequency: 89, trendDelta: '+19%', priority: 'Critical' },
    { skill: 'LLM Evaluation & Retrieval', type: 'Technical', demandFrequency: 81, trendDelta: '+34%', priority: 'High' },
    { skill: 'Automated Testing', type: 'Technical', demandFrequency: 84, trendDelta: '+9%', priority: 'High' },
    { skill: 'Technical Communication', type: 'Soft', demandFrequency: 85, trendDelta: '+4%', priority: 'High' },
    { skill: 'Production Incident Triage', type: 'Soft', demandFrequency: 79, trendDelta: '+11%', priority: 'High' },
  ],
  'data-eng': [
    { skill: 'PostgreSQL & Indexing', type: 'Technical', demandFrequency: 96, trendDelta: '+10%', priority: 'Critical' },
    { skill: 'Python & FastAPI', type: 'Technical', demandFrequency: 91, trendDelta: '+12%', priority: 'Critical' },
    { skill: 'Data Modeling & dbt', type: 'Technical', demandFrequency: 87, trendDelta: '+18%', priority: 'Critical' },
    { skill: 'Cloud CI/CD Pipelines', type: 'Technical', demandFrequency: 78, trendDelta: '+11%', priority: 'High' },
    { skill: 'Automated Testing', type: 'Technical', demandFrequency: 82, trendDelta: '+14%', priority: 'High' },
    { skill: 'Docker & Containers', type: 'Technical', demandFrequency: 75, trendDelta: '+9%', priority: 'High' },
    { skill: 'Stakeholder Alignment', type: 'Soft', demandFrequency: 89, trendDelta: '+7%', priority: 'High' },
    { skill: 'Data Quality Storytelling', type: 'Soft', demandFrequency: 81, trendDelta: '+10%', priority: 'Emerging' },
  ],
};

export const MARKET_JOB_POSTINGS: MarketJobPosting[] = [
  {
    id: 'job-1',
    roleId: 'fullstack',
    title: 'Software Engineer I — Core Product Platform',
    company: 'Veridian Cloud Systems',
    location: 'Seattle, WA',
    workMode: 'Hybrid',
    compensationRange: '$126,000 – $144,000',
    postedLabel: 'Sample Benchmark · Q4 2026',
    experienceLevel: '0–2 Years / New Grad',
    requiredSkills: ['TypeScript', 'React Architecture', 'PostgreSQL & Indexing', 'REST API Design', 'Automated Testing'],
    niceToHaveSkills: ['Docker & Containers', 'System Design & Caching'],
    summary:
      'Own customer-facing analytics workflows and write high-throughput API endpoints backed by PostgreSQL with automated integration test coverage.',
    sourceLabel: 'Demonstration Dataset (Olostep Adapter Ready)',
  },
  {
    id: 'job-2',
    roleId: 'fullstack',
    title: 'Full-Stack Software Engineer — Growth Infrastructure',
    company: 'Kestrel Financial Technologies',
    location: 'San Francisco, CA',
    workMode: 'Hybrid',
    compensationRange: '$132,000 – $150,000',
    postedLabel: 'Sample Benchmark · Q4 2026',
    experienceLevel: 'New Grad / Early Career',
    requiredSkills: ['TypeScript', 'React Architecture', 'System Design & Caching', 'PostgreSQL & Indexing', 'Cloud CI/CD Pipelines'],
    niceToHaveSkills: ['Docker & Containers', 'Python & FastAPI'],
    summary:
      'Build real-time treasury dashboards, optimize slow database read paths using Redis caching, and maintain containerized CI/CD deployments.',
    sourceLabel: 'Demonstration Dataset (Olostep Adapter Ready)',
  },
  {
    id: 'job-3',
    roleId: 'fullstack',
    title: 'Associate Product Engineer',
    company: 'Helios Grid Analytics',
    location: 'Remote (US)',
    workMode: 'Remote',
    compensationRange: '$118,000 – $134,000',
    postedLabel: 'Sample Benchmark · Q4 2026',
    experienceLevel: '0–2 Years',
    requiredSkills: ['TypeScript', 'React Architecture', 'REST API Design', 'Docker & Containers', 'Automated Testing'],
    niceToHaveSkills: ['PostgreSQL & Indexing', 'Cloud CI/CD Pipelines'],
    summary:
      'Partner with energy operations engineers and product designers to deliver accessible smart-grid telemetry tools with strict end-to-end test reliability.',
    sourceLabel: 'Demonstration Dataset (Olostep Adapter Ready)',
  },
  {
    id: 'job-4',
    roleId: 'backend-ai',
    title: 'Backend Engineer — Applied AI Platform',
    company: 'Arbor Robotics & AI',
    location: 'Seattle, WA',
    workMode: 'Hybrid',
    compensationRange: '$138,000 – $158,000',
    postedLabel: 'Sample Benchmark · Q4 2026',
    experienceLevel: '0–2 Years',
    requiredSkills: ['Python & FastAPI', 'PostgreSQL & Indexing', 'Docker & Containers', 'System Design & Caching', 'LLM Evaluation & Retrieval'],
    niceToHaveSkills: ['Automated Testing', 'Cloud CI/CD Pipelines'],
    summary:
      'Architect asynchronous FastAPI services, retrieval benchmarks, and containerized worker queues supporting enterprise AI workflows.',
    sourceLabel: 'Demonstration Dataset (Olostep Adapter Ready)',
  },
  {
    id: 'job-5',
    roleId: 'data-eng',
    title: 'Junior Data & Analytics Engineer',
    company: 'Meridian Logistics Intelligence',
    location: 'Austin, TX',
    workMode: 'Hybrid',
    compensationRange: '$116,000 – $132,000',
    postedLabel: 'Sample Benchmark · Q4 2026',
    experienceLevel: 'New Grad / 1+ Year',
    requiredSkills: ['PostgreSQL & Indexing', 'Python & FastAPI', 'Data Modeling & dbt', 'Automated Testing'],
    niceToHaveSkills: ['Docker & Containers', 'Cloud CI/CD Pipelines'],
    summary:
      'Design tested SQL transformation layers, automate data freshness checks, and optimize analytical query latency across shipment pipelines.',
    sourceLabel: 'Demonstration Dataset (Olostep Adapter Ready)',
  },
];

export const EMPLOYER_PROFILES: EmployerProfile[] = [
  {
    id: 'emp-veridian',
    name: 'Veridian Cloud Systems',
    monogram: 'VC',
    accentHex: '#1D4ED8',
    industry: 'Cloud Observability & Developer Infrastructure',
    location: 'Seattle, WA · Hybrid',
    headquarters: 'Seattle, WA',
    engineeringHeadcount: '420 Engineers',
    hiringStatus: 'Actively Hiring',
    hiringVelocityNote: 'Sample benchmark: +14% engineering growth over 2 quarters',
    relevantRoles: [
      { title: 'Software Engineer I — Core Platform', roleId: 'fullstack', openings: 4, level: 'L3 New Grad' },
      { title: 'Backend Engineer — Ingestion APIs', roleId: 'backend-ai', openings: 2, level: 'L3–L4' },
    ],
    requiredSkills: ['TypeScript', 'React Architecture', 'PostgreSQL & Indexing', 'REST API Design', 'Automated Testing'],
    companySummary:
      'Builds distributed telemetry and developer observability dashboards for mid-market SaaS engineering organizations. Known for structured early-career mentorship and practical code-review interviews.',
    interviewFocus: 'Live debugging in TypeScript, PostgreSQL query tuning, and API design trade-offs.',
    foundedYear: 2019,
    stage: 'Series C · $140M Raised',
  },
  {
    id: 'emp-kestrel',
    name: 'Kestrel Financial Technologies',
    monogram: 'KF',
    accentHex: '#0A1628',
    industry: 'B2B Payments & Treasury Automation',
    location: 'San Francisco, CA & New York, NY',
    headquarters: 'San Francisco, CA',
    engineeringHeadcount: '290 Engineers',
    hiringStatus: 'Actively Hiring',
    hiringVelocityNote: 'Sample benchmark: Expanding platform reliability & full-stack squads',
    relevantRoles: [
      { title: 'Full-Stack Software Engineer — Growth', roleId: 'fullstack', openings: 3, level: 'L3–L4' },
      { title: 'Data & Analytics Engineer', roleId: 'data-eng', openings: 2, level: 'L3' },
    ],
    requiredSkills: ['TypeScript', 'React Architecture', 'System Design & Caching', 'PostgreSQL & Indexing', 'Cloud CI/CD Pipelines'],
    companySummary:
      'Automates multi-currency ledger reconciliation and real-time cashflow visibility for CFO teams. Emphasizes high-reliability relational databases and idempotent API architecture.',
    interviewFocus: 'Idempotent API implementation, relational indexing, and cache invalidation scenarios.',
    foundedYear: 2020,
    stage: 'Series B · $82M Raised',
  },
  {
    id: 'emp-arbor',
    name: 'Arbor Robotics & AI',
    monogram: 'AR',
    accentHex: '#6D28D9',
    industry: 'Applied AI & Industrial Automation',
    location: 'Seattle, WA · Hybrid',
    headquarters: 'Seattle, WA',
    engineeringHeadcount: '165 Engineers',
    hiringStatus: 'Selective Hiring',
    hiringVelocityNote: 'Sample benchmark: Focused hiring on Python backend & evaluation systems',
    relevantRoles: [
      { title: 'Backend Engineer — Applied AI Platform', roleId: 'backend-ai', openings: 3, level: 'L3–L4' },
      { title: 'Full-Stack Visualization Engineer', roleId: 'fullstack', openings: 1, level: 'L3' },
    ],
    requiredSkills: ['Python & FastAPI', 'PostgreSQL & Indexing', 'Docker & Containers', 'System Design & Caching', 'LLM Evaluation & Retrieval'],
    companySummary:
      'Develops vision-guided warehouse automation paired with FastAPI orchestration services and real-time operator telemetry consoles.',
    interviewFocus: 'Async Python services, Docker multi-stage packaging, and retrieval evaluation design.',
    foundedYear: 2021,
    stage: 'Series B · $65M Raised',
  },
  {
    id: 'emp-helios',
    name: 'Helios Grid Analytics',
    monogram: 'HG',
    accentHex: '#0F766E',
    industry: 'Smart Grid & Clean-Energy Telemetry Software',
    location: 'Remote (US) · HQ Boston, MA',
    headquarters: 'Boston, MA',
    engineeringHeadcount: '210 Engineers',
    hiringStatus: 'Actively Hiring',
    hiringVelocityNote: 'Sample benchmark: Hiring early-career engineers with strong testing habits',
    relevantRoles: [
      { title: 'Associate Product Engineer', roleId: 'fullstack', openings: 5, level: 'New Grad' },
      { title: 'Junior Data Platform Engineer', roleId: 'data-eng', openings: 2, level: 'New Grad' },
    ],
    requiredSkills: ['TypeScript', 'React Architecture', 'REST API Design', 'Docker & Containers', 'Automated Testing'],
    companySummary:
      'Provides renewable microgrid forecasting and utility telemetry dashboards to regional energy operators. Prioritizes accessibility, fault-tolerant backend design, and automated testing discipline.',
    interviewFocus: 'Accessible React state architecture, integration testing, and REST error handling.',
    foundedYear: 2018,
    stage: 'Series C · $115M Raised',
  },
  {
    id: 'emp-meridian',
    name: 'Meridian Logistics Intelligence',
    monogram: 'ML',
    accentHex: '#1E3A8A',
    industry: 'Supply Chain & Freight Telemetry',
    location: 'Austin, TX · Hybrid',
    headquarters: 'Austin, TX',
    engineeringHeadcount: '135 Engineers',
    hiringStatus: 'Upcoming Cohort',
    hiringVelocityNote: 'Sample benchmark: Spring/Summer 2026 New Grad Engineering cohort opening',
    relevantRoles: [
      { title: 'Junior Data & Analytics Engineer', roleId: 'data-eng', openings: 3, level: 'New Grad' },
      { title: 'Full-Stack Platform Engineer', roleId: 'fullstack', openings: 2, level: 'New Grad' },
    ],
    requiredSkills: ['PostgreSQL & Indexing', 'Python & FastAPI', 'Data Modeling & dbt', 'Automated Testing', 'Cloud CI/CD Pipelines'],
    companySummary:
      'Transforms live port, carrier, and customs feeds into predictive ETA models and customer supply-chain portals.',
    interviewFocus: 'SQL query optimization, pipeline idempotency, and pragmatic schema modeling.',
    foundedYear: 2020,
    stage: 'Series A · $38M Raised',
  },
];

export const PROJECTS_BY_ROLE: Record<CareerRoleId, RecommendedProject> = {
  fullstack: {
    id: 'proj-pg-cache-api',
    roleId: 'fullstack',
    targetGapSkill: 'PostgreSQL & Indexing',
    title: 'High-Throughput Multi-Tenant Event & Order Ledger with Query Telemetry',
    subtitle: 'Close your largest verified gap across PostgreSQL indexing, caching architecture, Docker packaging, and automated integration testing.',
    whyRecommended:
      'Your resume claims PostgreSQL and Docker experience (76% and 72% claimed), while your practical assessment scored 46% on composite indexing and 42% on container build caching. Meanwhile, 86% of Full-Stack roles require production PostgreSQL fluency and 84% expect caching architecture. Building and benchmarking this system turns an unverified resume claim into recruiter-ready proof.',
    skillsDeveloped: [
      'PostgreSQL & Indexing',
      'System Design & Caching',
      'Docker & Containers',
      'Automated Testing',
      'Cloud CI/CD Pipelines',
    ],
    difficulty: 'Upper-Intermediate',
    duration: '6 Weeks',
    estimatedHours: '42–50 Hours',
    technologies: ['TypeScript', 'Node.js / FastAPI', 'PostgreSQL 16', 'Redis', 'Docker Compose', 'GitHub Actions', 'Playwright / Vitest'],
    objectives: [
      'Seed 2,000,000 realistic multi-tenant transaction records and capture baseline `EXPLAIN ANALYZE` latency traces.',
      'Design composite B-tree and partial indexes that reduce p95 filtered pagination queries from >900ms to <25ms.',
      'Implement a Redis read-through cache with explicit invalidation on write mutations and idempotency-key enforcement.',
      'Package the entire stack with a multi-stage Dockerfile and run ephemeral PostgreSQL integration tests in GitHub Actions.',
    ],
    deliverables: [
      'Public GitHub repository with clean architecture documentation and reproducible Docker Compose setup',
      'Before-and-after SQL `EXPLAIN ANALYZE` performance benchmark report (Markdown + latency charts)',
      'Automated test suite achieving >85% coverage across idempotent endpoints and cache invalidation paths',
      'Live deployed telemetry dashboard allowing recruiters to inspect query plans and cache hit ratios',
    ],
    milestones: [
      {
        id: 'm1',
        title: 'Schema Design & 2M-Row Benchmark Harness',
        weekRange: 'Weeks 1–2',
        description: 'Define normalized multi-tenant schema, generate deterministic synthetic data, and record baseline slow-query timings.',
        completed: true,
      },
      {
        id: 'm2',
        title: 'Composite Indexing & Keyset Pagination',
        weekRange: 'Weeks 2–3',
        description: 'Replace offset pagination with cursor/keyset pagination and verify index-only scans using `EXPLAIN (ANALYZE, BUFFERS)`.',
        completed: false,
      },
      {
        id: 'm3',
        title: 'Redis Caching Layer & Idempotent Mutations',
        weekRange: 'Weeks 4–5',
        description: 'Add TTL + write-through invalidation, enforce `X-Idempotency-Key` headers, and measure hit-rate under load tests.',
        completed: false,
      },
      {
        id: 'm4',
        title: 'Multi-Stage Docker Build & CI Test Pipeline',
        weekRange: 'Week 6',
        description: 'Optimize Docker layer caching, run ephemeral Postgres integration tests on every PR, and publish recruiter walkthrough.',
        completed: false,
      },
    ],
    evaluationCriteria: [
      {
        criterion: 'Database Performance Engineering',
        weight: '30%',
        benchmark: 'Demonstrated >90% p95 latency reduction verified with reproducible `EXPLAIN ANALYZE` output.',
      },
      {
        criterion: 'Caching & API Correctness',
        weight: '25%',
        benchmark: 'Zero duplicate writes under concurrent retry tests; clean cache invalidation without stale reads.',
      },
      {
        criterion: 'Containerization & CI Hygiene',
        weight: '25%',
        benchmark: 'Multi-stage Docker image under 180MB with cached dependency layers and green CI pipeline.',
      },
      {
        criterion: 'Recruiter Documentation & Clarity',
        weight: '20%',
        benchmark: 'Architecture diagram, trade-off ADR notes, and a 3-minute recorded technical walkthrough.',
      },
    ],
    imageUrl: ASSETS.projectArchitecture,
    status: 'Recommended',
  },
  'backend-ai': {
    id: 'proj-ai-eval-service',
    roleId: 'backend-ai',
    targetGapSkill: 'LLM Evaluation & Retrieval',
    title: 'Hybrid Retrieval & Automated Evaluation Gateway (FastAPI + pgvector)',
    subtitle: 'Demonstrate production Python/FastAPI service design, vector + keyword hybrid indexing, and automated evaluation harnesses.',
    whyRecommended:
      '81% of Backend & AI Systems benchmark roles request retrieval evaluation workflows alongside PostgreSQL and Docker proficiency. This project directly addresses both your untested retrieval gap and container deployment reliability.',
    skillsDeveloped: ['LLM Evaluation & Retrieval', 'PostgreSQL & Indexing', 'Docker & Containers', 'System Design & Caching', 'Automated Testing'],
    difficulty: 'Advanced',
    duration: '6 Weeks',
    estimatedHours: '48–56 Hours',
    technologies: ['Python 3.12', 'FastAPI', 'PostgreSQL + pgvector', 'Redis', 'Docker', 'Pytest', 'GitHub Actions'],
    objectives: [
      'Build an async FastAPI ingestion and hybrid search API combining BM25 full-text search with pgvector cosine similarity.',
      'Implement a deterministic 100-query evaluation harness measuring Recall@5, MRR, and p95 endpoint latency.',
      'Add Redis semantic/query caching and structured request rate limiting.',
      'Containerize with multi-stage Python slim images and run automated pytest benchmarks on pull requests.',
    ],
    deliverables: [
      'Production-structured FastAPI codebase with OpenAPI schemas and typed Pydantic models',
      'Automated retrieval evaluation report comparing dense-only vs hybrid rank fusion',
      'Docker Compose deployment with health checks and load-test summary',
    ],
    milestones: [
      {
        id: 'm-ai-1',
        title: 'Async FastAPI Service & pgvector Schema',
        weekRange: 'Weeks 1–2',
        description: 'Set up HNSW vector indexes and full-text GIN indexes with benchmark corpus ingestion.',
        completed: false,
      },
      {
        id: 'm-ai-2',
        title: 'Reciprocal Rank Fusion & Evaluation Harness',
        weekRange: 'Weeks 3–4',
        description: 'Score retrieval quality automatically across 100 labeled queries and log regression metrics.',
        completed: false,
      },
      {
        id: 'm-ai-3',
        title: 'Caching, Container Optimization & CI Pipeline',
        weekRange: 'Weeks 5–6',
        description: 'Add Redis caching, reduce image size, and ship automated evaluation checks in CI.',
        completed: false,
      },
    ],
    evaluationCriteria: [
      { criterion: 'Retrieval Quality Measurability', weight: '35%', benchmark: 'Reproducible Recall@5 and MRR comparison table.' },
      { criterion: 'API Latency & Resilience', weight: '30%', benchmark: 'p95 under 120ms with graceful timeout handling.' },
      { criterion: 'Container & Test Automation', weight: '35%', benchmark: 'Automated pytest suite against containerized Postgres.' },
    ],
    imageUrl: ASSETS.projectArchitecture,
    status: 'Recommended',
  },
  'data-eng': {
    id: 'proj-dbt-quality-lake',
    roleId: 'data-eng',
    targetGapSkill: 'Data Modeling & dbt',
    title: 'End-to-End Tested ELT Warehouse & Data Quality Monitor',
    subtitle: 'Prove dimensional SQL modeling, automated data contracts, and CI-verified transformation pipelines.',
    whyRecommended:
      '87% of Data & Analytics Engineering benchmark listings prioritize tested SQL transformation models (dbt) and PostgreSQL optimization, both currently untested in your profile.',
    skillsDeveloped: ['Data Modeling & dbt', 'PostgreSQL & Indexing', 'Automated Testing', 'Cloud CI/CD Pipelines'],
    difficulty: 'Intermediate',
    duration: '6 Weeks',
    estimatedHours: '40–48 Hours',
    technologies: ['PostgreSQL', 'dbt Core', 'Python', 'Docker', 'GitHub Actions'],
    objectives: [
      'Ingest multi-source e-commerce event feeds into raw staging tables with idempotent Python loaders.',
      'Model star-schema fact and dimension tables using dbt with freshness, uniqueness, and referential integrity tests.',
      'Optimize warehouse analytical queries via partitioning and composite indexes.',
      'Run Slim CI checks on every schema pull request.',
    ],
    deliverables: [
      'Version-controlled dbt project with lineage DAG documentation',
      'Automated anomaly detection alerts and schema contract test suite',
      'Query cost and latency optimization benchmark report',
    ],
    milestones: [
      {
        id: 'm-de-1',
        title: 'Idempotent Ingestion & Staging Layer',
        weekRange: 'Weeks 1–2',
        description: 'Build repeatable Python ingestion jobs with dead-letter logging.',
        completed: false,
      },
      {
        id: 'm-de-2',
        title: 'Dimensional Models & Automated Data Tests',
        weekRange: 'Weeks 3–4',
        description: 'Create marts and enforce uniqueness, null, and accepted-value contracts.',
        completed: false,
      },
      {
        id: 'm-de-3',
        title: 'Partition Tuning & CI Automation',
        weekRange: 'Weeks 5–6',
        description: 'Benchmark warehouse aggregation queries and automate dbt CI runs.',
        completed: false,
      },
    ],
    evaluationCriteria: [
      { criterion: 'Schema & Modeling Clarity', weight: '35%', benchmark: 'Clean grain definitions and zero fan-out join errors.' },
      { criterion: 'Data Quality Test Coverage', weight: '35%', benchmark: 'All primary keys, foreign keys, and freshness SLAs tested.' },
      { criterion: 'Query Optimization & CI', weight: '30%', benchmark: 'Documented execution plan speedup and working CI workflow.' },
    ],
    imageUrl: ASSETS.projectArchitecture,
    status: 'Recommended',
  },
};

export const INITIAL_ROADMAP_PHASES: RoadmapPhase[] = [
  {
    id: 'phase-1',
    dayRange: 'Days 1–30',
    title: 'Build Foundational Knowledge',
    focusSummary:
      'Close conceptual gaps behind unverified resume claims—focusing on PostgreSQL B-tree internals, query plans, caching trade-offs, and Docker layer mechanics.',
    milestoneTitle: 'Milestone 1: Query Plan & Container Diagnostic Audit',
    milestoneOutcome: 'Read `EXPLAIN ANALYZE` plans fluently and pass a 90%+ verification retake on database & container fundamentals.',
    tasks: [
      {
        id: 't1',
        title: 'Study PostgreSQL B-tree, composite index ordering, and `EXPLAIN (ANALYZE, BUFFERS)`',
        type: 'Concept',
        estimatedHours: '6 hrs',
        skillFocus: 'PostgreSQL & Indexing',
        completed: true,
      },
      {
        id: 't2',
        title: 'Lab: Benchmark offset vs keyset pagination on a 1M-row local dataset',
        type: 'Lab',
        estimatedHours: '5 hrs',
        skillFocus: 'PostgreSQL & Indexing',
        completed: true,
      },
      {
        id: 't3',
        title: 'Master cache-aside, write-through, TTL jitter, and cache stampede prevention',
        type: 'Concept',
        estimatedHours: '5 hrs',
        skillFocus: 'System Design & Caching',
        completed: false,
      },
      {
        id: 't4',
        title: 'Refactor a sample Node/Python Dockerfile into a cached multi-stage build (<180MB)',
        type: 'Lab',
        estimatedHours: '4 hrs',
        skillFocus: 'Docker & Containers',
        completed: false,
      },
    ],
  },
  {
    id: 'phase-2',
    dayRange: 'Days 31–60',
    title: 'Develop Practical Skills',
    focusSummary:
      'Transition from isolated drills into production engineering habits: ephemeral database integration testing, idempotent API mutations, and automated CI pipelines.',
    milestoneTitle: 'Milestone 2: Verified Practical Re-Assessment & CI Pipeline',
    milestoneOutcome: 'Raise Demonstrated Score on PostgreSQL, Docker, and Testing above 80% in SkillPilot Practical Assessment.',
    tasks: [
      {
        id: 't5',
        title: 'Build an idempotent REST mutation service with retry-safe transaction locks',
        type: 'Lab',
        estimatedHours: '7 hrs',
        skillFocus: 'REST API Design',
        completed: false,
      },
      {
        id: 't6',
        title: 'Write integration tests against ephemeral PostgreSQL containers using Vitest/Pytest',
        type: 'Lab',
        estimatedHours: '8 hrs',
        skillFocus: 'Automated Testing',
        completed: false,
      },
      {
        id: 't7',
        title: 'Configure GitHub Actions CI with type-checking, lint, migration, and integration stages',
        type: 'Lab',
        estimatedHours: '5 hrs',
        skillFocus: 'Cloud CI/CD Pipelines',
        completed: false,
      },
      {
        id: 't8',
        title: 'Complete SkillPilot Practical Re-Assessment to verify improved proficiency',
        type: 'Verification',
        estimatedHours: '2 hrs',
        skillFocus: 'PostgreSQL & Indexing',
        completed: false,
      },
    ],
  },
  {
    id: 'phase-3',
    dayRange: 'Days 61–90',
    title: 'Complete and Demonstrate Recommended Project',
    focusSummary:
      'Ship the flagship multi-tenant ledger & telemetry project, publish reproducible latency benchmarks, and package recruiter-ready portfolio proof.',
    milestoneTitle: 'Milestone 3: Production Capstone & Recruiter Technical Dossier',
    milestoneOutcome: 'Live deployed project, documented latency gains, and 85%+ verified readiness across target employer requirements.',
    tasks: [
      {
        id: 't9',
        title: 'Implement full multi-tenant ledger with composite indexes and Redis caching telemetry',
        type: 'Project Build',
        estimatedHours: '14 hrs',
        skillFocus: 'System Design & Caching',
        completed: false,
      },
      {
        id: 't10',
        title: 'Run k6 load benchmarks and publish before/after p95 latency evidence report',
        type: 'Project Build',
        estimatedHours: '6 hrs',
        skillFocus: 'PostgreSQL & Indexing',
        completed: false,
      },
      {
        id: 't11',
        title: 'Finalize architecture decision records (ADRs), README, and 3-minute recruiter walkthrough',
        type: 'Project Build',
        estimatedHours: '4 hrs',
        skillFocus: 'Technical Communication',
        completed: false,
      },
      {
        id: 't12',
        title: 'Sync verified project deliverables to Recruiter Profile and apply to matched employers',
        type: 'Verification',
        estimatedHours: '3 hrs',
        skillFocus: 'Career Readiness',
        completed: false,
      },
    ],
  },
];

export const INITIAL_ACTIVITIES: ActivityEntry[] = [
  {
    id: 'act-1',
    title: 'Completed Full-Stack Practical Assessment',
    category: 'Assessment',
    timestamp: '2 hours ago',
    detail: 'Scored 70% overall — verified TypeScript (88%) & React (85%); flagged PostgreSQL indexing (46%) for improvement.',
  },
  {
    id: 'act-2',
    title: 'Three-Way Skill Gap Report Updated',
    category: 'Skill Gap',
    timestamp: '2 hours ago',
    detail: 'Identified 3 high-priority gaps across Claimed vs Demonstrated vs Market Demand benchmarks.',
  },
  {
    id: 'act-3',
    title: 'Resume Extracted & Parsed',
    category: 'Resume',
    timestamp: 'Yesterday',
    detail: 'Extracted 7 technical skill claims and 2 engineering roles from Maya_Patel_Software_Engineer_Resume_2026.pdf.',
  },
  {
    id: 'act-4',
    title: 'Roadmap Milestone Task Completed',
    category: 'Roadmap',
    timestamp: '2 days ago',
    detail: 'Finished keyset vs offset pagination benchmark lab in Days 1–30 Foundation phase.',
  },
];

export const INITIAL_PREFERENCES: UserPreferences = {
  weeklyStudyHours: 12,
  recruiterVisibility: true,
  emailDigestFrequency: 'Weekly',
  showIntegrationNotes: true,
};

export function createFreshRoadmapPhases(): RoadmapPhase[] {
  return INITIAL_ROADMAP_PHASES.map((phase) => ({
    ...phase,
    tasks: phase.tasks.map((task) => ({
      ...task,
      completed: false,
    })),
  }));
}

export function createFreshProjectsByRole(): Record<CareerRoleId, RecommendedProject> {
  const entries = Object.entries(PROJECTS_BY_ROLE).map(([roleId, proj]) => [
    roleId,
    {
      ...proj,
      status: 'Recommended' as const,
      startedAt: undefined,
      milestones: proj.milestones.map((m) => ({ ...m, completed: false })),
    },
  ]);
  return Object.fromEntries(entries) as Record<CareerRoleId, RecommendedProject>;
}
