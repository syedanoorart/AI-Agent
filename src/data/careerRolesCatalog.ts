import type { AcademicCategoryId, EngineeringBranchId } from '../types';

export interface CareerRoleGroup {
  id: string;
  label: string;
  roles: string[];
}

export const NOT_SURE_CAREER_OPTION = 'Not Sure Yet';
export const CUSTOM_CAREER_OPTION = 'Other / Custom Career Goal';

/**
 * Multidisciplinary Non-Medical Career Roles Catalog (16 Professional Discipline Groups A–P).
 *
 * Supports dynamic degree- and branch-matched filtering by default, plus full
 * cross-disciplinary exploration via toggle or custom career goal entry.
 * Strictly excludes all medicine, clinical, nursing, pharmacy, and healthcare professions.
 */
export const CAREER_ROLE_GROUPS: CareerRoleGroup[] = [
  {
    id: 'engineering_technology',
    label: 'A. Engineering & Technology',
    roles: [
      'Embedded Systems Engineer',
      'VLSI Design Engineer',
      'PCB Design Engineer',
      'IoT Developer',
      'FPGA Engineer',
      'Firmware Developer',
      'RF & Communication Engineer',
      'Hardware Validation Engineer',
      'Signal Processing Engineer',
      'Electronics Engineer',
      'Electrical Engineer',
      'Power Systems Engineer',
      'Power Electronics Engineer',
      'Instrumentation & Control Engineer',
      'Mechanical Design Engineer',
      'CAD / CAE Engineer',
      'Thermal & HVAC Engineer',
      'Manufacturing Process Engineer',
      'Automobile Design Engineer',
      'Mechanical Engineer',
      'Civil Engineer',
      'Structural Engineer',
      'Geotechnical Engineer',
      'Construction Project Engineer',
      'Chemical Process Engineer',
      'Bioprocess & Industrial Biotech Engineer',
      'Robotics & Automation Engineer',
      'Mechatronics Engineer',
      'Aerospace Systems Engineer',
      'Software Engineer',
      'Full-Stack Developer',
      'Frontend Developer',
      'Backend Developer',
      'Mobile App Developer',
      'AI Engineer',
      'Machine Learning Engineer',
      'Data Scientist',
      'Data Engineer',
      'Cloud Engineer',
      'DevOps Engineer',
      'Cybersecurity Analyst',
      'QA / Test Automation Engineer',
    ],
  },
  {
    id: 'commerce_finance',
    label: 'B. Commerce & Finance',
    roles: [
      'Financial Analyst',
      'Accountant',
      'Tax Associate',
      'Tax Consultant',
      'Audit Associate',
      'Internal / Statutory Auditor',
      'Chartered Accountant (CA)',
      'Cost & Management Accountant (CMA)',
      'Company Secretary (CS)',
      'Investment Banker',
      'Equity Research Analyst',
      'Corporate Finance Associate',
      'FP&A Analyst',
      'Risk & Credit Analyst',
      'Banking Operations Associate',
      'Wealth Management Advisor',
      'Forensic Accountant',
    ],
  },
  {
    id: 'business_management',
    label: 'C. Business & Management',
    roles: [
      'Business Analyst',
      'Management Consultant',
      'Product Manager',
      'Operations Manager',
      'Supply Chain & Logistics Analyst',
      'Logistics & Operations Coordinator',
      'Marketing Manager',
      'Digital Marketing Specialist',
      'Brand Strategist',
      'Business Development Associate',
      'Sales & Revenue Operations Analyst',
      'Human Resources (HR) Specialist',
      'Talent Acquisition Partner',
      'Project Manager',
      'Entrepreneur / Startup Founder',
    ],
  },
  {
    id: 'law_legal',
    label: 'D. Law & Legal Studies',
    roles: [
      'Corporate Lawyer',
      'Legal Researcher',
      'Legal Consultant',
      'Compliance Officer',
      'Litigation Advocate',
      'Legal Associate',
      'Intellectual Property (IP) Lawyer',
      'Contract & Legal Counsel',
      'Regulatory & Compliance Officer',
      'Arbitration & Mediation Specialist',
      'Cyber Law Specialist',
      'Judicial Services Aspirant',
    ],
  },
  {
    id: 'arts_humanities',
    label: 'E. Arts & Humanities',
    roles: [
      'Content Writer',
      'Content Strategist',
      'Copywriter & Technical Writer',
      'Editor & Publishing Associate',
      'Economist',
      'Policy Research Analyst',
      'Political & Public Policy Analyst',
      'Historian / Archivist',
      'Organizational Psychologist',
      'UX / Qualitative Researcher',
      'Cultural & Heritage Manager',
      'Translator / Language Specialist',
      'Social Worker & NGO Coordinator',
    ],
  },
  {
    id: 'computer_applications',
    label: 'F. Computer Applications & IT',
    roles: [
      'Software Developer',
      'Web Developer',
      'Cybersecurity Analyst',
      'Cloud Support Associate',
      'UI/UX Designer',
      'Database Administrator (DBA)',
      'IT Support & Infrastructure Engineer',
      'System Administrator',
      'Network Engineer',
      'Data Analyst',
      'Enterprise Application Developer',
    ],
  },
  {
    id: 'science_research',
    label: 'G. Science & Research',
    roles: [
      'Research Scientist',
      'Research Associate',
      'Quantitative Analyst',
      'Applied Statistician',
      'Computational Scientist',
      'Physicist / Optics Researcher',
      'Analytical & Industrial Chemist',
      'Applied Mathematician',
      'Materials Scientist',
      'Biotechnology Research Associate',
      'Environmental Scientist',
      'Industrial Lab & Quality Control Analyst',
      'Geoscientist / GIS Analyst',
    ],
  },
  {
    id: 'design_creative',
    label: 'H. Design & Creative Arts',
    roles: [
      'UI/UX Designer',
      'Product Designer',
      'Graphic Designer',
      'Brand Identity Designer',
      'Motion Graphics Designer',
      '3D Artist & Animator',
      'Game Designer',
      'Fashion Designer',
      'Interior Designer',
      'Industrial & Packaging Designer',
      'Creative Director',
      'Illustrator & Visual Artist',
    ],
  },
  {
    id: 'media_communication',
    label: 'I. Media & Communication',
    roles: [
      'Journalist',
      'Broadcast & News Producer',
      'Public Relations (PR) Specialist',
      'Corporate Communications Manager',
      'Social Media Strategist',
      'Media Planner & Buyer',
      'Video Producer & Film Editor',
      'Content Creator & Podcast Producer',
      'Advertising Account Executive',
      'Investigative Researcher',
    ],
  },
  {
    id: 'education_teaching',
    label: 'J. Education & Teaching',
    roles: [
      'School Teacher / Educator',
      'College Lecturer / Assistant Professor',
      'Instructional Designer',
      'Curriculum Developer',
      'EdTech Learning Experience Designer',
      'Academic Counselor',
      'Corporate Trainer & L&D Specialist',
      'Special Education Coordinator',
      'Assessment & Testing Specialist',
    ],
  },
  {
    id: 'agriculture_environment',
    label: 'K. Agriculture & Environment',
    roles: [
      'Agronomist',
      'Agricultural Scientist',
      'Horticulturist',
      'Forestry & Conservation Officer',
      'Environmental Consultant',
      'ESG & Sustainability Analyst',
      'AgriTech Operations Specialist',
      'Soil & Water Resource Analyst',
      'Food Quality & Supply Chain Analyst',
      'Climate Policy & Carbon Analyst',
    ],
  },
  {
    id: 'hospitality_tourism',
    label: 'L. Hospitality & Tourism',
    roles: [
      'Hotel Operations Manager',
      'Front Office & Guest Relations Executive',
      'Food & Beverage (F&B) Manager',
      'Culinary Chef / Kitchen Manager',
      'Event & Convention Manager',
      'Travel & Tourism Consultant',
      'Destination Marketing Manager',
      'Airline & Cruise Hospitality Coordinator',
      'Hospitality Revenue Analyst',
    ],
  },
  {
    id: 'architecture_planning',
    label: 'M. Architecture & Planning',
    roles: [
      'Architect',
      'Urban & Regional Planner',
      'Landscape Architect',
      'BIM Coordinator',
      'Interior Spatial Designer',
      'Sustainable Building Consultant',
      'Architectural Visualization Artist',
      'Construction Project Coordinator',
    ],
  },
  {
    id: 'aviation_aerospace',
    label: 'N. Aviation & Aerospace',
    roles: [
      'Aerospace Systems Engineer',
      'Aircraft Maintenance Engineer (AME)',
      'Aviation Operations Manager',
      'Air Traffic Control (ATC) Aspirant',
      'Airport & Ground Operations Officer',
      'Flight Dispatcher',
      'Avionics Technician',
      'Aviation Safety & Compliance Officer',
      'Commercial Pilot Aspirant',
    ],
  },
  {
    id: 'government_public_services',
    label: 'O. Government & Public Services',
    roles: [
      'Civil Services Aspirant (IAS / IPS / IFS / State PSC)',
      'Public Policy Analyst',
      'Urban Governance & Municipal Planner',
      'Public Administration Officer',
      'Regulatory Affairs Specialist',
      'Defense & Strategic Affairs Analyst',
      'Banking & PSU Officer (IBPS / RBI / SEBI)',
      'Diplomatic & Foreign Service Aspirant',
    ],
  },
  {
    id: 'social_sciences',
    label: 'P. Social Sciences',
    roles: [
      'Social Researcher',
      'Development Sector Consultant',
      'Market & Consumer Insights Analyst',
      'Demographer & Survey Analyst',
      'Community Development Manager',
      'Public Policy & Advocacy Associate',
      'CSR & Impact Evaluation Specialist',
      'Behavioral Science Researcher',
    ],
  },
];

export const ALL_PRESET_CAREER_ROLES: string[] = Array.from(
  new Set(CAREER_ROLE_GROUPS.flatMap((g) => g.roles))
);

const PRESET_ROLE_SET = new Set(ALL_PRESET_CAREER_ROLES.map((r) => r.toLowerCase()));

export function isPresetCareerRole(value?: string): boolean {
  if (!value?.trim()) return false;
  return PRESET_ROLE_SET.has(value.trim().toLowerCase());
}

const BRANCH_TARGET_ROLES: Record<string, string[]> = {
  ece: [
    'Embedded Systems Engineer',
    'VLSI Design Engineer',
    'PCB Design Engineer',
    'IoT Developer',
    'FPGA Engineer',
    'Firmware Developer',
    'RF & Communication Engineer',
    'Hardware Validation Engineer',
    'Signal Processing Engineer',
    'Electronics Engineer',
  ],
  eee: [
    'Electrical Engineer',
    'Power Systems Engineer',
    'Power Electronics Engineer',
    'Instrumentation & Control Engineer',
    'Embedded Systems Engineer',
    'Hardware Validation Engineer',
    'Robotics & Automation Engineer',
  ],
  mech: [
    'Mechanical Design Engineer',
    'CAD / CAE Engineer',
    'Thermal & HVAC Engineer',
    'Manufacturing Process Engineer',
    'Automobile Design Engineer',
    'Mechanical Engineer',
    'Robotics & Automation Engineer',
    'Supply Chain & Logistics Analyst',
  ],
  automobile: [
    'Automobile Design Engineer',
    'Mechanical Design Engineer',
    'CAD / CAE Engineer',
    'Manufacturing Process Engineer',
    'Embedded Systems Engineer',
    'Thermal & HVAC Engineer',
  ],
  civil: [
    'Civil Engineer',
    'Structural Engineer',
    'Geotechnical Engineer',
    'Construction Project Engineer',
    'BIM Coordinator',
    'Urban & Regional Planner',
  ],
  chem: [
    'Chemical Process Engineer',
    'Industrial Lab & Quality Control Analyst',
    'Materials Scientist',
    'Environmental Consultant',
    'Supply Chain & Logistics Analyst',
  ],
  biotech: [
    'Bioprocess & Industrial Biotech Engineer',
    'Biotechnology Research Associate',
    'Industrial Lab & Quality Control Analyst',
    'Computational Scientist',
    'Environmental Scientist',
  ],
  aero: [
    'Aerospace Systems Engineer',
    'Avionics Technician',
    'Mechanical Design Engineer',
    'CAD / CAE Engineer',
    'Embedded Systems Engineer',
    'Aviation Safety & Compliance Officer',
  ],
  inst: [
    'Instrumentation & Control Engineer',
    'Embedded Systems Engineer',
    'IoT Developer',
    'Hardware Validation Engineer',
    'Robotics & Automation Engineer',
    'Signal Processing Engineer',
  ],
  mechatronics: [
    'Robotics & Automation Engineer',
    'Mechatronics Engineer',
    'Embedded Systems Engineer',
    'Firmware Developer',
    'Mechanical Design Engineer',
    'IoT Developer',
  ],
  aiml: [
    'AI Engineer',
    'Machine Learning Engineer',
    'Data Scientist',
    'Data Engineer',
    'Backend Developer',
    'Software Engineer',
  ],
  datascience: [
    'Data Scientist',
    'Data Engineer',
    'Machine Learning Engineer',
    'Data Analyst',
    'Business Analyst',
    'AI Engineer',
  ],
  ise: [
    'Software Engineer',
    'Data Engineer',
    'Backend Developer',
    'Cloud Engineer',
    'Cybersecurity Analyst',
    'Full-Stack Developer',
    'Data Analyst',
  ],
  cse: [
    'Software Engineer',
    'Full-Stack Developer',
    'Backend Developer',
    'Frontend Developer',
    'AI Engineer',
    'Machine Learning Engineer',
    'Cloud Engineer',
    'DevOps Engineer',
    'Cybersecurity Analyst',
    'Data Engineer',
  ],
};

const CATEGORY_TO_GROUP_ID: Record<AcademicCategoryId, string> = {
  engineering: 'engineering_technology',
  commerce_finance: 'commerce_finance',
  business_management: 'business_management',
  arts_humanities: 'arts_humanities',
  computer_it: 'computer_applications',
  law_legal: 'law_legal',
  science_research: 'science_research',
  design_creative: 'design_creative',
  media_communication: 'media_communication',
  education: 'education_teaching',
  agriculture_environment: 'agriculture_environment',
  hospitality_tourism: 'hospitality_tourism',
  architecture_planning: 'architecture_planning',
  aviation_aerospace: 'aviation_aerospace',
  vocational_professional: 'engineering_technology',
  social_sciences: 'social_sciences',
  custom: 'business_management',
};

/**
 * Dynamically returns degree- and branch-matched target career roles for the given student profile.
 * Never returns CSE roles for ECE / Mechanical / Commerce / Arts / Law / Science profiles.
 */
export function getMatchedCareerRolesForProfile(params: {
  academicCategory?: AcademicCategoryId;
  degree?: string;
  discipline?: string;
  specialisation?: string;
  engineeringBranch?: EngineeringBranchId;
}): string[] {
  const combined = `${params.degree ?? ''} ${params.discipline ?? ''} ${params.specialisation ?? ''}`.toLowerCase();

  // Engineering branch-specific matching
  if (params.academicCategory === 'engineering' || /\b(b\.?e\b|b\.?tech|m\.?tech|engineering)\b/.test(combined)) {
    if (/automobile|automotive/.test(combined)) return BRANCH_TARGET_ROLES.automobile;
    if (/artificial intelligence|ai\s*(&|and)?\s*ml|machine learning/.test(combined)) return BRANCH_TARGET_ROLES.aiml;
    if (/data science/.test(combined)) return BRANCH_TARGET_ROLES.datascience;
    if (params.engineeringBranch === 'ece' || /\b(ece|electronics|vlsi|embedded|communication)\b/.test(combined)) {
      return BRANCH_TARGET_ROLES.ece;
    }
    if (params.engineeringBranch === 'eee' || /\b(eee|electrical|power systems)\b/.test(combined)) {
      return BRANCH_TARGET_ROLES.eee;
    }
    if (params.engineeringBranch === 'mech' || /mechanical|thermal|manufacturing/.test(combined)) {
      return BRANCH_TARGET_ROLES.mech;
    }
    if (params.engineeringBranch === 'civil' || /civil|structural|geotechnical/.test(combined)) {
      return BRANCH_TARGET_ROLES.civil;
    }
    if (params.engineeringBranch === 'chem' || /chemical/.test(combined)) {
      return BRANCH_TARGET_ROLES.chem;
    }
    if (params.engineeringBranch === 'biotech' || /biotech/.test(combined)) {
      return BRANCH_TARGET_ROLES.biotech;
    }
    if (params.engineeringBranch === 'aero' || /aerospace|aeronautical/.test(combined)) {
      return BRANCH_TARGET_ROLES.aero;
    }
    if (params.engineeringBranch === 'inst' || /instrumentation/.test(combined)) {
      return BRANCH_TARGET_ROLES.inst;
    }
    if (params.engineeringBranch === 'mechatronics' || /robotics|mechatronics/.test(combined)) {
      return BRANCH_TARGET_ROLES.mechatronics;
    }
    if (params.engineeringBranch === 'ise' || /\bise\b|information science/.test(combined)) {
      return BRANCH_TARGET_ROLES.ise;
    }
    if (params.engineeringBranch === 'cse' || /\bcse\b|computer science/.test(combined)) {
      return BRANCH_TARGET_ROLES.cse;
    }
    // Generic engineering (when branch not chosen yet)
    return [
      'Embedded Systems Engineer',
      'Mechanical Design Engineer',
      'Civil Engineer',
      'Electrical Engineer',
      'Software Engineer',
      'Robotics & Automation Engineer',
      'Data Engineer',
      'Chemical Process Engineer',
    ];
  }

  // Non-engineering discipline matching
  if (params.academicCategory === 'arts_humanities') {
    if (/journalism|public relations|media/.test(combined)) {
      return [
        'Content Writer',
        'Journalist',
        'Public Relations (PR) Specialist',
        'Editor & Publishing Associate',
        'Content Strategist',
        'Corporate Communications Manager',
        'Social Media Strategist',
      ];
    }
    if (/economics/.test(combined)) {
      return [
        'Economist',
        'Policy Research Analyst',
        'Financial Analyst',
        'Market & Consumer Insights Analyst',
        'Business Analyst',
        'Content Writer',
      ];
    }
  }

  if (params.academicCategory === 'commerce_finance') {
    return CAREER_ROLE_GROUPS.find((g) => g.id === 'commerce_finance')?.roles.slice(0, 12) ?? [];
  }

  if (params.academicCategory === 'business_management') {
    return CAREER_ROLE_GROUPS.find((g) => g.id === 'business_management')?.roles.slice(0, 12) ?? [];
  }

  if (params.academicCategory) {
    const groupId = CATEGORY_TO_GROUP_ID[params.academicCategory];
    const matchedGroup = CAREER_ROLE_GROUPS.find((g) => g.id === groupId);
    if (matchedGroup) return matchedGroup.roles;
  }

  // When degree/category is still unset, return balanced cross-discipline starter roles (not CSE-only)
  return [
    'Embedded Systems Engineer',
    'Mechanical Design Engineer',
    'Financial Analyst',
    'Business Analyst',
    'Content Writer',
    'Software Developer',
    'Corporate Lawyer',
    'Research Associate',
    'UI/UX Designer',
  ];
}
