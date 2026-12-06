import crypto from 'crypto';
import type {
  DegreeRecord,
  LabAssessmentRecord,
  LabDifficulty,
  LabInteractiveConfig,
  LabRecord,
  LabStepRecord,
  LabType,
  SpecializationRecord,
  SubjectRecord,
} from '../lib/labsSchemas.ts';

/**
 * Deterministic RFC 4122 UUID generator from a stable slug so seeding into
 * Supabase PostgreSQL is 100% idempotent without duplicate rows.
 */
export function deterministicUuid(namespaceKey: string): string {
  const hash = crypto.createHash('sha256').update(`skillpilot-labs:${namespaceKey}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `a${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

export interface LabSeedBundle {
  degrees: DegreeRecord[];
  specializations: SpecializationRecord[];
  subjects: SubjectRecord[];
  labs: LabRecord[];
  steps: LabStepRecord[];
  assessments: LabAssessmentRecord[];
}

interface RawDegreeSpec {
  slug: string;
  name: string;
  category: string;
  description: string;
  specializations: Array<{
    slug: string;
    name: string;
    description: string;
    subjects: Array<{
      slug: string;
      name: string;
      semester: string;
      description: string;
    }>;
  }>;
}

const RAW_CATALOG: RawDegreeSpec[] = [
  // A. ENGINEERING
  {
    slug: 'be-btech-engineering',
    name: 'B.E. / B.Tech Engineering',
    category: 'Engineering',
    description: 'Undergraduate engineering across software, electronics, mechanical, civil, chemical, biotech, automobile, and robotics.',
    specializations: [
      {
        slug: 'eng-cse',
        name: 'Computer Science Engineering',
        description: 'Algorithms, systems engineering, databases, distributed backends, and software architecture.',
        subjects: [
          { slug: 'cse-dsa', name: 'Data Structures & Algorithms', semester: 'Semester 3', description: 'Trees, graphs, hashing, and complexity optimization.' },
          { slug: 'cse-dbms', name: 'Database Management Systems', semester: 'Semester 4', description: 'Relational modeling, SQL indexing, and transactions.' },
        ],
      },
      {
        slug: 'eng-aiml',
        name: 'Artificial Intelligence and Machine Learning',
        description: 'Supervised learning, model evaluation, neural architectures, and applied ML pipelines.',
        subjects: [
          { slug: 'aiml-foundations', name: 'Machine Learning Pipelines', semester: 'Semester 5', description: 'Feature scaling, cross-validation, and overfitting control.' },
        ],
      },
      {
        slug: 'eng-ds',
        name: 'Data Science',
        description: 'Statistical modeling, exploratory analytics, experiment design, and data pipelines.',
        subjects: [
          { slug: 'ds-eda', name: 'Statistical Data Analysis', semester: 'Semester 4', description: 'Hypothesis testing, A/B sampling, and data hygiene.' },
        ],
      },
      {
        slug: 'eng-ise',
        name: 'Information Science',
        description: 'Enterprise systems, API design, information security, and cloud applications.',
        subjects: [
          { slug: 'ise-apis', name: 'Web Services & API Architecture', semester: 'Semester 5', description: 'REST design, validation, rate limiting, and observability.' },
        ],
      },
      {
        slug: 'eng-ece',
        name: 'Electronics and Communication',
        description: 'Analog/digital electronics, embedded systems, VLSI basics, and signal processing.',
        subjects: [
          { slug: 'ece-circuits', name: 'Analog & Digital Circuit Design', semester: 'Semester 3', description: 'Ohm’s law, voltage dividers, LED biasing, and logic design.' },
        ],
      },
      {
        slug: 'eng-eee',
        name: 'Electrical and Electronics',
        description: 'Power systems, circuit networks, electrical machines, and protection engineering.',
        subjects: [
          { slug: 'eee-networks', name: 'Electrical Network Analysis', semester: 'Semester 3', description: 'DC/AC network theorems, load sizing, and safety margins.' },
        ],
      },
      {
        slug: 'eng-mech',
        name: 'Mechanical Engineering',
        description: 'Mechanics of materials, thermodynamics, CAD design, and manufacturing engineering.',
        subjects: [
          { slug: 'mech-som', name: 'Strength of Materials', semester: 'Semester 4', description: 'Axial stress, bending moments, and factor-of-safety verification.' },
        ],
      },
      {
        slug: 'eng-civil',
        name: 'Civil Engineering',
        description: 'Structural engineering, geotechnical analysis, surveying, and sustainable construction.',
        subjects: [
          { slug: 'civil-struct', name: 'Structural Load Analysis', semester: 'Semester 5', description: 'Dead/live load combinations and reinforced beam safety.' },
        ],
      },
      {
        slug: 'eng-biotech',
        name: 'Biotechnology',
        description: 'Bioprocess engineering, molecular biology assays, and bioinformatics workflows.',
        subjects: [
          { slug: 'biotech-bioprocess', name: 'Bioprocess & Assay Design', semester: 'Semester 5', description: 'Culture kinetics, sterilization controls, and experimental accuracy.' },
        ],
      },
      {
        slug: 'eng-chem',
        name: 'Chemical Engineering',
        description: 'Mass/energy balances, reaction engineering, process safety, and separation units.',
        subjects: [
          { slug: 'chem-balances', name: 'Process Mass & Energy Balances', semester: 'Semester 4', description: 'Steady-state material balance and reactor conversion checks.' },
        ],
      },
      {
        slug: 'eng-auto',
        name: 'Automobile Engineering',
        description: 'Vehicle dynamics, EV powertrains, braking safety, and chassis testing.',
        subjects: [
          { slug: 'auto-ev', name: 'EV Powertrain & Braking Analysis', semester: 'Semester 6', description: 'Battery sizing, torque curves, and regenerative braking checks.' },
        ],
      },
      {
        slug: 'eng-robotics',
        name: 'Robotics and Automation',
        description: 'Sensors, actuators, PID control loops, kinematics, and autonomous navigation.',
        subjects: [
          { slug: 'robotics-control', name: 'Feedback Control & Sensors', semester: 'Semester 5', description: 'Sensor calibration, PID tuning, and actuator safety bounds.' },
        ],
      },
      {
        slug: 'eng-other',
        name: 'Other Engineering Specializations',
        description: 'Aerospace, instrumentation, industrial, and interdisciplinary engineering tracks.',
        subjects: [
          { slug: 'eng-systems', name: 'Engineering Systems & Reliability', semester: 'Semester 4', description: 'Root-cause diagnostics and tolerance analysis.' },
        ],
      },
    ],
  },

  // B. COMPUTER APPLICATIONS AND IT
  {
    slug: 'bca-mca-it',
    name: 'BCA / MCA & Computer Applications',
    category: 'Computer Applications & IT',
    description: 'Applied software engineering, web technologies, cybersecurity, cloud infrastructure, and enterprise databases.',
    specializations: [
      {
        slug: 'it-comp-apps',
        name: 'Computer Applications',
        description: 'Full-lifecycle business software development and scripting.',
        subjects: [{ slug: 'it-prog', name: 'Applied Programming & Scripting', semester: 'Semester 2', description: 'Modular code, input validation, and unit checks.' }],
      },
      {
        slug: 'it-software-dev',
        name: 'Software Development',
        description: 'Clean architecture, debugging, APIs, and automated testing.',
        subjects: [{ slug: 'it-swe', name: 'Software Testing & Debugging', semester: 'Semester 4', description: 'Edge-case testing, refactoring, and defect triage.' }],
      },
      {
        slug: 'it-web-dev',
        name: 'Web Development',
        description: 'Frontend accessibility, REST backends, and responsive web applications.',
        subjects: [{ slug: 'it-web-core', name: 'Full-Stack Web Engineering', semester: 'Semester 4', description: 'REST APIs, state handling, and client-server validation.' }],
      },
      {
        slug: 'it-cybersecurity',
        name: 'Cybersecurity',
        description: 'Application security, threat modeling, log forensics, and access control.',
        subjects: [{ slug: 'it-appsec', name: 'Web Application Security', semester: 'Semester 5', description: 'Injection defense, auth hardening, and log triage.' }],
      },
      {
        slug: 'it-cloud',
        name: 'Cloud Computing',
        description: 'Containers, deployment reliability, autoscaling, and cloud cost optimization.',
        subjects: [{ slug: 'it-cloud-ops', name: 'Cloud Architecture & Reliability', semester: 'Semester 5', description: 'High-availability design and failover planning.' }],
      },
      {
        slug: 'it-dbms',
        name: 'Database Management',
        description: 'PostgreSQL schema modeling, query optimization, and Row Level Security.',
        subjects: [{ slug: 'it-sql-lab', name: 'SQL Query & Schema Design', semester: 'Semester 3', description: 'Normalization, joins, indexes, and access policies.' }],
      },
    ],
  },

  // C. COMMERCE
  {
    slug: 'bcom-mcom-commerce',
    name: 'B.Com / M.Com Commerce',
    category: 'Commerce',
    description: 'Financial accounting, corporate finance, taxation, banking operations, auditing, and commerce analytics.',
    specializations: [
      {
        slug: 'com-accounting',
        name: 'Accounting',
        description: 'Double-entry bookkeeping, trial balances, and IFRS/Ind-AS financial statements.',
        subjects: [{ slug: 'com-fin-acct', name: 'Financial Accounting & Trial Balance', semester: 'Semester 2', description: 'Journal entries, ledger reconciliation, and financial statements.' }],
      },
      {
        slug: 'com-finance',
        name: 'Finance',
        description: 'Capital budgeting, working capital, ratio analysis, and valuation.',
        subjects: [{ slug: 'com-corp-fin', name: 'Corporate Financial Analysis', semester: 'Semester 4', description: 'Liquidity, profitability, and NPV capital budgeting.' }],
      },
      {
        slug: 'com-taxation',
        name: 'Taxation',
        description: 'Direct & indirect tax computation, GST compliance, and filing reconciliation.',
        subjects: [{ slug: 'com-gst-tax', name: 'Direct Tax & GST Computation', semester: 'Semester 5', description: 'Input tax credit reconciliation and taxable income rules.' }],
      },
      {
        slug: 'com-banking',
        name: 'Banking',
        description: 'Credit risk appraisal, retail/corporate banking operations, and KYC compliance.',
        subjects: [{ slug: 'com-credit', name: 'Credit Risk & Banking Operations', semester: 'Semester 4', description: 'DSCR evaluation, collateral review, and compliance checks.' }],
      },
      {
        slug: 'com-auditing',
        name: 'Auditing',
        description: 'Internal controls, audit sampling, voucher verification, and assurance reporting.',
        subjects: [{ slug: 'com-audit-prac', name: 'Internal Audit & Controls', semester: 'Semester 5', description: 'Control testing, anomaly detection, and audit memos.' }],
      },
      {
        slug: 'com-biz-analytics',
        name: 'Business Analytics',
        description: 'Financial KPI dashboards, variance analysis, and revenue forecasting.',
        subjects: [{ slug: 'com-kpi', name: 'Commercial KPI & Variance Modeling', semester: 'Semester 5', description: 'Unit economics, margin variance, and cohort tracking.' }],
      },
    ],
  },

  // D. MANAGEMENT
  {
    slug: 'bba-mba-management',
    name: 'BBA / MBA Management',
    category: 'Management',
    description: 'Strategic management, marketing, HR, operations, entrepreneurship, and business analytics.',
    specializations: [
      {
        slug: 'mgmt-marketing',
        name: 'Marketing',
        description: 'Positioning, funnel conversion, pricing strategy, and campaign ROI.',
        subjects: [{ slug: 'mgmt-gtm', name: 'Go-To-Market & Pricing Strategy', semester: 'Semester 4', description: 'Customer segmentation, CAC/LTV economics, and channel strategy.' }],
      },
      {
        slug: 'mgmt-hrm',
        name: 'Human Resource Management',
        description: 'Talent acquisition, performance systems, compensation, and retention analytics.',
        subjects: [{ slug: 'mgmt-hr-ops', name: 'Workforce Planning & Retention', semester: 'Semester 4', description: 'Attrition root-cause analysis and structured hiring rubrics.' }],
      },
      {
        slug: 'mgmt-operations',
        name: 'Operations Management',
        description: 'Supply chains, bottleneck reduction, inventory EOQ, and lean quality.',
        subjects: [{ slug: 'mgmt-supply', name: 'Supply Chain & Lean Operations', semester: 'Semester 5', description: 'Lead-time optimization, safety stock, and throughput balance.' }],
      },
      {
        slug: 'mgmt-entrepreneurship',
        name: 'Entrepreneurship',
        description: 'Venture validation, unit economics, MVP experiments, and investor readiness.',
        subjects: [{ slug: 'mgmt-venture', name: 'Venture Unit Economics & MVP', semester: 'Semester 5', description: 'Customer discovery, burn rate, and break-even modeling.' }],
      },
      {
        slug: 'mgmt-analytics',
        name: 'Business Analytics',
        description: 'Decision modeling, KPI diagnostics, and executive data storytelling.',
        subjects: [{ slug: 'mgmt-decisions', name: 'Managerial Decision Modeling', semester: 'Semester 4', description: 'Scenario sensitivity and data-backed executive briefs.' }],
      },
    ],
  },

  // E. SCIENCE
  {
    slug: 'bsc-msc-science',
    name: 'B.Sc / M.Sc Pure & Applied Sciences',
    category: 'Science',
    description: 'Experimental and quantitative laboratories in Physics, Chemistry, Mathematics, and Statistics.',
    specializations: [
      {
        slug: 'sci-physics',
        name: 'Physics',
        description: 'Mechanics, optics, electromagnetism, and experimental error propagation.',
        subjects: [{ slug: 'sci-phys-lab', name: 'Experimental Mechanics & Electricity', semester: 'Semester 3', description: 'Measurement uncertainty, Ohm’s law, and curve fitting.' }],
      },
      {
        slug: 'sci-chemistry',
        name: 'Chemistry',
        description: 'Analytical titration, stoichiometry, pH equilibria, and lab safety.',
        subjects: [{ slug: 'sci-chem-analyt', name: 'Analytical Titration & pH Equilibria', semester: 'Semester 3', description: 'Acid-base titration curves, molarity, and equivalence points.' }],
      },
      {
        slug: 'sci-math',
        name: 'Mathematics',
        description: 'Linear algebra, differential equations, optimization, and numerical methods.',
        subjects: [{ slug: 'sci-num-math', name: 'Numerical Optimization & Modeling', semester: 'Semester 4', description: 'Root finding, matrix modeling, and convergence bounds.' }],
      },
      {
        slug: 'sci-stats',
        name: 'Statistics',
        description: 'Probability, sampling design, regression diagnostics, and inference.',
        subjects: [{ slug: 'sci-infer-stats', name: 'Statistical Sampling & Inference', semester: 'Semester 4', description: 'Confidence intervals, power analysis, and p-value interpretation.' }],
      },
    ],
  },

  // F. ARTS AND HUMANITIES
  {
    slug: 'ba-ma-arts-humanities',
    name: 'B.A. / M.A. Arts & Humanities',
    category: 'Arts & Humanities',
    description: 'Research-driven laboratories in Psychology, Economics, Sociology, Political Science, History, English, Languages, and Philosophy.',
    specializations: [
      {
        slug: 'arts-psychology',
        name: 'Psychology',
        description: 'Behavioral research design, cognitive experiments, and ethical study protocols.',
        subjects: [{ slug: 'arts-psych-res', name: 'Experimental Research Methods in Psychology', semester: 'Semester 4', description: 'Variables, confounding controls, and behavioral data interpretation.' }],
      },
      {
        slug: 'arts-economics',
        name: 'Economics',
        description: 'Micro/macro policy analysis, elasticity, market failures, and econometrics.',
        subjects: [{ slug: 'arts-econ-policy', name: 'Applied Economic Policy Analysis', semester: 'Semester 4', description: 'Price elasticity, welfare impact, and fiscal trade-offs.' }],
      },
      {
        slug: 'arts-sociology',
        name: 'Sociology',
        description: 'Qualitative field surveys, social indicators, and community research.',
        subjects: [{ slug: 'arts-soc-field', name: 'Social Survey & Qualitative Coding', semester: 'Semester 3', description: 'Sampling bias reduction and thematic coding frameworks.' }],
      },
      {
        slug: 'arts-history',
        name: 'History',
        description: 'Primary source verification, archival synthesis, and historiography.',
        subjects: [{ slug: 'arts-hist-arch', name: 'Primary Source & Archival Analysis', semester: 'Semester 3', description: 'Cross-corroboration and contextual source evaluation.' }],
      },
      {
        slug: 'arts-polsci',
        name: 'Political Science',
        description: 'Public policy evaluation, constitutional governance, and international relations.',
        subjects: [{ slug: 'arts-policy-lab', name: 'Public Policy & Governance Briefs', semester: 'Semester 4', description: 'Stakeholder mapping and legislative impact evaluation.' }],
      },
      {
        slug: 'arts-english',
        name: 'English & Languages',
        description: 'Editorial craft, rhetorical analysis, technical writing, and discourse studies.',
        subjects: [{ slug: 'arts-rhetoric', name: 'Editorial & Rhetorical Analysis Studio', semester: 'Semester 3', description: 'Argument structure, tone calibration, and evidence editing.' }],
      },
      {
        slug: 'arts-philosophy',
        name: 'Philosophy',
        description: 'Formal logic, applied ethics, and structured argumentation.',
        subjects: [{ slug: 'arts-ethics-lab', name: 'Applied Ethics & Argument Logic', semester: 'Semester 3', description: 'Premise validation, fallacy detection, and AI/tech ethics cases.' }],
      },
    ],
  },

  // G. DESIGN AND MEDIA
  {
    slug: 'bdes-media-design',
    name: 'B.Des / Design & Media Studies',
    category: 'Design & Media',
    description: 'Practical design studios across UI/UX, Graphic Design, Fashion, Animation, Multimedia, Journalism, Mass Communication, Photography, and Film.',
    specializations: [
      {
        slug: 'des-uiux',
        name: 'UI/UX Design',
        description: 'Usability heuristics, wireframing, accessibility audits, and user research.',
        subjects: [{ slug: 'des-ux-audit', name: 'Usability Heuristics & Accessibility Studio', semester: 'Semester 4', description: 'WCAG contrast, user flow friction audits, and wireframe iteration.' }],
      },
      {
        slug: 'des-graphic',
        name: 'Graphic Design',
        description: 'Visual hierarchy, typography systems, brand grids, and print/digital assets.',
        subjects: [{ slug: 'des-brand-sys', name: 'Brand Identity & Typography Systems', semester: 'Semester 3', description: 'Grid alignment, type scale, and brand consistency guidelines.' }],
      },
      {
        slug: 'des-fashion',
        name: 'Fashion Design',
        description: 'Textile selection, tech packs, costing sheets, and sustainable garment planning.',
        subjects: [{ slug: 'des-techpack', name: 'Apparel Tech Pack & Material Costing', semester: 'Semester 4', description: 'Fabric GSM, seam specs, and BOM production budgeting.' }],
      },
      {
        slug: 'des-animation',
        name: 'Animation & Multimedia',
        description: 'Storyboarding, keyframe timing, motion principles, and interactive media.',
        subjects: [{ slug: 'des-storyboard', name: 'Storyboarding & Motion Timing Lab', semester: 'Semester 3', description: 'Shot pacing, visual beats, and production asset checklists.' }],
      },
      {
        slug: 'des-journalism',
        name: 'Journalism & Mass Communication',
        description: 'Fact-checking, investigative story structure, and ethical media reporting.',
        subjects: [{ slug: 'des-newsroom', name: 'Fact-Checking & Newsroom Verification', semester: 'Semester 4', description: 'Source triangulation, bias audit, and headline accuracy.' }],
      },
      {
        slug: 'des-film-photo',
        name: 'Photography & Film Production',
        description: 'Lighting setups, shot lists, exposure triangles, and production scheduling.',
        subjects: [{ slug: 'des-cinematog', name: 'Shot List & Exposure Planning Lab', semester: 'Semester 4', description: 'ISO/aperture/shutter trade-offs and scene lighting plots.' }],
      },
    ],
  },

  // I. LAW
  {
    slug: 'llb-llm-law',
    name: 'LLB / LLM Legal Studies',
    category: 'Law',
    description: 'Practical legal research, contract drafting, case analysis, and constitutional reasoning.',
    specializations: [
      {
        slug: 'law-research',
        name: 'Legal Research',
        description: 'Statutory interpretation, precedent verification, and IRAC legal memoranda.',
        subjects: [{ slug: 'law-irac', name: 'Legal Research & IRAC Case Briefs', semester: 'Semester 3', description: 'Issue spotting, statutory synthesis, and precedent application.' }],
      },
      {
        slug: 'law-drafting',
        name: 'Legal Drafting',
        description: 'Commercial contracts, indemnity clauses, NDAs, and risk-mitigation drafting.',
        subjects: [{ slug: 'law-contracts', name: 'Commercial Contract Drafting Lab', semester: 'Semester 5', description: 'Clause redlining, liability caps, and termination terms.' }],
      },
      {
        slug: 'law-case-analysis',
        name: 'Case Analysis',
        description: 'Ratio decidendi extraction, appellate reasoning, and moot court briefs.',
        subjects: [{ slug: 'law-moot', name: 'Appellate Case & Moot Analysis', semester: 'Semester 4', description: 'Distinguishing precedents and framing counter-arguments.' }],
      },
      {
        slug: 'law-constitutional',
        name: 'Constitutional Law',
        description: 'Fundamental rights, proportionality tests, and judicial review analysis.',
        subjects: [{ slug: 'law-const-review', name: 'Constitutional Rights & Proportionality Lab', semester: 'Semester 4', description: 'Applying constitutional scrutiny tests to factual scenarios.' }],
      },
    ],
  },

  // J. AGRICULTURE AND ENVIRONMENT
  {
    slug: 'bsc-agriculture-env',
    name: 'B.Sc Agriculture & Environmental Sciences',
    category: 'Agriculture & Environment',
    description: 'Soil diagnostics, crop nutrition, horticulture, food technology, agricultural engineering, and environmental management.',
    specializations: [
      {
        slug: 'agri-soil',
        name: 'Soil Science & Agriculture',
        description: 'NPK nutrient balance, soil pH management, and sustainable irrigation scheduling.',
        subjects: [{ slug: 'agri-soil-fert', name: 'Soil Fertility & NPK Prescription Lab', semester: 'Semester 4', description: 'Interpreting soil test values to compute balanced fertilizer dosages.' }],
      },
      {
        slug: 'agri-horticulture',
        name: 'Horticulture',
        description: 'Protected cultivation, post-harvest handling, and orchard management.',
        subjects: [{ slug: 'agri-hort-ops', name: 'Greenhouse Climate & Crop Scheduling', semester: 'Semester 4', description: 'Humidity/temperature setpoints and harvest quality control.' }],
      },
      {
        slug: 'agri-food-tech',
        name: 'Food Technology',
        description: 'HACCP food safety, shelf-life testing, and thermal preservation controls.',
        subjects: [{ slug: 'agri-haccp', name: 'HACCP & Food Quality Control Lab', semester: 'Semester 5', description: 'Critical control points, cold-chain tolerances, and spoilage prevention.' }],
      },
      {
        slug: 'agri-eng',
        name: 'Agricultural Engineering',
        description: 'Drip irrigation hydraulics, farm machinery sizing, and watershed planning.',
        subjects: [{ slug: 'agri-drip', name: 'Micro-Irrigation Hydraulic Design', semester: 'Semester 5', description: 'Emitter discharge balancing and pump head calculation.' }],
      },
      {
        slug: 'agri-env',
        name: 'Environmental Management',
        description: 'Water quality indexing, carbon footprint auditing, and EIA compliance.',
        subjects: [{ slug: 'agri-eia', name: 'Environmental Impact & Water Quality Lab', semester: 'Semester 5', description: 'BOD/DO threshold checks and mitigation action plans.' }],
      },
    ],
  },

  // K. EDUCATION
  {
    slug: 'bed-med-education',
    name: 'B.Ed / M.Ed Education',
    category: 'Education',
    description: 'Instructional design, educational technology, inclusive pedagogy, and educational psychology.',
    specializations: [
      {
        slug: 'edu-tech',
        name: 'Educational Technology',
        description: 'Blended course design, rubric alignment, and interactive formative learning.',
        subjects: [{ slug: 'edu-id-lab', name: 'Instructional Design & Learning Rubrics', semester: 'Semester 3', description: 'Bloom’s taxonomy alignment, formative checks, and accessibility.' }],
      },
      {
        slug: 'edu-methodology',
        name: 'Teaching Methodologies',
        description: 'Active learning lesson plans, differentiated instruction, and classroom assessment.',
        subjects: [{ slug: 'edu-lesson', name: 'Differentiated Lesson Plan Studio', semester: 'Semester 2', description: 'Scaffolding mixed-ability classrooms with measurable outcomes.' }],
      },
      {
        slug: 'edu-psych',
        name: 'Educational Psychology',
        description: 'Cognitive load management, motivation frameworks, and student support interventions.',
        subjects: [{ slug: 'edu-cog', name: 'Learning Diagnostics & Cognitive Load Lab', semester: 'Semester 3', description: 'Diagnosing learning barriers and designing targeted scaffolds.' }],
      },
    ],
  },

  // L. DIPLOMA, POLYTECHNIC & VOCATIONAL
  {
    slug: 'diploma-vocational',
    name: 'Diploma, Polytechnic & Vocational Programmes',
    category: 'Diploma & Vocational',
    description: 'Job-ready applied polytechnic and vocational laboratories across electronics, manufacturing, logistics operations, and digital business.',
    specializations: [
      {
        slug: 'voc-logistics-ops',
        name: 'Logistics & Supply Chain Operations',
        description: 'Warehouse dispatch coordination, order prioritization workflows, inventory accuracy, and facility safety checklists.',
        subjects: [{ slug: 'voc-dispatch-sim', name: 'Warehouse Dispatch & Safety Protocol Simulation', semester: 'Semester 2', description: 'Order queue prioritization, shift handoff checklists, and inventory control.' }],
      },
      {
        slug: 'voc-digital-biz',
        name: 'Digital Marketing & E-Commerce Operations',
        description: 'Conversion funnels, ad spend ROI, landing page diagnostics, and catalog analytics.',
        subjects: [{ slug: 'voc-ecom-lab', name: 'E-Commerce Funnel & Ad ROI Lab', semester: 'Semester 2', description: 'Calculating ROAS, cart drop-off causes, and experiment prioritization.' }],
      },
    ],
  },
];

interface RawLabSpec {
  slug: string;
  title: string;
  description: string;
  degreeSlug: string;
  specializationSlug: string;
  subjectSlug: string;
  difficulty: LabDifficulty;
  labType: LabType;
  estimatedDuration: string;
  learningObjectives: string[];
  toolsRequired: string[];
  instructions: string[];
  practicalTask: string;
  expectedOutcome: string;
  hints: string[];
  interactiveConfig: LabInteractiveConfig;
  steps: Array<{
    title: string;
    instructions: string;
    expectedOutcome: string;
    hint: string;
  }>;
  questions: LabAssessmentRecord['questions'];
  rubric: LabAssessmentRecord['evaluationRubric'];
}

const RAW_LABS: RawLabSpec[] = [
  // 1. Engineering - CSE (Coding Lab)
  {
    slug: 'cse-rate-limiter-coding-lab',
    title: 'API Sliding-Window Rate Limiter & Complexity Lab',
    description: 'Design, trace, and implement a memory-safe sliding-window rate limiter in TypeScript/JavaScript to protect API endpoints from burst traffic.',
    degreeSlug: 'be-btech-engineering',
    specializationSlug: 'eng-cse',
    subjectSlug: 'cse-dsa',
    difficulty: 'Intermediate',
    labType: 'coding_lab',
    estimatedDuration: '45 mins',
    learningObjectives: [
      'Implement a per-client sliding-window queue with O(1) amortized eviction.',
      'Prevent unbounded memory growth when stale client keys accumulate.',
      'Verify boundary conditions for exact window expiry and burst requests.',
    ],
    toolsRequired: ['In-Browser Code Workspace', 'Algorithm Complexity Checklist'],
    instructions: [
      'Inspect the starter sliding-window limiter code in the workspace.',
      'Evict timestamps older than `now - windowMs` before evaluating the current limit.',
      'Return structured `{ allowed, remaining, retryAfterMs }` metadata for callers.',
      'Explain your time/space complexity and edge-case handling in the practical submission.',
    ],
    practicalTask: 'Complete `allowRequest(clientId, nowMs)` in the code workbench so it enforces `maxRequests` per `windowMs` without leaking stale keys, then document your complexity and edge-case verification.',
    expectedOutcome: 'Working rate-limiter logic passing boundary expiry tests with O(1) amortized updates and bounded memory.',
    hints: [
      'Use `<= nowMs - windowMs` when pruning expired timestamps so an exact-boundary request is allowed.',
      'Remember to delete empty timestamp arrays or run periodic cleanup to prevent memory leaks.',
    ],
    interactiveConfig: {
      mode: 'code',
      codeLanguage: 'TypeScript',
      starterCode: `export class SlidingWindowLimiter {
  private buckets = new Map<string, number[]>();
  constructor(private maxRequests: number, private windowMs: number) {}

  allowRequest(clientId: string, nowMs: number): { allowed: boolean; remaining: number } {
    const timestamps = this.buckets.get(clientId) ?? [];
    // TODO: Prune expired timestamps older than nowMs - this.windowMs
    // TODO: Reject if timestamps.length >= this.maxRequests
    // TODO: Record nowMs and return remaining quota
    return { allowed: false, remaining: 0 };
  }
}`,
      expectedTestChecks: [
        'Allows up to maxRequests within windowMs',
        'Blocks request #(maxRequests + 1) inside window',
        'Allows new request once oldest timestamp expires',
        'Cleans up stale buckets to bound memory',
      ],
    },
    steps: [
      { title: 'Analyze Burst & Boundary Conditions', instructions: 'Identify what happens when 5 requests arrive at t=0 and a 6th arrives at t=windowMs.', expectedOutcome: 'Clear boundary condition rule (`ts <= nowMs - windowMs`).', hint: 'Think about inclusive vs exclusive expiry timestamps.' },
      { title: 'Implement Timestamp Pruning', instructions: 'Filter or shift expired timestamps from the client bucket before checking capacity.', expectedOutcome: 'Stale entries are removed before capacity check.', hint: 'Avoid mutating while iterating with an index bug.' },
      { title: 'Enforce Quota & Return Metadata', instructions: 'Push `nowMs` only when allowed and return exact remaining quota.', expectedOutcome: 'Accurate `{ allowed, remaining }` response.', hint: 'Remaining = `Math.max(0, maxRequests - timestamps.length)`.' },
      { title: 'Verify Memory Cleanup Strategy', instructions: 'Add stale key eviction and explain worst-case memory complexity.', expectedOutcome: 'Documented O(K * N) memory bound and cleanup trigger.', hint: 'Consider an LRU cap or periodic sweep of empty buckets.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Why is a sliding-window log generally fairer than a fixed-window counter at minute boundaries?',
        options: [
          'It prevents double-burst spikes straddling the boundary between two consecutive fixed windows.',
          'It uses zero memory regardless of request volume.',
          'It disables rate limiting for authenticated users.',
          'It replaces TLS encryption on API routes.',
        ],
        correctOptionIndex: 0,
        explanation: 'Fixed windows allow 2x maxRequests across a boundary (end of window 1 + start of window 2); sliding windows evaluate the exact trailing interval.',
        marks: 25,
      },
      {
        id: 'q2',
        type: 'mcq',
        prompt: 'What happens if a rate limiter never deletes map entries for inactive client IDs?',
        options: [
          'CPU usage drops to zero automatically.',
          'Unbounded memory growth (memory leak) under high-cardinality traffic.',
          'Timestamps automatically become negative.',
          'All requests return HTTP 200.',
        ],
        correctOptionIndex: 1,
        explanation: 'Storing keys for millions of one-time IPs without TTL/eviction exhausts heap memory.',
        marks: 25,
      },
      {
        id: 'q3',
        type: 'short_answer',
        prompt: 'How would you adapt this in-memory rate limiter to work reliably across 4 load-balanced Node.js servers?',
        expectedKeyPoints: ['shared store such as Redis', 'atomic Lua script or sorted set ZREMRANGEBYSCORE', 'clock sync or server-side time'],
        explanation: 'Multi-instance deployments require shared atomic state (e.g., Redis sorted sets with Lua script) so each instance enforces a unified global quota.',
        marks: 50,
      },
    ],
    rubric: [
      { criterion: 'Correctness & Boundary Handling', weight: 40, description: 'Accurately prunes expired timestamps and enforces exact quota.' },
      { criterion: 'Memory Safety & Complexity', weight: 30, description: 'Addresses stale key cleanup and states time/space complexity.' },
      { criterion: 'Production Distributed Awareness', weight: 30, description: 'Explains how to scale beyond a single server process.' },
    ],
  },

  // 2. Engineering - ECE (Virtual Experiment / Interactive Simulation)
  {
    slug: 'ece-led-voltage-divider-sim',
    title: 'DC LED Biasing & Loaded Voltage Divider Virtual Lab',
    description: 'Experiment interactively with supply voltage, series current-limiting resistance, and voltage divider loading effects to design safe beginner-friendly DC circuits.',
    degreeSlug: 'be-btech-engineering',
    specializationSlug: 'eng-ece',
    subjectSlug: 'ece-circuits',
    difficulty: 'Beginner',
    labType: 'interactive_simulation',
    estimatedDuration: '35 mins',
    learningObjectives: [
      'Apply Ohm’s Law to calculate safe LED series current-limiting resistance.',
      'Observe how supply voltage and resistance control current and resistor power dissipation.',
      'Calculate unloaded voltage divider output and explain loading error.',
    ],
    toolsRequired: ['Interactive Circuit Parameter Simulator', 'Ohm’s Law Reference'],
    instructions: [
      'Set Supply Voltage (Vs) to 5V and LED Forward Voltage (Vf) to 2V in the simulator.',
      'Adjust Series Resistor (R) until LED current settles safely between 10 mA and 20 mA.',
      'Check resistor power dissipation to verify a standard 1/4W (250 mW) resistor stays well within thermal margin.',
      'Record your chosen component values, calculations, and safety reasoning in the practical submission.',
    ],
    practicalTask: 'Using the interactive simulator, find a standard resistor value for a 5V supply driving a 2.0V red LED at ~15 mA, verify resistor wattage safety, and explain what happens if R drops to 20 Ohms.',
    expectedOutcome: 'Calculated R ≈ 200 Ω (nearest E12 standard: 220 Ω -> 13.6 mA, ~41 mW dissipation) and clear over-current fault explanation.',
    hints: [
      'Use `I = (Vs - Vf) / R` and remember to convert Amperes to milliamperes (×1000).',
      'Resistor power dissipation is `P = (Vs - Vf) * I`; stay below 50% of a 250 mW resistor rating.',
    ],
    interactiveConfig: {
      mode: 'simulation',
      simulationFormulaHint: 'I = (Vs - Vf) / R  |  P_R = (Vs - Vf) × I  |  Vout = Vs × R2 / (R1 + R2)',
      parameters: [
        { key: 'vs', label: 'Supply Voltage (Vs)', unit: 'V', min: 3, max: 12, step: 0.5, defaultValue: 5 },
        { key: 'vf', label: 'LED Forward Voltage (Vf)', unit: 'V', min: 1.5, max: 3.3, step: 0.1, defaultValue: 2.0 },
        { key: 'r1', label: 'Series Resistor (R1)', unit: 'Ω', min: 20, max: 1000, step: 10, defaultValue: 220 },
        { key: 'r2', label: 'Divider Bottom Resistor (R2)', unit: 'Ω', min: 100, max: 2000, step: 50, defaultValue: 1000 },
      ],
      outputMetrics: [
        { key: 'current_ma', label: 'LED Current (I)', unit: 'mA', formula: 'ohms_current' },
        { key: 'vout', label: 'Unloaded Divider Vout', unit: 'V', formula: 'voltage_divider' },
      ],
    },
    steps: [
      { title: 'Configure 5V Supply & 2.0V LED', instructions: 'Set Vs = 5V and Vf = 2.0V in the interactive simulation controls.', expectedOutcome: 'Voltage drop across resistor equals 3.0V.', hint: 'Subtract Vf from Vs before dividing by resistance.' },
      { title: 'Sweep Resistor R1 for 10–20 mA Target', instructions: 'Adjust R1 between 150 Ω and 330 Ω and observe LED current.', expectedOutcome: 'At R1 = 220 Ω, I ≈ 13.64 mA (safe operating zone).', hint: 'Keep current under 20 mA for standard 5mm indicator LEDs.' },
      { title: 'Simulate Over-Current Fault', instructions: 'Temporarily lower R1 to 20 Ω and record the dangerous current spike.', expectedOutcome: 'Current jumps to 150 mA, which would burn out a standard 20 mA LED.', hint: 'Compare 150 mA against the 20 mA absolute maximum rating.' },
      { title: 'Verify Voltage Divider Ratio', instructions: 'Compare R1 and R2 values to observe unloaded Vout = Vs × R2/(R1+R2).', expectedOutcome: 'Verified divider ratio and loading awareness.', hint: 'When R1 = R2, Vout equals half of Vs.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'For Vs = 5V and Vf = 2V, what resistance produces exactly 15 mA through the LED?',
        options: ['100 Ω', '200 Ω', '470 Ω', '1000 Ω'],
        correctOptionIndex: 1,
        explanation: 'R = (Vs - Vf) / I = (5 - 2) / 0.015 = 3 / 0.015 = 200 Ω.',
        marks: 30,
      },
      {
        id: 'q2',
        type: 'mcq',
        prompt: 'Why should you NOT omit the series resistor when connecting a 2V LED directly to a 5V DC supply?',
        options: [
          'The LED will glow slightly dimmer than normal.',
          'Once forward-biased, the LED has very low dynamic resistance, causing destructive excess current.',
          'The 5V supply frequency becomes AC.',
          'It reverses the polarity of the power supply.',
        ],
        correctOptionIndex: 1,
        explanation: 'Without current limiting, diode exponential I-V characteristics allow excessive current that destroys the LED junction.',
        marks: 30,
      },
      {
        id: 'q3',
        type: 'problem_solving',
        prompt: 'Calculate the power dissipated in a 220 Ω series resistor when Vs = 9V and Vf = 2V, and state whether a 1/4W (0.25W) resistor is safely sized.',
        expectedKeyPoints: ['V_R = 7V', 'I ≈ 31.8 mA', 'P ≈ 0.223 W', 'close to 0.25W limit so upgrade to 0.5W resistor for thermal safety'],
        explanation: 'V_R = 7V, I = 7/220 = 31.8 mA, P = 7 × 0.0318 = 0.223 W. That is ~89% of a 0.25W rating (and exceeds 20 mA LED limit), so a higher resistance and/or 0.5W rating is safer.',
        marks: 40,
      },
    ],
    rubric: [
      { criterion: 'Ohm’s Law & Wattage Accuracy', weight: 45, description: 'Correctly computes current and resistor power dissipation.' },
      { criterion: 'Component Selection & Safety Margin', weight: 30, description: 'Chooses practical standard resistor values with thermal margin.' },
      { criterion: 'Fault Diagnosis Clarity', weight: 25, description: 'Explains over-current failure clearly.' },
    ],
  },

  // 3. Engineering - Mechanical (Virtual Experiment)
  {
    slug: 'mech-axial-stress-safety-lab',
    title: 'Tensile Bar Stress & Factor-of-Safety Virtual Experiment',
    description: 'Simulate axial loading on structural steel and aluminum tie-rods to verify normal stress, strain safety margins, and cross-sectional sizing.',
    degreeSlug: 'be-btech-engineering',
    specializationSlug: 'eng-mech',
    subjectSlug: 'mech-som',
    difficulty: 'Beginner',
    labType: 'virtual_experiment',
    estimatedDuration: '40 mins',
    learningObjectives: [
      'Compute axial normal stress (σ = F / A) in MPa from force and cross-sectional area.',
      'Evaluate Factor of Safety (FoS = σ_yield / σ_actual) against structural design targets.',
      'Select safe cross-sectional dimensions when load increases.',
    ],
    toolsRequired: ['Virtual Axial Load Simulator', 'Material Yield Reference'],
    instructions: [
      'Set Applied Axial Force (F) and Cross-Sectional Area (A) in the virtual test rig.',
      'Compare calculated axial stress (MPa) against Mild Steel yield strength (250 MPa).',
      'Find the minimum area that maintains Factor of Safety >= 2.0 under a 50 kN load.',
      'Document your calculations and material selection trade-offs.',
    ],
    practicalTask: 'Determine the minimum cross-sectional area (mm²) for a mild steel rod (yield = 250 MPa) carrying 50 kN with Factor of Safety >= 2.0, and explain why FoS = 1.05 is unacceptable.',
    expectedOutcome: 'Allowable stress = 125 MPa -> A_min = 50,000 N / 125 MPa = 400 mm², plus clear uncertainty/fatigue rationale.',
    hints: [
      '1 N / mm² equals exactly 1 MPa — convert kN to N by multiplying by 1000.',
      'Allowable stress = Yield Strength / Target Factor of Safety.',
    ],
    interactiveConfig: {
      mode: 'simulation',
      simulationFormulaHint: 'σ (MPa) = (Force_kN × 1000) / Area_mm²  |  FoS = Yield_MPa / σ',
      parameters: [
        { key: 'force_kn', label: 'Applied Axial Load (F)', unit: 'kN', min: 10, max: 150, step: 5, defaultValue: 50 },
        { key: 'area_mm2', label: 'Cross-Sectional Area (A)', unit: 'mm²', min: 100, max: 1000, step: 25, defaultValue: 400 },
        { key: 'yield_mpa', label: 'Material Yield Strength', unit: 'MPa', min: 150, max: 500, step: 10, defaultValue: 250 },
      ],
      outputMetrics: [
        { key: 'stress_mpa', label: 'Axial Stress (σ)', unit: 'MPa', formula: 'beam_stress' },
      ],
    },
    steps: [
      { title: 'Baseline Load Simulation', instructions: 'Run F = 50 kN on A = 400 mm² and record σ in MPa.', expectedOutcome: 'σ = 125 MPa (FoS = 2.0 for 250 MPa steel).', hint: '50,000 N / 400 mm² = 125 MPa.' },
      { title: 'Test Under-Sized Cross Section', instructions: 'Reduce area to 200 mm² and observe yielding threshold.', expectedOutcome: 'σ reaches 250 MPa (FoS = 1.0 — immediate onset of plastic yield).', hint: 'Halving area doubles axial stress.' },
      { title: 'Design for Dynamic Overload', instructions: 'Increase load to 75 kN and adjust area to restore FoS >= 2.0.', expectedOutcome: 'A >= 600 mm² required to keep σ <= 125 MPa.', hint: '75,000 / 125 = 600 mm².' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'A rod with area 250 mm² carries an axial tensile load of 25 kN. What is the normal stress?',
        options: ['10 MPa', '100 MPa', '250 MPa', '625 MPa'],
        correctOptionIndex: 1,
        explanation: '25 kN = 25,000 N. σ = 25,000 N / 250 mm² = 100 N/mm² = 100 MPa.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'short_answer',
        prompt: 'Why do mechanical engineers use a Factor of Safety (e.g., 2.0) instead of designing right at yield strength?',
        expectedKeyPoints: ['material defects/variability', 'unexpected shock or overload', 'corrosion/wear/fatigue', 'human safety'],
        explanation: 'Real loads, material tolerances, corrosion, and dynamic shocks introduce uncertainty that requires safety margin below yield.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Stress & Area Computation', weight: 50, description: 'Exact unit conversion (kN, mm², MPa) and minimum area math.' },
      { criterion: 'Factor of Safety Reasoning', weight: 50, description: 'Explains real-world engineering margins clearly.' },
    ],
  },

  // 4. Computer Applications & IT - Cybersecurity (Project-Based / Coding Lab)
  {
    slug: 'it-sql-injection-defense-lab',
    title: 'Parameterized SQL & Authentication Hardening Lab',
    description: 'Audit a vulnerable login & search query handler, replace string interpolation with parameterized queries, and verify input validation.',
    degreeSlug: 'bca-mca-it',
    specializationSlug: 'it-cybersecurity',
    subjectSlug: 'it-appsec',
    difficulty: 'Intermediate',
    labType: 'coding_lab',
    estimatedDuration: '40 mins',
    learningObjectives: [
      'Identify SQL injection patterns caused by raw string concatenation.',
      'Rewrite database queries using bound parameters ($1, $2).',
      'Enforce generic authentication error messages to prevent user enumeration.',
    ],
    toolsRequired: ['Secure Code Workbench', 'OWASP Input Validation Checklist'],
    instructions: [
      'Review the vulnerable Node/SQL handler in the code editor.',
      'Replace string interpolation with parameterized placeholders and bind array.',
      'Validate input format and return uniform error responses on failed sign-in.',
      'Document the exact attack payload that previously broke the query and how your patch neutralizes it.',
    ],
    practicalTask: 'Refactor the vulnerable `findAccountByEmail` and `searchCourses` handlers to use strict parameterized queries, input validation, and safe error handling.',
    expectedOutcome: 'Zero string concatenation in SQL queries, validated inputs, and clear explanation of why bound parameters block injection.',
    hints: [
      'Pass user strings exclusively inside the second parameter array `db.query(sql, [param1])`.',
      'For LIKE queries, bind `%${escapedTerm}%` as a parameter value—never splice it directly into the SQL string.',
    ],
    interactiveConfig: {
      mode: 'code',
      codeLanguage: 'TypeScript',
      starterCode: `// VULNERABLE HANDLER — REFACTOR SAFELY
export async function searchCourses(db: { query: (sql: string, params?: unknown[]) => Promise<unknown[]> }, term: string) {
  // FIXME: Replace string interpolation with bound parameters
  const sql = "SELECT id, title FROM courses WHERE title ILIKE '%" + term + "%' LIMIT 20";
  return db.query(sql);
}`,
      expectedTestChecks: [
        'Uses $1 placeholder instead of string concatenation',
        'Validates and trims search input length',
        'Does not leak raw database errors to client',
      ],
    },
    steps: [
      { title: 'Spot the Injection Vector', instructions: 'Trace how input `\' OR 1=1 --` alters the original SQL statement.', expectedOutcome: 'Identified broken query boundary.', hint: 'Notice how an unescaped single quote terminates the string literal.' },
      { title: 'Switch to Bound Parameters', instructions: 'Rewrite the query using `$1` and pass `[\`%${cleanTerm}%\`]` in the params array.', expectedOutcome: 'SQL syntax and user data are strictly separated.', hint: 'Database drivers treat parameter values purely as data, never executable SQL.' },
      { title: 'Add Input Bounds & Safe Errors', instructions: 'Reject overly long inputs (>100 chars) and wrap DB errors cleanly.', expectedOutcome: 'Hardened endpoint ready for production.', hint: 'Never return stack traces or SQL table names in HTTP 500 JSON.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'What is the primary defense against SQL injection in relational database queries?',
        options: [
          'Hiding the database name in CSS comments',
          'Using parameterized queries / prepared statements with bound parameters',
          'Converting user input to uppercase only',
          'Increasing the HTTP timeout',
        ],
        correctOptionIndex: 1,
        explanation: 'Parameterized queries separate SQL command structure from data values at the driver/database level.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'scenario',
        prompt: 'A login API returns "Email not found" when an email does not exist, and "Wrong password" when it does. Explain the security risk and the recommended fix.',
        expectedKeyPoints: ['account/user enumeration', 'attackers can harvest valid emails', 'return uniform generic message like Invalid email or password', 'rate limit login attempts'],
        explanation: 'Distinct error messages reveal valid accounts; return a single generic authentication error plus rate limiting.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Parameterized Query Fix', weight: 50, description: 'Eliminates all SQL concatenation with proper bound parameters.' },
      { criterion: 'Threat Explanation & Auth Hygiene', weight: 50, description: 'Explains injection & account enumeration defenses accurately.' },
    ],
  },

  // 5. Commerce - Accounting (Financial & Accounting Exercise)
  {
    slug: 'com-trial-balance-reconciliation-lab',
    title: 'Double-Entry Ledger & Trial Balance Reconciliation Lab',
    description: 'Reconcile an imbalanced SME trial balance, identify posting errors across Assets, Liabilities, Equity, Revenue, and Expenses, and prepare the corrected balance check.',
    degreeSlug: 'bcom-mcom-commerce',
    specializationSlug: 'com-accounting',
    subjectSlug: 'com-fin-acct',
    difficulty: 'Beginner',
    labType: 'financial_accounting',
    estimatedDuration: '40 mins',
    learningObjectives: [
      'Apply normal debit/credit balances across all five accounting account classes.',
      'Detect and correct transposed or misclassified ledger postings.',
      'Reconcile Total Debits = Total Credits and compute Net Profit.',
    ],
    toolsRequired: ['Interactive Double-Entry Ledger Workbench'],
    instructions: [
      'Inspect the pre-populated trial balance rows in the Interactive Accounting Ledger.',
      'Notice the variance between Total Debits and Total Credits caused by misclassified accounts.',
      'Correct the debit/credit placement for Accounts Payable and Rent Expense so the trial balance balances to $0 variance.',
      'Compute Net Profit (Revenue - Expenses) and summarize your adjusting entries.',
    ],
    practicalTask: 'Fix the imbalanced ledger rows so Total Debits equal Total Credits, then report the balanced total, Net Profit, and the exact accounting rule behind each correction.',
    expectedOutcome: 'Balanced Trial Balance (Total Debits = Total Credits = $105,000, Variance = $0) and Net Profit = $21,000.',
    hints: [
      'Expenses carry a normal DEBIT balance; Liabilities (like Accounts Payable) carry a normal CREDIT balance.',
      'If an item is posted to the wrong side, the trial balance difference is 2× that item’s amount.',
    ],
    interactiveConfig: {
      mode: 'ledger',
      ledgerTemplateRows: [
        { account: 'Cash & Bank', category: 'Asset', debit: 42000, credit: 0 },
        { account: 'Accounts Receivable', category: 'Asset', debit: 18000, credit: 0 },
        { account: 'Office Equipment', category: 'Asset', debit: 26000, credit: 0 },
        { account: 'Accounts Payable (Check Side!)', category: 'Liability', debit: 15000, credit: 0 },
        { account: 'Owner Capital', category: 'Equity', debit: 0, credit: 50000 },
        { account: 'Service Revenue', category: 'Revenue', debit: 0, credit: 40000 },
        { account: 'Salaries Expense', category: 'Expense', debit: 14000, credit: 0 },
        { account: 'Rent Expense (Check Side!)', category: 'Expense', debit: 0, credit: 5000 },
      ],
    },
    steps: [
      { title: 'Inspect Initial Imbalance', instructions: 'Observe Total Debits vs Total Credits and the non-zero variance in the ledger table.', expectedOutcome: 'Identified $20,000 imbalance.', hint: 'Check normal balances for Liability and Expense rows.' },
      { title: 'Reclassify Accounts Payable', instructions: 'Move Accounts Payable ($15,000) from Debit to Credit.', expectedOutcome: 'Liabilities reflect normal credit balance.', hint: 'Liabilities increase on the credit side.' },
      { title: 'Reclassify Rent Expense', instructions: 'Move Rent Expense ($5,000) from Credit to Debit.', expectedOutcome: 'Total Debits = Total Credits = $105,000 (Variance $0).', hint: 'Expenses increase on the debit side.' },
      { title: 'Compute Net Income', instructions: 'Subtract Total Expenses ($19,000) from Service Revenue ($40,000).', expectedOutcome: 'Net Profit = $21,000.', hint: 'Only Revenue and Expense accounts enter the Income Statement.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Which pair of account categories both have a normal DEBIT balance?',
        options: [
          'Assets and Expenses',
          'Liabilities and Revenue',
          'Equity and Revenue',
          'Liabilities and Expenses',
        ],
        correctOptionIndex: 0,
        explanation: 'Assets and Expenses increase with Debits; Liabilities, Equity, and Revenue increase with Credits.',
        marks: 35,
      },
      {
        id: 'q2',
        type: 'mcq',
        prompt: 'If a $5,000 expense is accidentally posted as a $5,000 credit instead of a debit, how large is the resulting trial balance difference?',
        options: ['$2,500', '$5,000', '$10,000', '$0'],
        correctOptionIndex: 2,
        explanation: 'Posting to the wrong side understates debits by $5,000 and overstates credits by $5,000, creating a $10,000 (2×) gap.',
        marks: 35,
      },
      {
        id: 'q3',
        type: 'short_answer',
        prompt: 'Name one accounting error that will NOT be detected even when Total Debits equal Total Credits in a Trial Balance.',
        expectedKeyPoints: ['omission of entire transaction', 'posting to wrong account of same class (error of commission/principle)', 'compensating errors', 'duplicate entry'],
        explanation: 'Complete omission, duplicate posting, compensating errors, or posting an expense to an asset account still preserve Debit = Credit equality.',
        marks: 30,
      },
    ],
    rubric: [
      { criterion: 'Ledger Reconciliation Accuracy', weight: 50, description: 'Correctly places all accounts and achieves $0 variance.' },
      { criterion: 'Income Calculation & Accounting Rules', weight: 50, description: 'Computes Net Profit accurately and explains trial balance limits.' },
    ],
  },

  // 6. Management - Marketing / Business Strategy (Business Case Study)
  {
    slug: 'mgmt-saas-pricing-case-lab',
    title: 'D2C & SaaS Unit Economics, CAC/LTV & Churn Turnaround Case Lab',
    description: 'Diagnose rising acquisition costs and customer churn for a growing subscription brand using interactive ROI modeling and executive turnaround planning.',
    degreeSlug: 'bba-mba-management',
    specializationSlug: 'mgmt-marketing',
    subjectSlug: 'mgmt-gtm',
    difficulty: 'Intermediate',
    labType: 'business_case_study',
    estimatedDuration: '45 mins',
    learningObjectives: [
      'Calculate Customer Acquisition Cost (CAC), Lifetime Value (LTV), and LTV:CAC ratio.',
      'Model how reducing monthly churn improves contribution margin more than discounting.',
      'Draft an executive 90-day retention & pricing recommendation.',
    ],
    toolsRequired: ['Interactive Unit Economics Simulator', 'Executive Case Matrix'],
    instructions: [
      'Use the interactive ROI simulator to model ARPU, Gross Margin, Monthly Churn, and CAC.',
      'Identify why a 10% price discount destroys margin unless churn drops substantially.',
      'Recommend 3 prioritized GTM & retention initiatives with measurable KPIs.',
    ],
    practicalTask: 'Using the simulator, evaluate a subscription business with ARPU = $40/mo, Gross Margin = 75%, Monthly Churn = 8%, and CAC = $320. Compute current LTV:CAC, model reducing churn to 4%, and submit a structured executive recommendation.',
    expectedOutcome: 'Current LTV = ($40×0.75)/0.08 = $375 (LTV:CAC = 1.17x — unhealthy). At 4% churn, LTV doubles to $750 (2.34x), plus concrete onboarding/annual-plan actions.',
    hints: [
      'Formula: `LTV = (ARPU × Gross Margin %) / Monthly Churn Rate`.',
      'Healthy subscription businesses typically target LTV:CAC >= 3.0x and CAC payback < 12 months.',
    ],
    interactiveConfig: {
      mode: 'simulation',
      simulationFormulaHint: 'Monthly Gross Profit = ARPU × Margin%  |  LTV = Monthly GP / Churn%  |  LTV:CAC = LTV / CAC',
      parameters: [
        { key: 'arpu', label: 'Monthly ARPU', unit: '$', min: 15, max: 200, step: 5, defaultValue: 40 },
        { key: 'margin_pct', label: 'Gross Margin', unit: '%', min: 30, max: 95, step: 5, defaultValue: 75 },
        { key: 'churn_pct', label: 'Monthly Churn Rate', unit: '%', min: 1, max: 15, step: 0.5, defaultValue: 8 },
        { key: 'cac', label: 'Customer Acquisition Cost (CAC)', unit: '$', min: 50, max: 800, step: 10, defaultValue: 320 },
      ],
      outputMetrics: [
        { key: 'ltv_cac', label: 'LTV : CAC Ratio', unit: 'x', formula: 'roi_margin' },
      ],
    },
    steps: [
      { title: 'Diagnose Current Unit Economics', instructions: 'Run ARPU=$40, Margin=75%, Churn=8%, CAC=$320 and inspect LTV:CAC.', expectedOutcome: 'LTV:CAC ≈ 1.17x (unsustainable below 3x benchmark).', hint: 'Monthly Gross Profit is $30; average lifetime is 1/0.08 = 12.5 months.' },
      { title: 'Simulate Retention Lever', instructions: 'Lower monthly churn from 8% to 4% and observe LTV:CAC lift.', expectedOutcome: 'LTV doubles to $750; LTV:CAC rises to 2.34x.', hint: 'Halving churn doubles customer lifetime.' },
      { title: 'Combine CAC Efficiency & Packaging', instructions: 'Model lowering CAC to $240 alongside 4% churn.', expectedOutcome: 'LTV:CAC crosses 3.1x healthy threshold.', hint: 'Annual billing and referral loops reduce both churn and CAC.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'If Monthly ARPU is $50, Gross Margin is 80%, and Monthly Churn is 5% (0.05), what is the Customer Lifetime Value (LTV)?',
        options: ['$200', '$400', '$800', '$1,000'],
        correctOptionIndex: 2,
        explanation: 'Monthly Gross Profit = $50 × 0.80 = $40. Average lifetime = 1 / 0.05 = 20 months. LTV = $40 × 20 = $800.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'scenario',
        prompt: 'Your leadership team proposes a flat 25% discount to boost new sign-ups while churn is 8%. Explain the unit-economics trade-off and propose a stronger alternative.',
        expectedKeyPoints: ['discount reduces ARPU and gross margin', 'worsens LTV:CAC if churn stays high', 'fix onboarding/activation first', 'offer annual-plan discount tied to 12-month commitment'],
        explanation: 'Blanket discounting shrinks ARPU without solving retention; fixing first-30-day activation or discounting only annual prepay protects cashflow and LTV.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Quantitative LTV/CAC Analysis', weight: 45, description: 'Accurately computes baseline vs improved LTV and payback.' },
      { criterion: 'Strategic Actionability', weight: 55, description: 'Proposes realistic retention, pricing, and channel levers with KPIs.' },
    ],
  },

  // 7. Science - Chemistry (Scientific Experiment)
  {
    slug: 'sci-acid-base-titration-lab',
    title: 'Strong Acid–Strong Base Volumetric Titration Virtual Lab',
    description: 'Run a safe guided acid-base volumetric titration (HCl vs NaOH), track pH across equivalence volume, and calculate unknown molarity.',
    degreeSlug: 'bsc-msc-science',
    specializationSlug: 'sci-chemistry',
    subjectSlug: 'sci-chem-analyt',
    difficulty: 'Beginner',
    labType: 'scientific_experiment',
    estimatedDuration: '35 mins',
    learningObjectives: [
      'Determine equivalence point volume from an acid-base titration curve.',
      'Calculate unknown acid concentration using M₁V₁ = M₂V₂.',
      'Select an appropriate pH indicator (phenolphthalein vs methyl orange) and follow lab safety.',
    ],
    toolsRequired: ['Virtual Titration pH Simulator', 'Stoichiometry Calculator'],
    instructions: [
      'Set analyte HCl volume to 25 mL and titrant NaOH concentration to 0.10 M.',
      'Increment NaOH volume added from 0 mL toward 50 mL and pinpoint the sharp pH jump around pH 7.0.',
      'Compute the unknown HCl molarity from the equivalence volume and document your observations.',
    ],
    practicalTask: 'Using the titration simulator, find the equivalence point for 25 mL of 0.10 M HCl titrated with 0.10 M NaOH, explain why pH jumps steeply near 25 mL, and calculate the molarity if an unknown 25 mL HCl sample required 32.5 mL of 0.10 M NaOH.',
    expectedOutcome: 'Equivalence at 25.0 mL (pH 7.0); unknown sample M₁ = (0.10 × 32.5) / 25 = 0.13 M, plus clear indicator & safety explanation.',
    hints: [
      'For monoprotic strong acid (HCl) + strong base (NaOH), moles of H⁺ equal moles of OH⁻ at equivalence: `M_acid × V_acid = M_base × V_base`.',
      'Near equivalence, even 0.5 mL of base swings pH dramatically from ~3 to ~11.',
    ],
    interactiveConfig: {
      mode: 'simulation',
      simulationFormulaHint: 'M₁V₁ = M₂V₂  |  Equivalence occurs when moles(NaOH) = moles(HCl)',
      parameters: [
        { key: 'acid_vol', label: 'HCl Sample Volume (V₁)', unit: 'mL', min: 10, max: 50, step: 5, defaultValue: 25 },
        { key: 'acid_m', label: 'HCl Concentration (M₁)', unit: 'M', min: 0.05, max: 0.25, step: 0.01, defaultValue: 0.10 },
        { key: 'base_vol', label: 'NaOH Titrant Added (V₂)', unit: 'mL', min: 0, max: 50, step: 1, defaultValue: 20 },
        { key: 'base_m', label: 'NaOH Concentration (M₂)', unit: 'M', min: 0.05, max: 0.25, step: 0.01, defaultValue: 0.10 },
      ],
      outputMetrics: [
        { key: 'ph', label: 'Simulated Solution pH', unit: 'pH', formula: 'titration_ph' },
      ],
    },
    steps: [
      { title: 'Record Initial Acidic pH', instructions: 'Set NaOH added to 0 mL and record starting pH of 0.10 M HCl.', expectedOutcome: 'Initial pH = 1.00.', hint: 'pH = -log10(0.10) = 1.0.' },
      { title: 'Approach Equivalence Point', instructions: 'Increase NaOH added to 24 mL, 25 mL, and 26 mL and note the dramatic pH jump.', expectedOutcome: 'pH crosses 7.00 sharply at 25 mL.', hint: 'Both strong acid and strong base neutralize completely to water + NaCl.' },
      { title: 'Solve Unknown Sample Concentration', instructions: 'Apply M₁V₁ = M₂V₂ for V₁ = 25 mL, V₂ = 32.5 mL, M₂ = 0.10 M.', expectedOutcome: 'Unknown HCl molarity = 0.13 M.', hint: 'Divide (0.10 × 32.5) by 25.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'What is the pH at the equivalence point of a strong acid (HCl) titrated with a strong base (NaOH) at 25°C?',
        options: ['3.5', '5.2', '7.0', '9.5'],
        correctOptionIndex: 2,
        explanation: 'A strong acid + strong base produces a neutral salt (NaCl) and water, giving pH = 7.0 at 25°C.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'problem_solving',
        prompt: 'A 20.0 mL sample of unknown HCl requires 28.0 mL of 0.15 M NaOH to reach the endpoint. Calculate the molarity of HCl and name two lab safety precautions.',
        expectedKeyPoints: ['M1 = (0.15 * 28) / 20 = 0.21 M', 'safety goggles / gloves', 'rinse burette with titrant / add acid carefully'],
        explanation: 'M₁ = (0.15 × 28.0) / 20.0 = 0.21 M. Standard safety includes goggles, gloves, lab coat, and proper burette rinsing.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Stoichiometry & pH Curve Interpretation', weight: 60, description: 'Accurate equivalence volume and molarity calculations.' },
      { criterion: 'Indicator & Safety Protocol', weight: 40, description: 'Clear indicator selection and laboratory safety discipline.' },
    ],
  },

  // 8. Arts & Humanities - Psychology (Research Lab)
  {
    slug: 'arts-psych-experimental-design-lab',
    title: 'Behavioral Study Design & Confounding Variable Audit Lab',
    description: 'Design a rigorous empirical study examining spaced repetition vs massed study, eliminate confounding variables, and specify ethical informed-consent controls.',
    degreeSlug: 'ba-ma-arts-humanities',
    specializationSlug: 'arts-psychology',
    subjectSlug: 'arts-psych-res',
    difficulty: 'Beginner',
    labType: 'research_lab',
    estimatedDuration: '40 mins',
    learningObjectives: [
      'Formulate a testable operational hypothesis with clear IV and DV definitions.',
      'Identify and control confounding variables via random assignment and counterbalancing.',
      'Apply ethical informed-consent and data anonymization protocols.',
    ],
    toolsRequired: ['Structured Research Protocol Worksheet'],
    instructions: [
      'Define the Independent Variable (IV), Dependent Variable (DV), and operational measurement.',
      'List at least 3 potential confounders (e.g., prior knowledge, sleep deprivation, time-of-day bias) and how you control them.',
      'Draft your sampling plan, ethical consent checklist, and statistical test choice.',
    ],
    practicalTask: 'Complete the structured research protocol worksheet for a 60-participant experiment comparing spaced vs massed learning on 7-day recall scores.',
    expectedOutcome: 'Complete reproducible study protocol with operational IV/DV, random assignment, confounder controls, and ethical review checklist.',
    hints: [
      'Make sure both groups spend the exact same total study minutes so study duration is not a confounder.',
      'Random assignment distributes individual differences (like prior memory ability) evenly across conditions.',
    ],
    interactiveConfig: {
      mode: 'worksheet',
      worksheetPrompts: [
        { key: 'hypothesis', label: 'Operational Hypothesis (IV & DV)', placeholder: 'State directional hypothesis and how recall will be measured...' },
        { key: 'confounders', label: 'Confounding Variables & Controls', placeholder: 'List 3+ confounders (total study time, prior knowledge, sleep) and control methods...' },
        { key: 'ethics', label: 'Sampling & Ethical Protocol', placeholder: 'Describe random assignment, informed consent, right to withdraw, and anonymization...' },
        { key: 'analysis', label: 'Planned Statistical Comparison', placeholder: 'e.g., Independent-samples t-test on 7-day delayed recall percentage...' },
      ],
    },
    steps: [
      { title: 'Operationalize IV & DV', instructions: 'Define exact spaced schedule (e.g., 3×20 min across 3 days) vs massed (1×60 min) and 20-item recall test.', expectedOutcome: 'Unambiguous operational definitions.', hint: 'Keep total study time identical (60 minutes).' },
      { title: 'Audit Confounding Variables', instructions: 'Identify threats to internal validity and pair each with a control.', expectedOutcome: 'Controlled study protocol.', hint: 'Consider pre-testing baseline familiarity.' },
      { title: 'Draft Ethics & Consent Controls', instructions: 'Document voluntary consent, debriefing, and participant ID anonymization.', expectedOutcome: 'Ethical compliance checklist complete.', hint: 'Never store real names alongside raw behavioral scores.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Why is random assignment of participants into control and experimental groups essential?',
        options: [
          'It guarantees a statistically significant p-value.',
          'It balances pre-existing individual differences across groups to protect internal validity.',
          'It eliminates the need for informed consent.',
          'It reduces sample size to fewer than 5 people.',
        ],
        correctOptionIndex: 1,
        explanation: 'Random assignment minimizes systematic bias from pre-existing traits between conditions.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'short_answer',
        prompt: 'If the spaced-study group studies for 90 minutes total while the massed group studies for 45 minutes, what methodological flaw occurs?',
        expectedKeyPoints: ['confounding variable', 'total study time is confounded with spacing', 'cannot attribute recall improvement solely to spacing'],
        explanation: 'Total study duration becomes a confounder, making it impossible to separate the spacing effect from extra study time.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Operational Rigor (IV/DV)', weight: 35, description: 'Measurable, unambiguous variable definitions.' },
      { criterion: 'Confounder & Validity Control', weight: 40, description: 'Identifies realistic threats and sound controls.' },
      { criterion: 'Ethical Research Standards', weight: 25, description: 'Covers consent, privacy, and debriefing.' },
    ],
  },

  // 9. Design & Media - UI/UX Design (Design Studio)
  {
    slug: 'des-ux-heuristic-accessibility-studio',
    title: 'Checkout Flow Usability Heuristics & WCAG Accessibility Studio',
    description: 'Conduct a structured Nielsen heuristic evaluation and WCAG 2.1 AA accessibility critique on a high-drop-off mobile checkout screen, then specify redesigned UI states.',
    degreeSlug: 'bdes-media-design',
    specializationSlug: 'des-uiux',
    subjectSlug: 'des-ux-audit',
    difficulty: 'Intermediate',
    labType: 'design_studio',
    estimatedDuration: '45 mins',
    learningObjectives: [
      'Apply Nielsen’s 10 Usability Heuristics to pinpoint real friction in checkout flows.',
      'Audit color contrast (>= 4.5:1), focus visibility, and accessible error messaging (WCAG 2.1 AA).',
      'Translate audit findings into prioritized redesign specs and measurable UX metrics.',
    ],
    toolsRequired: ['Design Critique & Wireframe Spec Studio'],
    instructions: [
      'Review the scenario: A mobile checkout has 62% cart abandonment, light-gray placeholder-only labels, hidden shipping fees until the final button, and generic "Invalid input" alerts.',
      'Document heuristic violations with severity ratings (0–4) in the studio worksheet.',
      'Specify concrete accessibility fixes (labels, contrast, error recovery) and success metrics.',
    ],
    practicalTask: 'Complete a full UX heuristic + WCAG AA critique of the failing mobile checkout scenario and propose a prioritized redesign specification.',
    expectedOutcome: 'Severity-ranked heuristic findings, WCAG contrast/label fixes, and measurable A/B test KPIs.',
    hints: [
      'Placeholder-only inputs fail both WCAG label requirements and Nielsen’s "Recognition rather than Recall" heuristic.',
      'Map each usability defect to a specific severity score and concrete UI fix.',
    ],
    interactiveConfig: {
      mode: 'worksheet',
      worksheetPrompts: [
        { key: 'heuristics', label: 'Top 3 Heuristic Violations & Severity (0–4)', placeholder: 'e.g., Error Prevention (Severity 4): Generic "Invalid input" gives no field-level guidance...' },
        { key: 'wcag', label: 'WCAG 2.1 AA Accessibility Fixes', placeholder: 'Specify persistent <label> tags, >=4.5:1 contrast, aria-describedby error states, 44px touch targets...' },
        { key: 'redesign', label: 'Redesigned Step Flow & Microcopy', placeholder: 'Describe transparent upfront shipping summary, inline validation, and progress stepper...' },
        { key: 'metrics', label: 'Validation & Usability Test Metrics', placeholder: 'Checkout completion rate, form error rate, time-on-task...' },
      ],
    },
    steps: [
      { title: 'Evaluate Against Nielsen Heuristics', instructions: 'Map hidden shipping fees, placeholder-only fields, and vague errors to exact heuristics.', expectedOutcome: 'At least 3 heuristic findings with severity scores.', hint: 'Look at Visibility of System Status & Help Users Recognize/Recover from Errors.' },
      { title: 'Run WCAG 2.1 AA Accessibility Audit', instructions: 'Specify contrast ratio minimums, keyboard focus states, and screen-reader-safe labels.', expectedOutcome: 'Compliant accessibility checklist.', hint: 'Normal body text requires at least 4.5:1 contrast ratio.' },
      { title: 'Specify Redesigned Interaction States', instructions: 'Define default, focus, inline-error, loading, and confirmation states.', expectedOutcome: 'Developer-ready UI spec notes.', hint: 'Never communicate errors by color alone—include an icon and clear text.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'What is the minimum WCAG 2.1 Level AA color contrast ratio for normal body text?',
        options: ['2.0 : 1', '3.0 : 1', '4.5 : 1', '10.0 : 1'],
        correctOptionIndex: 2,
        explanation: 'WCAG 2.1 AA requires at least 4.5:1 contrast for normal text and 3.0:1 for large text/UI components.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'short_answer',
        prompt: 'Why do placeholder-only text fields hurt usability and accessibility compared to persistent visible labels?',
        expectedKeyPoints: ['disappear when typing', 'increases memory load (recognition vs recall)', 'low contrast', 'screen reader issues without label'],
        explanation: 'Placeholders vanish as soon as a user types, increasing cognitive load during validation and creating contrast/screen-reader barriers.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Heuristic Depth & Prioritization', weight: 35, description: 'Accurately maps friction to usability principles and severity.' },
      { criterion: 'WCAG Accessibility Precision', weight: 35, description: 'Specifies real contrast, labeling, touch target, and error standards.' },
      { criterion: 'Redesign Clarity & Measurement', weight: 30, description: 'Clear improved states tied to measurable UX KPIs.' },
    ],
  },

  // 10. Law - Legal Research (Legal Research Exercise)
  {
    slug: 'law-irac-breach-contract-lab',
    title: 'Commercial Contract Breach & IRAC Legal Research Lab',
    description: 'Analyze a commercial SaaS vendor service-level breach dispute using the IRAC (Issue, Rule, Application, Conclusion) framework and draft a risk-mitigating limitation-of-liability clause.',
    degreeSlug: 'llb-llm-law',
    specializationSlug: 'law-research',
    subjectSlug: 'law-irac',
    difficulty: 'Intermediate',
    labType: 'legal_research',
    estimatedDuration: '45 mins',
    learningObjectives: [
      'Isolate primary contractual issues (material breach, consequential damages, notice cure period).',
      'Apply the IRAC legal analysis structure to a realistic commercial fact pattern.',
      'Draft a balanced limitation-of-liability and cure-period clause.',
    ],
    toolsRequired: ['IRAC Legal Memorandum Workbench'],
    instructions: [
      'Read the fact pattern: A logistics firm suffers 48 hours of dispatch downtime after its cloud vendor fails to meet a guaranteed 99.9% SLA. The contract caps direct damages at 3 months of fees ($15,000) and excludes consequential damages, while the client claims $120,000 in lost delivery contracts.',
      'Complete each IRAC section in the interactive legal worksheet.',
      'Draft a revised SLA remedies & cure-period clause protecting against ambiguity.',
    ],
    practicalTask: 'Prepare a complete IRAC legal memorandum analyzing whether the client can recover $120,000 in lost profits despite the consequential-damages exclusion, and draft a clearer SLA breach remedy clause.',
    expectedOutcome: 'Structured IRAC analysis distinguishing direct vs consequential damages, analyzing enforceability of liability caps, plus a clean redrafted clause.',
    hints: [
      'Distinguish clearly between direct damages (capped at $15,000) and consequential/indirect lost profits (typically excluded unless gross negligence/willful misconduct carve-out applies).',
      'Always address counter-arguments (e.g., whether an SLA service credit is framed as the "sole and exclusive remedy").',
    ],
    interactiveConfig: {
      mode: 'worksheet',
      worksheetPrompts: [
        { key: 'issue', label: 'I — Legal Issue(s)', placeholder: 'Frame the precise legal questions regarding material breach and consequential damages...' },
        { key: 'rule', label: 'R — Governing Legal Rules & Contract Principles', placeholder: 'State principles on direct vs consequential damages, limitation clauses, and exclusive remedies...' },
        { key: 'application', label: 'A — Application to Facts & Counter-Arguments', placeholder: 'Apply the contract cap ($15k), 48-hr outage, and potential willful-misconduct/carve-out arguments...' },
        { key: 'conclusion', label: 'C — Conclusion & Redrafted Clause', placeholder: 'State likely outcome and draft a precise SLA remedy/liability clause...' },
      ],
    },
    steps: [
      { title: 'Spot Contractual Issues', instructions: 'Separate SLA breach, direct fee refund, and $120k consequential lost-profit claim.', expectedOutcome: 'Clear, focused issue statement.', hint: 'Avoid vague issues—tie each question to specific contract clauses.' },
      { title: 'State Applicable Rules', instructions: 'Outline rules governing enforceability of commercial limitation-of-liability clauses.', expectedOutcome: 'Accurate commercial contract rule statement.', hint: 'Commercial B2B caps are generally upheld absent fraud, willful misconduct, or unconscionability.' },
      { title: 'Apply Facts & Counter-Arguments', instructions: 'Weigh both the vendor’s exclusion clause and the client’s arguments for carve-outs.', expectedOutcome: 'Balanced analytical reasoning.', hint: 'Evaluate whether the vendor gave timely notice or ignored known defects.' },
      { title: 'Draft Improved Clause', instructions: 'Write a 3–4 sentence limitation & SLA termination-for-cause clause.', expectedOutcome: 'Unambiguous commercial drafting sample.', hint: 'Define cure window (e.g., 15 business days) and explicit carve-outs.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'In commercial contract disputes, what does the "R" in the IRAC legal analysis framework stand for?',
        options: ['Remedy', 'Rule', 'Restitution', 'Respondent'],
        correctOptionIndex: 1,
        explanation: 'IRAC stands for Issue, Rule, Application (or Analysis), and Conclusion.',
        marks: 35,
      },
      {
        id: 'q2',
        type: 'short_answer',
        prompt: 'Explain the difference between direct damages and consequential damages in a commercial service contract.',
        expectedKeyPoints: ['direct damages flow naturally and immediately from breach (e.g., fees paid/remediation)', 'consequential damages are indirect foreseeable losses like lost third-party profits', 'often excluded by B2B liability clauses'],
        explanation: 'Direct damages are immediate losses from non-performance; consequential damages are downstream secondary losses such as lost third-party business profits.',
        marks: 65,
      },
    ],
    rubric: [
      { criterion: 'IRAC Structure & Issue Spotting', weight: 35, description: 'Clean separation of Issue, Rule, Application, and Conclusion.' },
      { criterion: 'Balanced Legal Reasoning', weight: 35, description: 'Addresses both sides and enforceability exceptions.' },
      { criterion: 'Contract Drafting Precision', weight: 30, description: 'Drafts clear, enforceable commercial language.' },
    ],
  },

  // 11. Agriculture & Environment (Agricultural Practical Exercise)
  {
    slug: 'agri-soil-npk-prescription-lab',
    title: 'Soil Fertility Diagnostics & Balanced NPK Prescription Lab',
    description: 'Interpret field soil test parameters (pH, Nitrogen, Phosphorus, Potassium) and compute sustainable crop nutrient dosage recommendations.',
    degreeSlug: 'bsc-agriculture-env',
    specializationSlug: 'agri-soil',
    subjectSlug: 'agri-soil-fert',
    difficulty: 'Beginner',
    labType: 'agricultural_practical',
    estimatedDuration: '35 mins',
    learningObjectives: [
      'Evaluate how soil pH affects macronutrient availability.',
      'Calculate balanced Nitrogen, Phosphorus, and Potassium application adjustments.',
      'Prevent fertilizer runoff and soil salinity through split-dose scheduling.',
    ],
    toolsRequired: ['Interactive Soil NPK Balance Simulator', 'Agronomy Field Worksheet'],
    instructions: [
      'Adjust soil pH, available N, P, and K levels in the interactive soil simulator.',
      'Observe how extreme acidity (pH < 5.5) or alkalinity (pH > 8.0) lowers effective Soil Fertility Index.',
      'Recommend lime/gypsum pH amendment and split-dose NPK schedule for a 1-hectare cereal plot.',
    ],
    practicalTask: 'Given a 1-hectare field with soil pH 5.2, Low Nitrogen (160 kg/ha), Medium Phosphorus (18 kg/ha), and Adequate Potassium (210 kg/ha), formulate a safe pH correction and split NPK fertilization plan.',
    expectedOutcome: 'Agricultural lime recommendation to lift pH toward 6.2–6.8, targeted N replenishment split across basal + top-dressing stages, and runoff prevention notes.',
    hints: [
      'Most cereal crops uptake nutrients best between soil pH 6.0 and 7.0.',
      'Splitting nitrogen application reduces leaching into groundwater and increases crop uptake efficiency.',
    ],
    interactiveConfig: {
      mode: 'simulation',
      simulationFormulaHint: 'Soil Fertility Index scores optimal pH (6.0–7.2) combined with balanced N-P-K sufficiency',
      parameters: [
        { key: 'soil_ph', label: 'Soil pH', unit: 'pH', min: 4.5, max: 9.0, step: 0.1, defaultValue: 5.2 },
        { key: 'nitrogen', label: 'Available Nitrogen (N)', unit: 'kg/ha', min: 80, max: 400, step: 10, defaultValue: 160 },
        { key: 'phosphorus', label: 'Available Phosphorus (P)', unit: 'kg/ha', min: 5, max: 50, step: 1, defaultValue: 18 },
        { key: 'potassium', label: 'Available Potassium (K)', unit: 'kg/ha', min: 80, max: 350, step: 10, defaultValue: 210 },
      ],
      outputMetrics: [
        { key: 'fertility_index', label: 'Soil Fertility Readiness Index', unit: '/100', formula: 'soil_npk_index' },
      ],
    },
    steps: [
      { title: 'Diagnose Acidic pH Lockout', instructions: 'Run pH = 5.2 in the simulator and note the fertility penalty.', expectedOutcome: 'Identified acid soil nutrient lockout (especially P availability).', hint: 'Acidic soils bind phosphorus with iron/aluminum.' },
      { title: 'Simulate Optimal pH Correction', instructions: 'Raise soil pH to 6.5 and nitrogen to 260 kg/ha and observe Fertility Index improvement.', expectedOutcome: 'Index jumps into optimal >80/100 range.', hint: 'Agricultural lime (CaCO₃) raises acidic soil pH.' },
      { title: 'Plan Split-Dose Application', instructions: 'Draft basal vs top-dressing timing to minimize nitrate leaching.', expectedOutcome: 'Sustainable agronomy field prescription.', hint: 'Apply P and K basally; split N across 2–3 growth stages.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Which soil amendment is most commonly used to raise the pH of strongly acidic agricultural soil (pH 5.2)?',
        options: ['Elemental sulfur', 'Agricultural lime (Calcium carbonate)', 'Pure sodium chloride', 'Urea only'],
        correctOptionIndex: 1,
        explanation: 'Agricultural lime (CaCO₃) neutralizes soil acidity and improves phosphorus/macronutrient availability.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'short_answer',
        prompt: 'Why is split application of Nitrogen fertilizer better than applying 100% of the seasonal dose before sowing?',
        expectedKeyPoints: ['reduces nitrate leaching and runoff', 'matches crop growth stage uptake', 'improves nitrogen use efficiency and lowers cost'],
        explanation: 'Young seedlings cannot absorb a full season’s nitrogen immediately; split dosing aligns supply with crop demand and prevents groundwater pollution.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Soil Diagnostic Accuracy', weight: 50, description: 'Correctly diagnoses pH and N/P/K deficiencies.' },
      { criterion: 'Sustainable Nutrient Scheduling', weight: 50, description: 'Provides safe split-dose plan and environmental protection.' },
    ],
  },

  // 12. Education - B.Ed / M.Ed (Project-Based Lab)
  {
    slug: 'edu-blooms-rubric-lesson-lab',
    title: 'Bloom’s Taxonomy Lesson Plan & Formative Assessment Studio',
    description: 'Design an inclusive 45-minute active-learning lesson plan aligned with measurable Bloom’s Taxonomy outcomes, differentiated scaffolds, and a 3-tier rubric.',
    degreeSlug: 'bed-med-education',
    specializationSlug: 'edu-tech',
    subjectSlug: 'edu-id-lab',
    difficulty: 'Beginner',
    labType: 'project_based_lab',
    estimatedDuration: '40 mins',
    learningObjectives: [
      'Write measurable learning objectives using action verbs from Bloom’s Taxonomy.',
      'Design differentiated scaffolds for diverse learner readiness levels.',
      'Create an objective formative check and clear 3-level grading rubric.',
    ],
    toolsRequired: ['Instructional Design Worksheet'],
    instructions: [
      'Choose a topic you plan to teach and write 2 measurable objectives (avoid vague verbs like "understand").',
      'Structure the 45-minute timing: Hook (5m), Guided Practice (15m), Collaborative Activity (15m), Exit Ticket (10m).',
      'Add differentiation supports and a 3-level rubric (Developing / Proficient / Exemplary).',
    ],
    practicalTask: 'Build a complete 45-minute active-learning lesson plan with Bloom-aligned objectives, differentiation strategies, and an exit-ticket formative rubric.',
    expectedOutcome: 'Classroom-ready lesson plan with measurable outcomes, active engagement, and aligned formative assessment.',
    hints: [
      'Replace "Students will understand fractions" with "Students will compare and order unlike fractions using visual models with 80% accuracy."',
      'Include an exit ticket that directly tests the exact objective taught in class.',
    ],
    interactiveConfig: {
      mode: 'worksheet',
      worksheetPrompts: [
        { key: 'objectives', label: 'Bloom-Aligned Measurable Objectives', placeholder: 'Use observable verbs: compare, construct, diagnose, justify...' },
        { key: 'pacing', label: '45-Minute Active Lesson Sequence', placeholder: 'Hook (5m) -> Modeling (10m) -> Guided Practice (15m) -> Exit Check (15m)...' },
        { key: 'differentiation', label: 'Differentiation & Inclusion Scaffolds', placeholder: 'Support for struggling learners + extension challenge for fast finishers...' },
        { key: 'rubric', label: 'Formative Exit Ticket & 3-Tier Rubric', placeholder: 'Define Developing, Proficient, and Exemplary criteria...' },
      ],
    },
    steps: [
      { title: 'Draft Measurable Objectives', instructions: 'Write 2 observable student outcomes tied to Bloom’s Apply/Analyze levels.', expectedOutcome: 'Clear, assessable objectives.', hint: 'Avoid non-measurable verbs like "know" or "appreciate".' },
      { title: 'Design Active Pacing', instructions: 'Balance direct instruction (<35% of time) with student practice.', expectedOutcome: 'Balanced 45-minute plan.', hint: 'Insert a quick mid-lesson check for understanding.' },
      { title: 'Add Inclusion & Rubric', instructions: 'Define scaffolds and a 3-level formative assessment rubric.', expectedOutcome: 'Inclusive, aligned evaluation plan.', hint: 'Ensure the exit ticket takes under 5 minutes to grade.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Which learning objective is written in the most measurable, Bloom-aligned form?',
        options: [
          'Students will understand climate patterns.',
          'Students will appreciate geography.',
          'Students will compare two regional climate graphs and justify 3 differences using rainfall data.',
          'Students will learn about weather.',
        ],
        correctOptionIndex: 2,
        explanation: '"Compare" and "justify" are observable, assessable actions paired with concrete evidence.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'short_answer',
        prompt: 'What is the primary purpose of a formative assessment (like a 3-minute exit ticket) compared to a summative final exam?',
        expectedKeyPoints: ['monitor learning in real time', 'identify misconceptions early', 'adjust next lesson instruction before high-stakes grading'],
        explanation: 'Formative checks give immediate diagnostic feedback to both teacher and learners so instruction can adapt before summative grading.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Objective & Assessment Alignment', weight: 40, description: 'Exit check directly measures Bloom-aligned objectives.' },
      { criterion: 'Active Pedagogy & Pacing', weight: 30, description: 'Engaging student-centered sequence.' },
      { criterion: 'Differentiation & Clarity', weight: 30, description: 'Practical scaffolds for varied learner levels.' },
    ],
  },

  // 13. Diploma & Vocational - Logistics & Supply Chain Operations
  {
    slug: 'voc-supply-chain-dispatch-sim',
    title: 'Warehouse Dispatch Workflow & Order SLA Prioritization Simulation',
    description: 'Practice structured dispatch prioritization, shift handoff communication, and inventory accuracy controls in an applied supply chain operations simulation.',
    degreeSlug: 'diploma-vocational',
    specializationSlug: 'voc-logistics-ops',
    subjectSlug: 'voc-dispatch-sim',
    difficulty: 'Beginner',
    labType: 'operations_case_simulation',
    estimatedDuration: '35 mins',
    learningObjectives: [
      'Apply structured shift-handoff communication to eliminate missed priority shipments.',
      'Identify operational bottleneck causes in warehouse picking and loading queues.',
      'Enforce barcode scan verification and role-based WMS access controls.',
    ],
    toolsRequired: ['Warehouse Operations Simulation Matrix'],
    instructions: [
      'Review the operational scenario: A regional fulfillment center experiences 45-minute dock congestion spikes, misrouted pallet labels, and shared unlocked WMS terminals.',
      'Audit the picking-to-dispatch bottleneck and design a priority lane workflow.',
      'Draft a structured supervisor escalation memo, queue-smoothing plan, and WMS access control checklist.',
    ],
    practicalTask: 'Complete the dispatch operations matrix: prioritize 3 workflow fixes, write a supervisor shift-handoff memo, and list 4 WMS security & inventory-accuracy safeguards.',
    expectedOutcome: 'Clear shift-handoff escalation, structured express-dock workflow improvements, and strict inventory scan & access controls.',
    hints: [
      'Quantify delay windows and order SLA impact in supervisor escalations.',
      'Individual WMS logins, barcode scan confirmation at pack-out, and dedicated express lanes reduce misroutes.',
    ],
    interactiveConfig: {
      mode: 'worksheet',
      worksheetPrompts: [
        { key: 'handoff', label: 'Shift Handoff Escalation Summary', placeholder: 'Situation, Backlog Volume, Root Cause Observation, Recommended Dock Action...' },
        { key: 'queue', label: 'Picking & Dock Bottleneck Fixes', placeholder: 'e.g., Wave picking by carrier cutoff, dedicated express SLA packing lane...' },
        { key: 'controls', label: 'Inventory Accuracy & WMS Safeguards', placeholder: 'List 4 concrete safeguards for barcode scanning and terminal access...' },
      ],
    },
    steps: [
      { title: 'Audit Operational Bottlenecks', instructions: 'Identify where picking delays and pallet misrouting originate.', expectedOutcome: 'Root-cause workflow breakdown.', hint: 'Look at manual label re-entry between picking and dock staging.' },
      { title: 'Draft Supervisor Shift Handoff', instructions: 'Structure your escalation concisely with backlog count, SLA risk, and recommended action.', expectedOutcome: 'Complete shift-handoff memo.', hint: 'Include quantified dock wait-time data.' },
      { title: 'Enforce Inventory & Access Checklist', instructions: 'Specify terminal auto-lockouts, mandatory barcode scan validation, and individual operator logins.', expectedOutcome: 'Compliant warehouse operations SOP.', hint: 'Never share a single generic WMS login across multiple operators.' },
    ],
    questions: [
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Which warehouse picking strategy groups orders by carrier departure cutoff time to prevent dock congestion?',
        options: [
          'Random ad-hoc picking',
          'Wave picking aligned to carrier cutoffs',
          'Manual paper re-keying at loading',
          'Single-lane FIFO regardless of SLA',
        ],
        correctOptionIndex: 1,
        explanation: 'Wave picking schedules picking batches around carrier departure cutoffs and dock capacity, preventing staging bottlenecks.',
        marks: 40,
      },
      {
        id: 'q2',
        type: 'short_answer',
        prompt: 'Why must warehouse operators use individual WMS accounts with barcode scan confirmation instead of one shared terminal login?',
        expectedKeyPoints: ['audit trail accountability', 'prevents misrouted shipment errors', 'role-based access control'],
        explanation: 'Individual WMS accounts preserve transaction accountability and barcode scan confirmation eliminates manual label-entry misroutes.',
        marks: 60,
      },
    ],
    rubric: [
      { criterion: 'Shift Handoff Clarity & Quantification', weight: 40, description: 'Clear, concise operational escalation with metrics.' },
      { criterion: 'Dispatch Bottleneck Optimization', weight: 30, description: 'Actionable picking and dock-scheduling improvements.' },
      { criterion: 'Inventory & Access Safeguards', weight: 30, description: 'Strong scan verification and WMS access controls.' },
    ],
  },
];

export function buildLabSeedBundle(): LabSeedBundle {
  const degrees: DegreeRecord[] = [];
  const specializations: SpecializationRecord[] = [];
  const subjects: SubjectRecord[] = [];

  const degreeIdBySlug = new Map<string, string>();
  const specIdBySlug = new Map<string, string>();
  const subjectIdBySlug = new Map<string, string>();

  for (const d of RAW_CATALOG) {
    const degreeId = deterministicUuid(`degree:${d.slug}`);
    degreeIdBySlug.set(d.slug, degreeId);
    degrees.push({
      id: degreeId,
      slug: d.slug,
      name: d.name,
      category: d.category,
      description: d.description,
      isActive: true,
    });

    for (const sp of d.specializations) {
      const specId = deterministicUuid(`spec:${sp.slug}`);
      specIdBySlug.set(sp.slug, specId);
      specializations.push({
        id: specId,
        degreeId,
        slug: sp.slug,
        name: sp.name,
        description: sp.description,
      });

      for (const sub of sp.subjects) {
        const subId = deterministicUuid(`sub:${sub.slug}`);
        subjectIdBySlug.set(sub.slug, subId);
        subjects.push({
          id: subId,
          specializationId: specId,
          slug: sub.slug,
          name: sub.name,
          semester: sub.semester,
          description: sub.description,
        });
      }
    }
  }

  const labs: LabRecord[] = [];
  const steps: LabStepRecord[] = [];
  const assessments: LabAssessmentRecord[] = [];
  const seedTimestamp = '2026-12-01T00:00:00.000Z';

  for (const raw of RAW_LABS) {
    const labId = deterministicUuid(`lab:${raw.slug}`);
    const degreeId = degreeIdBySlug.get(raw.degreeSlug);
    const specializationId = specIdBySlug.get(raw.specializationSlug);
    const subjectId = subjectIdBySlug.get(raw.subjectSlug);
    if (!degreeId || !specializationId || !subjectId) continue;

    const totalMarks = raw.questions.reduce((acc, q) => acc + q.marks, 0) || 100;
    const hasObjectiveQuestions = raw.questions.some((q) => q.type === 'mcq');

    labs.push({
      id: labId,
      slug: raw.slug,
      title: raw.title,
      description: raw.description,
      degreeId,
      specializationId,
      subjectId,
      difficulty: raw.difficulty,
      labType: raw.labType,
      learningObjectives: raw.learningObjectives,
      instructions: raw.instructions,
      practicalTask: raw.practicalTask,
      expectedOutcome: raw.expectedOutcome,
      toolsRequired: raw.toolsRequired,
      hints: raw.hints,
      interactiveConfig: raw.interactiveConfig,
      assessmentConfig: {
        passingScore: 60,
        totalMarks,
        hasObjectiveQuestions,
        hasPracticalRubric: raw.rubric.length > 0,
      },
      estimatedDuration: raw.estimatedDuration,
      generatedByAi: false,
      publicationStatus: 'published',
      createdBy: null,
      createdAt: seedTimestamp,
      updatedAt: seedTimestamp,
    });

    raw.steps.forEach((st, idx) => {
      steps.push({
        id: deterministicUuid(`step:${raw.slug}:${idx + 1}`),
        labId,
        stepNumber: idx + 1,
        title: st.title,
        instructions: st.instructions,
        expectedOutcome: st.expectedOutcome,
        hint: st.hint,
      });
    });

    assessments.push({
      id: deterministicUuid(`asmt:${raw.slug}`),
      labId,
      questions: raw.questions,
      evaluationRubric: raw.rubric,
      totalMarks,
      passingScore: 60,
    });
  }

  return { degrees, specializations, subjects, labs, steps, assessments };
}
