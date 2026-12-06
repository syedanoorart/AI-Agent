import type { AcademicCategoryId, StudentProfileRecord } from './schemas.ts';
import {
  resolveBranchContext,
  resolveEffectiveBranchFromProfile,
} from './engineeringBranches.ts';

export interface ResolvedAcademicContext {
  categoryId: AcademicCategoryId;
  categoryName: string;
  degree: string;
  discipline: string;
  specialisation: string;
  displayLabel: string;
  isEngineering: boolean;
  supportsHardwareWorkspace: boolean;
  supportsCoreEngineeringLab: boolean;
  skillCategories: string[];
  typicalTools: string[];
  targetCareerRoles: string[];
  existingSkills: string[];
  learningInterests: string[];
  careerGoalsSummary: string;
}

const CATEGORY_METADATA: Record<
  AcademicCategoryId,
  {
    name: string;
    skillCategories: string[];
    typicalTools: string[];
    targetCareerRoles: string[];
  }
> = {
  engineering: {
    name: 'Engineering and Technology',
    skillCategories: ['Engineering Fundamentals', 'Applied Design', 'Simulation & Testing', 'Systems Integration'],
    typicalTools: ['Python / C++', 'CAD / Simulation', 'MATLAB', 'Git'],
    targetCareerRoles: ['Software Engineer', 'Hardware Engineer', 'Mechanical Design Engineer', 'Systems Engineer'],
  },
  computer_it: {
    name: 'Computer Applications',
    skillCategories: ['Software Development', 'Database Systems', 'Cloud Computing', 'Cybersecurity', 'Networking'],
    typicalTools: ['TypeScript / Python / Java', 'PostgreSQL / MySQL', 'Docker', 'AWS / GCP', 'Linux'],
    targetCareerRoles: ['Full-Stack Developer', 'Cloud Support Engineer', 'Cybersecurity Analyst', 'Database Administrator'],
  },
  commerce_finance: {
    name: 'Commerce and Accounting',
    skillCategories: [
      'Financial Statement Analysis',
      'Accounting & Reporting',
      'Advanced Excel & Financial Modelling',
      'Taxation & Compliance',
      'Auditing & Internal Controls',
      'Investment & Valuation Analysis',
    ],
    typicalTools: ['Microsoft Excel (Pivot, XLOOKUP, DCF)', 'Power BI', 'Tally / SAP FICO', 'Financial Databases'],
    targetCareerRoles: ['Financial Analyst', 'Audit Associate', 'Tax Consultant', 'FP&A Analyst', 'Equity Research Analyst'],
  },
  business_management: {
    name: 'Business and Management',
    skillCategories: [
      'Business Strategy & Case Analysis',
      'Marketing & Go-To-Market',
      'Business Analytics & KPIs',
      'Financial Decision-Making',
      'Operations & Supply Chain',
      'Human Resources & Organisational Strategy',
    ],
    typicalTools: ['Excel / Google Sheets', 'Power BI / Tableau', 'SQL', 'Google Analytics / CRM', 'Project Management Tools'],
    targetCareerRoles: ['Business Analyst', 'Associate Product Manager', 'Marketing Strategist', 'Operations Analyst', 'Management Trainee'],
  },
  science_research: {
    name: 'Science and Research',
    skillCategories: [
      'Experimental Design & Methodology',
      'Statistical Analysis & Hypothesis Testing',
      'Scientific Computing & Data Modeling',
      'Scientific Writing & Literature Synthesis',
      'Laboratory Quality & Reproducibility',
    ],
    typicalTools: ['Python (NumPy/SciPy/Pandas)', 'R / RStudio', 'MATLAB', 'LaTeX', 'SPSS'],
    targetCareerRoles: ['Research Associate', 'Statistical / Quantitative Analyst', 'Laboratory QA Analyst', 'Computational Scientist'],
  },
  arts_humanities: {
    name: 'Arts and Humanities',
    skillCategories: [
      'Analytical & Editorial Writing',
      'Qualitative Research & Synthesis',
      'Critical Reasoning & Argumentation',
      'Policy & Social Impact Analysis',
      'Data-Backed Storytelling',
    ],
    typicalTools: ['Academic Databases / Zotero', 'Survey & Qualitative Coding Tools', 'Excel / Datawrapper', 'Editorial Suites'],
    targetCareerRoles: ['Policy Research Analyst', 'UX / Qualitative Researcher', 'Content Strategist', 'Economic Research Associate', 'Communications Specialist'],
  },
  law_legal: {
    name: 'Law and Legal Studies',
    skillCategories: [
      'Legal Research & Statutory Interpretation',
      'Contract & Legal Drafting',
      'Case Analysis (IRAC)',
      'Corporate Governance & Compliance',
      'Dispute Resolution & Client Advisory',
    ],
    typicalTools: ['Legal Research Databases', 'Contract Redlining Tools', 'Compliance Risk Matrices', 'Case Brief Templates'],
    targetCareerRoles: ['Junior Legal Associate', 'Contract & Compliance Analyst', 'Corporate Legal Executive', 'Legal Research Fellow'],
  },
  design_creative: {
    name: 'Design and Creative Arts',
    skillCategories: [
      'UI/UX Product Design & Prototyping',
      'Visual Communication & Typography',
      'Design Systems & Accessibility (WCAG)',
      'User Research & Heuristic Critique',
      'Motion, Illustration & Portfolio Storytelling',
    ],
    typicalTools: ['Figma / FigJam', 'Adobe Creative Cloud', 'Framer / Webflow', 'Blender'],
    targetCareerRoles: ['UI/UX Product Designer', 'Visual / Graphic Designer', 'Brand Identity Designer', 'Motion Designer'],
  },
  media_communication: {
    name: 'Media and Communication',
    skillCategories: [
      'Journalism & Investigative Reporting',
      'Digital & Broadcast Production',
      'Public Relations & Brand Messaging',
      'Editorial Strategy & Fact-Checking',
      'Audience & Media Analytics',
    ],
    typicalTools: ['Editorial CMS', 'Adobe Premiere / Audition', 'Social Analytics Suites', 'PR Media Databases'],
    targetCareerRoles: ['Journalist', 'Public Relations Specialist', 'Corporate Communications Manager', 'Broadcast Producer'],
  },
  architecture_planning: {
    name: 'Architecture and Planning',
    skillCategories: [
      'Spatial Programming & Architectural Design',
      'BIM & Technical Construction Drawings',
      'Sustainable & Climate-Responsive Design',
      'Urban Planning & Zoning Codes',
      'Interior Detailing & Material Specification',
    ],
    typicalTools: ['Revit (BIM)', 'AutoCAD', 'Rhino / SketchUp', 'QGIS', 'Lumion / InDesign'],
    targetCareerRoles: ['Architect', 'BIM Coordinator', 'Urban & Regional Planner', 'Interior Spatial Designer'],
  },
  education: {
    name: 'Education and Teaching',
    skillCategories: [
      'Instructional Design (ADDIE / Backward Design)',
      'Curriculum Development & Outcomes',
      'Formative Assessment & Rubrics',
      'Educational Technology & LMS Authoring',
      'Inclusive & Differentiated Pedagogy',
    ],
    typicalTools: ['LMS Platforms (Canvas / Moodle)', 'Course Authoring Tools', 'Assessment Rubrics', 'Interactive Media'],
    targetCareerRoles: ['Instructional Designer', 'Curriculum Developer', 'School Teacher / Educator', 'EdTech Learning Experience Designer'],
  },
  agriculture_environment: {
    name: 'Agriculture and Environmental Studies',
    skillCategories: [
      'Agronomy & Soil-Water Optimization',
      'Precision Agriculture & GIS Analytics',
      'Environmental Management & ESG Reporting',
      'Food Systems & Quality Assurance',
      'Field Trial Design & Sustainability Audits',
    ],
    typicalTools: ['QGIS / Remote Sensing', 'Excel / Power BI', 'IoT Farm Telemetry', 'ESG Frameworks'],
    targetCareerRoles: ['Agronomist', 'ESG & Sustainability Analyst', 'AgriTech Operations Specialist', 'Environmental Consultant'],
  },
  hospitality_tourism: {
    name: 'Hospitality and Tourism',
    skillCategories: [
      'Hotel & Resort Operations',
      'Guest Experience & Service Quality',
      'Tourism Planning & Destination Marketing',
      'Event & Convention Management',
      'Hospitality Revenue & Cost Control',
    ],
    typicalTools: ['Property Management Systems (PMS)', 'Booking & GDS Tools', 'Revenue Spreadsheets', 'Event Planning Suites'],
    targetCareerRoles: ['Hotel Operations Manager', 'Event & Convention Manager', 'Travel & Tourism Consultant', 'Hospitality Revenue Analyst'],
  },
  aviation_aerospace: {
    name: 'Aviation and Aerospace',
    skillCategories: [
      'Flight Operations & Dispatch',
      'Aircraft Maintenance & Safety Compliance',
      'Airport & Ground Operations',
      'Avionics & Navigation Systems',
      'Aviation Regulations & Risk Management',
    ],
    typicalTools: ['Flight Planning Systems', 'Maintenance Logbooks & SOPs', 'Safety Management Systems (SMS)', 'Navigation Charts'],
    targetCareerRoles: ['Aircraft Maintenance Engineer (AME)', 'Aviation Operations Manager', 'Flight Dispatcher', 'Airport & Ground Operations Officer'],
  },
  vocational_professional: {
    name: 'Vocational and Technical Education',
    skillCategories: [
      'Applied Fault Diagnosis & Troubleshooting',
      'Safety, Quality & SOP Compliance',
      'Trade & Digital Tool Proficiency',
      'Client Service & Operations',
      'Work Costing & Documentation',
    ],
    typicalTools: ['Diagnostic Instruments', 'SOP Checklists', 'CAD / Trade Specs', 'Digital Marketing / Operations Suites'],
    targetCareerRoles: ['Technical Operations Specialist', 'Field Service Technologist', 'Digital Marketing Executive', 'Quality Control Technician'],
  },
  social_sciences: {
    name: 'Social Sciences',
    skillCategories: [
      'Social & Policy Research Methods',
      'Quantitative & Survey Data Analysis',
      'Public Administration & Governance',
      'Economic & Demographic Modeling',
      'Impact Evaluation & Field Reporting',
    ],
    typicalTools: ['SPSS / R / Stata', 'Survey & Field Platforms', 'Excel / Data Visualization', 'Policy Research Archives'],
    targetCareerRoles: ['Social Researcher', 'Public Policy Analyst', 'Development Sector Consultant', 'Market & Consumer Insights Analyst'],
  },
  custom: {
    name: 'Other Disciplines',
    skillCategories: [
      'Domain Problem-Solving',
      'Analytical & Research Rigor',
      'Practical Project Delivery',
      'Digital & Data Literacy',
      'Stakeholder Communication',
    ],
    typicalTools: ['Spreadsheets & Data Tools', 'Research Platforms', 'Portfolio & Presentation Tools'],
    targetCareerRoles: ['Interdisciplinary Analyst', 'Operations & Strategy Associate', 'Independent Specialist'],
  },
};

function inferServerAcademicCategory(
  profile?: Partial<StudentProfileRecord> | null
): AcademicCategoryId {
  if (profile?.academicCategory && profile.academicCategory in CATEGORY_METADATA) {
    return profile.academicCategory;
  }
  const combined = `${profile?.degree ?? ''} ${profile?.discipline ?? ''} ${profile?.specialisation ?? ''}`
    .toLowerCase()
    .trim();
  if (!combined) return 'custom';
  if (/\b(b\.?com|m\.?com|commerce|accounting|accountancy|finance|banking|taxation|auditing|chartered)\b/.test(combined)) {
    return 'commerce_finance';
  }
  if (/\b(bba|mba|bms|management|marketing|human resource|\bhr\b|entrepreneurship|operations|supply chain)\b/.test(combined)) {
    return 'business_management';
  }
  if (/\b(bca|mca|computer applications|information technology|\bit\b|cybersecurity|cloud computing)\b/.test(combined)) {
    return 'computer_it';
  }
  if (/\b(llb|llm|law|legal|constitutional|corporate law|compliance)\b/.test(combined)) {
    return 'law_legal';
  }
  if (/\b(b\.?sc|m\.?sc|physics|chemistry|mathematics|statistics|microbiology|environmental science)\b/.test(combined)) {
    return 'science_research';
  }
  if (/\b(journalism|mass communication|public relations|broadcast|film production|media)\b/.test(combined)) {
    return 'media_communication';
  }
  if (/\b(b\.?des|m\.?des|ui\/ux|graphic design|fashion design|product design|animation|multimedia)\b/.test(combined)) {
    return 'design_creative';
  }
  if (/\b(b\.?arch|m\.?arch|architecture|urban planning|interior design)\b/.test(combined)) {
    return 'architecture_planning';
  }
  if (/\b(b\.?ed|m\.?ed|education|teaching|pedagogy|instructional design)\b/.test(combined)) {
    return 'education';
  }
  if (/\b(agriculture|agronomy|horticulture|forestry|food technology|agribusiness)\b/.test(combined)) {
    return 'agriculture_environment';
  }
  if (/\b(hotel management|hospitality|tourism|culinary|event management)\b/.test(combined)) {
    return 'hospitality_tourism';
  }
  if (/\b(aviation|aeronautical|aircraft maintenance|flight operations)\b/.test(combined)) {
    return 'aviation_aerospace';
  }
  if (/\b(b\.?a\b|m\.?a\b|english|history|philosophy|psychology|sociology|economics|political science|humanities|literature|content writing)\b/.test(combined)) {
    return 'arts_humanities';
  }
  if (/\b(b\.?tech|btech|b\.?e\b|m\.?tech|mtech|engineering|ece|eee|cse|ise|mechanical|civil|chemical|aerospace|automobile|robotics|instrumentation|mechatronics|biotechnology)\b/.test(combined)) {
    return 'engineering';
  }
  return 'custom';
}

export function resolveUniversalAcademicContext(
  profile?: Partial<StudentProfileRecord> | null
): ResolvedAcademicContext {
  const categoryId: AcademicCategoryId = inferServerAcademicCategory(profile);

  const isEngineering = categoryId === 'engineering';
  const effectiveBranch = isEngineering ? resolveEffectiveBranchFromProfile(profile) : undefined;
  const branchCtx = resolveBranchContext(
    effectiveBranch,
    profile?.customBranchName || profile?.discipline,
    profile?.customSkillCategories
  );
  const catMeta = CATEGORY_METADATA[categoryId];

  const discipline =
    profile?.discipline?.trim() ||
    (isEngineering && effectiveBranch ? branchCtx.displayName : catMeta.name);
  const specialisation = profile?.specialisation?.trim() || '';
  const degree = profile?.degree?.trim() || (isEngineering ? 'B.Tech / B.E.' : catMeta.name);

  const displayLabel = specialisation
    ? `${discipline} (${specialisation})`
    : discipline;

  const asp = profile?.careerAspirations;
  const opportunityFlags = [
    asp?.interestedInInternships ? 'Internships' : '',
    asp?.interestedInEmployment ? 'Full-time employment' : '',
    asp?.interestedInFreelancing ? 'Freelancing' : '',
    asp?.interestedInEntrepreneurship ? 'Entrepreneurship' : '',
    asp?.interestedInHigherEducation ? 'Higher studies' : '',
    asp?.interestedInResearch ? 'Research' : '',
    asp?.notSureYet ? 'Not sure yet (exploring directions)' : '',
  ].filter(Boolean);

  const freeText = asp?.freeTextGoals?.trim() || profile?.careerGoals?.trim() || '';
  const careerParts = [
    freeText,
    opportunityFlags.length ? `Preferred opportunities: ${opportunityFlags.join(', ')}` : '',
    asp?.preferredCareerField ? `Field: ${asp.preferredCareerField}` : '',
    asp?.desiredJobRoles?.length ? `Desired roles: ${asp.desiredJobRoles.join(', ')}` : '',
    asp?.shortTermGoal ? `Short-term: ${asp.shortTermGoal}` : '',
    asp?.longTermGoal ? `Long-term: ${asp.longTermGoal}` : '',
  ].filter(Boolean);

  return {
    categoryId,
    categoryName: catMeta.name,
    degree,
    discipline,
    specialisation,
    displayLabel,
    isEngineering,
    supportsHardwareWorkspace: isEngineering && branchCtx.supportsHardwareWorkspace,
    supportsCoreEngineeringLab: isEngineering && branchCtx.supportsCoreEngineeringLab,
    skillCategories:
      isEngineering
        ? branchCtx.skillCategories
        : profile?.customSkillCategories?.length
          ? profile.customSkillCategories
          : catMeta.skillCategories,
    typicalTools: isEngineering ? branchCtx.typicalToolsAndHardware : catMeta.typicalTools,
    targetCareerRoles:
      asp?.desiredJobRoles?.length
        ? asp.desiredJobRoles
        : isEngineering
          ? branchCtx.targetCareerRoles
          : catMeta.targetCareerRoles,
    existingSkills: profile?.existingSkills ?? [],
    learningInterests:
      profile?.learningInterests?.length
        ? profile.learningInterests
        : profile?.technicalInterests ?? [],
    careerGoalsSummary: careerParts.join(' | '),
  };
}
