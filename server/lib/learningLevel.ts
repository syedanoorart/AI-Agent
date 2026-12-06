import type { SkillLevel, StudentProfileRecord } from './schemas.ts';

export type LabDifficulty = 'Foundational' | 'Intermediate' | 'Advanced';

/**
 * Canonical single source of truth for resolving a student's effective learning level.
 * Never defaults silently to 'Intermediate' — unset students start cleanly at 'Beginner' (Foundational).
 */
export function resolveEffectiveSkillLevel(
  profile?: Partial<StudentProfileRecord> | null,
  explicitLevel?: SkillLevel | string | null
): SkillLevel {
  const candidates = [
    explicitLevel,
    profile?.learningLevelPreference,
    profile?.currentSkillLevel,
  ];
  for (const candidate of candidates) {
    if (candidate === 'Beginner' || candidate === 'Intermediate' || candidate === 'Advanced') {
      return candidate;
    }
    if (typeof candidate === 'string') {
      const norm = candidate.trim().toLowerCase();
      if (norm === 'foundational' || norm === 'foundation' || norm === 'beginner') {
        return 'Beginner';
      }
      if (norm === 'intermediate') {
        return 'Intermediate';
      }
      if (norm === 'advanced') {
        return 'Advanced';
      }
    }
  }
  return 'Beginner';
}

export function skillLevelToLabDifficulty(level: SkillLevel): LabDifficulty {
  if (level === 'Advanced') return 'Advanced';
  if (level === 'Intermediate') return 'Intermediate';
  return 'Foundational';
}

export function labDifficultyToSkillLevel(difficulty: LabDifficulty): SkillLevel {
  if (difficulty === 'Advanced') return 'Advanced';
  if (difficulty === 'Intermediate') return 'Intermediate';
  return 'Beginner';
}

const FORBIDDEN_FOUNDATION_HARDWARE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'VLSI', regex: /\bvlsi\b/i },
  { label: 'Static Timing Analysis / STA', regex: /\b(static timing analysis|setup\/hold slack|clock skew|sta)\b/i },
  { label: 'FPGA / Verilog / RTL', regex: /\b(fpga|verilog|systemverilog|vhdl|rtl synthesis|timing closure)\b/i },
  { label: 'Controlled Impedance / Multi-Layer PCB', regex: /\b(controlled impedance|4-layer pcb|6-layer pcb|differential pair|microstrip|stripline|ipc-2221 high-speed)\b/i },
  { label: 'Switching Buck / Boost Converter', regex: /\b(buck converter|boost converter|buck-boost|smps|synchronous rectifier|gate driver|igbt)\b/i },
  { label: 'STM32 / ESP32 / RTOS / DMA', regex: /\b(stm32|esp32|freertos|rtos|dma controller|can bus|ethernet phy)\b/i },
  { label: 'RF Link Budget / S-Parameters / PLL', regex: /\b(s-parameters|smith chart|phase-locked loop|\bpll\b|superheterodyne|lna matching)\b/i },
  { label: 'Precision Instrumentation / Sigma-Delta ADC', regex: /\b(instrumentation amplifier|sigma-delta adc|anti-aliasing filter order|cmrr >)\b/i },
];

const FORBIDDEN_FOUNDATION_CORELAB_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  ...FORBIDDEN_FOUNDATION_HARDWARE_PATTERNS,
  { label: 'Nonlinear FEA / CFD Turbulence', regex: /\b(nonlinear fea|navier-stokes|k-epsilon|rans turbulence|supersonic|hypersonic|aeroelastic)\b/i },
  { label: 'Seismic Nonlinear Pushover / Prestressed Concrete', regex: /\b(nonlinear pushover|prestressed concrete|post-tensioned|base isolation)\b/i },
  { label: 'Industrial Bioreactor Scale-Up / Distillation', regex: /\b(kla scale-up|mccabe-thiele|packed column distillation|cstr stability)\b/i },
  { label: 'Distributed Consensus / Kubernetes / Sharding', regex: /\b(raft consensus|paxos|kubernetes operator|distributed sharding|zero-trust service mesh)\b/i },
];

export function detectForbiddenFoundationHardwareTerms(text: string): string[] {
  if (!text) return [];
  const matches: string[] = [];
  for (const item of FORBIDDEN_FOUNDATION_HARDWARE_PATTERNS) {
    if (item.regex.test(text)) {
      matches.push(item.label);
    }
  }
  return matches;
}

export function detectForbiddenFoundationCoreLabTerms(text: string): string[] {
  if (!text) return [];
  const matches: string[] = [];
  for (const item of FORBIDDEN_FOUNDATION_CORELAB_PATTERNS) {
    if (item.regex.test(text)) {
      matches.push(item.label);
    }
  }
  return matches;
}

export function buildDifficultyGuidanceBlock(
  difficulty: LabDifficulty,
  context:
    | 'hardware'
    | 'core-lab'
    | 'project'
    | 'assessment'
    | 'roadmap'
    | 'resources'
    | 'onboarding'
    | 'challenge'
): string {
  if (difficulty === 'Foundational') {
    const domainRules =
      context === 'hardware'
        ? 'Use ONLY basic introductory components: DC battery/5V supply, resistors, LEDs, push-button switches, potentiometers, breadboard, basic capacitors, diodes, or simple LDR/thermistor sensors. Cover Ohm’s Law, series/parallel resistors, voltage dividers, LED current limiting, or basic RC charging. STRICTLY FORBIDDEN: VLSI, FPGA, Verilog/RTL, 4-layer PCB controlled impedance, switching buck/boost converters, ESP32/STM32 RTOS, op-amp active filters, or university senior-level circuits.'
        : context === 'core-lab'
          ? 'Keep the exercise introductory, single-stage, and step-by-step with clear formulas and basic units. Use beginner fundamentals (Ohm’s Law, basic logic truth tables, static force balance, simple stress = F/A, basic flow rate Q = A*v, or basic domain worksheets). STRICTLY FORBIDDEN: VLSI STA, FPGA/Verilog, multi-layer PCB impedance, switching power converters, nonlinear FEA/CFD, seismic pushover, or graduate-level design.'
          : context === 'project'
            ? 'Design a beginner-friendly, guided introductory project achievable step-by-step with basic tools and foundational concepts. STRICTLY FORBIDDEN: VLSI/FPGA tapeout, 4-layer PCB controlled impedance, buck/boost converters, ESP32/STM32 RTOS systems, distributed Kubernetes microservices, or senior capstone complexity.'
            : 'Focus strictly on core fundamentals, clear step-by-step explanations, introductory concepts, and guided practice. NEVER introduce advanced VLSI, FPGA, PCB impedance, switching buck converters, or senior university-level complexity.';

    return [
      '=== STRICT LEARNING LEVEL: FOUNDATION / BEGINNER ===',
      domainRules,
      'Always explain steps clearly in plain, encouraging language suitable for a first-year or self-taught beginner.',
    ].join('\n');
  }

  if (difficulty === 'Intermediate') {
    return [
      '=== LEARNING LEVEL: INTERMEDIATE (APPLIED PRACTICE) ===',
      'Design practical, moderately complex real-world engineering or domain tasks involving multi-step calculations, standard lab tools (e.g., Op-Amps, 555 Timers, 74HC logic ICs, Arduino Uno, LDO regulators, CAD/beam deflection, SQL/REST APIs, financial ratios), and practical debugging.',
      'Bridge smoothly from fundamentals toward applied systems without jumping abruptly to research-grade or senior-architect extremes.',
    ].join('\n');
  }

  return [
    '=== LEARNING LEVEL: ADVANCED (SYSTEMS & PROFESSIONAL RIGOR) ===',
    'Include production-grade constraints, multi-parameter trade-offs, corner-case margins, industry standards compliance, and deep diagnostic rigor appropriate for advanced learners.',
  ].join('\n');
}
