/**
 * Multi-Disciplinary Engineering Branch & Skill Category Taxonomy (Server-Side)
 *
 * Supports ALL major engineering branches so SkillPilot AI assesses, designs
 * practical projects/hardware labs for, and mentors students across:
 * ECE, EEE, Mechanical, Civil, CSE, Information Science, Chemical,
 * Instrumentation, Mechatronics, and Custom disciplines.
 */

export type EngineeringBranchId =
  | 'cse'
  | 'ise'
  | 'ece'
  | 'eee'
  | 'mech'
  | 'civil'
  | 'chem'
  | 'inst'
  | 'mechatronics'
  | 'biotech'
  | 'aero'
  | 'other';

export interface EngineeringBranchDefinition {
  id: EngineeringBranchId;
  name: string;
  shortName: string;
  supportsHardwareWorkspace: boolean;
  supportsCoreEngineeringLab: boolean;
  skillCategories: string[];
  typicalToolsAndHardware: string[];
  assessmentFocusExamples: string[];
  projectDomainExamples: string[];
  targetCareerRoles: string[];
}

export const ENGINEERING_BRANCHES: Record<EngineeringBranchId, EngineeringBranchDefinition> = {
  ece: {
    id: 'ece',
    name: 'Electronics & Communication Engineering',
    shortName: 'Electronics & Comm (ECE)',
    supportsHardwareWorkspace: true,
    supportsCoreEngineeringLab: false,
    skillCategories: [
      'Circuit Analysis',
      'Analog & Digital Electronics',
      'Microcontrollers & Embedded Systems',
      'Arduino & ESP32 Prototyping',
      'VLSI & Verilog HDL',
      'Signal Processing',
      'Communication Systems',
      'Control Systems',
      'Power Electronics',
      'PCB Design',
    ],
    typicalToolsAndHardware: [
      'LTspice / Ngspice',
      'KiCad / Altium Designer',
      'Verilog / Vivado / ModelSim',
      'Arduino / ESP32 / STM32 / ARM Cortex-M',
      'Oscilloscope & Logic Analyzer',
      'MATLAB / GNU Radio',
    ],
    assessmentFocusExamples: [
      'Circuit analysis (KVL/KCL, Thevenin/Norton, RC/RLC transient & Bode response)',
      'Analog & digital electronics (op-amp stability, BJT/MOSFET biasing, CMOS logic timing)',
      'Microcontrollers & embedded systems (Arduino/ESP32/STM32 ADC, PWM, ISR, SPI/I2C/UART)',
      'VLSI & Verilog FSM synthesis, setup/hold timing closure, and RTL debugging',
      'Signal processing (FFT, FIR/IIR digital filters) and communication modulation/SNR budgets',
      'Control systems stability and switching power electronics regulator design',
    ],
    projectDomainExamples: [
      'ESP32/STM32 sensor acquisition & low-power telemetry node with KiCad PCB & SPICE front-end verification',
      'Verilog UART/SPI or FIR digital filter core verified via testbench waveforms',
      'Analog op-amp active filter & instrumentation amplifier bench/SPICE design with noise budget',
      'Closed-loop buck converter or PWM motor controller with over-current protection',
    ],
    targetCareerRoles: [
      'Embedded Systems Engineer',
      'VLSI / RTL Design Engineer',
      'Hardware & PCB Design Engineer',
      'RF & Signal Processing Engineer',
    ],
  },
  eee: {
    id: 'eee',
    name: 'Electrical & Electronics Engineering',
    shortName: 'Electrical & Electronics (EEE)',
    supportsHardwareWorkspace: true,
    supportsCoreEngineeringLab: false,
    skillCategories: [
      'Circuit Analysis',
      'Power Electronics',
      'Control Systems',
      'Analog & Digital Electronics',
      'Microcontrollers & Embedded Systems',
      'Arduino & ESP32 Control',
      'Power Systems & Protection',
      'Electrical Machines',
      'Signal Processing',
      'Renewable Energy Systems',
    ],
    typicalToolsAndHardware: [
      'MATLAB / Simulink / Simscape Electrical',
      'PSIM / PLECS / LTspice',
      'ETAP / PowerWorld',
      'Arduino / ESP32 / TI C2000 / STM32',
      'PLC / Ladder Logic',
      'DC-DC Converters, Inverters & Oscilloscope',
    ],
    assessmentFocusExamples: [
      'Circuit analysis of AC three-phase networks, impedance matching, and power factor correction',
      'Power electronics (buck/boost/inverter duty-cycle, inductor ripple, MOSFET switching losses)',
      'Control systems (PID tuning, root locus, Bode/Nyquist gain & phase margins)',
      'Microcontroller PWM generation & closed-loop feedback on Arduino/ESP32/TI C2000',
      'Electrical machines torque-speed characteristics and fault protection coordination',
    ],
    projectDomainExamples: [
      'Closed-loop MPPT solar DC-DC buck/boost converter modeled in SPICE/Simulink with ESP32 telemetry',
      'PID-controlled DC/BLDC motor speed drive with current-sense protection circuit',
      'Grid-tied inverter harmonic mitigation & load-flow study in PowerWorld/Simulink',
    ],
    targetCareerRoles: [
      'Power Electronics Engineer',
      'Control Systems Engineer',
      'Electrical Design & Grid Engineer',
      'EV Powertrain & BMS Engineer',
    ],
  },
  mech: {
    id: 'mech',
    name: 'Mechanical Engineering',
    shortName: 'Mechanical Engineering',
    supportsHardwareWorkspace: false,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'CAD & 3D Modeling',
      'Thermodynamics & Heat Transfer',
      'Mechanics of Materials & FEA',
      'Fluid Mechanics & CFD',
      'Manufacturing Processes & GD&T',
      'Robotics & Dynamics',
    ],
    typicalToolsAndHardware: [
      'SolidWorks / Fusion 360 / FreeCAD',
      'ANSYS Mechanical / Fluent (FEA & CFD)',
      'ROS2 / Gazebo',
      'MATLAB / Simulink',
      'CNC G-Code / GD&T',
      '3D Printing & Actuators/Servos',
    ],
    assessmentFocusExamples: [
      'Stress concentration, von Mises yield safety factors, and GD&T tolerance stack-ups',
      'Rankine/Brayton thermal efficiency and heat exchanger LMTD calculations',
      'Bernoulli/Navier-Stokes pipe pressure drop and Reynolds number regime selection',
      'Forward/inverse kinematics and torque sizing for mechanical linkages',
    ],
    projectDomainExamples: [
      'Topology-optimized robotic gripper CAD assembly with FEA safety verification',
      'CFD-validated heat sink or ducting thermal management redesign',
      'Automated 2-DOF mechanism with kinematic & fatigue life calculations',
    ],
    targetCareerRoles: [
      'Mechanical Design Engineer',
      'Thermal / CFD Simulation Engineer',
      'Manufacturing & Quality Engineer',
      'Robotics Mechanical Engineer',
    ],
  },
  civil: {
    id: 'civil',
    name: 'Civil Engineering',
    shortName: 'Civil Engineering',
    supportsHardwareWorkspace: false,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'Structural Analysis',
      'Reinforced Concrete & Steel Design',
      'Geotechnical Engineering',
      'Surveying & Geomatics',
      'Construction Management & BIM',
      'Hydraulics & Transportation',
    ],
    typicalToolsAndHardware: [
      'AutoCAD Civil 3D / Revit (BIM)',
      'ETABS / SAP2000 / STAAD.Pro',
      'QGIS / Total Station Survey Data',
      'MS Project / Primavera P6',
      'ACI / Eurocode / IS Concrete & Steel Codes',
    ],
    assessmentFocusExamples: [
      'Bending moment, shear force diagrams, and indeterminate frame load paths',
      'Reinforced concrete beam flexural reinforcement & deflection checks',
      'Traverse closure error adjustment and topographic contour grading',
      'Critical Path Method (CPM) scheduling, concrete mix design, and soil bearing capacity',
    ],
    projectDomainExamples: [
      'Multi-story reinforced concrete seismic frame modeled and verified in ETABS/SAP2000',
      'BIM clash-detection and 4D construction schedule for a commercial structure',
      'GIS-backed stormwater drainage and highway alignment design in Civil 3D',
    ],
    targetCareerRoles: [
      'Structural Engineer',
      'Geotechnical Engineer',
      'BIM & Construction Project Engineer',
      'Transportation & Water Resources Engineer',
    ],
  },
  cse: {
    id: 'cse',
    name: 'Computer Science Engineering',
    shortName: 'Computer Science (CSE)',
    supportsHardwareWorkspace: false,
    supportsCoreEngineeringLab: false,
    skillCategories: [
      'Programming & Algorithms',
      'System Design & Architecture',
      'Databases & Data Systems',
      'AI & Machine Learning',
      'Cybersecurity',
      'Cloud & DevOps',
    ],
    typicalToolsAndHardware: [
      'TypeScript / Python / Go / C++',
      'PostgreSQL / Redis / Vector DBs',
      'Docker / Kubernetes / Linux',
      'FastAPI / Node.js / React',
      'PyTorch / Scikit-Learn',
      'OWASP ZAP / CI/CD',
    ],
    assessmentFocusExamples: [
      'Concurrency bugs, REST API idempotency, and SQL query/index optimization',
      'ML evaluation leakage detection, model metrics, and feature pipelines',
      'OWASP authentication/authorization vulnerabilities and secure coding',
      'Distributed system fault tolerance, caching, and automated test design',
    ],
    projectDomainExamples: [
      'Fault-tolerant distributed API service with PostgreSQL indexing & load tests',
      'End-to-end ML inference pipeline with drift monitoring and benchmark harness',
      'Zero-trust API security scanner & RBAC policy verifier',
    ],
    targetCareerRoles: [
      'Full-Stack Software Engineer',
      'Backend & Distributed Systems Engineer',
      'AI / Machine Learning Engineer',
      'Security & Cloud Platform Engineer',
    ],
  },
  ise: {
    id: 'ise',
    name: 'Information Science & Engineering',
    shortName: 'Information Science (ISE)',
    supportsHardwareWorkspace: false,
    supportsCoreEngineeringLab: false,
    skillCategories: [
      'Data Engineering & Pipelines',
      'Software Engineering & APIs',
      'Database Design & Warehousing',
      'Information Security & Governance',
      'Applied AI & Analytics',
      'Cloud Services',
    ],
    typicalToolsAndHardware: [
      'Python / SQL / TypeScript',
      'PostgreSQL / BigQuery / dbt',
      'Apache Airflow / Kafka',
      'FastAPI / React / Docker',
      'GitHub Actions / Terraform',
    ],
    assessmentFocusExamples: [
      'Relational normalization, query execution plans, and ETL idempotency',
      'API design, pagination, rate limiting, and schema validation',
      'Data quality testing, lineage tracking, and privacy-preserving analytics',
      'Cloud security IAM least-privilege policies and incident triage',
    ],
    projectDomainExamples: [
      'Idempotent streaming ETL pipeline with dbt quality tests and latency SLA dashboard',
      'Multi-tenant analytics API with role-based access control and audit logging',
      'Enterprise search & retrieval system with evaluation benchmarks',
    ],
    targetCareerRoles: [
      'Data & Analytics Engineer',
      'Information Systems Engineer',
      'Full-Stack & Platform Engineer',
      'Cloud & Security Analyst',
    ],
  },
  chem: {
    id: 'chem',
    name: 'Chemical Engineering',
    shortName: 'Chemical Engineering',
    supportsHardwareWorkspace: false,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'Mass & Energy Balances',
      'Chemical Reaction Engineering',
      'Process Thermodynamics',
      'Fluid Flow & Heat/Mass Transfer',
      'Process Control & Dynamics',
      'Plant Safety & HAZOP',
    ],
    typicalToolsAndHardware: [
      'Aspen Plus / Aspen HYSYS / DWSIM',
      'MATLAB / Python (SciPy/Cantera)',
      'COMSOL Multiphysics',
      'P&ID & HAZOP Safety Frameworks',
      'PID Process Control Simulators',
    ],
    assessmentFocusExamples: [
      'Steady-state material & energy balances across recycle reactors and distillation columns',
      'CSTR vs PFR reactor sizing, conversion kinetics, and selectivity optimization',
      'McCabe-Thiele stage calculations and heat exchanger network pinch analysis',
      'Process control loop tuning, relief-valve sizing, and HAZOP deviation analysis',
    ],
    projectDomainExamples: [
      'DWSIM/Aspen flowsheet optimization of a multi-stage distillation & heat-recovery unit',
      'Python kinetic model and thermal runaway safety study for an exothermic CSTR',
      'P&ID instrumentation and PID cascade control design for a reactor jacket loop',
    ],
    targetCareerRoles: [
      'Process Design Engineer',
      'Chemical Plant & Operations Engineer',
      'Process Safety / HAZOP Engineer',
      'Battery & Sustainable Materials Engineer',
    ],
  },
  inst: {
    id: 'inst',
    name: 'Instrumentation Engineering',
    shortName: 'Instrumentation Engineering',
    supportsHardwareWorkspace: true,
    supportsCoreEngineeringLab: false,
    skillCategories: [
      'Sensors & Transducers',
      'Signal Conditioning & Analog Electronics',
      'PLC, SCADA & DCS Automation',
      'Process Control Systems',
      'Microcontrollers & Data Acquisition',
      'Industrial Communication Protocols',
    ],
    typicalToolsAndHardware: [
      'LabVIEW / MATLAB Simulink',
      'PLC Ladder Logic / TIA Portal / CODESYS',
      'LTspice / Instrumentation Amplifiers',
      'Arduino / ESP32 / STM32 DAQ',
      'Modbus / HART / CAN / 4-20mA Loops',
      'Oscilloscope & Multimeter Calibration',
    ],
    assessmentFocusExamples: [
      'Wheatstone bridge linearization, RTD/thermocouple cold-junction compensation, and noise rejection',
      '4-20mA current loop troubleshooting, ADC resolution/aliasing, and anti-aliasing filter design',
      'PID tuning (Ziegler-Nichols), dead-time compensation, and cascade control loops',
      'PLC ladder logic interlocks, fail-safe states, and Modbus/HART diagnostics',
    ],
    projectDomainExamples: [
      'Precision RTD/load-cell signal conditioning circuit with instrumentation amp & ESP32 DAQ',
      'Simulated PLC + PID closed-loop tank-level & temperature controller with safety interlocks',
      'Calibration error budget & drift-compensation firmware for multi-sensor industrial node',
    ],
    targetCareerRoles: [
      'Instrumentation & Control Engineer',
      'Industrial Automation / PLC Engineer',
      'Test & Measurement Systems Engineer',
      'Embedded Sensor Systems Engineer',
    ],
  },
  mechatronics: {
    id: 'mechatronics',
    name: 'Mechatronics & Robotics Engineering',
    shortName: 'Mechatronics & Robotics',
    supportsHardwareWorkspace: true,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'Embedded Systems & Microcontrollers',
      'Actuators, Motors & Power Electronics',
      'Control Systems & State Estimation',
      'Sensors & Signal Processing',
      'CAD & Mechanical Design',
      'ROS2 & Robotics Software',
    ],
    typicalToolsAndHardware: [
      'Arduino / ESP32 / STM32 / Teensy',
      'ROS2 / Gazebo / MoveIt',
      'SolidWorks / Fusion 360',
      'KiCad / LTspice / Motor Drivers (H-Bridge/FOC)',
      'MATLAB / Simulink / Python',
      'IMU, Encoders, LiDAR & Oscilloscope',
    ],
    assessmentFocusExamples: [
      'Closed-loop PID/LQR motor control, encoder quadrature decoding, and PWM H-bridge dead-time',
      'Sensor fusion (Kalman/complementary filter) combining IMU and wheel odometry',
      'Actuator torque/gear-ratio sizing integrated with battery power budgets',
      'Real-time microcontroller state machines interfacing CAN/I2C sensors with ROS2',
    ],
    projectDomainExamples: [
      'Self-balancing or line-tracking ESP32/STM32 robot with custom motor driver circuit & PID tuning logs',
      'ROS2 + Gazebo autonomous mobile manipulator with kinematic trajectory & obstacle avoidance',
      'Closed-loop servo actuator test rig combining CAD linkage, encoder feedback, and SPICE driver analysis',
    ],
    targetCareerRoles: [
      'Robotics & Mechatronics Engineer',
      'Autonomous Systems Engineer',
      'Embedded Controls Engineer',
      'Electromechanical Product Engineer',
    ],
  },
  biotech: {
    id: 'biotech',
    name: 'Biotechnology Engineering',
    shortName: 'Biotechnology (BT)',
    supportsHardwareWorkspace: false,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'Bioprocess Engineering',
      'Molecular Biology & Genetics',
      'Bioinformatics & Sequence Analysis',
      'Downstream Purification',
      'Bioreactor Kinetics & Scale-Up',
      'Industrial Bioprocess QA/QC',
    ],
    typicalToolsAndHardware: [
      'Python (Biopython / SciPy) & R',
      'SuperPro Designer / Aspen Batch',
      'CRISPR / SnapGene / BLAST',
      'HPLC / Chromatography & UV-Vis Spectrophotometry',
      'Stirred-Tank Bioreactor & DO/pH Sensors',
      'ISO / Industrial Quality Protocols',
    ],
    assessmentFocusExamples: [
      'Monod microbial growth kinetics, substrate yield coefficients, and chemostat dilution rate stability',
      'Oxygen mass transfer (kLa) scale-up from benchtop to pilot stirred-tank bioreactors',
      'Downstream chromatography capture yield, buffer exchange, and purification factor trade-offs',
      'PCR primer design, sequence alignment scoring, and bioprocess quality root-cause analysis',
    ],
    projectDomainExamples: [
      'Bioreactor fed-batch oxygen transfer & growth kinetics simulation with scale-up mass balance',
      'Bioinformatics variant-calling or protein homology pipeline with reproducible QC benchmarks',
      'Downstream affinity chromatography & tangential flow filtration (TFF) yield optimization study',
    ],
    targetCareerRoles: [
      'Bioprocess Engineer',
      'Bioinformatics & Computational Biology Engineer',
      'Downstream Purification Engineer',
      'Industrial Biotech Quality & Process Associate',
    ],
  },
  aero: {
    id: 'aero',
    name: 'Aerospace Engineering',
    shortName: 'Aerospace Engineering',
    supportsHardwareWorkspace: true,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'Aerodynamics & CFD',
      'Flight Mechanics & Stability Controls',
      'Propulsion Systems',
      'Aerospace Structures & Composites',
      'Orbital Mechanics & Astrodynamics',
      'Avionics & Guidance Systems',
    ],
    typicalToolsAndHardware: [
      'ANSYS Fluent / XFLR5 / OpenFOAM',
      'MATLAB / Simulink Aerospace Blockset',
      'SolidWorks / CATIA / NASTRAN',
      'PX4 / ArduPilot / Embedded IMU Avionics',
      'Wind Tunnel & Pitot-Static Instrumentation',
      'STK / GMAT Orbital Simulators',
    ],
    assessmentFocusExamples: [
      'Airfoil lift-to-drag polar trade-offs, Mach compressibility effects, and stall margin sizing',
      'Static/dynamic longitudinal stability (static margin, center of gravity vs neutral point)',
      'Rocket/jet thrust, specific impulse (Isp), and Tsiolkovsky delta-v mass-ratio budgets',
      'Thin-walled wing box bending/torsion shear flow and composite laminate safety factors',
    ],
    projectDomainExamples: [
      'Fixed-wing UAV airfoil & wing spar structural/aerodynamic sizing study in XFLR5 & FEA',
      'Hohmann transfer and low-Earth orbit delta-v mission budget & attitude-control simulation',
      'Jet/rocket nozzle expansion ratio performance analysis and thermal structural margin check',
    ],
    targetCareerRoles: [
      'Aerodynamics / CFD Engineer',
      'Flight Controls & GNC Engineer',
      'Aerospace Structures Engineer',
      'Propulsion & Systems Test Engineer',
    ],
  },
  other: {
    id: 'other',
    name: 'Other Engineering Discipline',
    shortName: 'Custom Engineering Branch',
    supportsHardwareWorkspace: true,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'Engineering Fundamentals',
      'Applied Design & Simulation',
      'Experimental Validation',
      'Systems Integration',
      'Technical Documentation',
    ],
    typicalToolsAndHardware: [
      'MATLAB / Python Scientific Stack',
      'Domain-Specific CAD / Simulation Tools',
      'Instrumentation & Data Acquisition',
      'Statistical Quality & Testing Tools',
    ],
    assessmentFocusExamples: [
      'First-principles quantitative modeling and unit/dimensional verification',
      'Experimental design, error analysis, and failure mode debugging',
      'Trade-off analysis under physical, safety, and cost constraints',
    ],
    projectDomainExamples: [
      'Domain-grounded simulation and physical/prototype validation study with quantitative rubric benchmarks',
    ],
    targetCareerRoles: [
      'Core Engineering Associate',
      'R&D / Systems Validation Engineer',
      'Applied Simulation Engineer',
    ],
  },
};

export function inferBranchIdFromText(text?: string | null): EngineeringBranchId | null {
  const normalized = (text ?? '').trim().toLowerCase();
  if (!normalized) return null;
  if (
    /\b(ece|e\.c\.e)\b/.test(normalized) ||
    /electronics\s*(&|and)?\s*comm|electronics\s*engineering|vlsi|embedded\s*systems|telecommunication/.test(
      normalized
    )
  ) {
    return 'ece';
  }
  if (/\b(eee|e\.e\.e)\b/.test(normalized) || /electrical\s*(&|and)?\s*electronics|electrical\s*engineering|power\s*systems/.test(normalized)) {
    return 'eee';
  }
  if (/instrumentation/.test(normalized)) return 'inst';
  if (/robotics|mechatronics|automation\s*engineering/.test(normalized)) return 'mechatronics';
  if (/\bmech\b|mechanical|automobile|automotive/.test(normalized)) return 'mech';
  if (/civil|structural\s*engineering|geotechnical/.test(normalized)) return 'civil';
  if (/aerospace|aeronautical|avionics/.test(normalized)) return 'aero';
  if (/chemical\s*engineering|process\s*engineering/.test(normalized)) return 'chem';
  if (/biotech|biotechnology|bioprocess/.test(normalized)) return 'biotech';
  if (/\b(ise|i\.s\.e)\b/.test(normalized) || /information\s*science|information\s*technology/.test(normalized)) {
    return 'ise';
  }
  if (
    /\b(cse|c\.s\.e)\b/.test(normalized) ||
    /computer\s*science|artificial\s*intelligence|machine\s*learning|data\s*science|software\s*engineering/.test(
      normalized
    )
  ) {
    return 'cse';
  }
  return null;
}

export function resolveEffectiveBranchFromProfile(profile?: {
  academicCategory?: string;
  engineeringBranch?: EngineeringBranchId | string;
  discipline?: string;
  specialisation?: string;
  degree?: string;
  customBranchName?: string;
} | null): EngineeringBranchId | undefined {
  if (!profile) return undefined;
  const cat = (profile.academicCategory ?? '').toLowerCase();
  if (cat && cat !== 'engineering') {
    return undefined;
  }
  const combinedText = [
    profile.discipline,
    profile.specialisation,
    profile.customBranchName,
    profile.degree,
  ]
    .filter(Boolean)
    .join(' ');
  const inferred = inferBranchIdFromText(combinedText);
  if (inferred) return inferred;
  if (
    profile.engineeringBranch &&
    profile.engineeringBranch in ENGINEERING_BRANCHES
  ) {
    return profile.engineeringBranch as EngineeringBranchId;
  }
  return undefined;
}

export function resolveBranchContext(
  branchId: EngineeringBranchId | string | undefined,
  customBranchName?: string,
  customSkillCategories?: string[]
): {
  id: EngineeringBranchId;
  displayName: string;
  supportsHardwareWorkspace: boolean;
  supportsCoreEngineeringLab: boolean;
  skillCategories: string[];
  typicalToolsAndHardware: string[];
  assessmentFocusExamples: string[];
  projectDomainExamples: string[];
  targetCareerRoles: string[];
} {
  const inferredFromCustom = inferBranchIdFromText(customBranchName);
  const safeId: EngineeringBranchId =
    branchId && branchId in ENGINEERING_BRANCHES
      ? (branchId as EngineeringBranchId)
      : inferredFromCustom ?? 'other';
  const base = ENGINEERING_BRANCHES[safeId];
  const displayName =
    safeId === 'other' && customBranchName?.trim()
      ? customBranchName.trim()
      : base.name;
  const skillCategories =
    safeId === 'other' && customSkillCategories && customSkillCategories.length > 0
      ? customSkillCategories
      : base.skillCategories;

  return {
    id: safeId,
    displayName,
    supportsHardwareWorkspace: base.supportsHardwareWorkspace,
    supportsCoreEngineeringLab: base.supportsCoreEngineeringLab,
    skillCategories,
    typicalToolsAndHardware: base.typicalToolsAndHardware,
    assessmentFocusExamples: base.assessmentFocusExamples,
    projectDomainExamples: base.projectDomainExamples,
    targetCareerRoles: base.targetCareerRoles,
  };
}
