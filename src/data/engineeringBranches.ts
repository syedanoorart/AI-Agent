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

export interface EngineeringBranchMeta {
  id: EngineeringBranchId;
  name: string;
  shortName: string;
  supportsHardwareWorkspace: boolean;
  supportsCoreEngineeringLab: boolean;
  skillCategories: string[];
  recommendedTools: string[];
  benchmarkSkills: Array<{ skill: string; demandFrequency: number }>;
}

export const ENGINEERING_BRANCHES: Record<EngineeringBranchId, EngineeringBranchMeta> = {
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
    recommendedTools: [
      'LTspice / Ngspice',
      'KiCad',
      'Verilog / Vivado',
      'Arduino / ESP32 / STM32',
      'Oscilloscope & Logic Analyzer',
      'MATLAB',
    ],
    benchmarkSkills: [
      { skill: 'Circuit Analysis', demandFrequency: 90 },
      { skill: 'Analog & Digital Electronics', demandFrequency: 88 },
      { skill: 'Embedded Systems & Microcontrollers', demandFrequency: 92 },
      { skill: 'VLSI & Verilog HDL', demandFrequency: 82 },
      { skill: 'Signal Processing', demandFrequency: 78 },
      { skill: 'PCB Design & Signal Integrity', demandFrequency: 84 },
      { skill: 'Communication Systems', demandFrequency: 76 },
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
    recommendedTools: [
      'MATLAB / Simulink',
      'PSIM / PLECS / LTspice',
      'ETAP / PowerWorld',
      'Arduino / ESP32 / TI C2000',
      'PLC Ladder Logic',
    ],
    benchmarkSkills: [
      { skill: 'Circuit Analysis', demandFrequency: 90 },
      { skill: 'Power Electronics', demandFrequency: 92 },
      { skill: 'Control Systems', demandFrequency: 88 },
      { skill: 'Electrical Machines & Drives', demandFrequency: 82 },
      { skill: 'Power Systems & Protection', demandFrequency: 84 },
      { skill: 'Microcontrollers & PWM Control', demandFrequency: 80 },
      { skill: 'MATLAB / Simulink Modeling', demandFrequency: 86 },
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
    recommendedTools: [
      'SolidWorks / Fusion 360',
      'ANSYS FEA/CFD',
      'ROS2 / Gazebo',
      'MATLAB',
      'CNC / GD&T',
    ],
    benchmarkSkills: [
      { skill: 'CAD & 3D Modeling', demandFrequency: 94 },
      { skill: 'FEA & Structural Mechanics', demandFrequency: 86 },
      { skill: 'GD&T & Manufacturing Processes', demandFrequency: 88 },
      { skill: 'Thermodynamics & Heat Transfer', demandFrequency: 80 },
      { skill: 'Fluid Mechanics & CFD', demandFrequency: 78 },
      { skill: 'MATLAB & Engineering Analysis', demandFrequency: 76 },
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
    recommendedTools: [
      'AutoCAD Civil 3D',
      'ETABS / SAP2000',
      'Revit BIM',
      'QGIS',
      'Primavera P6',
    ],
    benchmarkSkills: [
      { skill: 'Structural Analysis', demandFrequency: 92 },
      { skill: 'RC & Steel Code Design', demandFrequency: 88 },
      { skill: 'AutoCAD Civil 3D & BIM', demandFrequency: 90 },
      { skill: 'Geotechnical & Foundation Design', demandFrequency: 80 },
      { skill: 'Construction Planning & CPM', demandFrequency: 82 },
      { skill: 'Surveying & GIS', demandFrequency: 74 },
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
    recommendedTools: ['TypeScript / Python', 'PostgreSQL', 'Docker', 'FastAPI / React', 'PyTorch'],
    benchmarkSkills: [
      { skill: 'TypeScript', demandFrequency: 88 },
      { skill: 'React Architecture', demandFrequency: 86 },
      { skill: 'REST API Design', demandFrequency: 84 },
      { skill: 'PostgreSQL & Indexing', demandFrequency: 82 },
      { skill: 'System Design & Caching', demandFrequency: 85 },
      { skill: 'Docker & Containers', demandFrequency: 80 },
      { skill: 'Automated Testing', demandFrequency: 78 },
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
    recommendedTools: ['Python / SQL', 'PostgreSQL / dbt', 'Apache Airflow', 'Docker', 'FastAPI'],
    benchmarkSkills: [
      { skill: 'SQL & Relational Modeling', demandFrequency: 92 },
      { skill: 'Python & ETL Pipelines', demandFrequency: 90 },
      { skill: 'REST API Design', demandFrequency: 84 },
      { skill: 'Data Quality & Testing', demandFrequency: 82 },
      { skill: 'Cloud & IAM Security', demandFrequency: 80 },
      { skill: 'Applied AI & Analytics', demandFrequency: 78 },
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
    recommendedTools: ['Aspen Plus / HYSYS', 'DWSIM', 'MATLAB / Python', 'COMSOL', 'P&ID / HAZOP'],
    benchmarkSkills: [
      { skill: 'Mass & Energy Balances', demandFrequency: 94 },
      { skill: 'Process Simulation (Aspen/DWSIM)', demandFrequency: 88 },
      { skill: 'Chemical Reaction Engineering', demandFrequency: 84 },
      { skill: 'Heat & Mass Transfer', demandFrequency: 86 },
      { skill: 'Process Control & Dynamics', demandFrequency: 80 },
      { skill: 'Process Safety & HAZOP', demandFrequency: 85 },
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
    recommendedTools: ['LabVIEW', 'PLC / SCADA', 'LTspice', 'Arduino / ESP32 DAQ', 'Modbus / HART'],
    benchmarkSkills: [
      { skill: 'Sensors & Transducers', demandFrequency: 92 },
      { skill: 'Signal Conditioning Circuits', demandFrequency: 88 },
      { skill: 'PLC & SCADA Automation', demandFrequency: 90 },
      { skill: 'PID Process Control', demandFrequency: 86 },
      { skill: 'Data Acquisition & Calibration', demandFrequency: 82 },
      { skill: 'Industrial Protocols (Modbus/HART)', demandFrequency: 78 },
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
    recommendedTools: ['Arduino / ESP32 / STM32', 'ROS2 / Gazebo', 'SolidWorks', 'KiCad / LTspice', 'MATLAB'],
    benchmarkSkills: [
      { skill: 'Embedded Systems & Microcontrollers', demandFrequency: 92 },
      { skill: 'Control Systems & PID/LQR', demandFrequency: 88 },
      { skill: 'Motor Drives & Power Electronics', demandFrequency: 85 },
      { skill: 'ROS2 & Robotics Software', demandFrequency: 84 },
      { skill: 'Sensor Fusion & Signal Processing', demandFrequency: 82 },
      { skill: 'CAD & Electromechanical Integration', demandFrequency: 80 },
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
      'Bioprocess Quality & Industrial QA/QC',
    ],
    recommendedTools: ['Python (Biopython)', 'SuperPro Designer', 'BLAST / SnapGene', 'HPLC / UV-Vis', 'Industrial QA'],
    benchmarkSkills: [
      { skill: 'Bioprocess Engineering & Scale-Up', demandFrequency: 92 },
      { skill: 'Molecular Biology & Genetics', demandFrequency: 88 },
      { skill: 'Bioinformatics & Sequence Analysis', demandFrequency: 86 },
      { skill: 'Downstream Purification & HPLC', demandFrequency: 84 },
      { skill: 'Bioreactor Kinetics & Mass Transfer', demandFrequency: 82 },
      { skill: 'GMP & Regulatory Compliance', demandFrequency: 85 },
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
    recommendedTools: ['ANSYS Fluent / XFLR5', 'MATLAB / Simulink', 'NASTRAN / CATIA', 'PX4 Avionics', 'GMAT / STK'],
    benchmarkSkills: [
      { skill: 'Aerodynamics & CFD Modeling', demandFrequency: 92 },
      { skill: 'Aerospace Structures & Composites', demandFrequency: 90 },
      { skill: 'Flight Mechanics & Stability Controls', demandFrequency: 88 },
      { skill: 'Propulsion Systems & Thermodynamics', demandFrequency: 84 },
      { skill: 'Orbital Mechanics & Mission Design', demandFrequency: 80 },
      { skill: 'Avionics & Embedded Guidance', demandFrequency: 82 },
    ],
  },
  other: {
    id: 'other',
    name: 'Other Engineering Branch (Custom)',
    shortName: 'Custom Engineering Branch',
    supportsHardwareWorkspace: true,
    supportsCoreEngineeringLab: true,
    skillCategories: [
      'Engineering Fundamentals',
      'Applied Design & Simulation',
      'Experimental Validation',
      'Systems Integration',
    ],
    recommendedTools: ['MATLAB / Python', 'Domain CAD / Simulation', 'Lab Instrumentation'],
    benchmarkSkills: [
      { skill: 'Engineering Fundamentals', demandFrequency: 90 },
      { skill: 'Applied Design & Simulation', demandFrequency: 86 },
      { skill: 'Experimental Validation', demandFrequency: 84 },
      { skill: 'Systems Integration', demandFrequency: 80 },
    ],
  },
};

export function getBranchDisplayName(
  branchId: EngineeringBranchId | null | undefined,
  customBranchName?: string
): string {
  if (!branchId) {
    return customBranchName?.trim() || 'Branch Not Selected';
  }
  if (branchId === 'other' && customBranchName?.trim()) return customBranchName.trim();
  return ENGINEERING_BRANCHES[branchId]?.name ?? (customBranchName?.trim() || 'Branch Not Selected');
}
