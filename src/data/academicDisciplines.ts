import type { AcademicCategoryId, EngineeringBranchId } from '../types';

export interface DisciplineFocusModule {
  id: string;
  title: string;
  subtitle: string;
  category: 'Core Track' | 'Tool Mastery' | 'Practical Exercise' | 'Capstone Idea';
  skills: string[];
  actionLabel: string;
  targetPage: 'assessment' | 'challenges' | 'learning-hub' | 'projects' | 'roadmap';
}

export interface AcademicCategoryDefinition {
  id: AcademicCategoryId;
  name: string;
  shortName: string;
  description: string;
  degrees: string[];
  disciplines: string[];
  suggestedExistingSkills: string[];
  suggestedLearningInterests: string[];
  careerFields: string[];
  sampleJobRoles: string[];
  typicalTools: string[];
  benchmarkSkills: Array<{ skill: string; demandFrequency: number }>;
  dashboardHeadline: string;
  dashboardSubtitle: string;
  dashboardFocusModules: DisciplineFocusModule[];
  practicalChallengeTopics: string[];
}

export const OTHER_DEGREE_OPTION = 'Other Degree';
export const CUSTOM_QUALIFICATION_OPTION = 'Custom Qualification Entry';

/**
 * Universal Academic Classification (17 Categories)
 *
 * Covers students, diploma learners, fresh graduates, and job seekers across
 * all non-clinical academic disciplines.
 */
export const ACADEMIC_CATEGORIES: Record<AcademicCategoryId, AcademicCategoryDefinition> = {
  engineering: {
    id: 'engineering',
    name: 'Engineering and Technology',
    shortName: 'Engineering & Tech',
    description:
      'Hardware, software, civil, mechanical, chemical, robotics, aerospace, and applied engineering specialisations.',
    degrees: ['BE', 'BTech', 'ME', 'MTech', 'Diploma in Engineering', 'Polytechnic Diploma'],
    disciplines: [
      'Computer Science',
      'Information Science',
      'Artificial Intelligence and Machine Learning',
      'Data Science',
      'Electronics and Communication',
      'Electrical and Electronics',
      'Mechanical',
      'Civil',
      'Chemical',
      'Aerospace',
      'Biotechnology',
      'Instrumentation',
      'Mechatronics',
      'Robotics',
      'Automotive',
      'Environmental Engineering',
      'Other engineering specialisations',
    ],
    suggestedExistingSkills: [
      'Programming',
      'Problem-Solving',
      'Circuit Analysis',
      'CAD & 3D Modeling',
      'Data Structures & Algorithms',
      'MATLAB / Python',
      'Analytical Thinking',
      'Technical Documentation',
      'Microcontrollers & Embedded Systems',
      'Structural Analysis',
      'System Design',
      'Git & Version Control',
    ],
    suggestedLearningInterests: [
      'Distributed Systems & Cloud',
      'Embedded Firmware & PCB Design',
      'Finite Element Analysis (FEA)',
      'AI & Machine Learning Systems',
      'Automated Testing & Verification',
      'Control Systems & Robotics',
      'Sustainable Process Design',
      'VLSI & Digital Design',
    ],
    careerFields: [
      'Software & Systems Engineering',
      'Semiconductors & Embedded Hardware',
      'Core Mechanical, Civil & Aerospace',
      'Robotics, Automation & EVs',
      'AI, Data & Cloud Infrastructure',
    ],
    sampleJobRoles: [
      'Software Engineer',
      'Embedded Systems Engineer',
      'Mechanical Design Engineer',
      'Structural Engineer',
      'AI / ML Engineer',
      'Robotics & Controls Engineer',
    ],
    typicalTools: ['Python / C++ / TypeScript', 'LTspice / KiCad', 'SolidWorks / ANSYS', 'AutoCAD / ETABS', 'MATLAB', 'Docker / Git'],
    benchmarkSkills: [
      { skill: 'System Design & Architecture', demandFrequency: 89 },
      { skill: 'Practical Problem-Solving', demandFrequency: 92 },
      { skill: 'Simulation & Verification', demandFrequency: 84 },
      { skill: 'Technical Documentation', demandFrequency: 78 },
      { skill: 'Core Engineering Tools', demandFrequency: 87 },
      { skill: 'Testing & Quality Assurance', demandFrequency: 82 },
    ],
    dashboardHeadline: 'Engineering Systems, Practical Labs & Capstone Verification',
    dashboardSubtitle:
      'Verify core engineering fundamentals across software systems, hardware/circuit labs, and structural/mechanical analysis.',
    dashboardFocusModules: [
      {
        id: 'eng-labs',
        title: 'Hardware, Circuit & Core Engineering Labs',
        subtitle: 'Run SPICE/embedded circuit troubleshooting or mechanical/civil design calculations.',
        category: 'Practical Exercise',
        skills: ['Circuit Analysis', 'FEA / Structural Checks', 'Embedded Debugging'],
        actionLabel: 'Open Practical Labs',
        targetPage: 'challenges',
      },
      {
        id: 'eng-assessment',
        title: 'Branch-Adaptive Practical Assessment',
        subtitle: 'Prove conceptual depth, fault diagnosis, and systems reasoning in your engineering branch.',
        category: 'Core Track',
        skills: ['Conceptual Rigor', 'Fault Diagnosis', 'Quantitative Design'],
        actionLabel: 'Start Assessment',
        targetPage: 'assessment',
      },
      {
        id: 'eng-capstone',
        title: 'Verified Engineering Capstone Build',
        subtitle: 'Deliver an industry-grade prototype, architecture, or simulation dossier reviewed by AI rubrics.',
        category: 'Capstone Idea',
        skills: ['End-to-End Delivery', 'Verification Benchmarks', 'Portfolio Proof'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Fault diagnosis & root-cause engineering analysis',
      'Quantitative design trade-off & safety margin calculation',
      'System reliability, latency, or circuit/structural verification',
    ],
  },

  computer_it: {
    id: 'computer_it',
    name: 'Computer Applications',
    shortName: 'Computer Apps',
    description:
      'Software development, cloud infrastructure, cybersecurity, databases, networking, and enterprise IT systems.',
    degrees: ['BCA', 'BCA Honours', 'MCA', 'PGDCA'],
    disciplines: [
      'BCA',
      'MCA',
      'B.Sc Computer Science',
      'B.Sc IT',
      'Software Development',
      'Cybersecurity',
      'Cloud Computing',
      'Networking',
      'Database Systems',
    ],
    suggestedExistingSkills: [
      'JavaScript / TypeScript',
      'Python / Java',
      'SQL & Relational Databases',
      'HTML & CSS',
      'Linux & Networking Basics',
      'Git & GitHub',
      'REST APIs',
      'Problem-Solving',
      'IT Troubleshooting',
      'Communication',
    ],
    suggestedLearningInterests: [
      'Full-Stack Web Development',
      'Cloud Computing (AWS / GCP / Azure)',
      'Cybersecurity & Ethical Hacking',
      'Database Tuning & PostgreSQL',
      'Docker, CI/CD & DevOps',
      'Network Security & Administration',
      'Automated QA Testing',
    ],
    careerFields: [
      'Software & Web Application Development',
      'Cloud & DevOps Engineering',
      'Cybersecurity & SOC Operations',
      'Database & Enterprise IT Administration',
    ],
    sampleJobRoles: [
      'Full-Stack Developer',
      'Cloud Support Engineer',
      'Cybersecurity Analyst',
      'Database Administrator',
      'QA Automation Engineer',
    ],
    typicalTools: ['VS Code', 'PostgreSQL / MySQL', 'Docker', 'AWS / GCP', 'Wireshark', 'Postman / Git'],
    benchmarkSkills: [
      { skill: 'Full-Stack Web Development', demandFrequency: 90 },
      { skill: 'SQL & Database Design', demandFrequency: 88 },
      { skill: 'Cloud & Deployment', demandFrequency: 84 },
      { skill: 'API Design & Integration', demandFrequency: 86 },
      { skill: 'Cybersecurity Fundamentals', demandFrequency: 79 },
      { skill: 'Automated Testing', demandFrequency: 81 },
    ],
    dashboardHeadline: 'Applied Software, Cloud & Cybersecurity Readiness',
    dashboardSubtitle:
      'Build verifiable coding, database optimization, cloud deployment, and security triage skills employers test.',
    dashboardFocusModules: [
      {
        id: 'it-apps',
        title: 'API & Database Architecture Challenges',
        subtitle: 'Debug SQL performance bottlenecks, schema anomalies, and authentication flaws.',
        category: 'Practical Exercise',
        skills: ['SQL Indexing', 'REST Security', 'Debugging'],
        actionLabel: 'Launch IT Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'it-cloud',
        title: 'Cloud & Cybersecurity Readiness Track',
        subtitle: 'Master IAM least-privilege, container deployment, and network incident triage.',
        category: 'Tool Mastery',
        skills: ['Cloud IAM', 'Docker', 'Network Diagnostics'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'it-capstone',
        title: 'Production Web or Security Capstone',
        subtitle: 'Ship a deployed full-stack service or SOC monitoring dashboard with test proof.',
        category: 'Capstone Idea',
        skills: ['Deployment', 'Testing', 'Documentation'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'SQL query optimization & relational schema debugging',
      'REST API security hardening & authentication review',
      'Cloud deployment architecture & incident triage scenario',
    ],
  },

  commerce_finance: {
    id: 'commerce_finance',
    name: 'Commerce and Accounting',
    shortName: 'Commerce & Acct',
    description:
      'Accounting, corporate finance, taxation, auditing, banking, financial modelling, and investment analysis.',
    degrees: [
      'BCom',
      'BCom Honours',
      'BCom Accounting and Finance',
      'BCom Corporate Secretaryship',
      'MCom',
      'CA',
      'CMA',
      'CS',
    ],
    disciplines: [
      'B.Com',
      'M.Com',
      'B.Com Honours',
      'Accounting',
      'Finance',
      'Taxation',
      'Auditing',
      'Banking',
      'Financial Analysis',
      'Investment Analysis',
    ],
    suggestedExistingSkills: [
      'Accounting Principles',
      'Microsoft Excel',
      'Financial Statements',
      'Bookkeeping & Reconciliation',
      'Taxation Fundamentals',
      'Analytical Thinking',
      'Communication',
      'Business Mathematics',
      'Tally / ERP Basics',
      'Attention to Detail',
    ],
    suggestedLearningInterests: [
      'Financial Modelling & Valuation (DCF)',
      'Advanced Excel & Power BI',
      'Financial Statement & Ratio Analysis',
      'Auditing & Internal Controls',
      'Direct & Indirect Taxation (GST / Corporate Tax)',
      'Investment & Equity Research',
      'SQL & Python for Finance',
    ],
    careerFields: [
      'Financial Analysis & FP&A',
      'Audit, Assurance & Taxation',
      'Corporate & Investment Banking',
      'Accounting & Financial Operations',
      'Equity Research & Wealth Advisory',
    ],
    sampleJobRoles: [
      'Financial Analyst',
      'Audit Associate',
      'Tax Consultant',
      'Accounts & FP&A Executive',
      'Equity Research Analyst',
      'Banking Operations Analyst',
    ],
    typicalTools: ['Microsoft Excel (Pivot, XLOOKUP, Macros)', 'Power BI / Tableau', 'Tally / SAP FICO / QuickBooks', 'Bloomberg / Screener', 'SQL'],
    benchmarkSkills: [
      { skill: 'Financial Statement Analysis', demandFrequency: 93 },
      { skill: 'Advanced Excel & Modeling', demandFrequency: 95 },
      { skill: 'Accounting & Reporting Standards', demandFrequency: 89 },
      { skill: 'Taxation & Regulatory Compliance', demandFrequency: 84 },
      { skill: 'Auditing & Risk Controls', demandFrequency: 81 },
      { skill: 'Business Data Visualization', demandFrequency: 79 },
    ],
    dashboardHeadline: 'Financial Analysis, Accounting & Excel Modelling Cockpit',
    dashboardSubtitle:
      'Move from textbook accounting to employer-verified financial modelling, ratio diagnostics, taxation, and audit judgment.',
    dashboardFocusModules: [
      {
        id: 'com-finmodel',
        title: 'Financial Statement & Ratio Analysis Lab',
        subtitle: 'Diagnose working capital pressure, cash-flow discrepancies, and profitability drivers from real statements.',
        category: 'Practical Exercise',
        skills: ['3-Statement Analysis', 'Cash Flow Diagnostics', 'Ratio Interpretation'],
        actionLabel: 'Start Finance Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'com-excel',
        title: 'Advanced Excel & Financial Modelling Track',
        subtitle: 'Build dynamic 3-statement forecasts, DCF valuation templates, and sensitivity tables.',
        category: 'Tool Mastery',
        skills: ['Advanced Excel', 'DCF Valuation', 'Power BI Dashboards'],
        actionLabel: 'Open Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'com-audit-tax',
        title: 'Taxation, Auditing & Valuation Capstone',
        subtitle: 'Publish an equity research memo or internal audit risk review portfolio project.',
        category: 'Capstone Idea',
        skills: ['Audit Controls', 'Tax Structuring', 'Executive Reporting'],
        actionLabel: 'Build Finance Capstone',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Three-statement financial health & liquidity diagnostic case',
      'DCF valuation assumptions & sensitivity analysis review',
      'Internal audit control failure & tax compliance case study',
    ],
  },

  business_management: {
    id: 'business_management',
    name: 'Business and Management',
    shortName: 'Business & Mgmt',
    description:
      'Strategy, marketing, human resources, operations, business analytics, supply chain, and entrepreneurship.',
    degrees: ['BBA', 'BBA Honours', 'BBM', 'MBA', 'PGDM'],
    disciplines: [
      'BBA',
      'MBA',
      'BBM',
      'PGDM',
      'Marketing',
      'Human Resources',
      'Operations',
      'Business Analytics',
      'Entrepreneurship',
      'Supply Chain Management',
    ],
    suggestedExistingSkills: [
      'Communication & Presentations',
      'Leadership & Teamwork',
      'Market Research',
      'Excel & Spreadsheets',
      'Problem-Solving',
      'Project Coordination',
      'Digital Marketing Basics',
      'Business Writing',
      'Customer Discovery',
      'Negotiation',
    ],
    suggestedLearningInterests: [
      'Business Strategy & Case Analysis',
      'Business Analytics (SQL, Tableau, Power BI)',
      'Growth & Performance Marketing',
      'Financial Decision-Making for Managers',
      'Operations & Supply Chain Optimization',
      'Product Management & Go-To-Market',
      'People Analytics & Talent Strategy',
    ],
    careerFields: [
      'Management Consulting & Strategy',
      'Brand, Digital & Growth Marketing',
      'Business Analytics & Product Management',
      'Operations & Supply Chain',
      'Human Resources & Organisational Development',
    ],
    sampleJobRoles: [
      'Business Analyst',
      'Associate Product Manager',
      'Marketing & Growth Strategist',
      'Operations Analyst',
      'HR Business Partner Associate',
      'Management Trainee',
    ],
    typicalTools: ['Excel / Google Sheets', 'Power BI / Tableau', 'SQL', 'Notion / Jira', 'HubSpot / Google Analytics', 'Figma / Deck Tools'],
    benchmarkSkills: [
      { skill: 'Business Analytics & KPIs', demandFrequency: 91 },
      { skill: 'Strategic Case Problem-Solving', demandFrequency: 89 },
      { skill: 'Marketing & Go-To-Market', demandFrequency: 84 },
      { skill: 'Financial Decision-Making', demandFrequency: 82 },
      { skill: 'Operations & Process Design', demandFrequency: 80 },
      { skill: 'Executive Communication', demandFrequency: 92 },
    ],
    dashboardHeadline: 'Strategy, Analytics, Marketing & Case-Study Execution',
    dashboardSubtitle:
      'Prove structured management thinking through live business case diagnostics, KPI analysis, and GTM capstones.',
    dashboardFocusModules: [
      {
        id: 'biz-case',
        title: 'Strategy & Operations Case-Study Arena',
        subtitle: 'Solve market-entry, pricing, churn-reduction, and supply-chain bottleneck cases with rubric feedback.',
        category: 'Practical Exercise',
        skills: ['Case Structuring', 'Unit Economics', 'Executive Recommendations'],
        actionLabel: 'Launch Case Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'biz-analytics',
        title: 'Business Analytics & Financial Decisions',
        subtitle: 'Translate funnel metrics, cohort retention, and P&L statements into board-ready decisions.',
        category: 'Core Track',
        skills: ['KPI Dashboards', 'SQL / Excel', 'ROI Modeling'],
        actionLabel: 'Take Management Assessment',
        targetPage: 'assessment',
      },
      {
        id: 'biz-capstone',
        title: 'Go-To-Market or Operations Capstone',
        subtitle: 'Deliver a full GTM launch playbook, HR retention plan, or supply-chain optimization study.',
        category: 'Capstone Idea',
        skills: ['Market Sizing', 'Operational Roadmap', 'Stakeholder Deck'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Go-to-market strategy & pricing trade-off business case',
      'Customer acquisition funnel & retention KPI diagnostic',
      'Operations bottleneck & inventory cost reduction scenario',
    ],
  },

  science_research: {
    id: 'science_research',
    name: 'Science and Research',
    shortName: 'Science & Research',
    description:
      'Physics, chemistry, mathematics, statistics, biotechnology, microbiology, environmental science, and research methodology.',
    degrees: [
      'BSc',
      'BSc Honours',
      'MSc',
      'Integrated MSc',
      'BSc Computer Science',
      'BSc Mathematics',
      'BSc Physics',
      'BSc Chemistry',
      'BSc Biotechnology',
      'BSc Statistics',
      'BSc Environmental Science',
    ],
    disciplines: [
      'Physics',
      'Chemistry',
      'Mathematics',
      'Statistics',
      'Biotechnology',
      'Microbiology',
      'Environmental Science',
      'Computer Science',
      'Research Methodology',
    ],
    suggestedExistingSkills: [
      'Experimental Design',
      'Statistical Analysis',
      'Scientific Writing',
      'Data Interpretation',
      'Mathematics & Modeling',
      'Laboratory Documentation',
      'Python / R Basics',
      'Literature Review',
      'Critical Thinking',
    ],
    suggestedLearningInterests: [
      'Applied Statistics & Hypothesis Testing',
      'Python / R for Scientific Computing',
      'Quantitative Research Methodology',
      'Bioinformatics & Computational Modeling',
      'Data Visualization & Publication Figures',
      'Grant & Research Paper Writing',
      'Environmental & Lab QA/QC',
    ],
    careerFields: [
      'Scientific & Industrial R&D',
      'Data Science & Quantitative Analysis',
      'Biotech & Environmental Laboratories',
      'Academic Research & Graduate Studies',
    ],
    sampleJobRoles: [
      'Research Associate',
      'Quantitative / Statistical Analyst',
      'Laboratory Quality Analyst',
      'Computational Scientist',
      'Environmental Science Specialist',
    ],
    typicalTools: ['Python (NumPy/SciPy/Pandas)', 'R / RStudio', 'MATLAB', 'LaTeX', 'SPSS / GraphPad', 'Jupyter'],
    benchmarkSkills: [
      { skill: 'Experimental Design & Methodology', demandFrequency: 90 },
      { skill: 'Statistical Analysis & R/Python', demandFrequency: 92 },
      { skill: 'Scientific Writing & Publication', demandFrequency: 85 },
      { skill: 'Data Modeling & Error Analysis', demandFrequency: 88 },
      { skill: 'Reproducible Research Workflows', demandFrequency: 81 },
    ],
    dashboardHeadline: 'Quantitative Research, Statistical Rigor & Scientific Proof',
    dashboardSubtitle:
      'Strengthen experimental design, statistical inference, scientific writing, and reproducible data analysis.',
    dashboardFocusModules: [
      {
        id: 'sci-exp',
        title: 'Experimental Design & Error Analysis Lab',
        subtitle: 'Critique study controls, p-hacking pitfalls, measurement uncertainty, and statistical power.',
        category: 'Practical Exercise',
        skills: ['Hypothesis Testing', 'Error Propagation', 'Study Controls'],
        actionLabel: 'Open Research Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'sci-comp',
        title: 'Scientific Computing & Statistics Track',
        subtitle: 'Build reproducible Python/R notebooks for regression, simulation, and visualization.',
        category: 'Tool Mastery',
        skills: ['Python / R', 'Statistical Modeling', 'Publication Charts'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'sci-capstone',
        title: 'Reproducible Research Monograph Capstone',
        subtitle: 'Produce a peer-review-style empirical study with dataset scripts and methodology audit.',
        category: 'Capstone Idea',
        skills: ['Literature Synthesis', 'Data Reproducibility', 'Scientific Communication'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Experimental methodology critique & confounding variable control',
      'Statistical hypothesis test selection & uncertainty analysis',
      'Reproducible scientific abstract & data interpretation brief',
    ],
  },

  arts_humanities: {
    id: 'arts_humanities',
    name: 'Arts and Humanities',
    shortName: 'Arts & Humanities',
    description:
      'Economics, psychology, sociology, political science, history, English, literature, philosophy, and languages.',
    degrees: [
      'BA',
      'BA Honours',
      'BA English',
      'BA Economics',
      'BA History',
      'BA Political Science',
      'BA Sociology',
      'BA Psychology',
      'MA',
      'MSW',
    ],
    disciplines: [
      'BA',
      'MA',
      'English',
      'History',
      'Economics',
      'Sociology',
      'Psychology',
      'Political Science',
      'Philosophy',
      'Languages',
      'Literature',
    ],
    suggestedExistingSkills: [
      'Academic & Editorial Writing',
      'Qualitative Research',
      'Critical Reasoning',
      'Public Speaking & Debate',
      'Policy & Social Analysis',
      'Content Editing',
      'Survey & Interview Design',
      'Cross-Cultural Communication',
      'Economic Analysis',
    ],
    suggestedLearningInterests: [
      'Policy Analysis & Evidence Synthesis',
      'UX Research & Behavioral Insights',
      'Long-Form Editorial & Copywriting',
      'Quantitative Economics & Data Storytelling',
      'Digital Media & Communications Strategy',
      'Grant Writing & Advocacy Research',
    ],
    careerFields: [
      'Public Policy, Think Tanks & Research',
      'Editorial, Journalism & Content Strategy',
      'UX Research & Behavioral Insights',
      'Economic & Social Consulting',
      'Corporate Communications & Public Affairs',
    ],
    sampleJobRoles: [
      'Policy Research Analyst',
      'UX / Qualitative Researcher',
      'Content Strategist & Editor',
      'Economic Research Associate',
      'Communications Specialist',
    ],
    typicalTools: ['Google Scholar / Zotero', 'Excel / SPSS / R', 'Notion / Docs', 'Canva / Datawrapper', 'Qualtrics / Survey Tools'],
    benchmarkSkills: [
      { skill: 'Structured Research & Synthesis', demandFrequency: 92 },
      { skill: 'Persuasive & Analytical Writing', demandFrequency: 94 },
      { skill: 'Critical Reasoning & Argumentation', demandFrequency: 90 },
      { skill: 'Qualitative & Survey Methods', demandFrequency: 84 },
      { skill: 'Data-Backed Storytelling', demandFrequency: 82 },
    ],
    dashboardHeadline: 'Research Synthesis, Critical Reasoning & Editorial Proof',
    dashboardSubtitle:
      'Convert humanities strengths into verifiable policy briefs, qualitative research dossiers, and persuasive communication samples.',
    dashboardFocusModules: [
      {
        id: 'arts-writing',
        title: 'Critical Reasoning & Policy Brief Arena',
        subtitle: 'Draft structured policy memos, literature critiques, or economic analyses graded on logic and evidence.',
        category: 'Practical Exercise',
        skills: ['Argumentation', 'Evidence Evaluation', 'Editorial Clarity'],
        actionLabel: 'Launch Writing Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'arts-research',
        title: 'Qualitative Research & Data Storytelling',
        subtitle: 'Combine interview coding, survey design, and clear visual narratives for employers.',
        category: 'Core Track',
        skills: ['Qualitative Coding', 'Survey Design', 'Data Narrative'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'arts-capstone',
        title: 'Published Research & Editorial Portfolio',
        subtitle: 'Complete an evidence-backed policy whitepaper, UX research study, or editorial series.',
        category: 'Capstone Idea',
        skills: ['Primary Research', 'Stakeholder Synthesis', 'Portfolio Publishing'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Public policy brief with counter-argument & impact trade-offs',
      'Qualitative user/community research plan & bias mitigation',
      'Critical essay & editorial restructuring for executive clarity',
    ],
  },

  law_legal: {
    id: 'law_legal',
    name: 'Law and Legal Studies',
    shortName: 'Law & Legal Studies',
    description:
      'Corporate law, legal research, legal drafting, case analysis, regulatory compliance, and dispute resolution.',
    degrees: ['LLB', 'BA LLB', 'BBA LLB', 'BCom LLB', 'LLM'],
    disciplines: [
      'LLB',
      'BA LLB',
      'BBA LLB',
      'LLM',
      'Corporate Law',
      'Legal Research',
      'Legal Drafting',
      'Case Analysis',
    ],
    suggestedExistingSkills: [
      'Legal Research',
      'Case Law Analysis (IRAC)',
      'Contract & Legal Drafting',
      'Statutory Interpretation',
      'Moot Court Advocacy',
      'Critical Reasoning',
      'Written Persuasion',
      'Compliance Documentation',
    ],
    suggestedLearningInterests: [
      'Commercial Contract Drafting & Redlining',
      'Corporate Governance & M&A Due Diligence',
      'Data Privacy & Technology Regulation',
      'Alternative Dispute Resolution & Arbitration',
      'Intellectual Property Law',
      'Regulatory Risk & Compliance',
    ],
    careerFields: [
      'Corporate Law Firms & In-House Counsel',
      'Regulatory Compliance & Risk',
      'Policy, Arbitration & Dispute Resolution',
      'Legal Operations & Contract Management',
    ],
    sampleJobRoles: [
      'Junior Legal Associate',
      'Contract & Compliance Analyst',
      'Legal Research Fellow',
      'Corporate Governance Associate',
      'Privacy & Regulatory Analyst',
    ],
    typicalTools: ['SCC Online / Westlaw / LexisNexis', 'Contract Redlining (Word Track Changes)', 'CLM Systems', 'Compliance Matrices'],
    benchmarkSkills: [
      { skill: 'Legal Drafting & Contract Review', demandFrequency: 94 },
      { skill: 'Case Analysis & IRAC Reasoning', demandFrequency: 92 },
      { skill: 'Statutory & Regulatory Research', demandFrequency: 90 },
      { skill: 'Corporate & Compliance Risk', demandFrequency: 86 },
      { skill: 'Client Advisory Communication', demandFrequency: 88 },
    ],
    dashboardHeadline: 'Legal Drafting, Case Analysis & Regulatory Readiness',
    dashboardSubtitle:
      'Demonstrate sharp IRAC reasoning, contract redlining accuracy, and compliance advisory judgment.',
    dashboardFocusModules: [
      {
        id: 'law-drafting',
        title: 'Contract Redlining & Clause Risk Challenge',
        subtitle: 'Spot indemnity, limitation-of-liability, and termination risks in commercial agreements.',
        category: 'Practical Exercise',
        skills: ['Contract Review', 'Risk Allocation', 'Precision Drafting'],
        actionLabel: 'Launch Legal Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'law-case',
        title: 'Case Analysis & Legal Research Assessment',
        subtitle: 'Structure IRAC legal memoranda and statutory interpretations under timed rubrics.',
        category: 'Core Track',
        skills: ['IRAC Structure', 'Precedent Synthesis', 'Statutory Reasoning'],
        actionLabel: 'Start Legal Assessment',
        targetPage: 'assessment',
      },
      {
        id: 'law-capstone',
        title: 'Legal Memorandum & Compliance Dossier',
        subtitle: 'Build a verified commercial contract playbook or regulatory compliance audit portfolio.',
        category: 'Capstone Idea',
        skills: ['Due Diligence', 'Compliance Matrix', 'Advisory Writing'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Commercial SaaS or vendor agreement redlining & risk memo',
      'IRAC legal case analysis & precedent distinction brief',
      'Data privacy & corporate compliance gap assessment',
    ],
  },

  design_creative: {
    id: 'design_creative',
    name: 'Design and Creative Arts',
    shortName: 'Design & Creative',
    description:
      'UI/UX product design, graphic design, visual communication, animation, illustration, fashion, photography, and video.',
    degrees: [
      'BDes',
      'BFA',
      'MFA',
      'Bachelor of Fashion Design',
      'Bachelor of Interior Design',
      'Bachelor of Animation',
    ],
    disciplines: [
      'B.Des',
      'M.Des',
      'BFA',
      'MFA',
      'Graphic Design',
      'UI/UX',
      'Animation',
      'Fashion Design',
      'Photography',
      'Video Editing',
      'Illustration',
    ],
    suggestedExistingSkills: [
      'Visual Composition & Typography',
      'Figma / Wireframing',
      'Graphic Design & Branding',
      'Creative Problem-Solving',
      'Color Theory',
      'Illustration & Storyboarding',
      'Video Editing & Motion',
      'Photography',
      'User Empathy',
    ],
    suggestedLearningInterests: [
      'UI/UX Prototyping & Design Systems',
      'Usability Testing & User Research',
      'WCAG Accessibility & Inclusive Design',
      'Motion Design & Micro-Interactions',
      'Brand Identity & Creative Direction',
      'Design Portfolio Case Study Storytelling',
    ],
    careerFields: [
      'Product Design & UI/UX',
      'Brand Identity & Visual Communication',
      'Motion Graphics, Animation & Video',
      'Creative Direction & Studio Practice',
    ],
    sampleJobRoles: [
      'UI/UX Product Designer',
      'Visual / Graphic Designer',
      'Brand Identity Designer',
      'Motion & Video Designer',
      'Interaction Designer',
    ],
    typicalTools: ['Figma / FigJam', 'Adobe Creative Cloud (Photoshop, Illustrator, After Effects, Premiere)', 'Blender', 'Framer / Webflow'],
    benchmarkSkills: [
      { skill: 'UI/UX Design & Prototyping', demandFrequency: 93 },
      { skill: 'Visual Hierarchy & Typography', demandFrequency: 91 },
      { skill: 'User Research & Usability Critique', demandFrequency: 87 },
      { skill: 'Design Systems & Consistency', demandFrequency: 86 },
      { skill: 'Portfolio Case-Study Storytelling', demandFrequency: 90 },
    ],
    dashboardHeadline: 'UI/UX Prototyping, Visual Critique & Design Portfolio Studio',
    dashboardSubtitle:
      'Sharpen design rationale, usability heuristics, visual systems, and employer-ready case studies.',
    dashboardFocusModules: [
      {
        id: 'des-critique',
        title: 'UX Heuristic & Visual Critique Challenge',
        subtitle: 'Audit broken user flows, accessibility contrast gaps, and information hierarchy problems.',
        category: 'Practical Exercise',
        skills: ['Usability Heuristics', 'WCAG Contrast', 'Flow Architecture'],
        actionLabel: 'Launch Design Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'des-systems',
        title: 'Prototyping & Design Systems Hub',
        subtitle: 'Master component tokens, responsive grids, interactive prototypes, and design handoff.',
        category: 'Tool Mastery',
        skills: ['Figma Systems', 'Typography', 'Prototyping'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'des-capstone',
        title: 'End-to-End Portfolio Case Study',
        subtitle: 'Document problem framing, user research, wireframes, iterations, and measurable outcomes.',
        category: 'Capstone Idea',
        skills: ['Case Study Craft', 'Research-to-UI', 'Visual Polish'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Mobile onboarding UX heuristic audit & redesign specification',
      'Design system token hierarchy & WCAG AA accessibility fix',
      'Brand identity & visual storytelling brief for a product launch',
    ],
  },

  architecture_planning: {
    id: 'architecture_planning',
    name: 'Architecture and Planning',
    shortName: 'Architecture & Plan',
    description:
      'Architectural design, urban planning, interior architecture, sustainable building systems, and landscape design.',
    degrees: ['BArch', 'MArch', 'BPlan', 'MPlan'],
    disciplines: [
      'B.Arch',
      'M.Arch',
      'Urban Planning',
      'Interior Design',
      'Landscape Design',
    ],
    suggestedExistingSkills: [
      'Spatial Planning & Concept Design',
      'AutoCAD & Architectural Drafting',
      '3D Visualization & Rendering',
      'Building Codes & Circulation',
      'Material & Site Analysis',
      'Model Making & Presentation',
      'Sustainable Design Basics',
    ],
    suggestedLearningInterests: [
      'BIM & Revit Documentation',
      'Climate-Responsive & Net-Zero Architecture',
      'Urban Mobility & Zoning Analysis',
      'GIS for Spatial Planning',
      'Interior Detailing & Lighting Design',
      'Parametric Design (Rhino / Grasshopper)',
    ],
    careerFields: [
      'Architectural Practice & Design Studios',
      'Urban & Regional Planning',
      'Interior Architecture & Experience Spaces',
      'Sustainable Building & BIM Consultancy',
    ],
    sampleJobRoles: [
      'Junior Architect',
      'BIM Architectural Coordinator',
      'Urban Planner',
      'Interior Spatial Designer',
      'Landscape Architect Associate',
    ],
    typicalTools: ['Revit (BIM)', 'AutoCAD', 'Rhino / SketchUp', 'Lumion / V-Ray', 'QGIS', 'Adobe InDesign'],
    benchmarkSkills: [
      { skill: 'Spatial Programming & Site Planning', demandFrequency: 92 },
      { skill: 'BIM / CAD Construction Drawings', demandFrequency: 91 },
      { skill: 'Sustainable & Climate Design', demandFrequency: 87 },
      { skill: 'Building Codes & Accessibility', demandFrequency: 85 },
      { skill: 'Architectural Portfolio Presentation', demandFrequency: 89 },
    ],
    dashboardHeadline: 'Spatial Planning, BIM Rigor & Sustainable Architecture Studio',
    dashboardSubtitle:
      'Pair creative spatial concepts with code compliance, climate performance, and technical drawing accuracy.',
    dashboardFocusModules: [
      {
        id: 'arch-site',
        title: 'Site Zoning & Climate Performance Challenge',
        subtitle: 'Solve setback, solar orientation, passive ventilation, and universal accessibility constraints.',
        category: 'Practical Exercise',
        skills: ['Site Analysis', 'Passive Cooling', 'Code Compliance'],
        actionLabel: 'Launch Spatial Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'arch-bim',
        title: 'BIM Coordination & Technical Detailing',
        subtitle: 'Strengthen Revit workflows, wall-section assemblies, and studio presentation sheets.',
        category: 'Tool Mastery',
        skills: ['Revit / BIM', 'Construction Details', 'Material Specs'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'arch-capstone',
        title: 'Mixed-Use or Urban Regeneration Portfolio',
        subtitle: 'Deliver a jury-ready design dossier with spatial metrics, sustainability analysis, and drawings.',
        category: 'Capstone Idea',
        skills: ['Masterplanning', 'Sustainability Audit', 'Design Storytelling'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Site climate analysis, solar shading & passive ventilation plan',
      'Urban zoning compliance, FAR calculation & transit-oriented layout',
      'Accessible interior circulation & material specification audit',
    ],
  },

  education: {
    id: 'education',
    name: 'Education and Teaching',
    shortName: 'Education & Teaching',
    description:
      'Teaching, instructional design, curriculum development, learning sciences, and educational technology.',
    degrees: ['BEd', 'MEd', 'DElEd', 'Integrated BA BEd', 'Integrated BSc BEd'],
    disciplines: [
      'B.Ed',
      'M.Ed',
      'Educational Technology',
      'Teaching',
      'Instructional Design',
      'Curriculum Development',
    ],
    suggestedExistingSkills: [
      'Lesson Planning',
      'Classroom Facilitation',
      'Communication & Empathy',
      'Assessment Rubric Design',
      'Presentation & Storytelling',
      'Differentiated Instruction',
      'Digital Teaching Tools',
    ],
    suggestedLearningInterests: [
      'Instructional Design (ADDIE / Backward Design)',
      'Curriculum Architecture & Learning Outcomes',
      'EdTech & LMS Authoring Tools',
      'Formative Assessment & Learning Analytics',
      'Inclusive & Accessible Pedagogy',
      'Corporate L&D & Training Design',
    ],
    careerFields: [
      'K-12 & Higher Education Teaching',
      'Instructional Design & Corporate L&D',
      'Curriculum Development & Publishing',
      'Educational Technology & Learning Product',
    ],
    sampleJobRoles: [
      'Instructional Designer',
      'Curriculum Specialist',
      'Educator / Subject Teacher',
      'Learning Experience (LX) Designer',
      'EdTech Program Coordinator',
    ],
    typicalTools: ['Articulate / Rise / Canva', 'Canvas / Moodle / Google Classroom', 'Bloom’s Taxonomy Rubrics', 'Interactive Slides'],
    benchmarkSkills: [
      { skill: 'Instructional & Curriculum Design', demandFrequency: 92 },
      { skill: 'Assessment & Rubric Engineering', demandFrequency: 89 },
      { skill: 'Learner Engagement & Facilitation', demandFrequency: 90 },
      { skill: 'Educational Technology & LMS', demandFrequency: 86 },
      { skill: 'Inclusive & Differentiated Pedagogy', demandFrequency: 85 },
    ],
    dashboardHeadline: 'Pedagogy, Instructional Design & Learning Impact Cockpit',
    dashboardSubtitle:
      'Build measurable lesson architectures, Bloom-aligned assessments, and engaging EdTech learning experiences.',
    dashboardFocusModules: [
      {
        id: 'edu-lesson',
        title: 'Lesson Design & Rubric Critique Challenge',
        subtitle: 'Transform passive lectures into active, measurable learning modules for diverse learners.',
        category: 'Practical Exercise',
        skills: ['Backward Design', 'Formative Checks', 'Accessibility'],
        actionLabel: 'Launch Pedagogy Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'edu-edtech',
        title: 'EdTech & Instructional Design Hub',
        subtitle: 'Master ADDIE workflows, micro-learning storyboards, and learning outcome analytics.',
        category: 'Tool Mastery',
        skills: ['ADDIE', 'Storyboarding', 'LMS Delivery'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'edu-capstone',
        title: 'Complete Course Module & Assessment Pack',
        subtitle: 'Deliver a portfolio-ready curriculum syllabus, interactive lesson deck, and grading rubric.',
        category: 'Capstone Idea',
        skills: ['Curriculum Blueprint', 'Rubric Validation', 'Learner Outcomes'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Backward-design unit plan with differentiated learner scaffolds',
      'Formative rubric & misconception diagnostic design exercise',
      'Digital micro-learning storyboard for an EdTech or L&D course',
    ],
  },

  agriculture_environment: {
    id: 'agriculture_environment',
    name: 'Agriculture and Environmental Studies',
    shortName: 'Agri & Environment',
    description:
      'Agriculture, agronomy, forestry, food systems, environmental management, sustainability, and agricultural technology.',
    degrees: [
      'BSc Agriculture',
      'BSc Horticulture',
      'BSc Forestry',
      'MSc Agriculture',
      'BSc Environmental Science',
    ],
    disciplines: [
      'Agriculture',
      'Agronomy',
      'Forestry',
      'Food Systems',
      'Environmental Management',
      'Agricultural Technology',
    ],
    suggestedExistingSkills: [
      'Soil & Crop Management',
      'Field Data Collection',
      'Environmental Assessment',
      'Agri-Supply Chain Basics',
      'Excel & Data Recording',
      'Sustainability Frameworks',
      'Communication & Extension',
    ],
    suggestedLearningInterests: [
      'Precision Agriculture & Remote Sensing (GIS)',
      'Climate Risk & ESG Sustainability Reporting',
      'Food Quality & Cold-Chain Operations',
      'Soil Health & Water Resource Optimization',
      'Agribusiness Analytics & Farm Economics',
      'Biodiversity & Forestry Conservation',
    ],
    careerFields: [
      'Precision Agriculture & AgriTech',
      'Environmental & ESG Sustainability Consulting',
      'Food Systems & Agri-Supply Chain',
      'Forestry, Soil & Water Conservation',
    ],
    sampleJobRoles: [
      'Agronomy Specialist',
      'ESG & Sustainability Analyst',
      'AgriTech Operations Associate',
      'Food Quality & Supply Chain Analyst',
      'Environmental Impact Consultant',
    ],
    typicalTools: ['QGIS / Satellite NDVI Tools', 'Excel / Power BI', 'IoT Soil & Weather Telemetry', 'ESG Reporting Frameworks'],
    benchmarkSkills: [
      { skill: 'Agronomy & Resource Optimization', demandFrequency: 90 },
      { skill: 'GIS & Precision Field Analytics', demandFrequency: 86 },
      { skill: 'Environmental & ESG Compliance', demandFrequency: 89 },
      { skill: 'Food Systems & Supply Quality', demandFrequency: 84 },
      { skill: 'Field Trial & Impact Reporting', demandFrequency: 85 },
    ],
    dashboardHeadline: 'Precision Agronomy, Sustainability & Food Systems Cockpit',
    dashboardSubtitle:
      'Prove field-ready agronomic reasoning, environmental impact audits, GIS data analysis, and agri-supply planning.',
    dashboardFocusModules: [
      {
        id: 'agri-field',
        title: 'Crop, Soil & Water Optimization Challenge',
        subtitle: 'Diagnose irrigation efficiency, soil nutrient balance, and yield-loss factors from field data.',
        category: 'Practical Exercise',
        skills: ['Nutrient Budgeting', 'Water Efficiency', 'Yield Diagnostics'],
        actionLabel: 'Launch Field Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'agri-esg',
        title: 'GIS, Climate Risk & ESG Reporting Track',
        subtitle: 'Build carbon footprint baselines, NDVI crop monitoring workflows, and sustainability audits.',
        category: 'Tool Mastery',
        skills: ['QGIS / Remote Sensing', 'ESG Metrics', 'Impact Reporting'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'agri-capstone',
        title: 'Sustainable Farm or Environmental Audit Project',
        subtitle: 'Deliver a verified watershed management, cold-chain loss reduction, or ESG compliance dossier.',
        category: 'Capstone Idea',
        skills: ['Field Analytics', 'Economic Feasibility', 'Sustainability Proof'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Precision irrigation & soil nutrient management case study',
      'Post-harvest cold-chain loss reduction & quality protocol',
      'Environmental impact & carbon-baseline sustainability audit',
    ],
  },

  vocational_professional: {
    id: 'vocational_professional',
    name: 'Vocational and Technical Education',
    shortName: 'Vocational & Tech',
    description:
      'ITI, diploma qualifications, technical trades, electrical & automotive technology, fabrication, and skill-based certifications.',
    degrees: [
      'ITI',
      'Diploma',
      'Advanced Diploma',
      'Vocational Certificate',
      'Skill-based Professional Certification',
    ],
    disciplines: [
      'Diploma qualifications',
      'Technical trades',
      'Electrical Technology',
      'Automotive Technology',
      'Fabrication',
      'Hospitality',
      'Digital Marketing',
      'Other professional certifications',
    ],
    suggestedExistingSkills: [
      'Hands-On Troubleshooting',
      'Safety & Quality Standards',
      'Equipment Maintenance',
      'Customer Service & Hospitality',
      'Digital Tools & Social Media',
      'Technical Drawing Reading',
      'Electrical / Mechanical Diagnostics',
      'Time Management',
    ],
    suggestedLearningInterests: [
      'Diagnostic & Preventive Maintenance',
      'EV & Modern Automotive Systems',
      'Industrial Safety & Quality Control',
      'Digital Marketing & SEO/Performance Ads',
      'Hospitality Operations & Revenue Service',
      'CNC / CAD Fabrication Workflows',
      'Freelancing & Small Business Client Delivery',
    ],
    careerFields: [
      'Technical Operations & Field Maintenance',
      'Automotive, EV & Industrial Trades',
      'Digital Marketing & Growth Services',
      'Hospitality & Service Operations',
      'Independent Skilled Services & Entrepreneurship',
    ],
    sampleJobRoles: [
      'Field Service Technician',
      'Electrical / Automotive Technologist',
      'Digital Marketing Executive',
      'Hospitality Operations Supervisor',
      'Quality & Fabrication Specialist',
    ],
    typicalTools: ['Multimeter & OBD-II Diagnostics', 'CAD / CNC Specs', 'Google Ads / Analytics / Meta Suite', 'PMS / SOP Checklists'],
    benchmarkSkills: [
      { skill: 'Applied Diagnostics & Troubleshooting', demandFrequency: 93 },
      { skill: 'Safety, SOP & Quality Standards', demandFrequency: 91 },
      { skill: 'Job-Specific Digital & Trade Tools', demandFrequency: 89 },
      { skill: 'Client Service & Professional Communication', demandFrequency: 87 },
      { skill: 'Cost Estimation & Work Documentation', demandFrequency: 83 },
    ],
    dashboardHeadline: 'Applied Trade Mastery, Diagnostics & Job-Ready Certifications',
    dashboardSubtitle:
      'Prove practical job-floor readiness through troubleshooting drills, SOP compliance, and real portfolio deliverables.',
    dashboardFocusModules: [
      {
        id: 'voc-diag',
        title: 'Applied Troubleshooting & SOP Challenge',
        subtitle: 'Solve real workplace diagnostic, safety, hospitality service, or digital campaign scenarios.',
        category: 'Practical Exercise',
        skills: ['Root-Cause Triage', 'SOP Compliance', 'Practical Execution'],
        actionLabel: 'Launch Practical Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'voc-tools',
        title: 'Industry Tools & Certification Prep',
        subtitle: 'Build hands-on proficiency with modern diagnostic, fabrication, or digital marketing toolkits.',
        category: 'Tool Mastery',
        skills: ['Tool Fluency', 'Quality Checks', 'Documentation'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'voc-capstone',
        title: 'Work-Sample Portfolio Deliverable',
        subtitle: 'Create a documented service audit, fabrication spec, or live digital campaign report.',
        category: 'Capstone Idea',
        skills: ['Work-Sample Proof', 'Costing & Timeline', 'Client Delivery'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Step-by-step workplace fault diagnosis & safety lockout protocol',
      'Digital marketing campaign ROI audit & funnel optimization brief',
      'Hospitality service recovery or workshop quality-control SOP design',
    ],
  },

  media_communication: {
    id: 'media_communication',
    name: 'Media and Communication',
    shortName: 'Media & Comm',
    description:
      'Journalism, mass communication, broadcast production, digital media, public relations, and editorial storytelling.',
    degrees: [
      'BA Journalism',
      'BA Mass Communication',
      'BJMC',
      'MA Journalism',
      'MA Mass Communication',
    ],
    disciplines: [
      'Journalism',
      'Mass Communication',
      'Broadcast Media',
      'Public Relations',
      'Digital Media & Content',
      'Advertising & Media Planning',
    ],
    suggestedExistingSkills: [
      'Editorial & Feature Writing',
      'Fact-Checking & Research',
      'Interviewing',
      'Video & Audio Editing',
      'Social Media Strategy',
      'Public Relations & Press Releases',
      'Visual Storytelling',
      'Communication',
    ],
    suggestedLearningInterests: [
      'Investigative & Data Journalism',
      'Broadcast & Podcast Production',
      'Digital PR & Reputation Management',
      'Audience Analytics & SEO',
      'Documentary Storytelling',
      'Media Law & Ethics',
    ],
    careerFields: [
      'Print, Digital & Broadcast Journalism',
      'Public Relations & Corporate Communications',
      'Media Production & Entertainment',
      'Advertising & Brand Content',
    ],
    sampleJobRoles: [
      'Journalist',
      'Broadcast & News Producer',
      'Public Relations (PR) Specialist',
      'Corporate Communications Manager',
      'Social Media Strategist',
    ],
    typicalTools: ['Editorial CMS', 'Adobe Premiere Pro / Audition', 'Canva / Figma', 'Social Analytics Suites'],
    benchmarkSkills: [
      { skill: 'Editorial & Story Structure', demandFrequency: 92 },
      { skill: 'Fact-Checking & Source Verification', demandFrequency: 90 },
      { skill: 'Multimedia Production', demandFrequency: 86 },
      { skill: 'PR & Stakeholder Communication', demandFrequency: 85 },
      { skill: 'Audience & Media Analytics', demandFrequency: 82 },
    ],
    dashboardHeadline: 'Journalism, Media Production & Strategic Communications Cockpit',
    dashboardSubtitle:
      'Verify editorial precision, investigative storytelling, PR strategy, and multimedia production readiness.',
    dashboardFocusModules: [
      {
        id: 'med-story',
        title: 'Investigative & Editorial Pitch Challenge',
        subtitle: 'Structure a verified investigative brief, source audit, or crisis-communications press response.',
        category: 'Practical Exercise',
        skills: ['Editorial Rigor', 'Source Verification', 'Media Ethics'],
        actionLabel: 'Launch Media Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'med-prod',
        title: 'Digital Production & Audience Analytics Track',
        subtitle: 'Build cross-platform multimedia workflows, broadcast rundowns, and campaign performance reports.',
        category: 'Tool Mastery',
        skills: ['Multimedia Editing', 'Audience Analytics', 'PR Strategy'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'med-capstone',
        title: 'Published Multimedia or PR Campaign Dossier',
        subtitle: 'Deliver an evaluated investigative feature, podcast pilot, or integrated communications campaign.',
        category: 'Capstone Idea',
        skills: ['Portfolio Proof', 'Storytelling', 'Campaign Impact'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Investigative data-story verification & editorial brief',
      'Crisis communications press release & stakeholder Q&A',
      'Multi-channel broadcast & digital campaign launch plan',
    ],
  },

  hospitality_tourism: {
    id: 'hospitality_tourism',
    name: 'Hospitality and Tourism',
    shortName: 'Hospitality & Tourism',
    description:
      'Hotel management, culinary & F&B operations, tourism planning, event management, and guest experience leadership.',
    degrees: [
      'BHM',
      'BSc Hospitality',
      'Bachelor of Tourism Management',
      'Diploma in Hotel Management',
    ],
    disciplines: [
      'Hotel Management',
      'Hospitality Operations',
      'Tourism Management',
      'Food & Beverage Operations',
      'Event & Convention Management',
      'Culinary Arts',
    ],
    suggestedExistingSkills: [
      'Guest Relations & Service Excellence',
      'Front Office Operations',
      'Event Planning & Coordination',
      'Food & Beverage Service Standards',
      'Hospitality Costing & Budgeting',
      'Cross-Cultural Communication',
      'Team Leadership',
      'Problem-Solving',
    ],
    suggestedLearningInterests: [
      'Hotel Revenue Management (RevPAR / ADR)',
      'Property Management Systems (PMS)',
      'Sustainable & Eco-Tourism Planning',
      'Luxury Hospitality Service Design',
      'MICE & Large-Scale Event Operations',
      'Destination Marketing',
    ],
    careerFields: [
      'Luxury Hotels & Resort Operations',
      'Travel, Airlines & Tourism Management',
      'MICE, Events & Convention Planning',
      'Culinary & Food & Beverage Leadership',
    ],
    sampleJobRoles: [
      'Hotel Operations Manager',
      'Event & Convention Manager',
      'Travel & Tourism Consultant',
      'Food & Beverage (F&B) Manager',
      'Hospitality Revenue Analyst',
    ],
    typicalTools: ['Opera PMS / Booking Engines', 'GDS Systems', 'Excel Revenue Models', 'Event Production Schedules'],
    benchmarkSkills: [
      { skill: 'Guest Experience & Service Recovery', demandFrequency: 94 },
      { skill: 'Hotel & F&B Operations Control', demandFrequency: 90 },
      { skill: 'Hospitality Revenue & Pricing Analytics', demandFrequency: 86 },
      { skill: 'Event & Itinerary Logistics', demandFrequency: 85 },
      { skill: 'Safety, Hygiene & SOP Standards', demandFrequency: 89 },
    ],
    dashboardHeadline: 'Hospitality Operations, Revenue Strategy & Tourism Cockpit',
    dashboardSubtitle:
      'Prove operational readiness across guest service recovery, hotel revenue optimization, and event execution.',
    dashboardFocusModules: [
      {
        id: 'hosp-ops',
        title: 'Guest Service Recovery & SOP Challenge',
        subtitle: 'Resolve peak-occupancy hotel bottlenecks, VIP service escalations, and F&B workflow breakdowns.',
        category: 'Practical Exercise',
        skills: ['Service Recovery', 'SOP Execution', 'Operations Leadership'],
        actionLabel: 'Launch Hospitality Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'hosp-rev',
        title: 'Revenue Management & Tourism Analytics Track',
        subtitle: 'Analyze ADR, RevPAR, seasonal demand forecasting, and destination itinerary economics.',
        category: 'Tool Mastery',
        skills: ['Revenue Modeling', 'PMS Workflows', 'Tourism Strategy'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'hosp-capstone',
        title: 'Hotel Launch or Destination Event Blueprint',
        subtitle: 'Deliver a verified hotel staffing plan, banquet P&L, or multi-day tourism package dossier.',
        category: 'Capstone Idea',
        skills: ['Operations Planning', 'Budgeting', 'Guest Experience'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Peak-season hotel overbooking & VIP service recovery protocol',
      'Banquet & conference P&L budgeting and staffing blueprint',
      'Sustainable regional tourism itinerary & pricing strategy',
    ],
  },

  aviation_aerospace: {
    id: 'aviation_aerospace',
    name: 'Aviation and Aerospace',
    shortName: 'Aviation & Aero',
    description:
      'Aviation management, aircraft maintenance engineering, flight dispatch, airport operations, and aerospace systems.',
    degrees: [
      'BSc Aviation',
      'BBA Aviation',
      'Diploma in Aviation',
      'Aircraft Maintenance Engineering',
    ],
    disciplines: [
      'Aviation Operations',
      'Aircraft Maintenance Engineering',
      'Airport & Ground Management',
      'Flight Dispatch & Navigation',
      'Aviation Safety & Regulations',
      'Aerospace Systems',
    ],
    suggestedExistingSkills: [
      'Aviation Safety & Regulatory Awareness',
      'Flight Operations Basics',
      'Aircraft Systems & Inspection',
      'Airport Turnaround Coordination',
      'Technical Documentation & Logbooks',
      'Communication & Crew Coordination',
      'Analytical Problem-Solving',
      'Risk Assessment',
    ],
    suggestedLearningInterests: [
      'DGCA / FAA / EASA Compliance & Safety SMS',
      'Aircraft Maintenance & Avionics Diagnostics',
      'Flight Dispatch, Meteorology & Load Planning',
      'Airport Operations & Airline Economics',
      'Air Traffic Management & Navigation',
      'Unmanned Aerial Systems (UAS)',
    ],
    careerFields: [
      'Commercial Airline & Flight Operations',
      'Aircraft Maintenance & MRO Engineering',
      'Airport & Ground Handling Management',
      'Aviation Safety, Compliance & Dispatch',
    ],
    sampleJobRoles: [
      'Aircraft Maintenance Engineer (AME)',
      'Aviation Operations Manager',
      'Flight Dispatcher',
      'Airport & Ground Operations Officer',
      'Aviation Safety & Compliance Officer',
    ],
    typicalTools: ['Flight Planning & Load Sheets', 'Maintenance SOPs & AMM Manuals', 'Safety Management Systems', 'METAR / Navigation Charts'],
    benchmarkSkills: [
      { skill: 'Aviation Safety & Regulatory Compliance', demandFrequency: 95 },
      { skill: 'Aircraft / Airport Operations Execution', demandFrequency: 91 },
      { skill: 'Maintenance Inspection & Diagnostics', demandFrequency: 88 },
      { skill: 'Flight Dispatch & Weather Analysis', demandFrequency: 84 },
      { skill: 'Crew Resource & Incident Communication', demandFrequency: 89 },
    ],
    dashboardHeadline: 'Aviation Safety, Flight Operations & Maintenance Readiness Cockpit',
    dashboardSubtitle:
      'Verify regulatory precision, aircraft maintenance troubleshooting, turnaround coordination, and safety auditing.',
    dashboardFocusModules: [
      {
        id: 'avi-ops',
        title: 'Turnaround, Dispatch & Safety Audit Challenge',
        subtitle: 'Evaluate MEL dispatch deferrals, weather alternates, and airport ramp safety scenarios.',
        category: 'Practical Exercise',
        skills: ['Safety Compliance', 'Dispatch Logic', 'Risk Triage'],
        actionLabel: 'Launch Aviation Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'avi-maint',
        title: 'Aircraft Systems & Regulatory Standards Track',
        subtitle: 'Master maintenance documentation, airworthiness directives, and SMS incident reporting.',
        category: 'Tool Mastery',
        skills: ['AMM Documentation', 'SMS Frameworks', 'Airworthiness'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'avi-capstone',
        title: 'Airline Operations or MRO Safety Dossier',
        subtitle: 'Deliver an audited airport turnaround optimization plan or MRO inspection checklist.',
        category: 'Capstone Idea',
        skills: ['Operational Safety', 'Systems Analysis', 'Audit Proof'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Flight dispatch alternate planning & weight-balance verification',
      'MRO scheduled inspection snag triage & airworthiness sign-off',
      'Airport turnaround delay root-cause & ramp safety audit',
    ],
  },

  social_sciences: {
    id: 'social_sciences',
    name: 'Social Sciences',
    shortName: 'Social Sciences',
    description:
      'Sociology, political science, economics, public administration, policy research, demography, and impact evaluation.',
    degrees: [
      'BA Sociology',
      'BA Political Science',
      'BA Economics',
      'BA Public Administration',
      'MA Sociology',
      'MA Political Science',
      'MA Economics',
      'Master of Public Administration',
    ],
    disciplines: [
      'Sociology',
      'Political Science',
      'Economics',
      'Public Administration',
      'Public Policy',
      'Development Studies',
      'Demography & Survey Research',
    ],
    suggestedExistingSkills: [
      'Social Research Methodology',
      'Policy Analysis & Brief Writing',
      'Qualitative & Survey Interviews',
      'Economic & Statistical Reasoning',
      'Public Administration & Governance',
      'Data Interpretation',
      'Stakeholder Communication',
      'Critical Thinking',
    ],
    suggestedLearningInterests: [
      'Applied Econometrics & Survey Analytics (R / SPSS)',
      'Public Policy Evaluation & Impact Assessment',
      'Urban & Public Governance Frameworks',
      'Development Economics & CSR Strategy',
      'Behavioral Science & Consumer Insights',
      'Data Visualization for Policy Reports',
    ],
    careerFields: [
      'Public Policy, Think Tanks & Governance',
      'Social Research & Development Consulting',
      'Market, Survey & Consumer Insights',
      'Civil Services & Public Administration',
    ],
    sampleJobRoles: [
      'Social Researcher',
      'Public Policy Analyst',
      'Development Sector Consultant',
      'Market & Consumer Insights Analyst',
      'CSR & Impact Evaluation Specialist',
    ],
    typicalTools: ['SPSS / Stata / R', 'Excel / Datawrapper', 'Survey Design Platforms (Kobo / Qualtrics)', 'Policy Citation Suites'],
    benchmarkSkills: [
      { skill: 'Research Design & Survey Methodology', demandFrequency: 92 },
      { skill: 'Policy Analysis & Evidence Synthesis', demandFrequency: 90 },
      { skill: 'Quantitative & Statistical Literacy', demandFrequency: 86 },
      { skill: 'Impact Evaluation & Program Auditing', demandFrequency: 85 },
      { skill: 'Executive Brief & Report Writing', demandFrequency: 89 },
    ],
    dashboardHeadline: 'Policy Research, Social Analytics & Governance Cockpit',
    dashboardSubtitle:
      'Prove rigorous survey design, policy impact evaluation, demographic analysis, and evidence-backed writing.',
    dashboardFocusModules: [
      {
        id: 'soc-policy',
        title: 'Policy Impact & Survey Design Challenge',
        subtitle: 'Design a bias-controlled field survey or evaluate outcomes of a municipal public program.',
        category: 'Practical Exercise',
        skills: ['Survey Design', 'Impact Evaluation', 'Policy Reasoning'],
        actionLabel: 'Launch Policy Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'soc-data',
        title: 'Quantitative Social Data & Visualization Track',
        subtitle: 'Analyze census datasets, regression indicators, and public-finance metrics with clarity.',
        category: 'Tool Mastery',
        skills: ['Statistical Literacy', 'Data Storytelling', 'Evidence Synthesis'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'soc-capstone',
        title: 'Evidence-Backed Policy or Research Whitepaper',
        subtitle: 'Publish a structured social impact assessment, governance audit, or field research dossier.',
        category: 'Capstone Idea',
        skills: ['Research Rigor', 'Stakeholder Recommendations', 'Portfolio Proof'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Public program impact evaluation & counterfactual design',
      'Socio-economic household survey instrument & sampling plan',
      'Municipal governance & CSR resource allocation policy brief',
    ],
  },

  custom: {
    id: 'custom',
    name: 'Other Disciplines',
    shortName: 'Other Disciplines',
    description:
      'Create a custom academic track or interdisciplinary combination tailored to any degree, specialisation, or career goal.',
    degrees: [
      'Interdisciplinary Honours',
      'Dual Major',
      'Independent Learner Track',
    ],
    disciplines: ['Custom / Interdisciplinary Discipline'],
    suggestedExistingSkills: [
      'Analytical Thinking',
      'Problem-Solving',
      'Communication',
      'Research & Synthesis',
      'Digital Tools',
      'Project Planning',
      'Writing',
      'Leadership',
      'Creativity',
      'Data Literacy',
    ],
    suggestedLearningInterests: [
      'Applied Data Literacy & AI Tools',
      'Domain-Specific Practical Projects',
      'Structured Problem-Solving',
      'Portfolio Storytelling & Communication',
      'Cross-Disciplinary Collaboration',
    ],
    careerFields: [
      'Interdisciplinary Consulting & Strategy',
      'Applied Research & Innovation',
      'Product, Operations & Digital Roles',
      'Entrepreneurship & Independent Practice',
    ],
    sampleJobRoles: [
      'Interdisciplinary Analyst',
      'Project & Operations Associate',
      'Research & Strategy Specialist',
      'Independent Consultant',
    ],
    typicalTools: ['Productivity & Spreadsheets', 'Domain Research Tools', 'Presentation & Portfolio Platforms', 'AI Workflow Tools'],
    benchmarkSkills: [
      { skill: 'Domain Problem-Solving', demandFrequency: 92 },
      { skill: 'Analytical & Research Rigor', demandFrequency: 89 },
      { skill: 'Practical Project Execution', demandFrequency: 90 },
      { skill: 'Digital & Data Literacy', demandFrequency: 85 },
      { skill: 'Clear Stakeholder Communication', demandFrequency: 88 },
    ],
    dashboardHeadline: 'Personalised Interdisciplinary & Custom Career Cockpit',
    dashboardSubtitle:
      'SkillPilot AI dynamically adapts assessments, challenges, projects, and roadmaps to your exact custom discipline.',
    dashboardFocusModules: [
      {
        id: 'cust-challenge',
        title: 'Custom Discipline Practical Challenge',
        subtitle: 'Generate a real-world applied scenario tailored to your custom major and career target.',
        category: 'Practical Exercise',
        skills: ['Applied Reasoning', 'Domain Execution', 'Evidence Rubric'],
        actionLabel: 'Launch Custom Challenge',
        targetPage: 'challenges',
      },
      {
        id: 'cust-learning',
        title: 'Curated Multi-Disciplinary Learning Hub',
        subtitle: 'Discover high-signal guides, open courses, and practical references for your custom goals.',
        category: 'Tool Mastery',
        skills: ['Self-Directed Learning', 'Core Frameworks', 'Tool Fluency'],
        actionLabel: 'Explore Learning Hub',
        targetPage: 'learning-hub',
      },
      {
        id: 'cust-capstone',
        title: 'Portfolio Proof Capstone Project',
        subtitle: 'Design and verify an applied project bridging your academic strengths and career aspirations.',
        category: 'Capstone Idea',
        skills: ['Capstone Proof', 'Rubric Verification', 'Career Readiness'],
        actionLabel: 'Open Project Studio',
        targetPage: 'projects',
      },
    ],
    practicalChallengeTopics: [
      'Real-world interdisciplinary case study & execution plan',
      'Domain methodology audit & evidence-backed recommendation',
      'Portfolio deliverable critique & measurable impact framing',
    ],
  },
};

export const ACADEMIC_CATEGORY_LIST: AcademicCategoryDefinition[] = [
  ACADEMIC_CATEGORIES.engineering,
  ACADEMIC_CATEGORIES.commerce_finance,
  ACADEMIC_CATEGORIES.arts_humanities,
  ACADEMIC_CATEGORIES.computer_it,
  ACADEMIC_CATEGORIES.business_management,
  ACADEMIC_CATEGORIES.law_legal,
  ACADEMIC_CATEGORIES.science_research,
  ACADEMIC_CATEGORIES.design_creative,
  ACADEMIC_CATEGORIES.media_communication,
  ACADEMIC_CATEGORIES.education,
  ACADEMIC_CATEGORIES.agriculture_environment,
  ACADEMIC_CATEGORIES.hospitality_tourism,
  ACADEMIC_CATEGORIES.architecture_planning,
  ACADEMIC_CATEGORIES.aviation_aerospace,
  ACADEMIC_CATEGORIES.vocational_professional,
  ACADEMIC_CATEGORIES.social_sciences,
  ACADEMIC_CATEGORIES.custom,
];

export function getAcademicCategoryDef(category?: AcademicCategoryId | string): AcademicCategoryDefinition {
  if (category && category in ACADEMIC_CATEGORIES) {
    return ACADEMIC_CATEGORIES[category as AcademicCategoryId];
  }
  return ACADEMIC_CATEGORIES.engineering;
}

/**
 * Maps an engineering discipline string from the universal onboarding wizard
 * onto the existing EngineeringBranchId so Hardware/Circuit Labs and Core
 * Engineering Labs activate seamlessly.
 */
export function mapDisciplineToEngineeringBranch(
  category: AcademicCategoryId,
  discipline?: string
): EngineeringBranchId {
  if (category === 'computer_it') return 'ise';
  if (category !== 'engineering') return 'other';
  const d = (discipline ?? '').toLowerCase();
  if (d.includes('information science')) return 'ise';
  if (d.includes('electronics')) return 'ece';
  if (d.includes('electrical')) return 'eee';
  if (d.includes('mechanical') || d.includes('automotive')) return 'mech';
  if (d.includes('civil') || d.includes('environmental')) return 'civil';
  if (d.includes('chemical')) return 'chem';
  if (d.includes('aerospace')) return 'aero';
  if (d.includes('biotech')) return 'biotech';
  if (d.includes('instrumentation')) return 'inst';
  if (d.includes('mechatronics') || d.includes('robotics')) return 'mechatronics';
  if (d.includes('computer') || d.includes('artificial') || d.includes('data')) return 'cse';
  return 'other';
}

export function getUniversalDisciplineLabel(profile: {
  academicCategory?: AcademicCategoryId;
  discipline?: string;
  specialisation?: string;
  customBranchName?: string;
  engineeringBranch?: EngineeringBranchId;
}): string {
  const cat = getAcademicCategoryDef(profile.academicCategory);
  if (profile.specialisation?.trim()) {
    return profile.discipline?.trim()
      ? `${profile.discipline.trim()} · ${profile.specialisation.trim()}`
      : profile.specialisation.trim();
  }
  if (profile.discipline?.trim()) {
    return profile.discipline.trim();
  }
  if (profile.customBranchName?.trim()) {
    return profile.customBranchName.trim();
  }
  return cat.name;
}

/**
 * Single source of truth for a student's target career across Dashboard, Roadmap,
 * Assessments, Skill Gap, AI Companion, Profile, and Labs.
 * NEVER defaults to "Full-Stack Software Engineer" when no career is saved.
 */
export function resolveStudentTargetCareer(
  profile?: {
    targetCareerRole?: string;
    careerAspirations?: {
      desiredJobRoles?: string[];
      preferredCareerField?: string;
    };
  } | null
): string {
  const direct = profile?.targetCareerRole?.trim();
  if (direct) return direct;
  const firstDesired = profile?.careerAspirations?.desiredJobRoles?.find((r) => r?.trim())?.trim();
  if (firstDesired) return firstDesired;
  const preferredField = profile?.careerAspirations?.preferredCareerField?.trim();
  if (preferredField) return preferredField;
  return '';
}

export type LabTopicLevel = 'Foundational' | 'Intermediate' | 'Advanced';

export interface DisciplineLabTopicItem {
  id: string;
  label: string;
  topic: string;
  category: string;
  defaultTitle: string;
  defaultMaterials: string[];
  level: LabTopicLevel;
  domain:
    | 'Electronics & VLSI'
    | 'Software & Systems'
    | 'Mechanical'
    | 'Civil'
    | 'Aerospace'
    | 'Chemical & Biotech'
    | 'Standards'
    | 'General';
}

export interface DisciplineLabCatalog {
  disciplineKey: string;
  workspaceTitle: string;
  workspaceSubtitle: string;
  primaryTopics: DisciplineLabTopicItem[];
  crossDisciplinaryTopics: DisciplineLabTopicItem[];
  allowedMaterialDomains: Array<DisciplineLabTopicItem['domain']>;
  circuitLabTopics: Array<{ label: string; topic: string; level: LabTopicLevel }>;
}

const ECE_LAB_TOPICS: DisciplineLabTopicItem[] = [
  {
    id: 'ece-ohms-dc-basics',
    label: 'DC Circuits & Ohm’s Law Basics',
    topic: 'Step-by-step DC circuit fundamentals: Ohm’s Law (V=IR), series & parallel resistors, LED current-limiting resistors, and simple voltage dividers',
    category: 'DC Circuit Fundamentals',
    defaultTitle: '5V LED Current-Limiting Resistor & Simple Voltage Divider Calculation',
    defaultMaterials: ['IEC 60617 Circuit Symbols & Schematics'],
    level: 'Foundational',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-basic-digital-gates',
    label: 'Basic Digital Logic Gates & Truth Tables',
    topic: 'Introductory binary numbers, AND/OR/NOT/NAND/XOR gate truth tables, and simple 2-input combinational logic verification',
    category: 'Introductory Digital Logic',
    defaultTitle: 'Basic Combinational Logic Gate Truth Table & Boolean Simplification Lab',
    defaultMaterials: ['IEC 60617 Circuit Symbols & Schematics'],
    level: 'Foundational',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-rc-charging-basics',
    label: 'Basic RC Charging & Breadboard Safety',
    topic: 'Introductory capacitor charging time constant (tau = R*C), breadboard power rails, switch pull-down resistors, and multimeter checks',
    category: 'Basic Electronics & Measurements',
    defaultTitle: 'Simple RC Time Constant & Breadboard Push-Button Switch Lab',
    defaultMaterials: ['IEC 60617 Circuit Symbols & Schematics'],
    level: 'Foundational',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-circuit-analysis',
    label: 'Circuit Analysis & Op-Amp Stages',
    topic: 'BJT/Op-Amp biasing, RC/RLC frequency response, and non-inverting amplifier stage verification',
    category: 'Circuit Analysis & Analog Electronics',
    defaultTitle: 'Operational Amplifier Signal Conditioning & Frequency Response Analysis',
    defaultMaterials: ['IPC-2221 PCB Design Standard', 'IEC 60617 Circuit Symbols & Schematics'],
    level: 'Intermediate',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-digital-logic',
    label: 'Sequential Logic & Finite State Machines',
    topic: 'Flip-flops, synchronous counters, finite state machines (FSM), and introductory Verilog modeling',
    category: 'Digital Logic & RTL Design',
    defaultTitle: 'Synchronous Finite State Machine (FSM) Counter & Logic Verification',
    defaultMaterials: ['IEEE 1364 / SystemVerilog RTL Standard', 'JEDEC CMOS Logic Timing Spec'],
    level: 'Intermediate',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-embedded',
    label: 'Embedded Systems & Microcontroller Interfacing',
    topic: 'Microcontroller peripheral interfacing (GPIO/UART/I2C/ADC), sensor calibration, and timer interrupts',
    category: 'Embedded Systems & Microcontrollers',
    defaultTitle: 'Microcontroller ADC Sensor Interfacing & Serial Telemetry Design',
    defaultMaterials: ['IPC-2221 PCB Design Standard', 'MISRA-C Embedded Coding Guidelines'],
    level: 'Intermediate',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-dsp',
    label: 'Signal Processing & Filtering',
    topic: 'Anti-aliasing low-pass filter cutoff selection, sampling theorem, and introductory digital FIR filtering',
    category: 'Signal Processing & Control',
    defaultTitle: 'Anti-Aliasing Low-Pass Filter & Sampling Rate Design',
    defaultMaterials: ['IEC 60617 Circuit Symbols & Schematics', 'JEDEC CMOS Logic Timing Spec'],
    level: 'Intermediate',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-vlsi',
    label: 'VLSI & CMOS Static Timing Analysis',
    topic: 'CMOS inverter sizing, static timing analysis (STA), setup/hold margin, power-delay trade-offs, and physical design checks',
    category: 'VLSI & Semiconductor Design',
    defaultTitle: 'CMOS Critical Path Static Timing Analysis (STA) & Power Optimization',
    defaultMaterials: ['IEEE 1364 / SystemVerilog RTL Standard', 'JEDEC CMOS Logic Timing Spec'],
    level: 'Advanced',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-comm-systems',
    label: 'Communication Systems & RF Link Budget',
    topic: 'Link budget calculations, modulation/demodulation SNR trade-offs, Nyquist sampling, and channel noise analysis',
    category: 'Communication Systems & Signal Processing',
    defaultTitle: 'Digital Modulation Link Budget, SNR Margin & Channel Bandwidth Analysis',
    defaultMaterials: ['ITU-R / IEEE 802 RF Link Guidelines', 'IEC 60617 Circuit Symbols & Schematics'],
    level: 'Advanced',
    domain: 'Electronics & VLSI',
  },
  {
    id: 'ece-pcb-design',
    label: '4-Layer PCB Layout & Signal Integrity',
    topic: 'PCB trace width & current capacity, controlled impedance routing, decoupling capacitor placement, and EMI/EMC grounding',
    category: 'PCB Design & Signal Integrity',
    defaultTitle: '4-Layer Mixed-Signal PCB Stackup, Decoupling & Trace Impedance Review',
    defaultMaterials: ['IPC-2221 PCB Design Standard', 'IPC-A-610 Electronics Assembly Standard'],
    level: 'Advanced',
    domain: 'Electronics & VLSI',
  },
];

const CSE_LAB_TOPICS: DisciplineLabTopicItem[] = [
  {
    id: 'cse-foundations-api',
    label: 'REST API & JSON Data Basics',
    topic: 'Introductory HTTP methods (GET/POST/PUT/DELETE), status codes, clean JSON payload design, and basic input validation',
    category: 'Software Fundamentals',
    defaultTitle: 'Introductory REST API Endpoint Design & Input Validation Lab',
    defaultMaterials: ['RFC 9110 HTTP & REST Semantics'],
    level: 'Foundational',
    domain: 'Software & Systems',
  },
  {
    id: 'cse-foundations-sql',
    label: 'Relational Tables & Basic SQL Queries',
    topic: 'Introductory primary/foreign keys, two-table relationships, SELECT/WHERE/JOIN queries, and avoiding duplicate records',
    category: 'Database Fundamentals',
    defaultTitle: 'Student Course Table Schema & Basic SQL JOIN Lab',
    defaultMaterials: ['SQL:2016 ACID & Isolation Standards'],
    level: 'Foundational',
    domain: 'Software & Systems',
  },
  {
    id: 'cse-db-perf',
    label: 'Database Modeling & Query Optimization',
    topic: 'Relational schema normalization, composite index design, transaction isolation levels, and slow-query plan debugging',
    category: 'Data Engineering & Databases',
    defaultTitle: 'PostgreSQL Schema Normalization, Indexing & Transaction Concurrency Audit',
    defaultMaterials: ['SQL:2016 ACID & Isolation Standards', 'OWASP ASVS Security Verification'],
    level: 'Intermediate',
    domain: 'Software & Systems',
  },
  {
    id: 'cse-security',
    label: 'Application Security & Auth Design',
    topic: 'Authentication session design, RBAC enforcement, input validation, and threat modeling for production APIs',
    category: 'Security & Reliability Engineering',
    defaultTitle: 'Multi-Tenant API Threat Model, Auth Session & Input Validation Review',
    defaultMaterials: ['OWASP ASVS Security Verification', 'RFC 9110 HTTP & REST Semantics'],
    level: 'Intermediate',
    domain: 'Software & Systems',
  },
  {
    id: 'cse-sys-arch',
    label: 'Distributed System Design & Scalability',
    topic: 'Distributed API architecture, caching strategy, database indexing, throughput estimation, and failure-mode resilience',
    category: 'Software Architecture & Systems',
    defaultTitle: 'High-Throughput API Rate Limiter & Read-Replica Architecture Analysis',
    defaultMaterials: ['RFC 9110 HTTP & REST Semantics', 'OWASP ASVS Security Verification'],
    level: 'Advanced',
    domain: 'Software & Systems',
  },
  {
    id: 'cse-ml-eval',
    label: 'Applied ML & Production Evaluation Design',
    topic: 'Feature leakage prevention, precision/recall calibration, data drift monitoring, and inference latency budgeting',
    category: 'Applied AI & Machine Learning',
    defaultTitle: 'Imbalanced Classification Pipeline, Calibration & Latency Budgeting Lab',
    defaultMaterials: ['NIST AI Risk & Evaluation Framework', 'RFC 9110 HTTP & REST Semantics'],
    level: 'Advanced',
    domain: 'Software & Systems',
  },
];

const MECH_LAB_TOPICS: DisciplineLabTopicItem[] = [
  {
    id: 'mech-statics-basics',
    label: 'Static Equilibrium & Free-Body Basics',
    topic: 'Introductory free-body diagrams, force balance (sum Fx=0, Fy=0, M=0), and simple axial stress (sigma = F/A)',
    category: 'Engineering Mechanics Fundamentals',
    defaultTitle: 'Simple Pin-Jointed Support Free-Body Diagram & Axial Stress Lab',
    defaultMaterials: ['Structural Steel (ASTM A36)'],
    level: 'Foundational',
    domain: 'Mechanical',
  },
  {
    id: 'mech-stress',
    label: 'Mechanical Stress & Safety Factor Design',
    topic: 'Structural stress analysis, bending stress, yield check, safety factor, and bolted joint sizing',
    category: 'Structural & Mechanical Design',
    defaultTitle: 'Support Bracket Static Stress & Safety Factor Analysis',
    defaultMaterials: ['Structural Steel (ASTM A36)', 'ASME Y14.5 GD&T Standard'],
    level: 'Intermediate',
    domain: 'Mechanical',
  },
  {
    id: 'mech-thermal',
    label: 'Heat Transfer & Thermal Resistance',
    topic: 'Thermal management, convection/conduction resistance network, heat sink sizing, and steady-state energy balance',
    category: 'Thermal & Fluid Systems',
    defaultTitle: 'Forced-Convection Finned Heat Sink Thermal Resistance Calculation',
    defaultMaterials: ['Aluminum 6061-T6', 'ASME BPVC Section VIII'],
    level: 'Intermediate',
    domain: 'Mechanical',
  },
  {
    id: 'mech-mfg',
    label: 'GD&T & Precision Tolerance Stack-Up',
    topic: 'Tolerance stack-up analysis, surface finish selection, shaft-bearing interference fits, and manufacturability review',
    category: 'Manufacturing & Tolerance Design',
    defaultTitle: 'Precision Shaft-Housing Interference Fit & GD&T Stack-Up Audit',
    defaultMaterials: ['ASME Y14.5 GD&T Standard', 'Structural Steel (ASTM A36)'],
    level: 'Advanced',
    domain: 'Mechanical',
  },
];

const CIVIL_LAB_TOPICS: DisciplineLabTopicItem[] = [
  {
    id: 'civil-reactions-basics',
    label: 'Simple Beam Reactions & Load Basics',
    topic: 'Introductory simply supported beam reactions, point loads, uniform distributed loads, and basic shear/moment checks',
    category: 'Structural Mechanics Fundamentals',
    defaultTitle: 'Simply Supported Beam Support Reactions & Mid-Span Moment Lab',
    defaultMaterials: ['Normal Weight Concrete (f\'c = 28 MPa)'],
    level: 'Foundational',
    domain: 'Civil',
  },
  {
    id: 'civil-beam',
    label: 'Reinforced Concrete Beam & Slab Design',
    topic: 'Reinforced concrete beam shear/bending moment diagram, flexural reinforcement sizing, and deflection check',
    category: 'Civil & Structural Engineering',
    defaultTitle: 'Simply Supported Reinforced Concrete Beam Bending & Shear Design',
    defaultMaterials: ['Reinforced Concrete (M30 / 4000 psi)', 'IS 456 / ACI 318 Structural Concrete'],
    level: 'Intermediate',
    domain: 'Civil',
  },
  {
    id: 'civil-geotech',
    label: 'Geotechnical Foundation Stability',
    topic: 'Bearing capacity calculation, Terzaghi factor of safety, settlement check, and retaining wall overturning stability',
    category: 'Geotechnical Engineering',
    defaultTitle: 'Shallow Spread Footing Bearing Capacity & Settlement Verification',
    defaultMaterials: ['IS 456 / ACI 318 Structural Concrete', 'Reinforced Concrete (M30 / 4000 psi)'],
    level: 'Advanced',
    domain: 'Civil',
  },
];

const AERO_LAB_TOPICS: DisciplineLabTopicItem[] = [
  {
    id: 'aero-lift-basics',
    label: 'Aerodynamic Lift & Drag Fundamentals',
    topic: 'Introductory dynamic pressure q = 0.5*rho*V^2, lift equation L = q*S*CL, drag equation, and basic wing loading',
    category: 'Aerodynamics Fundamentals',
    defaultTitle: 'Introductory Airfoil Lift, Drag & Wing Loading Calculation Lab',
    defaultMaterials: ['Aluminum Alloy 6061-T6'],
    level: 'Foundational',
    domain: 'Aerospace',
  },
  {
    id: 'aero-wing',
    label: 'Aerospace Wing Polar & Bending Load',
    topic: 'Wing lift-to-drag estimation, Reynolds number regime, stall margin, and wing-root bending load verification',
    category: 'Aerospace & Flight Mechanics',
    defaultTitle: 'Subsonic UAV Wing Lift-to-Drag Polar & Root Bending Moment Analysis',
    defaultMaterials: ['Carbon Fiber Epoxy Composite (CFRP)', 'Aluminum 6061-T6'],
    level: 'Intermediate',
    domain: 'Aerospace',
  },
  {
    id: 'aero-propulsion',
    label: 'Propulsion & Composite Spar Mass Budget',
    topic: 'Thrust-to-weight sizing, specific fuel/battery energy budget, and lightweight composite spar sizing',
    category: 'Aerospace Structures & Propulsion',
    defaultTitle: 'Fixed-Wing Composite Spar Mass Budget & Thrust-to-Weight Trade Study',
    defaultMaterials: ['Carbon Fiber Epoxy Composite (CFRP)', 'Titanium Ti-6Al-4V'],
    level: 'Advanced',
    domain: 'Aerospace',
  },
];

const CHEM_BIOTECH_LAB_TOPICS: DisciplineLabTopicItem[] = [
  {
    id: 'chem-mass-basics',
    label: 'Introductory Mass Balance & Stoichiometry',
    topic: 'Step-by-step steady-state mass balance (Input = Output), concentration dilution, and unit conversion checks',
    category: 'Process Fundamentals',
    defaultTitle: 'Steady-State Mixing Tank Mass Balance & Dilution Lab',
    defaultMaterials: ['Stainless Steel AISI 316L'],
    level: 'Foundational',
    domain: 'Chemical & Biotech',
  },
  {
    id: 'chem-reactor',
    label: 'Chemical Reactor Mass & Energy Balance',
    topic: 'CSTR/PFR conversion sizing, residence time distribution, exothermic heat removal duty, and safety relief sizing',
    category: 'Chemical Process Engineering',
    defaultTitle: 'Continuous Stirred-Tank Reactor (CSTR) Mass & Cooling Duty Balance',
    defaultMaterials: ['Stainless Steel 316L', 'ASME BPVC Section VIII'],
    level: 'Intermediate',
    domain: 'Chemical & Biotech',
  },
  {
    id: 'bio-kinetics',
    label: 'Bioreactor Kinetics & kLa Transfer',
    topic: 'Batch/fed-batch bioreactor Monod growth kinetics, oxygen transfer rate (kLa), and sterility validation',
    category: 'Bioprocess & Biotechnology',
    defaultTitle: 'Fed-Batch Bioreactor Oxygen Transfer (kLa) & Biomass Yield Analysis',
    defaultMaterials: ['Stainless Steel 316L', 'GMP / ISO 13485 Bioprocess Compliance'],
    level: 'Advanced',
    domain: 'Chemical & Biotech',
  },
];

const CROSS_DISCIPLINARY_ALL: DisciplineLabTopicItem[] = [
  ...ECE_LAB_TOPICS.slice(0, 3),
  ...MECH_LAB_TOPICS.slice(0, 2),
  ...CIVIL_LAB_TOPICS.slice(0, 2),
  ...AERO_LAB_TOPICS.slice(0, 2),
  ...CHEM_BIOTECH_LAB_TOPICS.slice(0, 2),
];

/**
 * Returns discipline-specific practical lab topics, default lab configuration,
 * and cross-disciplinary optional topics based on the student's actual academic profile.
 */
export function getDisciplineLabCatalog(profile?: {
  academicCategory?: AcademicCategoryId;
  engineeringBranch?: EngineeringBranchId;
  discipline?: string;
  specialisation?: string;
  targetCareerRole?: string;
  careerAspirations?: { desiredJobRoles?: string[]; preferredCareerField?: string };
} | null): DisciplineLabCatalog {
  const branch = profile?.engineeringBranch;
  const category = profile?.academicCategory;
  const targetCareer = resolveStudentTargetCareer(profile).toLowerCase();
  const discText = `${profile?.discipline ?? ''} ${profile?.specialisation ?? ''} ${targetCareer}`.toLowerCase();

  const isEceLike =
    branch === 'ece' ||
    branch === 'eee' ||
    branch === 'inst' ||
    branch === 'mechatronics' ||
    /vlsi|embedded|circuit|electronics|electrical|communication|signal|fpga|rtl|pcb|semiconductor|microcontroller|iot/.test(
      discText
    );

  if (isEceLike) {
    return {
      disciplineKey: 'ece',
      workspaceTitle: 'Electronics, Circuits & Digital Design Lab',
      workspaceSubtitle:
        'Practice circuit fundamentals, digital logic, embedded interfacing, and advanced electronics calibrated strictly to your learning level.',
      primaryTopics: ECE_LAB_TOPICS,
      crossDisciplinaryTopics: [
        ...MECH_LAB_TOPICS.slice(0, 2),
        ...CSE_LAB_TOPICS.slice(0, 2),
        ...AERO_LAB_TOPICS.slice(0, 1),
      ],
      allowedMaterialDomains: ['Electronics & VLSI', 'Standards'],
      circuitLabTopics: [
        {
          label: 'Basic LED & Current-Limiting Resistor',
          topic: 'Simple 5V DC supply, Ohm’s Law resistor sizing, LED polarity, and breadboard wiring',
          level: 'Foundational',
        },
        {
          label: 'Voltage Divider & Potentiometer',
          topic: 'Two-resistor DC voltage divider, potentiometer dimming, and basic multimeter checks',
          level: 'Foundational',
        },
        {
          label: 'Push-Button Switch & Basic Sensor',
          topic: 'Breadboard switch control, pull-down resistor, and basic LDR or thermistor divider',
          level: 'Foundational',
        },
        {
          label: 'Op-Amp Analog Filter',
          topic: 'Operational amplifier gain stage, active RC filter, and DC offset debugging',
          level: 'Intermediate',
        },
        {
          label: 'Digital Logic & Counters',
          topic: 'Combinational/sequential logic ICs, 555 timer clocking, flip-flops, and counter timing',
          level: 'Intermediate',
        },
        {
          label: 'Microcontroller & Sensors',
          topic: 'Arduino/MCU GPIO, pull-up resistors, ADC sensor interfacing, and UART/I2C debugging',
          level: 'Intermediate',
        },
        {
          label: 'Power Regulation & Buck',
          topic: 'Linear LDO vs switching buck regulator stability, decoupling, and thermal margin',
          level: 'Advanced',
        },
        {
          label: 'VLSI / CMOS Timing',
          topic: 'CMOS inverter fan-out, setup/hold static timing analysis, and clock skew debugging',
          level: 'Advanced',
        },
      ],
    };
  }

  if (branch === 'mech' || /mechanical|automotive|thermal|cad|fea|manufacturing/.test(discText)) {
    return {
      disciplineKey: 'mech',
      workspaceTitle: 'Mechanical & Thermal Design Lab',
      workspaceSubtitle:
        'Validate statics, stress calculations, safety factors, GD&T tolerances, and thermal networks calibrated to your learning level.',
      primaryTopics: MECH_LAB_TOPICS,
      crossDisciplinaryTopics: [
        ...ECE_LAB_TOPICS.slice(0, 2),
        ...CIVIL_LAB_TOPICS.slice(0, 1),
        ...AERO_LAB_TOPICS.slice(0, 1),
      ],
      allowedMaterialDomains: ['Mechanical', 'Standards'],
      circuitLabTopics: [
        {
          label: 'Basic DC Switch & Indicator',
          topic: 'Simple DC supply, limit switch, resistor, and LED status indicator circuit',
          level: 'Foundational',
        },
        {
          label: 'Sensor Conditioning',
          topic: 'Strain gauge / thermistor bridge circuit and basic ADC conditioning',
          level: 'Intermediate',
        },
        {
          label: 'Mechatronics Motor Drive',
          topic: 'DC motor driver, MOSFET switching, flyback diode protection, and PWM speed control',
          level: 'Advanced',
        },
      ],
    };
  }

  if (branch === 'civil' || /civil|structural|geotech|construction/.test(discText)) {
    return {
      disciplineKey: 'civil',
      workspaceTitle: 'Civil, Structural & Geotechnical Lab',
      workspaceSubtitle:
        'Work through beam reactions, reinforced concrete flexure, shear checks, and foundation calculations matched to your level.',
      primaryTopics: CIVIL_LAB_TOPICS,
      crossDisciplinaryTopics: [...MECH_LAB_TOPICS.slice(0, 2)],
      allowedMaterialDomains: ['Civil', 'Standards'],
      circuitLabTopics: [
        {
          label: 'Basic DC Circuit & Sensor Divider',
          topic: 'Simple resistor divider and LED indicator circuit for introductory instrumentation',
          level: 'Foundational',
        },
        {
          label: 'Structural Sensor Node',
          topic: 'Low-power structural vibration/strain sensor data acquisition circuit',
          level: 'Intermediate',
        },
      ],
    };
  }

  if (branch === 'aero' || category === 'aviation_aerospace' || /aerospace|aeronautical|avionics|flight/.test(discText)) {
    return {
      disciplineKey: 'aero',
      workspaceTitle: 'Aerospace & Flight Systems Lab',
      workspaceSubtitle:
        'Analyze lift/drag basics, airfoil polars, composite spar bending loads, and flight mass budgets matched to your level.',
      primaryTopics: AERO_LAB_TOPICS,
      crossDisciplinaryTopics: [...MECH_LAB_TOPICS.slice(0, 2), ...ECE_LAB_TOPICS.slice(0, 2)],
      allowedMaterialDomains: ['Aerospace', 'Mechanical', 'Standards'],
      circuitLabTopics: [
        {
          label: 'Basic DC Power & Indicator',
          topic: 'Simple battery voltage divider, switch, and LED indicator fundamentals',
          level: 'Foundational',
        },
        {
          label: 'Avionics Telemetry Bus',
          topic: 'Flight controller power redundancy, IMU I2C/SPI bus, and telemetry filtering',
          level: 'Advanced',
        },
      ],
    };
  }

  if (branch === 'chem' || branch === 'biotech' || /chemical|biotech|bioprocess|pharma/.test(discText)) {
    return {
      disciplineKey: 'chem_biotech',
      workspaceTitle: 'Chemical Process & Bioprocess Lab',
      workspaceSubtitle:
        'Solve mass balances, CSTR/PFR energy balances, cooling duties, and bioreactor kinetics calibrated to your level.',
      primaryTopics: CHEM_BIOTECH_LAB_TOPICS,
      crossDisciplinaryTopics: [...MECH_LAB_TOPICS.slice(0, 2)],
      allowedMaterialDomains: ['Chemical & Biotech', 'Standards'],
      circuitLabTopics: [
        {
          label: 'Basic Sensor Voltage Divider',
          topic: 'Introductory thermistor/LDR voltage divider and basic 5V indicator circuit',
          level: 'Foundational',
        },
        {
          label: 'pH / Temp Control Loop',
          topic: 'Temperature/pH transducer conditioning and closed-loop PID heater drive',
          level: 'Advanced',
        },
      ],
    };
  }

  if (
    category === 'computer_it' ||
    branch === 'cse' ||
    branch === 'ise' ||
    /software|computer|data|ai|ml|cloud|backend|frontend|cyber|devops/.test(discText)
  ) {
    return {
      disciplineKey: 'cse',
      workspaceTitle: 'Applied Systems, Architecture & Design Lab',
      workspaceSubtitle:
        'Submit API specs, database schemas, scalability calculations, and security reviews calibrated to your learning level.',
      primaryTopics: CSE_LAB_TOPICS,
      crossDisciplinaryTopics: [...ECE_LAB_TOPICS.slice(0, 3)],
      allowedMaterialDomains: ['Software & Systems', 'Standards'],
      circuitLabTopics: [
        {
          label: 'Basic LED & Digital Logic Basics',
          topic: 'Foundational DC LED circuit, pull-down resistor, and basic AND/OR/NOT logic gates',
          level: 'Foundational',
        },
        {
          label: 'IoT Edge Sensor Node',
          topic: 'Microcontroller sensor telemetry circuit with power and serial interface',
          level: 'Intermediate',
        },
      ],
    };
  }

  // Universal non-engineering discipline fallback (Commerce, Business, Law, Science, Arts, Design, etc.)
  const catDef = getAcademicCategoryDef(category);
  const universalTopics: DisciplineLabTopicItem[] = catDef.practicalChallengeTopics.map((topic, idx) => ({
    id: `${category}-lab-${idx + 1}`,
    label: topic.split('&')[0].trim().slice(0, 36),
    topic,
    category: catDef.name,
    defaultTitle: `${catDef.shortName} Applied Case & Technical Deliverable ${idx + 1}`,
    defaultMaterials: ['ISO / Domain Documentation Standard'],
    level: idx < 2 ? 'Foundational' : idx < 4 ? 'Intermediate' : 'Advanced',
    domain: 'General',
  }));

  return {
    disciplineKey: category ?? 'custom',
    workspaceTitle: `${catDef.shortName} Applied Practical Lab`,
    workspaceSubtitle: `Complete applied case analyses, calculations, and structured deliverables aligned with ${catDef.name}.`,
    primaryTopics: universalTopics,
    crossDisciplinaryTopics: CROSS_DISCIPLINARY_ALL.slice(0, 4),
    allowedMaterialDomains: ['General', 'Standards'],
    circuitLabTopics: [
      {
        label: 'Basic Circuit Fundamentals',
        topic: 'Foundational DC circuit, resistor divider, and LED current limiting',
        level: 'Foundational',
      },
    ],
  };
}

