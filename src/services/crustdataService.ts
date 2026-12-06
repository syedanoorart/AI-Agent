import { CareerRoleId, EmployerProfile, StudentProfile } from '../types';
import { EMPLOYER_PROFILES } from '../data/demoData';
import {
  resolveAcademicIdentity,
  type ResolvedAcademicIdentity,
} from '../utils/academicProfileResolver';

/**
 * Dedicated Crustdata Integration Module (Employer & Hiring Intelligence)
 *
 * Kept strictly separate from Olostep job-board extraction.
 * Returns degree- and discipline-matched hiring companies, early-career roles,
 * required skills, and interview focus across all non-medical academic fields.
 */

export interface CrustdataEmployerSnapshot {
  sourceStatus: 'Demonstration Employer Dataset' | 'Live Crustdata Sync';
  integrationNote: string;
  employers: EmployerProfile[];
  lastSnapshotLabel: string;
  matchedDisciplineLabel: string;
}

export function getCrustdataIntegrationMeta() {
  const proxyPath =
    (import.meta.env.VITE_CRUSTDATA_PROXY_PATH as string | undefined) ||
    '/api/agent/employers/research';
  return {
    provider: 'Crustdata',
    domain: 'Employer Growth, Headcount & Hiring Signals',
    connected: true,
    mode: 'Degree-Matched Directory + Live Crustdata Sync',
    proxyPath,
    plannedOperations: [
      'Fetch domain team headcount & quarterly growth velocity',
      'Track active early-career hiring status by department',
      'Map company role requirements to verified candidate skills',
    ],
  };
}

function buildDomainEmployers(identity: ResolvedAcademicIdentity): EmployerProfile[] {
  const combined =
    `${identity.degree} ${identity.discipline} ${identity.specialisation} ${identity.targetCareerRole}`.toLowerCase();
  const branch = identity.engineeringBranch;
  const cat = identity.academicCategory;

  // 1. Electronics & Communication Engineering (ECE)
  if (
    branch === 'ece' ||
    (identity.isEngineering && /\b(ece|electronics|vlsi|embedded|communication)\b/.test(combined))
  ) {
    return [
      {
        id: 'emp-ece-qualcomm',
        name: 'Qualcomm Silicon Systems',
        monogram: 'QS',
        accentHex: '#0F766E',
        industry: 'Semiconductors · Wireless SoC & Embedded Firmware',
        location: 'Bengaluru / Hyderabad (Hybrid)',
        headquarters: 'San Diego, CA / Bengaluru',
        foundedYear: 1985,
        stage: 'Public · Tier-1 Semiconductor',
        engineeringHeadcount: '14,000+ Hardware & Firmware Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Strong early-career hiring across Embedded C firmware, SoC verification, and RF modem validation.',
        companySummary:
          'Designs mobile, automotive, and IoT system-on-chip platforms combining RTL design, low-power firmware, and 5G RF front-ends.',
        relevantRoles: [
          { title: 'Embedded Systems Engineer', roleId: 'backend-ai', openings: 6, level: 'New Grad / L1' },
          { title: 'VLSI Design & Verification Engineer', roleId: 'backend-ai', openings: 4, level: 'L1–L2' },
          { title: 'RF & Wireless Validation Engineer', roleId: 'backend-ai', openings: 2, level: 'New Grad' },
        ],
        requiredSkills: [
          'Embedded C / Bare-Metal Firmware',
          'Digital Electronics & Verilog RTL',
          'Circuit Analysis & Analog Electronics',
          'SPI / I2C / UART Bus Debugging',
          'RTOS & Interrupt Handling',
        ],
        interviewFocus:
          'Bit manipulation in Embedded C, volatile/ISR debugging, static timing analysis (setup/hold), and oscilloscope/logic-analyzer fault diagnosis.',
      },
      {
        id: 'emp-ece-ti',
        name: 'Texas Instruments Analog & Embedded',
        monogram: 'TI',
        accentHex: '#B45309',
        industry: 'Analog ICs · Power Management & Microcontrollers',
        location: 'Bengaluru (Onsite / Hybrid)',
        headquarters: 'Dallas, TX',
        foundedYear: 1930,
        stage: 'Public · Global Semiconductor',
        engineeringHeadcount: '6,500+ Analog & Systems Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Active campus and fresh-graduate cohorts for Analog Design, Embedded Applications, and PCB Validation.',
        companySummary:
          'Builds precision analog signal-chain ICs, power management regulators, and industrial microcontroller families.',
        relevantRoles: [
          { title: 'Analog / Mixed-Signal Design Engineer', roleId: 'backend-ai', openings: 3, level: 'New Grad' },
          { title: 'Hardware Systems & PCB Engineer', roleId: 'backend-ai', openings: 4, level: 'L1' },
          { title: 'Firmware Engineer', roleId: 'backend-ai', openings: 3, level: 'L1' },
        ],
        requiredSkills: [
          'Circuit Analysis & Analog Electronics',
          'PCB Design & Signal Integrity',
          'SPICE Simulation & Op-Amp Stability',
          'Embedded C / Microcontrollers',
          'Signals & Systems',
        ],
        interviewFocus:
          'RC/RLC transient response, op-amp feedback stability, MOSFET biasing, ADC quantization noise, and buck-converter ripple calculations.',
      },
      {
        id: 'emp-ece-bosch',
        name: 'Bosch Automotive Electronics',
        monogram: 'BA',
        accentHex: '#1D4ED8',
        industry: 'Automotive ECU · IoT Sensors & Mechatronics',
        location: 'Bengaluru / Coimbatore / Pune',
        headquarters: 'Stuttgart / Bengaluru',
        foundedYear: 1886,
        stage: 'Enterprise · Global Engineering',
        engineeringHeadcount: '9,200+ Embedded & Hardware Engineers',
        hiringStatus: 'Selective Hiring',
        hiringVelocityNote:
          'Expanding EV inverter control, CAN-bus ECU firmware, and sensor-fusion validation teams.',
        companySummary:
          'Develops automotive electronic control units, MEMS sensors, and industrial IoT edge telemetry nodes.',
        relevantRoles: [
          { title: 'Embedded Firmware Engineer (AUTOSAR/CAN)', roleId: 'backend-ai', openings: 5, level: 'New Grad' },
          { title: 'IoT Hardware Engineer', roleId: 'backend-ai', openings: 3, level: 'L1' },
          { title: 'DSP & Sensor Signal Engineer', roleId: 'data-eng', openings: 2, level: 'L1–L2' },
        ],
        requiredSkills: [
          'Embedded C / RTOS',
          'CAN / SPI / I2C Communication',
          'PCB Design & EMI Mitigation',
          'Digital Signal Processing',
          'Hardware-in-the-Loop Testing',
        ],
        interviewFocus:
          'Real-time scheduling, watchdog timers, DMA vs polling trade-offs, hardware schematic review, and EMI/EMC grounding practices.',
      },
    ];
  }

  // 2. Electrical & Electronics Engineering (EEE)
  if (branch === 'eee' || (identity.isEngineering && /\b(eee|electrical|power systems)\b/.test(combined))) {
    return [
      {
        id: 'emp-eee-siemens',
        name: 'Siemens Energy & Grid Automation',
        monogram: 'SE',
        accentHex: '#0F766E',
        industry: 'Power Systems · Smart Grid & Protection',
        location: 'Gurugram / Bengaluru / Mumbai',
        headquarters: 'Munich / India Ops',
        foundedYear: 1847,
        stage: 'Public · Global Energy Leader',
        engineeringHeadcount: '5,400+ Electrical & Grid Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Growing renewable grid integration, protection relay engineering, and HVDC substation teams.',
        companySummary:
          'Delivers high-voltage transmission equipment, digital substation protection, and grid stability automation.',
        relevantRoles: [
          { title: 'Power Systems Engineer', roleId: 'backend-ai', openings: 5, level: 'New Grad' },
          { title: 'Electrical Design Engineer', roleId: 'backend-ai', openings: 4, level: 'L1' },
          { title: 'Substation & Protection Engineer', roleId: 'backend-ai', openings: 3, level: 'L1' },
        ],
        requiredSkills: [
          'Power Systems & Load Flow Analysis',
          'Switchgear & Protection Relays',
          'Power Electronics & Inverters',
          'Electrical Machines & Drives',
          'ETAP / MATLAB Simulink',
        ],
        interviewFocus:
          'Three-phase fault analysis, transformer vector groups, power-factor correction, relay coordination, and inverter PWM harmonics.',
      },
      {
        id: 'emp-eee-abb',
        name: 'ABB Electrification & Industrial Drives',
        monogram: 'AB',
        accentHex: '#B45309',
        industry: 'Industrial Automation · Motor Drives & PLC/SCADA',
        location: 'Bengaluru / Vadodara / Nashik',
        headquarters: 'Zurich',
        foundedYear: 1988,
        stage: 'Public · Industrial Tech',
        engineeringHeadcount: '4,800+ Electrical & Controls Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Recruiting fresh electrical engineers for variable-frequency drives, EV fast chargers, and SCADA controls.',
        companySummary:
          'Builds industrial electrification switchgear, variable-speed drives, and factory PLC/SCADA control systems.',
        relevantRoles: [
          { title: 'Control Systems & PLC Engineer', roleId: 'backend-ai', openings: 4, level: 'New Grad' },
          { title: 'Power Electronics Engineer', roleId: 'backend-ai', openings: 3, level: 'L1' },
          { title: 'EV Powertrain Electrical Engineer', roleId: 'backend-ai', openings: 2, level: 'L1–L2' },
        ],
        requiredSkills: [
          'Control Systems & PID Tuning',
          'PLC / SCADA Automation',
          'Power Electronics (DC-DC / Inverters)',
          'Circuit Analysis & Analog Electronics',
          'Electrical Safety Standards (IEC)',
        ],
        interviewFocus:
          'Motor starting/braking control, buck/boost converter sizing, PID stability margins, and PLC ladder logic interlocks.',
      },
    ];
  }

  // 3. Mechanical / Automobile / Aerospace Engineering
  if (
    branch === 'mech' ||
    branch === 'aero' ||
    (identity.isEngineering && /\b(mechanical|automobile|automotive|aerospace|thermal|manufacturing)\b/.test(combined))
  ) {
    return [
      {
        id: 'emp-mech-tata',
        name: 'Tata Technologies Product Engineering',
        monogram: 'TT',
        accentHex: '#0F766E',
        industry: 'Automotive & Industrial CAD/CAE · EV Structures',
        location: 'Pune / Bengaluru / Jamshedpur',
        headquarters: 'Pune, India',
        foundedYear: 1989,
        stage: 'Public · Global Engineering Services',
        engineeringHeadcount: '8,500+ Mechanical & CAE Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'High demand for SolidWorks/CATIA mechanical designers, FEA structural analysts, and EV thermal engineers.',
        companySummary:
          'Partners with global automotive, aerospace, and industrial OEMs on full-vehicle mechanical design, FEA validation, and manufacturing tooling.',
        relevantRoles: [
          { title: 'Mechanical Design Engineer', roleId: 'backend-ai', openings: 7, level: 'New Grad / L1' },
          { title: 'CAD / CAE Simulation Engineer', roleId: 'backend-ai', openings: 5, level: 'L1' },
          { title: 'Automotive / EV Thermal Engineer', roleId: 'backend-ai', openings: 3, level: 'L1–L2' },
        ],
        requiredSkills: [
          'CAD Modeling & GD&T (SolidWorks / CATIA)',
          'Mechanics of Materials & Stress Analysis',
          'Finite Element Analysis (ANSYS / Abaqus)',
          'Thermodynamics & Heat Transfer',
          'Design for Manufacturing (DFM/DFA)',
        ],
        interviewFocus:
          'Bending/torsion stress calculations, GD&T tolerance stack-ups, FEA mesh convergence & boundary conditions, and material selection trade-offs.',
      },
      {
        id: 'emp-mech-lt',
        name: 'L&T Heavy Engineering & Precision Systems',
        monogram: 'LT',
        accentHex: '#1D4ED8',
        industry: 'Heavy Machinery · Aerospace & Process Equipment',
        location: 'Mumbai / Surat / Coimbatore',
        headquarters: 'Mumbai, India',
        foundedYear: 1938,
        stage: 'Public · Engineering Conglomerate',
        engineeringHeadcount: '6,200+ Mechanical & Manufacturing Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Hiring graduate engineer trainees for pressure-vessel mechanical design, CNC manufacturing, and propulsion subsystems.',
        companySummary:
          'Engineers high-precision pressure vessels, turbines, aerospace assemblies, and automated manufacturing lines.',
        relevantRoles: [
          { title: 'Manufacturing & Production Engineer', roleId: 'backend-ai', openings: 6, level: 'GET / L1' },
          { title: 'Thermal & Fluid Systems Engineer', roleId: 'backend-ai', openings: 3, level: 'L1' },
          { title: 'Quality & Reliability Engineer', roleId: 'data-eng', openings: 3, level: 'New Grad' },
        ],
        requiredSkills: [
          'Thermodynamics & Fluid Mechanics',
          'Manufacturing Processes & Lean Six Sigma',
          'Engineering Drawing & Tolerancing',
          'ASME / ISO Mechanical Standards',
          'Root-Cause Failure Analysis',
        ],
        interviewFocus:
          'Heat exchanger sizing, fatigue life & safety factors, machining process selection, and process capability (Cp/Cpk).',
      },
    ];
  }

  // 4. Civil Engineering & Architecture
  if (
    branch === 'civil' ||
    cat === 'architecture_planning' ||
    /\b(civil|structural|geotechnical|architecture|urban planning|bim)\b/.test(combined)
  ) {
    return [
      {
        id: 'emp-civil-aecom',
        name: 'AECOM Infrastructure & Structural',
        monogram: 'AE',
        accentHex: '#0F766E',
        industry: 'Structural Engineering · Transport & Sustainable Buildings',
        location: 'Bengaluru / Gurugram / Mumbai',
        headquarters: 'Dallas, TX',
        foundedYear: 1990,
        stage: 'Public · Global Infrastructure',
        engineeringHeadcount: '5,000+ Civil, Structural & BIM Specialists',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Expanding metro rail, bridge structural analysis, and Revit BIM coordination teams.',
        companySummary:
          'Designs resilient bridges, transit corridors, water systems, and LEED-certified commercial structures worldwide.',
        relevantRoles: [
          { title: 'Structural Engineer', roleId: 'backend-ai', openings: 5, level: 'Graduate Engineer' },
          { title: 'BIM Coordinator (Revit / Civil 3D)', roleId: 'fullstack', openings: 4, level: 'L1' },
          { title: 'Transportation & Urban Planner', roleId: 'data-eng', openings: 2, level: 'L1' },
        ],
        requiredSkills: [
          'Structural Analysis & RCC / Steel Design',
          'AutoCAD & Revit BIM Modeling',
          'Geotechnical & Foundation Engineering',
          'IS / Eurocode / ACI Building Codes',
          'Quantity Surveying & Estimation',
        ],
        interviewFocus:
          'Shear force & bending moment diagrams, RCC beam reinforcement detailing, soil bearing capacity checks, and BIM clash resolution.',
      },
      {
        id: 'emp-civil-lt',
        name: 'L&T Construction & Smart Infrastructure',
        monogram: 'LC',
        accentHex: '#B45309',
        industry: 'EPC Construction · Highways, Water & Buildings',
        location: 'Chennai / Hyderabad / Mumbai',
        headquarters: 'Chennai, India',
        foundedYear: 1944,
        stage: 'Public · EPC Leader',
        engineeringHeadcount: '11,000+ Site & Structural Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Regular graduate intake for site execution, concrete technology QA/QC, and construction project planning.',
        companySummary:
          'Executes large-scale airports, metros, expressways, and industrial structures with digital project controls.',
        relevantRoles: [
          { title: 'Site Civil Engineer', roleId: 'backend-ai', openings: 8, level: 'GET' },
          { title: 'Construction Project Planner', roleId: 'data-eng', openings: 3, level: 'L1' },
          { title: 'Geotechnical Engineer', roleId: 'backend-ai', openings: 2, level: 'L1' },
        ],
        requiredSkills: [
          'Concrete Mix Design & QA/QC Testing',
          'Construction Scheduling (Primavera / MS Project)',
          'Surveying & Total Station Interpretation',
          'Structural Load Path & Safety Compliance',
          'BOQ & Cost Control',
        ],
        interviewFocus:
          'Concrete cube strength acceptance, bar-bending schedules, critical-path scheduling, and site safety/shoring checks.',
      },
    ];
  }

  // 5. Robotics / Mechatronics / Instrumentation / Chemical / Biotech Engineering
  if (
    branch === 'mechatronics' ||
    branch === 'inst' ||
    branch === 'chem' ||
    branch === 'biotech'
  ) {
    const isProcess = branch === 'chem' || branch === 'biotech';
    return [
      {
        id: isProcess ? 'emp-proc-linde' : 'emp-rob-honeywell',
        name: isProcess ? 'Linde Process Engineering' : 'Honeywell Robotics & Process Automation',
        monogram: isProcess ? 'LP' : 'HR',
        accentHex: '#0F766E',
        industry: isProcess
          ? 'Chemical Process Plants · Industrial Gases & Sustainability'
          : 'Industrial Robotics · Warehouse Automation & Controls',
        location: isProcess ? 'Vadodara / Bengaluru / Mumbai' : 'Bengaluru / Pune / Hyderabad',
        headquarters: isProcess ? 'Dublin / Munich' : 'Charlotte, NC',
        foundedYear: isProcess ? 1879 : 1906,
        stage: 'Public · Global Technology Leader',
        engineeringHeadcount: isProcess ? '3,400+ Process Engineers' : '5,200+ Robotics & Control Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote: isProcess
          ? 'Active hiring for process simulation, distillation/heat-integration, and industrial bioprocess scale-up.'
          : 'Expanding autonomous mobile robotics, ROS2 perception, and PLC/DCS instrumentation cohorts.',
        companySummary: isProcess
          ? 'Engineers clean hydrogen, industrial gas, and sustainable chemical/bioprocess production facilities.'
          : 'Builds autonomous warehouse robotics, industrial sensors, and distributed control systems (DCS).',
        relevantRoles: isProcess
          ? [
              { title: 'Chemical Process Engineer', roleId: 'backend-ai', openings: 4, level: 'New Grad' },
              { title: 'Process Simulation & Safety Engineer', roleId: 'backend-ai', openings: 3, level: 'L1' },
              { title: 'Industrial Bioprocess / QA Engineer', roleId: 'data-eng', openings: 2, level: 'L1' },
            ]
          : [
              { title: 'Robotics & Automation Engineer', roleId: 'backend-ai', openings: 5, level: 'New Grad' },
              { title: 'Instrumentation & Control Engineer', roleId: 'backend-ai', openings: 4, level: 'L1' },
              { title: 'Mechatronics Systems Engineer', roleId: 'backend-ai', openings: 3, level: 'L1' },
            ],
        requiredSkills: isProcess
          ? [
              'Mass & Energy Balances',
              'Process Simulation (Aspen Plus / HYSYS)',
              'Heat & Mass Transfer Operations',
              'P&ID Reading & HAZOP Safety',
              'Bioreactor / Quality Control Analytics',
            ]
          : [
              'Control Systems & PID / State-Space',
              'ROS2 / Kinematics & Motion Planning',
              'PLC / DCS & Industrial Sensors',
              'Embedded C++ / Python Control',
              'Sensor Calibration & Signal Conditioning',
            ],
        interviewFocus: isProcess
          ? 'Material/energy balance closure, pump NPSH & cavitation, heat-exchanger sizing, and HAZOP deviation scenarios.'
          : 'PID tuning trade-offs, forward/inverse kinematics, 4–20mA sensor loop calibration, and closed-loop fault handling.',
      },
    ];
  }

  // 6. Commerce & Finance (B.Com / M.Com / Accounting / Finance / Banking)
  if (cat === 'commerce_finance') {
    return [
      {
        id: 'emp-fin-deloitte',
        name: 'Deloitte Financial Advisory & Valuation',
        monogram: 'DF',
        accentHex: '#0F766E',
        industry: 'Corporate Finance · Valuation, M&A & Assurance',
        location: 'Mumbai / Bengaluru / Hyderabad / Gurugram',
        headquarters: 'London / India Offices',
        foundedYear: 1845,
        stage: 'Global Big-4 Firm',
        engineeringHeadcount: '18,000+ Finance, Audit & Tax Analysts',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Active early-career hiring for B.Com / M.Com graduates across Financial Analysis, Statutory Audit, and Indirect Tax.',
        companySummary:
          'Advises enterprises on financial due diligence, DCF valuation modeling, statutory assurance, and corporate tax structuring.',
        relevantRoles: [
          { title: 'Financial Analyst', roleId: 'data-eng', openings: 8, level: 'Analyst / New Grad' },
          { title: 'Audit & Assurance Associate', roleId: 'data-eng', openings: 10, level: 'Entry Level' },
          { title: 'Tax & GST Consultant', roleId: 'data-eng', openings: 6, level: 'Analyst' },
        ],
        requiredSkills: [
          'Financial Statement & Ratio Analysis',
          '3-Statement & DCF Modeling (Excel)',
          'Accounting Standards (Ind AS / IFRS)',
          'Auditing & Internal Controls',
          'Taxation & Regulatory Compliance',
        ],
        interviewFocus:
          'Walking through how depreciation or inventory changes link across Income Statement, Balance Sheet, and Cash Flow, plus ratio interpretation and Excel modeling.',
      },
      {
        id: 'emp-fin-jpm',
        name: 'JPMorgan Corporate & Investment Banking Ops',
        monogram: 'JP',
        accentHex: '#1D4ED8',
        industry: 'Banking · FP&A, Credit Risk & Capital Markets',
        location: 'Mumbai / Bengaluru / Hyderabad',
        headquarters: 'New York, NY',
        foundedYear: 1799,
        stage: 'Public · Global Investment Bank',
        engineeringHeadcount: '12,000+ Finance & Risk Analysts',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Recruiting Commerce and Finance graduates for FP&A, Credit Risk Analysis, and Treasury Operations.',
        companySummary:
          'Runs global corporate finance analytics, credit underwriting, treasury reconciliation, and institutional reporting.',
        relevantRoles: [
          { title: 'FP&A Analyst', roleId: 'data-eng', openings: 5, level: 'Analyst I' },
          { title: 'Credit Risk & Banking Analyst', roleId: 'data-eng', openings: 4, level: 'New Grad' },
          { title: 'Equity & Investment Research Associate', roleId: 'data-eng', openings: 3, level: 'Analyst' },
        ],
        requiredSkills: [
          'Financial Modeling & Variance Analysis',
          'Working Capital & Cash Flow Management',
          'Credit & Risk Ratios (DSCR / Leverage)',
          'Advanced Excel (Pivot, XLOOKUP, Power Query)',
          'Power BI / Financial Reporting',
        ],
        interviewFocus:
          'Budget-vs-actual variance decomposition, WACC and valuation multiples, credit risk case assessment, and spreadsheet accuracy.',
      },
    ];
  }

  // 7. Business & Management (BBA / MBA / HR / Marketing / Operations)
  if (cat === 'business_management') {
    return [
      {
        id: 'emp-mgmt-bain',
        name: 'Bain Capability Network (Strategy & Analytics)',
        monogram: 'BC',
        accentHex: '#B45309',
        industry: 'Management Consulting · Strategy & Commercial Analytics',
        location: 'Gurugram / Bengaluru / Mumbai',
        headquarters: 'Boston, MA',
        foundedYear: 1973,
        stage: 'Global Management Consulting',
        engineeringHeadcount: '4,500+ Strategy & Business Analysts',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Recruiting BBA/MBA graduates for Business Analyst, Market Sizing, and Operations Transformation tracks.',
        companySummary:
          'Supports global strategy case teams with market sizing, pricing analytics, GTM planning, and operational benchmarking.',
        relevantRoles: [
          { title: 'Business Analyst', roleId: 'data-eng', openings: 6, level: 'Associate' },
          { title: 'Strategy & Management Trainee', roleId: 'data-eng', openings: 4, level: 'New Grad' },
          { title: 'Marketing & Pricing Analyst', roleId: 'data-eng', openings: 3, level: 'Analyst' },
        ],
        requiredSkills: [
          'Structured Problem Solving & Case Frameworks',
          'Business Analytics & KPI Dashboards',
          'Go-To-Market & Funnel Strategy',
          'Excel / SQL / Power BI Modeling',
          'Executive Stakeholder Storytelling',
        ],
        interviewFocus:
          'Profitability and market-entry business cases, CAC/LTV unit economics, root-cause metric breakdown, and clear executive synthesis.',
      },
      {
        id: 'emp-mgmt-hul',
        name: 'Hindustan Unilever Commercial & Operations',
        monogram: 'HU',
        accentHex: '#0F766E',
        industry: 'FMCG · Brand Management, Supply Chain & HR',
        location: 'Mumbai / Bengaluru / Delhi NCR',
        headquarters: 'Mumbai, India',
        foundedYear: 1933,
        stage: 'Public · Enterprise Leader',
        engineeringHeadcount: '7,000+ Commercial, Ops & People Specialists',
        hiringStatus: 'Upcoming Cohort',
        hiringVelocityNote:
          'Annual leadership trainee cohorts across Brand Marketing, Supply Chain Operations, and HR Business Partnering.',
        companySummary:
          'Manages nationwide consumer brands, demand-forecasting supply chains, and commercial retail distribution.',
        relevantRoles: [
          { title: 'Marketing Strategist / Brand Executive', roleId: 'fullstack', openings: 4, level: 'Management Trainee' },
          { title: 'Operations & Supply Chain Analyst', roleId: 'data-eng', openings: 5, level: 'L1' },
          { title: 'Human Resources (HR) Associate', roleId: 'fullstack', openings: 3, level: 'Entry Level' },
        ],
        requiredSkills: [
          'Brand Positioning & Campaign ROI',
          'Supply Chain Inventory & Demand Planning',
          'Talent Analytics & HR Operations',
          'P&L Ownership & Margin Analysis',
          'Cross-Functional Project Management',
        ],
        interviewFocus:
          'Consumer segmentation, campaign ROI diagnostics, inventory turnover optimization, and people-policy case judgment.',
      },
    ];
  }

  // 8. Arts, Humanities & Media (BA / MA / English / Economics / Psychology / Journalism)
  if (cat === 'arts_humanities' || cat === 'media_communication' || cat === 'social_sciences') {
    return [
      {
        id: 'emp-arts-ogilvy',
        name: 'Ogilvy Content & Brand Communications',
        monogram: 'OG',
        accentHex: '#B45309',
        industry: 'Editorial Strategy · Content Marketing & Public Relations',
        location: 'Mumbai / Bengaluru / Gurugram (Hybrid)',
        headquarters: 'New York / Mumbai',
        foundedYear: 1948,
        stage: 'Global Creative & Communications Network',
        engineeringHeadcount: '3,200+ Writers, Strategists & PR Specialists',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Hiring BA/MA graduates for long-form Content Writing, Editorial Strategy, and Corporate PR roles.',
        companySummary:
          'Crafts research-backed brand narratives, editorial publications, digital campaigns, and crisis-communications playbooks.',
        relevantRoles: [
          { title: 'Content Writer & Editorial Associate', roleId: 'fullstack', openings: 5, level: 'Junior / L1' },
          { title: 'Public Relations (PR) Specialist', roleId: 'fullstack', openings: 3, level: 'Associate' },
          { title: 'Content & Brand Strategist', roleId: 'fullstack', openings: 3, level: 'L1' },
        ],
        requiredSkills: [
          'Content Writing & Editorial Strategy',
          'Audience Research & Brand Voice',
          'SEO Content Structuring & Analytics',
          'Press Releases & Media Relations',
          'Fact-Checking & Source Synthesis',
        ],
        interviewFocus:
          'Live editorial rewriting test, audience-tone adaptation, campaign messaging brief, and portfolio critique.',
      },
      {
        id: 'emp-arts-policy',
        name: 'Centre for Policy & Economic Research',
        monogram: 'CP',
        accentHex: '#0F766E',
        industry: 'Public Policy · Economic Research & UX Insights',
        location: 'New Delhi / Bengaluru (Hybrid)',
        headquarters: 'New Delhi, India',
        foundedYear: 2012,
        stage: 'Research Institute & Advisory',
        engineeringHeadcount: '420+ Policy, Economics & Qualitative Researchers',
        hiringStatus: 'Selective Hiring',
        hiringVelocityNote:
          'Seeking Economics, Political Science, Psychology, and Sociology graduates for policy memos and field research.',
        companySummary:
          'Publishes evidence-based economic briefs, public-policy impact evaluations, and qualitative behavioral studies.',
        relevantRoles: [
          { title: 'Policy Research Analyst', roleId: 'data-eng', openings: 4, level: 'Research Associate' },
          { title: 'Economic & Survey Research Analyst', roleId: 'data-eng', openings: 3, level: 'Analyst' },
          { title: 'Qualitative / UX Researcher', roleId: 'data-eng', openings: 2, level: 'Junior Researcher' },
        ],
        requiredSkills: [
          'Qualitative Research & Synthesis',
          'Policy Memo & Analytical Writing',
          'Survey Design & Statistical Literacy',
          'Critical Reasoning & Evidence Citations',
          'Data Storytelling & Brief Presentations',
        ],
        interviewFocus:
          'Evaluating research bias, structuring a 1-page policy brief, interpreting socioeconomic tables, and defending methodology.',
      },
    ];
  }

  // 9. Law & Legal Studies (LLB / LLM)
  if (cat === 'law_legal') {
    return [
      {
        id: 'emp-law-khaitan',
        name: 'Khaitan & Co Corporate Legal Practice',
        monogram: 'KC',
        accentHex: '#0F766E',
        industry: 'Corporate Law · M&A, Contracts & Regulatory Compliance',
        location: 'Mumbai / New Delhi / Bengaluru',
        headquarters: 'Mumbai, India',
        foundedYear: 1911,
        stage: 'Tier-1 Full-Service Law Firm',
        engineeringHeadcount: '1,100+ Advocates & Legal Analysts',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Hiring LLB/LLM graduates for Corporate Commercial, Contract Drafting, and Regulatory Compliance teams.',
        companySummary:
          'Advises enterprises and startups on commercial contracts, corporate governance, IP protection, and dispute resolution.',
        relevantRoles: [
          { title: 'Junior Legal Associate', roleId: 'backend-ai', openings: 5, level: 'Associate (A0–A1)' },
          { title: 'Contract & Compliance Analyst', roleId: 'backend-ai', openings: 4, level: 'Analyst' },
          { title: 'Legal Research Fellow', roleId: 'backend-ai', openings: 2, level: 'Fellow' },
        ],
        requiredSkills: [
          'Legal Research & Statutory Interpretation',
          'Contract Drafting & Risk Redlining',
          'IRAC Case Analysis',
          'Corporate Governance & Compliance',
          'Client Advisory Memos',
        ],
        interviewFocus:
          'Redlining indemnity and limitation-of-liability clauses, IRAC statutory application, and case-law distinction.',
      },
    ];
  }

  // 10. Design & Creative Arts (B.Des / UI-UX / Graphic / Fashion / Animation)
  if (cat === 'design_creative') {
    return [
      {
        id: 'emp-des-razorpay',
        name: 'Razorpay Product Design Studio',
        monogram: 'RP',
        accentHex: '#1D4ED8',
        industry: 'Product Design · Design Systems & User Research',
        location: 'Bengaluru (Hybrid)',
        headquarters: 'Bengaluru, India',
        foundedYear: 2014,
        stage: 'Late-Stage Growth · FinTech',
        engineeringHeadcount: '160+ Product, Brand & Motion Designers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Hiring junior UI/UX designers, brand visual designers, and design-system specialists with strong case portfolios.',
        companySummary:
          'Builds accessible web and mobile product experiences, modular Figma design systems, and brand campaigns.',
        relevantRoles: [
          { title: 'UI/UX Product Designer', roleId: 'fullstack', openings: 4, level: 'L1 / Junior' },
          { title: 'Visual & Brand Graphic Designer', roleId: 'fullstack', openings: 3, level: 'Associate' },
          { title: 'Interaction & Motion Designer', roleId: 'fullstack', openings: 2, level: 'L1' },
        ],
        requiredSkills: [
          'UI/UX Wireframing & Figma Prototyping',
          'Design Systems & WCAG Accessibility',
          'User Research & Heuristic Critique',
          'Visual Hierarchy & Typography',
          'Portfolio Case-Study Storytelling',
        ],
        interviewFocus:
          'App critique exercise, whiteboard user-flow problem solving, accessibility contrast checks, and portfolio walkthrough.',
      },
    ];
  }

  // 11. Science & Research (B.Sc / M.Sc — Physics, Chemistry, Math, Stats, Environmental)
  if (cat === 'science_research') {
    return [
      {
        id: 'emp-sci-quant',
        name: 'Quantium Scientific & Statistical Analytics',
        monogram: 'QS',
        accentHex: '#0F766E',
        industry: 'Applied Statistics · Quantitative Modeling & Lab QA',
        location: 'Hyderabad / Bengaluru (Hybrid)',
        headquarters: 'Sydney / Hyderabad',
        foundedYear: 2002,
        stage: 'Global Analytics & Research',
        engineeringHeadcount: '950+ Statisticians & Research Scientists',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Hiring B.Sc / M.Sc graduates in Statistics, Mathematics, Physics, and Chemistry for quantitative and lab QA tracks.',
        companySummary:
          'Combines experimental design, statistical modeling, and reproducible scientific computing to solve industry problems.',
        relevantRoles: [
          { title: 'Statistical / Quantitative Analyst', roleId: 'data-eng', openings: 5, level: 'Graduate Analyst' },
          { title: 'Research Associate', roleId: 'data-eng', openings: 3, level: 'Associate' },
          { title: 'Laboratory Quality & Data Analyst', roleId: 'data-eng', openings: 2, level: 'L1' },
        ],
        requiredSkills: [
          'Experimental Design & Hypothesis Testing',
          'Statistical Analysis (Python / R / SPSS)',
          'Scientific Computing & Modeling',
          'Error Propagation & Data Validation',
          'Technical & Scientific Reporting',
        ],
        interviewFocus:
          'Hypothesis test selection (t-test/ANOVA/chi-square), p-value vs effect size, experimental controls, and reproducibility.',
      },
    ];
  }

  // 12. Education / Agriculture / Hospitality / Aviation / Vocational / Custom non-CS
  if (
    cat === 'education' ||
    cat === 'agriculture_environment' ||
    cat === 'hospitality_tourism' ||
    cat === 'aviation_aerospace' ||
    cat === 'vocational_professional' ||
    cat === 'custom'
  ) {
    const primaryRole = identity.targetCareerRole || identity.matchedRoles[0] || `${identity.displayDiscipline} Specialist`;
    const secondRole = identity.matchedRoles[1] || `${identity.academicCategoryLabel} Operations Associate`;
    return [
      {
        id: `emp-gen-${cat ?? 'custom'}`,
        name: `${identity.academicCategoryLabel} Partner Network`,
        monogram: (identity.academicCategoryLabel || 'SP').slice(0, 2).toUpperCase(),
        accentHex: '#0F766E',
        industry: `${identity.academicCategoryLabel} · Applied Operations & Advisory`,
        location: 'Bengaluru / Mumbai / Delhi NCR (Hybrid)',
        headquarters: 'India / Global Operations',
        foundedYear: 2016,
        stage: 'Industry Partner Benchmark',
        engineeringHeadcount: `500+ ${identity.academicCategoryLabel} Practitioners`,
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote: `Hiring early-career candidates trained in ${identity.displayDiscipline} with verified practical deliverables.`,
        companySummary: `Representative hiring benchmark for ${identity.displayDiscipline} teams—click "Query Crustdata" above for live company discovery tailored to ${primaryRole}.`,
        relevantRoles: [
          { title: primaryRole, roleId: 'fullstack', openings: 4, level: 'Entry / L1' },
          { title: secondRole, roleId: 'data-eng', openings: 3, level: 'Associate' },
        ],
        requiredSkills: [
          `${identity.displayDiscipline} Core Fundamentals`,
          'Applied Case & Problem Solving',
          'Quality Standards & Documentation',
          'Data & Analytical Literacy',
          'Stakeholder Presentation',
        ],
        interviewFocus: `Practical scenario walkthroughs, portfolio/deliverable verification, and domain problem-solving aligned to ${primaryRole}.`,
      },
    ];
  }

  // 13. CSE / ISE / AI & ML / Data Science / Computer Applications (BCA / MCA)
  const isAiOrData =
    /artificial intelligence|ai\s*(&|and)?\s*ml|machine learning|data science/.test(combined);
  if (isAiOrData) {
    return [
      {
        id: 'emp-ai-fractal',
        name: 'Fractal Applied AI & Decision Science',
        monogram: 'FA',
        accentHex: '#0F766E',
        industry: 'Applied Machine Learning · Enterprise AI & Data Platforms',
        location: 'Bengaluru / Mumbai / Gurugram (Hybrid)',
        headquarters: 'Mumbai / New York',
        foundedYear: 2000,
        stage: 'Enterprise AI Leader',
        engineeringHeadcount: '4,200+ ML & Data Engineers',
        hiringStatus: 'Actively Hiring',
        hiringVelocityNote:
          'Active early-career hiring for Machine Learning Engineers, Data Scientists, and LLM Evaluation Engineers.',
        companySummary:
          'Builds production predictive models, RAG/LLM evaluation pipelines, and cloud analytics platforms for Fortune 500 teams.',
        relevantRoles: [
          { title: 'Machine Learning Engineer', roleId: 'backend-ai', openings: 6, level: 'L1 / New Grad' },
          { title: 'Data Scientist', roleId: 'data-eng', openings: 5, level: 'Analyst / L1' },
          { title: 'AI Systems & MLOps Engineer', roleId: 'backend-ai', openings: 3, level: 'L1–L2' },
        ],
        requiredSkills: [
          'Python & Machine Learning (PyTorch / scikit-learn)',
          'Feature Engineering & Model Evaluation',
          'SQL & Analytical Data Pipelines',
          'LLM Retrieval & Groundedness Evaluation',
          'Docker & Model Deployment',
        ],
        interviewFocus:
          'Bias-variance trade-offs, cross-validation leakage prevention, SQL window functions, and ML system deployment debugging.',
      },
      ...EMPLOYER_PROFILES.slice(0, 2),
    ];
  }

  // Default for CSE / ISE / BCA / MCA software students — sort EMPLOYER_PROFILES by matching role
  return [...EMPLOYER_PROFILES].sort((a, b) => {
    const targetLower = (identity.targetCareerRole || '').toLowerCase();
    const aExact = targetLower && a.relevantRoles.some((r) => r.title.toLowerCase().includes(targetLower)) ? 2 : 0;
    const bExact = targetLower && b.relevantRoles.some((r) => r.title.toLowerCase().includes(targetLower)) ? 2 : 0;
    return bExact - aExact;
  });
}

export function fetchEmployerIntelligenceSnapshot(
  targetRoleId?: CareerRoleId,
  profile?: Partial<StudentProfile> | null
): CrustdataEmployerSnapshot {
  const identity = resolveAcademicIdentity(profile);
  const domainEmployers = buildDomainEmployers(identity);

  const sorted = [...domainEmployers].sort((a, b) => {
    const targetLower = (identity.targetCareerRole || '').toLowerCase();
    const aTitleMatch =
      targetLower &&
      a.relevantRoles.some(
        (r) =>
          r.title.toLowerCase().includes(targetLower) ||
          targetLower.includes(r.title.toLowerCase().split(' ')[0])
      )
        ? 2
        : 0;
    const bTitleMatch =
      targetLower &&
      b.relevantRoles.some(
        (r) =>
          r.title.toLowerCase().includes(targetLower) ||
          targetLower.includes(r.title.toLowerCase().split(' ')[0])
      )
        ? 2
        : 0;
    if (aTitleMatch !== bTitleMatch) return bTitleMatch - aTitleMatch;
    if (!targetRoleId) return 0;
    const aHasRole = a.relevantRoles.some((r) => r.roleId === targetRoleId) ? 1 : 0;
    const bHasRole = b.relevantRoles.some((r) => r.roleId === targetRoleId) ? 1 : 0;
    return bHasRole - aHasRole;
  });

  return {
    sourceStatus: 'Demonstration Employer Dataset',
    integrationNote: `Showing ${identity.displayDiscipline} employer benchmarks aligned with ${identity.targetCareerRole || identity.displayDiscipline}. Click "Query Crustdata" for live hiring-company verification.`,
    employers: sorted,
    lastSnapshotLabel: `Q4 2026 · ${identity.displayDiscipline} Employers`,
    matchedDisciplineLabel: identity.displayDiscipline,
  };
}
