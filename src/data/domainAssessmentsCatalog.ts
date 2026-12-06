import {
  AssessmentQuestion,
  MarketJobPosting,
  MarketSkillBenchmark,
  RecommendedProject,
  RoadmapPhase,
} from '../types';
import { ASSESSMENT_QUESTIONS, ASSETS, MARKET_JOB_POSTINGS, MARKET_SKILLS_BY_ROLE } from './demoData';
import type { ResolvedAcademicIdentity } from '../utils/academicProfileResolver';

export interface CuratedAssessmentPack {
  domainKey: string;
  domainTitle: string;
  domainSubtitle: string;
  modules: string[];
  questions: AssessmentQuestion[];
}

function makeMcq(params: {
  id: string;
  skillTested: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  title: string;
  prompt: string;
  codeSnippet?: string;
  options: Array<{ id: string; label: string; detail?: string }>;
  correctOptionId: string;
  rubricExplanation: string;
  points?: number;
  format?: 'multiple-choice' | 'debugging' | 'problem-solving';
}): AssessmentQuestion {
  return {
    id: params.id,
    roleIds: ['fullstack', 'backend-ai', 'data-eng'],
    skillTested: params.skillTested,
    format: params.format ?? 'multiple-choice',
    difficulty: params.difficulty,
    title: params.title,
    prompt: params.prompt,
    codeSnippet: params.codeSnippet,
    options: params.options,
    correctOptionId: params.correctOptionId,
    rubricExplanation: params.rubricExplanation,
    points: params.points ?? 20,
  };
}

const ECE_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'ece-q1',
    skillTested: 'Circuit Analysis & Analog Electronics',
    difficulty: 'Foundational',
    title: 'Current-Limiting Resistor & LED Forward Voltage Sizing',
    prompt:
      'A 5V microcontroller GPIO drives an indicator LED with a forward voltage (Vf) of 2.0V and a target forward current of 10 mA. Which nearest standard series resistor value protects the LED and GPIO pin?',
    options: [
      { id: 'a', label: '300 Ω (or 330 Ω standard)', detail: 'R = (5V - 2.0V) / 0.010A = 300 Ω' },
      { id: 'b', label: '50 Ω', detail: 'Draws 60 mA, exceeding typical MCU pin rating' },
      { id: 'c', label: '2.0 kΩ', detail: 'Limits current to 1.5 mA (very dim)' },
      { id: 'd', label: '10 kΩ', detail: 'Limits current to 0.3 mA' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'By Ohm’s Law, R = (Vsupply - Vf) / If = (5 - 2) / 0.01 = 300 Ω. Choosing 330 Ω is the closest standard E12 value that safely limits current to ~9.1 mA.',
  }),
  makeMcq({
    id: 'ece-q2',
    skillTested: 'Microcontrollers & Embedded C',
    difficulty: 'Intermediate',
    format: 'debugging',
    title: 'Volatile Qualifier for Interrupt-Shared Status Flag',
    prompt:
      'In an STM32/AVR firmware loop, a timer ISR sets `uint8_t packet_ready = 1;`, yet under `-O2` optimization the main `while (!packet_ready) {}` loop hangs forever. What is the root cause and fix?',
    codeSnippet: `uint8_t packet_ready = 0;\n\nvoid TIM2_IRQHandler(void) {\n  packet_ready = 1;\n}\n\nvoid wait_for_packet(void) {\n  while (!packet_ready) { /* waits forever at -O2 */ }\n}`,
    options: [
      { id: 'a', label: 'Declare `volatile uint8_t packet_ready = 0;`', detail: 'Forces compiler to re-read the variable from RAM on every loop iteration' },
      { id: 'b', label: 'Change `uint8_t` to `int32_t`', detail: 'Compiler can still hoist the read out of the loop' },
      { id: 'c', label: 'Mark `packet_ready` as `const`', detail: 'Prevents the ISR from modifying the flag' },
      { id: 'd', label: 'Add `register` keyword to the variable', detail: 'Does not inform compiler of asynchronous hardware updates' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Without `volatile`, the optimizing compiler assumes `packet_ready` cannot change inside the empty loop and caches it in a CPU register. Declaring it `volatile` ensures every check reads memory.',
  }),
  makeMcq({
    id: 'ece-q3',
    skillTested: 'Digital Electronics & VLSI Fundamentals',
    difficulty: 'Intermediate',
    format: 'problem-solving',
    title: 'Setup Time Violation Remediation in Synchronous RTL',
    prompt:
      'Static Timing Analysis (STA) on an FPGA/VLSI design reports a -0.8 ns setup slack violation between two flip-flops at 100 MHz. Which architectural change directly improves setup slack?',
    options: [
      { id: 'a', label: 'Insert a pipeline register to split the long combinational path', detail: 'Reduces combinational logic delay T_comb between sequential elements' },
      { id: 'b', label: 'Increase the clock frequency to 150 MHz', detail: 'Shortens clock period and worsens setup violation' },
      { id: 'c', label: 'Add delay buffers to the data path', detail: 'Increases T_comb, fixing hold violations but worsening setup' },
      { id: 'd', label: 'Remove reset synchronization', detail: 'Unrelated to synchronous combinational setup slack' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Setup constraint requires T_clk-q + T_comb + T_setup <= T_period. Pipelining splits T_comb across two clock cycles, directly increasing positive setup slack.',
  }),
  makeMcq({
    id: 'ece-q4',
    skillTested: 'PCB Design & Signal Integrity',
    difficulty: 'Intermediate',
    title: 'Decoupling Capacitor Placement on Mixed-Signal PCBs',
    prompt:
      'When laying out a 2-layer or 4-layer microcontroller + sensor PCB, where should 100 nF ceramic decoupling capacitors be placed to suppress switching noise?',
    options: [
      { id: 'a', label: 'As close as possible to each IC VDD/GND pin pair with short, wide traces', detail: 'Minimizes loop inductance for high-frequency transient currents' },
      { id: 'b', label: 'Clustered near the board’s barrel power jack', detail: 'Long trace inductance defeats high-frequency decoupling' },
      { id: 'c', label: 'In series with the I2C SDA and SCL lines', detail: 'Blocks DC logic levels and breaks I2C communication' },
      { id: 'd', label: 'Only on the external voltage regulator input', detail: 'Leaves high-speed MCU switching pins unbuffered' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Placing 100 nF X7R decoupling capacitors immediately adjacent to IC power pins minimizes parasitic inductance and provides instant local charge during fast CMOS switching edges.',
  }),
  makeMcq({
    id: 'ece-q5',
    skillTested: 'Sensors, Instrumentation & Communication Systems',
    difficulty: 'Foundational',
    format: 'problem-solving',
    title: 'ADC Resolution & Nyquist Anti-Aliasing for Sensor Sampling',
    prompt:
      'An IoT vibration sensor outputs meaningful frequency content up to 2.5 kHz. To avoid aliasing when digitizing with a 12-bit ADC, what is the minimum theoretical Nyquist sampling rate and practical design choice?',
    options: [
      { id: 'a', label: 'Minimum > 5 kHz; choose ~10–15 kHz with an analog low-pass anti-aliasing filter', detail: 'Satisfies fs > 2*fmax with practical filter roll-off margin' },
      { id: 'b', label: '2.5 kHz exact sampling without any filter', detail: 'Violates Nyquist and folds higher frequencies into the baseband' },
      { id: 'c', label: '1.25 kHz sampling with digital averaging', detail: 'Undersamples and permanently aliases the signal' },
      { id: 'd', label: '12 kHz only because the ADC is 12-bit', detail: 'Bit depth determines amplitude quantization, not Nyquist rate' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'The Nyquist-Shannon theorem requires fs > 2 × f_max (> 5 kHz). In practice, sampling at 4×–6× f_max alongside an analog anti-aliasing low-pass filter prevents out-of-band noise from folding back.',
  }),
];

const EEE_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'eee-q1',
    skillTested: 'Power Electronics & Converters',
    difficulty: 'Foundational',
    title: 'Ideal Buck Converter Duty Cycle Calculation',
    prompt:
      'An ideal DC-DC synchronous buck converter operating in continuous conduction mode (CCM) steps a 24V battery rail down to 6V. What steady-state PWM duty cycle is required?',
    options: [
      { id: 'a', label: '25% (D = 0.25)', detail: 'Vout = D × Vin → D = 6 / 24 = 0.25' },
      { id: 'b', label: '75% (D = 0.75)', detail: 'Produces 18V output in a buck topology' },
      { id: 'c', label: '50% (D = 0.50)', detail: 'Produces 12V output' },
      { id: 'd', label: '40% (D = 0.40)', detail: 'Produces 9.6V output' },
    ],
    correctOptionId: 'a',
    rubricExplanation: 'In CCM, an ideal buck converter obeys Vout = D × Vin, so D = 6V / 24V = 0.25 (25%).',
  }),
  makeMcq({
    id: 'eee-q2',
    skillTested: 'Electrical Circuit Theory & Power Systems',
    difficulty: 'Intermediate',
    title: 'Power Factor Correction in Inductive Industrial Loads',
    prompt:
      'A three-phase induction motor plant runs at 0.72 lagging power factor, causing elevated feeder losses and utility penalties. Which passive bank improves the power factor toward 0.95 lagging?',
    options: [
      { id: 'a', label: 'Shunt capacitor bank in parallel with the inductive load', detail: 'Supplies leading reactive power (kVAR) locally to offset motor inductance' },
      { id: 'b', label: 'Series inductors on each phase', detail: 'Increases reactive lag and worsens power factor' },
      { id: 'c', label: 'Series heating resistors on the feeder', detail: 'Wastes real power as heat without compensating reactive kVAR' },
      { id: 'd', label: 'Disconnecting the neutral grounding transformer', detail: 'Creates severe safety and fault-current hazards' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Connecting shunt capacitors supplies local leading reactive current, reducing net reactive current drawn from the utility feeder and raising power factor.',
  }),
  makeMcq({
    id: 'eee-q3',
    skillTested: 'Control Systems & PID Tuning',
    difficulty: 'Intermediate',
    format: 'problem-solving',
    title: 'Eliminating Steady-State Error in a DC Motor Speed Loop',
    prompt:
      'A proportional-only (P) speed controller on a DC motor stabilizes quickly but consistently settles 4% below the target RPM under load torque. Which PID adjustment eliminates steady-state offset?',
    options: [
      { id: 'a', label: 'Introduce Integral (I) action with anti-windup', detail: 'Integrates residual error over time until steady-state error reaches zero' },
      { id: 'b', label: 'Add only Derivative (D) gain', detail: 'Derivative responds to rate of change and produces zero output on constant error' },
      { id: 'c', label: 'Reduce Proportional gain to zero', detail: 'Removes corrective torque entirely' },
      { id: 'd', label: 'Invert encoder feedback polarity', detail: 'Creates positive feedback and runaway instability' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Integral control accumulates persistent offset error over time to drive steady-state error to zero; anti-windup prevents overshoot when the actuator saturates.',
  }),
  makeMcq({
    id: 'eee-q4',
    skillTested: 'Electrical Protection & Safety Standards',
    difficulty: 'Foundational',
    title: 'Differential Relay vs. Overcurrent Relay for Transformer Protection',
    prompt:
      'Why is a percentage differential relay (ANSI 87T) preferred as primary protection for large power transformers alongside overcurrent backup?',
    options: [
      { id: 'a', label: 'It detects internal winding faults rapidly while remaining stable for external through-faults', detail: 'Compares primary and secondary CT currents accounting for tap/ratio mismatch' },
      { id: 'b', label: 'It eliminates the need for circuit breakers', detail: 'Relays still trip circuit breakers to isolate faults' },
      { id: 'c', label: 'It measures only ambient transformer oil temperature', detail: 'Temperature is monitored by Buchholz/thermal relays, not 87T' },
      { id: 'd', label: 'It boosts transformer voltage regulation', detail: 'Tap changers regulate voltage, not protective relays' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'ANSI 87T compares entering and leaving current vectors with a restraint slope, isolating internal transformer short-circuits fast without nuisance tripping on external faults.',
  }),
];

const MECH_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'mech-q1',
    skillTested: 'Mechanics of Materials & Stress Analysis',
    difficulty: 'Foundational',
    title: 'Factor of Safety Calculation Under Axial Tension',
    prompt:
      'A structural aluminum tie-rod (yield strength Sy = 270 MPa) has a cross-sectional area of 200 mm² and carries a static axial tensile load of 18 kN. What is the static Factor of Safety against yielding?',
    options: [
      { id: 'a', label: '3.0', detail: 'σ = 18,000 N / 200 mm² = 90 MPa; FoS = 270 / 90 = 3.0' },
      { id: 'b', label: '1.5', detail: 'Corresponds to 180 MPa working stress' },
      { id: 'c', label: '0.33', detail: 'Inverted ratio σ / Sy' },
      { id: 'd', label: '6.0', detail: 'Corresponds to 45 MPa working stress' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Axial normal stress σ = F / A = 18,000 N / 200 mm² = 90 MPa. Factor of Safety = Sy / σ = 270 / 90 = 3.0.',
  }),
  makeMcq({
    id: 'mech-q2',
    skillTested: 'CAD & GD&T Engineering Drawing',
    difficulty: 'Intermediate',
    title: 'Selecting Shaft-Hole Fit for Precision Bearing Assembly',
    prompt:
      'An inner race of a rotating ball bearing must rotate with a steel shaft without slipping under radial load. Which ISO fit classification should be specified on the manufacturing drawing?',
    options: [
      { id: 'a', label: 'Interference (press) fit such as H7/k6 or H7/p6', detail: 'Prevents inner ring creep under rotating radial loads' },
      { id: 'b', label: 'Loose running clearance fit such as H11/c11', detail: 'Causes fretting corrosion and shaft scoring' },
      { id: 'c', label: 'Uncontrolled fractional tolerance ±1.0 mm', detail: 'Unacceptable for precision bearing seats' },
      { id: 'd', label: 'Surface roughness Ra 25 µm', detail: 'Too rough for precision bearing contact' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Rotating bearing rings subjected to radial loads require an interference fit (e.g., k5/k6/m6) so the race cannot slip circumferentially and fret the shaft.',
  }),
  makeMcq({
    id: 'mech-q3',
    skillTested: 'Thermodynamics & Heat Transfer',
    difficulty: 'Intermediate',
    format: 'problem-solving',
    title: 'Improving Heat Sink Dissipation in Natural Convection',
    prompt:
      'An aluminum enclosure heat sink runs 12°C above its thermal limit under natural convection. Which design modification most effectively reduces junction-to-ambient thermal resistance?',
    options: [
      { id: 'a', label: 'Increase fin surface area with vertical fin orientation and optimize spacing for buoyant airflow', detail: 'Enhances convective heat transfer Q = h·A·ΔT without choking boundary layers' },
      { id: 'b', label: 'Pack fins 0.5 mm apart horizontally', detail: 'Blocks natural convection chimneys and traps hot air' },
      { id: 'c', label: 'Replace aluminum with ABS plastic', detail: 'Drops thermal conductivity by over 500×' },
      { id: 'd', label: 'Remove thermal interface pad leaving an air gap', detail: 'Air has poor conductivity and sharply raises contact resistance' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Vertical fins align with buoyant natural convection plumes, and properly spaced fins prevent thermal boundary layers from merging and choking airflow.',
  }),
  makeMcq({
    id: 'mech-q4',
    skillTested: 'Manufacturing Processes & DFM',
    difficulty: 'Foundational',
    title: 'Design for Manufacturing (DFM) in 3-Axis CNC Milling',
    prompt:
      'A junior designer models an internal pocket with sharp 90° vertical internal corners on a 3-axis CNC milled aluminum bracket. What DFM revision prevents unnecessary EDM cost?',
    options: [
      { id: 'a', label: 'Add internal corner radii larger than the end-mill cutter radius (e.g., R3–R5 mm)', detail: 'Allows standard cylindrical end mills to machine the pocket cleanly' },
      { id: 'b', label: 'Deepen the pocket by 4× without changing corners', detail: 'Increases tool chatter and still cannot produce sharp internal corners' },
      { id: 'c', label: 'Specify mirror polish on non-mating pocket floors', detail: 'Adds machining time without solving geometry manufacturability' },
      { id: 'd', label: 'Change material to hardened tool steel', detail: 'Makes milling harder and more expensive' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Rotating cylindrical milling cutters always leave an internal radius >= cutter radius. Specifying generous internal fillets eliminates costly secondary EDM operations.',
  }),
];

const CIVIL_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'civil-q1',
    skillTested: 'Structural Analysis',
    difficulty: 'Foundational',
    title: 'Maximum Bending Moment of a Simply Supported Beam',
    prompt:
      'A simply supported beam of span L = 6 m carries a uniformly distributed load (UDL) of w = 10 kN/m across its entire length. What is the maximum bending moment at mid-span?',
    options: [
      { id: 'a', label: '45 kN·m', detail: 'M_max = wL² / 8 = (10 × 36) / 8 = 45 kN·m' },
      { id: 'b', label: '90 kN·m', detail: 'Formula wL² / 4 applies to point load, not UDL' },
      { id: 'c', label: '30 kN·m', detail: 'Represents support shear reaction (wL/2), not moment' },
      { id: 'd', label: '60 kN·m', detail: 'Represents total load wL' },
    ],
    correctOptionId: 'a',
    rubricExplanation: 'For a simply supported beam under uniform load w, M_max = wL² / 8 = 10 × 6² / 8 = 45 kN·m.',
  }),
  makeMcq({
    id: 'civil-q2',
    skillTested: 'Reinforced Concrete & Building Codes',
    difficulty: 'Intermediate',
    title: 'Under-Reinforced vs. Over-Reinforced RC Beam Behavior',
    prompt:
      'Why do structural design codes (IS 456 / ACI 318) mandate under-reinforced concrete beam sections rather than over-reinforced sections?',
    options: [
      { id: 'a', label: 'Tension steel yields first, giving visible deflection and ductile warning before failure', detail: 'Prevents sudden brittle concrete crushing' },
      { id: 'b', label: 'Concrete reaches ultimate compressive strain before steel yields', detail: 'That describes brittle over-reinforced failure' },
      { id: 'c', label: 'It eliminates the need for shear stirrups', detail: 'Stirrups are still required for shear and confinement' },
      { id: 'd', label: 'It allows skipping curing of concrete', detail: 'Curing is always mandatory for strength development' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Under-reinforced sections ensure ductile failure initiated by tension steel yielding, producing noticeable cracking and deflection before collapse.',
  }),
  makeMcq({
    id: 'civil-q3',
    skillTested: 'Geotechnical Engineering',
    difficulty: 'Intermediate',
    title: 'Foundation Selection on Soft Compressible Clay',
    prompt:
      'A geotechnical report shows 8 m of soft saturated clay overlying dense sand for a 10-story building. Which foundation strategy controls differential settlement safely?',
    options: [
      { id: 'a', label: 'Deep pile foundation transferring loads to the dense sand stratum', detail: 'Bypasses compressible clay and limits differential settlement' },
      { id: 'b', label: 'Unreinforced shallow brick strip footings at 0.6 m depth', detail: 'Prone to bearing failure and severe settlement' },
      { id: 'c', label: 'Placing loose sand fill without compaction', detail: 'Worsens settlement under structural load' },
      { id: 'd', label: 'Omitting groundwater table monitoring', detail: 'Ignores effective stress and consolidation risk' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Deep piles bypass weak compressible clay layers and transfer column loads via end bearing and skin friction into competent dense strata.',
  }),
  makeMcq({
    id: 'civil-q4',
    skillTested: 'Construction Planning & BIM',
    difficulty: 'Foundational',
    title: 'Critical Path Method (CPM) Float Interpretation',
    prompt:
      'In a construction schedule network, an activity lies on the Critical Path. What is its Total Float, and what happens if it slips by 5 days?',
    options: [
      { id: 'a', label: 'Total Float is 0 days; a 5-day delay directly pushes the project finish date back by 5 days', detail: 'Critical activities govern minimum project duration' },
      { id: 'b', label: 'Total Float is 15 days; no impact on handover date', detail: 'Describes non-critical slack activities' },
      { id: 'c', label: 'Project duration shortens by 5 days', detail: 'Delays cannot shorten completion' },
      { id: 'd', label: 'Only cost changes, schedule is unaffected', detail: 'Zero-float delays directly extend schedule' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Activities on the Critical Path have zero total float; any unmitigated delay shifts the overall project completion milestone day-for-day.',
  }),
];

const COMMERCE_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'com-q1',
    skillTested: 'Financial Statement & Ratio Analysis',
    difficulty: 'Foundational',
    title: 'Current Ratio & Short-Term Liquidity Diagnostics',
    prompt:
      'A manufacturing firm reports Current Assets of ₹480 lakh (including ₹210 lakh slow-moving inventory) and Current Liabilities of ₹300 lakh. What are its Current Ratio and Quick Ratio?',
    options: [
      { id: 'a', label: 'Current Ratio = 1.60x; Quick Ratio = 0.90x', detail: 'Quick Ratio = (480 - 210) / 300 = 0.90x, signaling inventory-heavy liquidity risk' },
      { id: 'b', label: 'Current Ratio = 0.90x; Quick Ratio = 1.60x', detail: 'Quick ratio cannot exceed current ratio when inventory is positive' },
      { id: 'c', label: 'Current Ratio = 2.30x; Quick Ratio = 1.60x', detail: 'Miscalculates asset numerator' },
      { id: 'd', label: 'Current Ratio = 1.60x; Quick Ratio = 1.60x', detail: 'Fails to exclude inventory from quick assets' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Current Ratio = 480 / 300 = 1.60x. Quick Ratio excludes inventory: (480 - 210) / 300 = 0.90x, revealing that immediate liquidity depends heavily on selling slow inventory.',
  }),
  makeMcq({
    id: 'com-q2',
    skillTested: 'Accounting Principles & Cash Flow',
    difficulty: 'Intermediate',
    format: 'problem-solving',
    title: 'Reconciling High Net Income with Negative Operating Cash Flow',
    prompt:
      'A B2B distributor reports a 22% jump in Net Profit, yet Cash Flow from Operations turned negative this quarter. Which balance-sheet movement most directly explains this gap?',
    options: [
      { id: 'a', label: 'A sharp surge in Accounts Receivable and Inventory on aggressive credit sales', detail: 'Revenue is recognized on accrual before cash is collected' },
      { id: 'b', label: 'Higher non-cash depreciation expense', detail: 'Depreciation reduces net profit but is added back to operating cash flow' },
      { id: 'c', label: 'Issuing long-term equity shares', detail: 'Recorded under Financing Cash Flows, not Operating Cash Flows' },
      { id: 'd', label: 'Collecting customer advances upfront', detail: 'Increases operating cash inflows immediately' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Under accrual accounting, credit sales boost Net Income immediately, while rising Accounts Receivable and Inventory tie up working capital and reduce Operating Cash Flow.',
  }),
  makeMcq({
    id: 'com-q3',
    skillTested: 'Valuation & Financial Modeling',
    difficulty: 'Intermediate',
    title: 'Discounted Cash Flow (DCF) Enterprise Value Discount Rate',
    prompt:
      'When discounting Unlevered Free Cash Flows (UFCF) to compute a company’s Enterprise Value in a DCF model, which discount rate maintains consistency between numerator and denominator?',
    options: [
      { id: 'a', label: 'Weighted Average Cost of Capital (WACC)', detail: 'UFCF belongs to all capital providers (debt + equity), matching WACC' },
      { id: 'b', label: 'Cost of Equity (Ke) only', detail: 'Ke applies to Levered Free Cash Flow (Equity Value), not UFCF' },
      { id: 'c', label: 'Risk-free government bond rate only', detail: 'Ignores corporate business and capital risk premiums' },
      { id: 'd', label: 'Effective corporate tax rate', detail: 'Not a cost of capital rate' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Unlevered Free Cash Flow represents cash available to both debt and equity holders, so it must be discounted at WACC to yield Enterprise Value.',
  }),
  makeMcq({
    id: 'com-q4',
    skillTested: 'Auditing, Taxation & Internal Controls',
    difficulty: 'Foundational',
    title: 'Segregation of Duties in Accounts Payable Audit',
    prompt:
      'During an internal audit, you discover the same employee creates new vendor master records, approves invoices, and releases bank payments. What is the primary audit finding?',
    options: [
      { id: 'a', label: 'Critical Segregation of Duties (SoD) failure creating fictitious-vendor fraud risk', detail: 'Vendor onboarding, approval, and disbursement must be separated' },
      { id: 'b', label: 'Efficient lean workflow requiring no control changes', detail: 'Leaves no independent check against unauthorized disbursement' },
      { id: 'c', label: 'Depreciation schedule mismatch', detail: 'Unrelated to procure-to-pay controls' },
      { id: 'd', label: 'Minor formatting issue in invoice numbering', detail: 'Understates a high-severity fraud control deficiency' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Combining vendor creation, invoice approval, and payment execution allows a single person to pay shell vendors undetected. Proper SoD separates custody, authorization, and recording.',
  }),
];

const MANAGEMENT_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'mgmt-q1',
    skillTested: 'Business Strategy & Unit Economics',
    difficulty: 'Foundational',
    title: 'Evaluating Subscription SaaS CAC Payback & LTV:CAC',
    prompt:
      'A B2B subscription product has Average Revenue Per Account (ARPA) of $200/month, 80% gross margin, Customer Acquisition Cost (CAC) of $1,600, and 24-month average customer lifetime. What is the CAC Payback Period?',
    options: [
      { id: 'a', label: '10 months', detail: 'Monthly gross profit = $200 × 0.80 = $160; Payback = $1,600 / $160 = 10 months' },
      { id: 'b', label: '8 months', detail: 'Ignores 20% cost of goods sold (uses gross revenue instead of gross margin)' },
      { id: 'c', label: '24 months', detail: 'Represents lifetime, not payback period' },
      { id: 'd', label: '4 months', detail: 'Understates acquisition payback significantly' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'CAC Payback uses gross-margin-adjusted monthly revenue: $200 × 80% = $160/month, so $1,600 / $160 = 10 months (healthy <12 month SaaS benchmark).',
  }),
  makeMcq({
    id: 'mgmt-q2',
    skillTested: 'Marketing Analytics & Funnel Optimization',
    difficulty: 'Intermediate',
    title: 'Diagnosing High Ad Clicks with Low Trial-to-Paid Conversion',
    prompt:
      'A digital campaign achieves a strong 4.2% CTR and low cost-per-signup, yet 30-day trial-to-paid conversion drops from 18% to 7%. Which diagnostic action should come first?',
    options: [
      { id: 'a', label: 'Audit onboarding activation drop-off and cohort fit between ad promise and product experience', detail: 'Separates acquisition quality mismatch from in-product activation friction' },
      { id: 'b', label: 'Double top-of-funnel ad spend immediately', detail: 'Pours budget into a leaking conversion funnel' },
      { id: 'c', label: 'Stop tracking cohort retention metrics', detail: 'Removes visibility into root cause' },
      { id: 'd', label: 'Change brand logo color on the footer', detail: 'Cosmetic change unlikely to address an 11-point conversion drop' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'High CTR with falling trial-to-paid conversion signals either misaligned audience targeting or broken activation milestones; cohort funnel analysis pinpoints the exact drop step.',
  }),
  makeMcq({
    id: 'mgmt-q3',
    skillTested: 'Operations & Supply Chain Management',
    difficulty: 'Intermediate',
    title: 'Reducing Stockouts Without Bloating Working Capital',
    prompt:
      'An e-commerce operations team faces frequent stockouts on top-20% fast-moving SKUs while slow-moving SKUs sit unsold for 140 days. Which inventory policy resolves both issues?',
    options: [
      { id: 'a', label: 'Apply ABC-XYZ classification with tighter reorder points and safety stock on A-items, and lean replenishment on C-items', detail: 'Allocates working capital by demand velocity and variability' },
      { id: 'b', label: 'Increase safety stock uniformly by 50% across every SKU', detail: 'Bloats warehouse costs and obsolete slow-moving inventory' },
      { id: 'c', label: 'Eliminate safety stock completely on all items', detail: 'Worsens stockouts during supplier lead-time spikes' },
      { id: 'd', label: 'Order annually in one bulk batch for all categories', detail: 'Maximizes holding cost and markdown risk' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'ABC-XYZ segmentation focuses service levels and dynamic reorder points on high-value/high-velocity SKUs while liquidating or making-to-order slow movers.',
  }),
  makeMcq({
    id: 'mgmt-q4',
    skillTested: 'Human Resources & Organizational Management',
    difficulty: 'Foundational',
    title: 'Structured Competency Interviews vs. Unstructured Interviews',
    prompt:
      'Why do high-performing HR teams standardize role-specific rubrics and structured behavioral questions across all interviewers?',
    options: [
      { id: 'a', label: 'Improves predictive validity of job performance while reducing interviewer bias', detail: 'Evaluates every candidate consistently against job-critical competencies' },
      { id: 'b', label: 'Prevents candidates from asking questions about the role', detail: 'Good structured interviews still reserve time for candidate Q&A' },
      { id: 'c', label: 'Replaces onboarding and training plans', detail: 'Selection and onboarding are distinct processes' },
      { id: 'd', label: 'Guarantees zero voluntary attrition forever', detail: 'Retention also depends on culture, growth, and compensation' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Research in organizational psychology shows structured competency interviews with calibrated scoring rubrics have substantially higher predictive validity and fairness.',
  }),
];

const ARTS_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'arts-q1',
    skillTested: 'Content Writing & Editorial Strategy',
    difficulty: 'Foundational',
    title: 'Structuring High-Retention Long-Form Editorial Content',
    prompt:
      'You are writing a 1,200-word feature explainer for busy working professionals who skim on mobile. Which editorial structure maximizes comprehension and reader retention?',
    options: [
      { id: 'a', label: 'Lead with a crisp hook and clear thesis, use scannable H2/H3 subheadings, concrete examples, and active voice', detail: 'Respects reader intent while preserving analytical depth' },
      { id: 'b', label: 'Bury the core insight in the final paragraph after 600 words of abstract background', detail: 'Causes high bounce rates before readers reach value' },
      { id: 'c', label: 'Repeat target keywords identically in every sentence', detail: 'Hurts readability and violates modern editorial/SEO quality' },
      { id: 'd', label: 'Use passive academic jargon throughout with no section breaks', detail: 'Creates heavy cognitive friction for general readers' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Strong editorial writing aligns voice and hierarchy with the target audience: clear thesis upfront, purposeful subheadings, concrete evidence, and concise active sentences.',
  }),
  makeMcq({
    id: 'arts-q2',
    skillTested: 'Qualitative Research & Evidence Synthesis',
    difficulty: 'Intermediate',
    title: 'Eliminating Leading Bias in User/Policy Interviews',
    prompt:
      'A researcher studying remote-work productivity asks participants: "Don’t you agree that commuting wastes everyone’s time and lowers morale?" What methodological flaw does this introduce?',
    options: [
      { id: 'a', label: 'Leading question bias that nudges respondents toward a predetermined answer', detail: 'Should be reframed neutrally: "How does your commute affect your daily work routine?"' },
      { id: 'b', label: 'Excessive sample randomization', detail: 'This is a question-wording bias, not a sampling issue' },
      { id: 'c', label: 'Double-blind control distortion', detail: 'Not applicable to open-ended interview wording' },
      { id: 'd', label: 'Statistical overfitting', detail: 'Refers to quantitative modeling rather than interview phrasing' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Qualitative rigor requires neutral, open-ended prompts so participants share authentic lived experiences instead of confirming the researcher’s assumptions.',
  }),
  makeMcq({
    id: 'arts-q3',
    skillTested: 'Public Relations & Brand Communication',
    difficulty: 'Intermediate',
    format: 'problem-solving',
    title: 'Drafting a Transparent Crisis Communication Statement',
    prompt:
      'A consumer platform experiences a 4-hour billing outage affecting 12,000 customers. What belongs in the first official PR statement issued within the hour?',
    options: [
      { id: 'a', label: 'Clear acknowledgment of the issue, verified facts known so far, immediate customer remedy steps, and next update timestamp', detail: 'Builds trust through accountability and actionable clarity' },
      { id: 'b', label: 'Wait 5 days until every minor internal detail is finalized before saying anything', detail: 'Information vacuums fuel rumors and reputational damage' },
      { id: 'c', label: 'Blame customers for refreshing the checkout page', detail: 'Defensive tone escalates public backlash' },
      { id: 'd', label: 'Publish promotional discount banners ignoring the outage', detail: 'Appears tone-deaf during an active customer incident' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Effective crisis PR prioritizes speed, verified accuracy, empathy, concrete customer remediation, and a committed cadence for follow-up updates.',
  }),
  makeMcq({
    id: 'arts-q4',
    skillTested: 'Copyediting & Fact Verification',
    difficulty: 'Foundational',
    title: 'Primary vs. Secondary Source Verification in Journalism & Content',
    prompt:
      'While editing an article on youth employment trends, a draft cites a viral social media graphic claiming "65% of graduates switch careers in Year 1." What is the correct editorial step?',
    options: [
      { id: 'a', label: 'Trace and verify the original primary survey/report methodology before publishing, or remove the unverified statistic', detail: 'Protects publication credibility and factual accuracy' },
      { id: 'b', label: 'Publish the figure as fact because the graphic had 50,000 shares', detail: 'Popularity does not verify empirical accuracy' },
      { id: 'c', label: 'Change 65% to 60% to make it sound more realistic', detail: 'Altering figures is fabrication' },
      { id: 'd', label: 'Cite "Internet sources" without checking', detail: 'Violates editorial attribution standards' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Professional writers and editors always trace statistics back to primary institutional or peer-reviewed sources and verify sample scope and publication date.',
  }),
];

const LAW_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'law-q1',
    skillTested: 'Contract Law & Clause Analysis',
    difficulty: 'Intermediate',
    title: 'Limitation of Liability vs. Uncapped Indemnity Review',
    prompt:
      'Reviewing a SaaS vendor agreement for a corporate client, you spot an uncapped indemnification clause requiring the client to cover all third-party claims alongside a $5,000 cap on vendor liability. What is the key risk?',
    options: [
      { id: 'a', label: 'Asymmetric risk allocation exposing the client to unlimited financial liability while the vendor’s exposure is minimal', detail: 'Negotiate mutual caps, carve-outs for gross negligence/IP infringement, and reasonable fee multiples' },
      { id: 'b', label: 'Standard boilerplate that cannot legally be negotiated', detail: 'Indemnity and liability caps are routinely negotiated commercial terms' },
      { id: 'c', label: 'A criminal procedure violation', detail: 'Commercial SaaS liability allocation is a civil contract matter' },
      { id: 'd', label: 'An invalid governing-law clause', detail: 'Liability caps are separate from choice-of-law provisions' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Corporate counsel evaluate risk symmetry: uncapped indemnity on one party paired with a tiny liability cap on the other creates severe uninsurable exposure.',
  }),
  makeMcq({
    id: 'law-q2',
    skillTested: 'Legal Research & IRAC Reasoning',
    difficulty: 'Foundational',
    title: 'Applying the IRAC Framework to a Legal Memorandum',
    prompt:
      'In a structured legal research memo advising a client on a breach-of-contract dispute, what is the purpose of the "Application / Analysis" section in IRAC?',
    options: [
      { id: 'a', label: 'Map the specific facts of the client’s case directly onto each element of the governing legal rule, addressing counterarguments', detail: 'Connects precedent and statutory rules to concrete client facts' },
      { id: 'b', label: 'List every statute ever enacted without mentioning the client’s facts', detail: 'Fails to apply law to the dispute' },
      { id: 'c', label: 'State only a one-word "Yes" or "No" conclusion', detail: 'Omits legal reasoning and risk assessment' },
      { id: 'd', label: 'Exclude unfavorable precedent that weakens the client’s claim', detail: 'Objective memos must evaluate adverse authority honestly' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'IRAC (Issue, Rule, Application, Conclusion) hinges on rigorous Application — testing each legal element against concrete facts and counterarguments.',
  }),
  makeMcq({
    id: 'law-q3',
    skillTested: 'Corporate Governance & Compliance',
    difficulty: 'Intermediate',
    title: 'Related-Party Transaction (RPT) Disclosure & Board Approval',
    prompt:
      'A company director proposes awarding a major IT contract to a private firm owned by the director’s spouse. What corporate compliance procedure is required before execution?',
    options: [
      { id: 'a', label: 'Full conflict-of-interest disclosure, recusal of the interested director, arm’s-length benchmarking, and Audit Committee / Board approval', detail: 'Satisfies fiduciary duty and statutory RPT governance' },
      { id: 'b', label: 'Informal verbal agreement to save administrative time', detail: 'Breaches fiduciary duties and corporate law compliance' },
      { id: 'c', label: 'Splitting the invoice into smaller bills to hide the threshold', detail: 'Constitutes deliberate compliance evasion' },
      { id: 'd', label: 'Allowing the interested director to cast the deciding vote', detail: 'Violates conflict-of-interest recusal rules' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Related-party transactions require formal disclosure, recusal of conflicted directors, independent arm’s-length verification, and documented governance approval.',
  }),
];

const SCIENCE_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'sci-q1',
    skillTested: 'Experimental Design & Methodology',
    difficulty: 'Foundational',
    title: 'Controlling Confounding Variables in Lab Experiments',
    prompt:
      'A chemist tests a new catalyst at 60°C on Monday and compares it against a baseline catalyst tested at 45°C on Tuesday. Why is the conclusion invalid?',
    options: [
      { id: 'a', label: 'Temperature is an uncontrolled confounding variable that independently alters reaction rate', detail: 'Only one independent variable (catalyst type) should vary while temperature stays constant' },
      { id: 'b', label: 'Testing on two different weekdays violates thermodynamics', detail: 'Calendar day is not the causal confounder here' },
      { id: 'c', label: 'Catalysts only work at room temperature', detail: 'Incorrect — catalysts operate across wide temperature ranges' },
      { id: 'd', label: 'Baseline experiments never require temperature measurements', detail: 'Controls must record and match all ambient/operating parameters' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'By Arrhenius kinetics, a 15°C temperature increase dramatically speeds up reactions on its own; valid comparison requires holding temperature and concentration constant.',
  }),
  makeMcq({
    id: 'sci-q2',
    skillTested: 'Statistical Analysis & Hypothesis Testing',
    difficulty: 'Intermediate',
    title: 'Interpreting p-Value & Statistical Power Correctly',
    prompt:
      'A two-sample t-test comparing two agricultural fertilizer treatments yields p = 0.03 at α = 0.05. Which interpretation is statistically accurate?',
    options: [
      { id: 'a', label: 'If the null hypothesis of no difference were true, observing a difference at least this extreme has a 3% probability, so we reject H0 at α = 0.05', detail: 'Correct frequentist interpretation of p-value' },
      { id: 'b', label: 'There is a 97% probability that the fertilizer doubles crop yield', detail: 'p-value does not measure effect size or posterior probability of H1' },
      { id: 'c', label: 'There is a 3% chance the experiment had measurement error', detail: 'p-value assumes sampling variation, not lab instrument error' },
      { id: 'd', label: 'The null hypothesis is proven 100% false forever', detail: 'Statistical tests quantify evidence, not absolute proof' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'A p-value is P(data as extreme or more extreme | H0 is true). Rejecting H0 at α = 0.05 should always be paired with reporting effect size and confidence intervals.',
  }),
  makeMcq({
    id: 'sci-q3',
    skillTested: 'Laboratory QA/QC & Error Analysis',
    difficulty: 'Intermediate',
    title: 'Distinguishing Systematic Bias from Random Measurement Error',
    prompt:
      'An analytical balance produces five tightly clustered readings (10.42g, 10.41g, 10.42g, 10.43g, 10.42g) for a certified 10.00g calibration weight. How should this instrument behavior be classified?',
    options: [
      { id: 'a', label: 'High precision (low random error) but poor accuracy due to +0.42g systematic zero-offset bias', detail: 'Requires recalibration / taring rather than simply taking more replicates' },
      { id: 'b', label: 'High accuracy and low precision', detail: 'Readings are tight (precise) but systematically shifted from true value' },
      { id: 'c', label: 'Solved automatically by averaging 50 readings', detail: 'Averaging reduces random noise, NOT systematic calibration bias' },
      { id: 'd', label: 'Normal variation within 0.01g tolerance', detail: 'A +0.42g shift is a 4.2% systematic error' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Precision reflects repeatability; accuracy reflects closeness to the certified true value. Systematic offset errors require calibration, not repeated averaging.',
  }),
];

const BCA_IT_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'it-q1',
    skillTested: 'Database Management & SQL',
    difficulty: 'Foundational',
    title: 'Preventing Update Anomalies via Third Normal Form (3NF)',
    prompt:
      'An Orders table stores `order_id, customer_id, customer_name, customer_city, order_total`. Updating a customer’s city requires modifying hundreds of order rows. Which schema fix resolves this?',
    options: [
      { id: 'a', label: 'Move `customer_name` and `customer_city` into a `customers` table referenced by `customer_id` foreign key', detail: 'Eliminates transitive dependency and achieves 3NF' },
      { id: 'b', label: 'Store all customer details as a single comma-separated text column', detail: 'Violates First Normal Form (1NF) and breaks indexing' },
      { id: 'c', label: 'Delete the primary key constraint', detail: 'Destroys entity integrity' },
      { id: 'd', label: 'Duplicate the entire table weekly', detail: 'Multiplies storage and sync anomalies' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Separating customer attributes into a parent `customers` table eliminates redundant storage and update anomalies while enforcing referential integrity.',
  }),
  makeMcq({
    id: 'it-q2',
    skillTested: 'Cybersecurity Fundamentals',
    difficulty: 'Intermediate',
    title: 'Defending Web Applications Against SQL Injection',
    prompt:
      'A login query concatenates raw user input: `"SELECT * FROM users WHERE email = \'" + email + "\'"`. What is the industry-standard defense against SQL injection?',
    options: [
      { id: 'a', label: 'Use parameterized queries / prepared statements separating SQL structure from bound user data', detail: 'Prevents attacker input from being parsed as executable SQL commands' },
      { id: 'b', label: 'Hide the SQL error message in CSS', detail: 'Does not stop blind SQL injection execution' },
      { id: 'c', label: 'Limit password length to 8 characters', detail: 'Weakens security and does not prevent injection' },
      { id: 'd', label: 'Base64-encode the SQL string before running it', detail: 'Encoding is not parameterization' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Parameterized queries bind input strictly as data values, making it impossible for injected quotes or SQL keywords to alter query logic.',
  }),
  makeMcq({
    id: 'it-q3',
    skillTested: 'Web Development & Cloud Operations',
    difficulty: 'Intermediate',
    title: 'Diagnosing HTTP 502 Bad Gateway on a Cloud App',
    prompt:
      'Users visiting a newly deployed web application receive `502 Bad Gateway` from the reverse proxy (Nginx / Load Balancer). What is the most likely immediate cause?',
    options: [
      { id: 'a', label: 'The upstream application server crashed, is listening on the wrong port, or failed health checks', detail: '502 means the gateway received an invalid/no response from the backend service' },
      { id: 'b', label: 'The user typed the wrong password', detail: 'Auth failures return 401 Unauthorized' },
      { id: 'c', label: 'A CSS file has a typo', detail: 'Client-side styling bugs never cause 502 gateway errors' },
      { id: 'd', label: 'The requested page does not exist', detail: 'Missing routes return 404 Not Found' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'HTTP 502 indicates the reverse proxy or load balancer could not get a valid response from the upstream backend container/process.',
  }),
];

const GENERAL_NON_MEDICAL_QUESTIONS: AssessmentQuestion[] = [
  makeMcq({
    id: 'gen-q1',
    skillTested: 'Structured Problem Solving',
    difficulty: 'Foundational',
    title: 'Defining Measurable Success Criteria Before Project Execution',
    prompt:
      'Before launching a client deliverable or capstone project in your discipline, what makes a project brief actionable and verifiable?',
    options: [
      { id: 'a', label: 'Clear scope, target user/stakeholder needs, measurable KPIs/constraints, and defined deliverable milestones', detail: 'Aligns execution with verifiable outcomes' },
      { id: 'b', label: 'Vague high-level goals with no deadline or acceptance criteria', detail: 'Leads to scope creep and ambiguous evaluation' },
      { id: 'c', label: 'Skipping stakeholder requirements to start immediately', detail: 'Risks building the wrong solution' },
      { id: 'd', label: 'Copying an unrelated template without tailoring constraints', detail: 'Fails domain relevance' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Every professional discipline relies on well-scoped requirements, explicit constraints, and measurable acceptance criteria before execution.',
  }),
  makeMcq({
    id: 'gen-q2',
    skillTested: 'Data Literacy & Decision Making',
    difficulty: 'Intermediate',
    title: 'Separating Correlation from Causation in Field Reports',
    prompt:
      'An operational report notes that regions with higher marketing spend also have higher customer satisfaction scores and concludes that ad spend directly improves service quality. What critical check is missing?',
    options: [
      { id: 'a', label: 'Checking confounding factors (e.g., newer stores or better staffing in high-spend regions) and running controlled comparisons', detail: 'Correlation alone does not establish causal direction' },
      { id: 'b', label: 'Changing the chart from bars to a pie chart', detail: 'Visualization style does not fix flawed causal inference' },
      { id: 'c', label: 'Removing half the regions arbitrarily', detail: 'Cherry-picking introduces selection bias' },
      { id: 'd', label: 'Assuming causation whenever two metrics rise together', detail: 'Classic correlation-causation fallacy' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Sound analytical decisions test alternative explanations, confounders, and controlled experiments before claiming causal impact.',
  }),
  makeMcq({
    id: 'gen-q3',
    skillTested: 'Stakeholder Communication & Quality Review',
    difficulty: 'Foundational',
    title: 'Presenting Trade-Offs to Decision Makers',
    prompt:
      'When presenting a proposal with budget and timeline constraints to senior stakeholders, which communication approach earns the fastest buy-in?',
    options: [
      { id: 'a', label: 'Lead with the recommended option, compare 2–3 alternatives on cost/impact/risk, and state clear next actions', detail: 'Executive-ready structured decision framing' },
      { id: 'b', label: 'Present 45 slides of raw unformatted notes with no recommendation', detail: 'Overwhelms decision makers without clarity' },
      { id: 'c', label: 'Hide known risks so the proposal looks flawless', detail: 'Damages trust when risks surface later' },
      { id: 'd', label: 'Use unexplained insider jargon throughout', detail: 'Creates barriers across cross-functional teams' },
    ],
    correctOptionId: 'a',
    rubricExplanation:
      'Clear recommendation-first framing with honest risk/trade-off comparisons demonstrates professional readiness across every non-medical career path.',
  }),
];

/**
 * Returns instant curated domain-authentic assessment questions for any student profile
 * and selected track role. Strictly guarantees non-CSE students NEVER receive CSE/Full-Stack
 * questions unless they explicitly toggle into a software track.
 */
export function getCuratedAssessmentPackForProfile(
  identity: ResolvedAcademicIdentity,
  selectedRoleTitle?: string | null
): CuratedAssessmentPack {
  const roleText = (selectedRoleTitle || identity.targetCareerRole || '').toLowerCase();
  const discText = `${identity.displayDiscipline} ${identity.degree} ${identity.discipline}`.toLowerCase();
  const branch = identity.engineeringBranch;

  // 1. Role-driven explicit overrides (when student picks a specific track or cross-disciplinary role)
  if (/\b(embedded|vlsi|pcb|fpga|firmware|iot|rf|electronics|hardware|signal processing)\b/.test(roleText)) {
    return {
      domainKey: 'ece',
      domainTitle: 'Electronics, Embedded & Hardware Practical Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Circuit Analysis, Embedded C, Digital/VLSI, PCB Design & Sensors.`,
      modules: [
        'Circuit Analysis & Analog Electronics',
        'Microcontrollers & Embedded C',
        'Digital Electronics & VLSI Fundamentals',
        'PCB Design & Signal Integrity',
        'Sensors, Instrumentation & Communication Systems',
      ],
      questions: ECE_QUESTIONS,
    };
  }

  if (/\b(power systems|power electronics|electrical engineer|substation|plc|scada)\b/.test(roleText)) {
    return {
      domainKey: 'eee',
      domainTitle: 'Electrical & Power Systems Practical Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Power Electronics, Machines, Control Systems & Protection.`,
      modules: [
        'Power Electronics & Converters',
        'Electrical Circuit Theory & Power Systems',
        'Control Systems & PID Tuning',
        'Electrical Protection & Safety Standards',
      ],
      questions: EEE_QUESTIONS,
    };
  }

  if (/\b(mechanical|cad|cae|thermal|hvac|manufacturing|automobile|automotive)\b/.test(roleText)) {
    return {
      domainKey: 'mech',
      domainTitle: 'Mechanical Design & Manufacturing Practical Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Stress Analysis, CAD/GD&T, Thermodynamics & DFM.`,
      modules: [
        'Mechanics of Materials & Stress Analysis',
        'CAD & GD&T Engineering Drawing',
        'Thermodynamics & Heat Transfer',
        'Manufacturing Processes & DFM',
      ],
      questions: MECH_QUESTIONS,
    };
  }

  if (/\b(civil|structural|geotechnical|construction)\b/.test(roleText)) {
    return {
      domainKey: 'civil',
      domainTitle: 'Civil & Structural Engineering Practical Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Structural Analysis, RC Design, Geotech & CPM Planning.`,
      modules: [
        'Structural Analysis',
        'Reinforced Concrete & Building Codes',
        'Geotechnical Engineering',
        'Construction Planning & BIM',
      ],
      questions: CIVIL_QUESTIONS,
    };
  }

  if (/\b(financial|accountant|tax|audit|investment|equity|banking|fp&a|chartered accountant|cma|wealth)\b/.test(roleText)) {
    return {
      domainKey: 'commerce_finance',
      domainTitle: 'Finance, Accounting & Audit Practical Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Financial Ratios, Cash Flow, DCF Valuation & Internal Audit Controls.`,
      modules: [
        'Financial Statement & Ratio Analysis',
        'Accounting Principles & Cash Flow',
        'Valuation & Financial Modeling',
        'Auditing, Taxation & Internal Controls',
      ],
      questions: COMMERCE_QUESTIONS,
    };
  }

  if (/\b(business analyst|management|product manager|marketing|operations|supply chain|logistics|hr|human resources|brand|entrepreneur)\b/.test(roleText)) {
    return {
      domainKey: 'business_management',
      domainTitle: 'Business Strategy, Operations & Management Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Unit Economics, Funnel Analytics, Supply Chain & HR Competency.`,
      modules: [
        'Business Strategy & Unit Economics',
        'Marketing Analytics & Funnel Optimization',
        'Operations & Supply Chain Management',
        'Human Resources & Organizational Management',
      ],
      questions: MANAGEMENT_QUESTIONS,
    };
  }

  if (/\b(content writer|copywriter|editor|journalist|public relations|pr specialist|communications|policy|economist|social worker|writer|historian|psychologist)\b/.test(roleText)) {
    return {
      domainKey: 'arts_humanities',
      domainTitle: 'Editorial, Communication & Research Practical Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Content Strategy, Qualitative Research, Crisis PR & Fact Verification.`,
      modules: [
        'Content Writing & Editorial Strategy',
        'Qualitative Research & Evidence Synthesis',
        'Public Relations & Brand Communication',
        'Copyediting & Fact Verification',
      ],
      questions: ARTS_QUESTIONS,
    };
  }

  if (/\b(lawyer|legal|advocate|compliance|counsel|arbitration|judicial)\b/.test(roleText)) {
    return {
      domainKey: 'law_legal',
      domainTitle: 'Legal Analysis, Contracts & Compliance Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Contract Risk Review, IRAC Memoranda & Corporate Governance.`,
      modules: [
        'Contract Law & Clause Analysis',
        'Legal Research & IRAC Reasoning',
        'Corporate Governance & Compliance',
      ],
      questions: LAW_QUESTIONS,
    };
  }

  if (/\b(research scientist|research associate|physicist|chemist|statistician|mathematician|environmental|biotech|lab|geoscientist)\b/.test(roleText)) {
    return {
      domainKey: 'science_research',
      domainTitle: 'Scientific Methodology & Quantitative Analysis Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Experimental Design, Statistical Testing & Instrument QA/QC.`,
      modules: [
        'Experimental Design & Methodology',
        'Statistical Analysis & Hypothesis Testing',
        'Laboratory QA/QC & Error Analysis',
      ],
      questions: SCIENCE_QUESTIONS,
    };
  }

  if (/\b(cybersecurity|database administrator|dba|system administrator|network engineer|it support|cloud support|web developer|software developer)\b/.test(roleText) && identity.academicCategory === 'computer_it') {
    return {
      domainKey: 'computer_it',
      domainTitle: 'Computer Applications & IT Practical Assessment',
      domainSubtitle: `Tailored to ${selectedRoleTitle || identity.displayDiscipline} — Database Normalization, App Security & Cloud Troubleshooting.`,
      modules: [
        'Database Management & SQL',
        'Cybersecurity Fundamentals',
        'Web Development & Cloud Operations',
      ],
      questions: BCA_IT_QUESTIONS,
    };
  }

  // 2. Explicit Software/CSE/AI-ML/Data role check
  if (/\b(full-stack|fullstack|frontend|backend|software engineer|ai engineer|machine learning|data engineer|data scientist|devops|cloud engineer|mobile app|qa)\b/.test(roleText)) {
    const bucket = /data/.test(roleText)
      ? 'data-eng'
      : /backend|ai|machine learning|devops|cloud/.test(roleText)
        ? 'backend-ai'
        : 'fullstack';
    const qs = ASSESSMENT_QUESTIONS.filter((q) => q.roleIds.includes(bucket));
    return {
      domainKey: `software-${bucket}`,
      domainTitle: `${selectedRoleTitle || 'Software & Systems'} Practical Assessment`,
      domainSubtitle: `Applied coding, debugging, and architecture tasks calibrated to ${selectedRoleTitle || identity.displayDiscipline}.`,
      modules: Array.from(new Set(qs.map((q) => q.skillTested))),
      questions: qs,
    };
  }

  // 3. Profile branch / category fallback (STRICT: matches user's true branch or academic category!)
  if (branch === 'ece' || branch === 'inst' || branch === 'mechatronics' || /\bece\b|electronics/.test(discText)) {
    return {
      domainKey: 'ece',
      domainTitle: 'Electronics & Communication Practical Assessment',
      domainSubtitle: `Domain-calibrated hardware, circuits, embedded C, VLSI, and signal processing challenges for ${identity.displayDiscipline}.`,
      modules: Array.from(new Set(ECE_QUESTIONS.map((q) => q.skillTested))),
      questions: ECE_QUESTIONS,
    };
  }
  if (branch === 'eee') {
    return {
      domainKey: 'eee',
      domainTitle: 'Electrical & Electronics Practical Assessment',
      domainSubtitle: `Power electronics, electrical machines, protection relays, and control systems for ${identity.displayDiscipline}.`,
      modules: Array.from(new Set(EEE_QUESTIONS.map((q) => q.skillTested))),
      questions: EEE_QUESTIONS,
    };
  }
  if (branch === 'mech' || branch === 'aero') {
    return {
      domainKey: 'mech',
      domainTitle: `${identity.displayDiscipline} Practical Assessment`,
      domainSubtitle: `Mechanics of materials, CAD/GD&T, thermodynamics, and manufacturing DFM tasks.`,
      modules: Array.from(new Set(MECH_QUESTIONS.map((q) => q.skillTested))),
      questions: MECH_QUESTIONS,
    };
  }
  if (branch === 'civil') {
    return {
      domainKey: 'civil',
      domainTitle: 'Civil & Structural Practical Assessment',
      domainSubtitle: `Structural analysis, concrete codes, geotechnical design, and construction planning.`,
      modules: Array.from(new Set(CIVIL_QUESTIONS.map((q) => q.skillTested))),
      questions: CIVIL_QUESTIONS,
    };
  }
  if (branch === 'chem' || branch === 'biotech') {
    return {
      domainKey: 'science_research',
      domainTitle: `${identity.displayDiscipline} Practical Assessment`,
      domainSubtitle: `Process methodology, quantitative experimentation, statistics, and industrial QA/QC.`,
      modules: Array.from(new Set(SCIENCE_QUESTIONS.map((q) => q.skillTested))),
      questions: SCIENCE_QUESTIONS,
    };
  }
  if (branch === 'cse' || branch === 'ise') {
    const qs = ASSESSMENT_QUESTIONS.filter((q) => q.roleIds.includes(identity.legacyRoleBucket));
    return {
      domainKey: 'cse',
      domainTitle: `${identity.displayDiscipline} Practical Assessment`,
      domainSubtitle: `Applied software engineering, database design, APIs, and architecture verification.`,
      modules: Array.from(new Set(qs.map((q) => q.skillTested))),
      questions: qs,
    };
  }

  switch (identity.academicCategory) {
    case 'commerce_finance':
      return {
        domainKey: 'commerce_finance',
        domainTitle: 'Commerce & Finance Practical Assessment',
        domainSubtitle: `Financial statement diagnostics, cash flow reconciliation, valuation, and audit controls.`,
        modules: Array.from(new Set(COMMERCE_QUESTIONS.map((q) => q.skillTested))),
        questions: COMMERCE_QUESTIONS,
      };
    case 'business_management':
      return {
        domainKey: 'business_management',
        domainTitle: 'Business & Management Practical Assessment',
        domainSubtitle: `Unit economics, marketing funnels, supply chain optimization, and HR competency.`,
        modules: Array.from(new Set(MANAGEMENT_QUESTIONS.map((q) => q.skillTested))),
        questions: MANAGEMENT_QUESTIONS,
      };
    case 'arts_humanities':
    case 'media_communication':
    case 'social_sciences':
      return {
        domainKey: 'arts_humanities',
        domainTitle: 'Arts, Humanities & Communications Practical Assessment',
        domainSubtitle: `Editorial strategy, qualitative research methodology, PR crisis communication, and fact verification.`,
        modules: Array.from(new Set(ARTS_QUESTIONS.map((q) => q.skillTested))),
        questions: ARTS_QUESTIONS,
      };
    case 'law_legal':
      return {
        domainKey: 'law_legal',
        domainTitle: 'Law & Legal Studies Practical Assessment',
        domainSubtitle: `Contract analysis, IRAC legal reasoning, and corporate compliance.`,
        modules: Array.from(new Set(LAW_QUESTIONS.map((q) => q.skillTested))),
        questions: LAW_QUESTIONS,
      };
    case 'science_research':
    case 'agriculture_environment':
      return {
        domainKey: 'science_research',
        domainTitle: 'Science & Empirical Research Practical Assessment',
        domainSubtitle: `Experimental design, statistical inference, and quantitative QA/QC.`,
        modules: Array.from(new Set(SCIENCE_QUESTIONS.map((q) => q.skillTested))),
        questions: SCIENCE_QUESTIONS,
      };
    case 'computer_it':
      return {
        domainKey: 'computer_it',
        domainTitle: 'Computer Applications & IT Practical Assessment',
        domainSubtitle: `Relational database design, web security, and cloud troubleshooting.`,
        modules: Array.from(new Set(BCA_IT_QUESTIONS.map((q) => q.skillTested))),
        questions: BCA_IT_QUESTIONS,
      };
    default:
      return {
        domainKey: identity.academicCategory ?? 'general',
        domainTitle: `${identity.displayDiscipline} Applied Practical Assessment`,
        domainSubtitle: `Applied problem-solving, analytical reasoning, and stakeholder communication tailored to ${identity.targetCareerRole || identity.displayDiscipline}.`,
        modules: Array.from(new Set(GENERAL_NON_MEDICAL_QUESTIONS.map((q) => q.skillTested))),
        questions: GENERAL_NON_MEDICAL_QUESTIONS,
      };
  }
}

/**
 * Generates a truthful domain-authentic starter project matching the student's actual
 * branch/discipline and target role so Project Studio NEVER shows a CSE SaaS project to
 * an ECE, Mechanical, B.Com, BA, Law, or Science student.
 */
export function getDomainStarterProjectForProfile(
  identity: ResolvedAcademicIdentity
): RecommendedProject {
  const roleLabel = identity.targetCareerRole || identity.displayDiscipline;
  const branch = identity.engineeringBranch;
  const cat = identity.academicCategory;

  if (branch === 'ece' || /\b(embedded|vlsi|pcb|fpga|firmware|iot|electronics)\b/i.test(roleLabel)) {
    return {
      id: `proj-ece-${identity.legacyRoleBucket}`,
      roleId: identity.legacyRoleBucket,
      engineeringBranch: identity.displayDiscipline,
      targetGapSkill: 'Embedded Systems & Hardware Validation',
      title: 'Low-Power STM32 / ESP32 Environmental Telemetry & PCB Node',
      subtitle: `Design a 2-layer KiCad sensor board with interrupt-driven Embedded C firmware and UART/I2C diagnostics for ${roleLabel}.`,
      problemStatement:
        'Battery-powered industrial sensor nodes often suffer from noisy ADC readings, unbuffered I2C lines, and excessive active-mode current draw.',
      whyRecommended: `Directly builds employer-verified hardware, Embedded C, PCB decoupling, and sensor calibration proof for ${roleLabel} roles in ${identity.displayDiscipline}.`,
      skillsDeveloped: [
        'Embedded C & Interrupt Handling',
        'Circuit Analysis & Analog Conditioning',
        'KiCad PCB Layout & Decoupling',
        'I2C / SPI / UART Debugging',
        'Oscilloscope & Logic Analyzer Verification',
      ],
      difficulty: identity.skillLevel === 'Advanced' ? 'Advanced' : 'Intermediate',
      duration: '3 Weeks',
      estimatedHours: '20–26 hours',
      technologies: ['Embedded C', 'STM32 / ESP32', 'KiCad', 'LTspice', 'I2C / UART'],
      componentsToolsSoftware: ['STM32 / ESP32 Dev Board', 'BME280 / Temp Sensor', '100nF Decoupling Caps', 'KiCad 8', 'LTspice'],
      objectives: [
        'Simulate the analog sensor conditioning & power rail stability in LTspice.',
        'Implement non-blocking timer/ISR firmware in Embedded C with deep-sleep duty cycling.',
        'Produce a DRC-clean 2-layer KiCad schematic + PCB layout with proper ground plane and decoupling.',
        'Document oscilloscope/serial timing verification and power-budget calculations.',
      ],
      deliverables: [
        'LTspice simulation screenshots & component sizing sheet',
        'Clean Embedded C firmware repository with register/HAL comments',
        'KiCad schematic PDF, Gerber files, and BOM',
        'Hardware bring-up & power consumption test report',
      ],
      milestones: [
        { id: 'ece-m1', title: 'Schematic & Power Budget Simulation', weekRange: 'Week 1', description: 'Size voltage regulator, decoupling capacitors, and pull-up resistors in LTspice/KiCad.', completed: false },
        { id: 'ece-m2', title: 'Interrupt-Driven Sensor Firmware', weekRange: 'Week 2', description: 'Write volatile-safe ISR data acquisition and I2C/UART packet framing in Embedded C.', completed: false },
        { id: 'ece-m3', title: 'PCB Layout, DRC & Bring-Up Report', weekRange: 'Week 3', description: 'Complete 2-layer PCB routing, run DRC checks, and publish measured power/timing verification.', completed: false },
      ],
      evaluationCriteria: [
        { criterion: 'Circuit & Power Integrity', weight: '35%', benchmark: 'Correct current limits, decoupling placement, and voltage margins' },
        { criterion: 'Firmware Reliability', weight: '35%', benchmark: 'Non-blocking ISR handling, clean peripheral drivers, zero polling hangs' },
        { criterion: 'Validation Documentation', weight: '30%', benchmark: 'Reproducible schematic, BOM, and measured waveform/log proof' },
      ],
      imageUrl: ASSETS.projectArchitecture,
      status: 'Recommended',
    };
  }

  if (branch === 'mech' || /\b(mechanical|cad|cae|thermal|manufacturing|automobile)\b/i.test(roleLabel)) {
    return {
      id: `proj-mech-${identity.legacyRoleBucket}`,
      roleId: identity.legacyRoleBucket,
      engineeringBranch: identity.displayDiscipline,
      targetGapSkill: 'CAD, FEA & GD&T Manufacturing Design',
      title: 'Lightweight CNC-Manufacturable Suspension Bellcrank Assembly',
      subtitle: `Parametric 3D CAD design, static stress FEA, and ISO GD&T manufacturing drawing pack tailored to ${roleLabel}.`,
      whyRecommended: `Demonstrates end-to-end mechanical design rigor — load-path optimization, Factor of Safety verification, and CNC DFM — directly aligned with ${roleLabel}.`,
      skillsDeveloped: ['3D Parametric CAD', 'Static Stress & FEA Validation', 'GD&T & Fit Tolerancing', 'Design for Manufacturing (DFM)'],
      difficulty: identity.skillLevel === 'Advanced' ? 'Advanced' : 'Intermediate',
      duration: '3 Weeks',
      estimatedHours: '18–24 hours',
      technologies: ['SolidWorks / Fusion 360', 'ANSYS Static Structural', 'ISO GD&T', 'Al 6061-T6'],
      objectives: [
        'Model a parametric bellcrank and bearing mount with >= 2.5 static Factor of Safety.',
        'Run mesh-converged FEA under peak cornering and braking loads.',
        'Produce 2D manufacturing drawings with datum structure, bearing fits, and CNC corner radii.',
      ],
      deliverables: ['3D STEP & native CAD assembly', 'FEA stress/displacement & mass reduction report', 'GD&T 2D production drawing PDF'],
      milestones: [
        { id: 'mech-m1', title: 'Load Calculations & Concept CAD', weekRange: 'Week 1', description: 'Compute free-body reactions and build initial parametric CAD geometry.', completed: false },
        { id: 'mech-m2', title: 'FEA Optimization & Weight Reduction', weekRange: 'Week 2', description: 'Verify von Mises stress, deflection, and Factor of Safety across load cases.', completed: false },
        { id: 'mech-m3', title: 'GD&T Production Drawing & DFM Review', weekRange: 'Week 3', description: 'Add bearing interference fits, datums, and CNC tool-access fillets.', completed: false },
      ],
      evaluationCriteria: [
        { criterion: 'Structural Margin & FEA Rigor', weight: '40%', benchmark: 'Verified boundary conditions and FoS >= 2.5' },
        { criterion: 'GD&T & Manufacturability', weight: '35%', benchmark: 'Complete datums, bearing fits, and machinable pocket radii' },
        { criterion: 'Engineering Documentation', weight: '25%', benchmark: 'Clear hand-calculation cross-check and BOM' },
      ],
      imageUrl: ASSETS.projectArchitecture,
      status: 'Recommended',
    };
  }

  if (cat === 'commerce_finance' || /\b(financial|accountant|tax|audit|equity|banking|investment)\b/i.test(roleLabel)) {
    return {
      id: `proj-commerce-${identity.legacyRoleBucket}`,
      roleId: identity.legacyRoleBucket,
      engineeringBranch: identity.displayDiscipline,
      targetGapSkill: 'Financial Modeling & Statement Diagnostics',
      title: 'Three-Statement Financial Model, Ratio Audit & DCF Equity Memo',
      subtitle: `Build an investor-grade 5-year forecast, working-capital diagnostic, and valuation sensitivity pack for ${roleLabel}.`,
      whyRecommended: `Provides tangible, portfolio-ready proof of Excel modeling, accounting reconciliation, and valuation judgment sought by ${roleLabel} hiring managers.`,
      skillsDeveloped: ['3-Statement Financial Modeling', 'Liquidity & Profitability Ratios', 'DCF & WACC Valuation', 'Executive Financial Memo Writing'],
      difficulty: identity.skillLevel === 'Advanced' ? 'Advanced' : 'Intermediate',
      duration: '2–3 Weeks',
      estimatedHours: '16–22 hours',
      technologies: ['Microsoft Excel', 'Power BI / Charts', 'Annual Reports (10-K / Filings)', 'DCF Sensitivity Tables'],
      objectives: [
        'Extract 3 years of historical Income Statement, Balance Sheet, and Cash Flow data for a listed non-medical company.',
        'Build linked 5-year projections with working capital, CapEx, and debt schedules.',
        'Compute WACC, DCF Enterprise/Equity Value, and a 2-way sensitivity matrix.',
      ],
      deliverables: ['Dynamic linked Excel workbook (zero hardcoded outputs)', 'Ratio & cash-conversion diagnostic dashboard', '2-page investment/audit executive memo'],
      milestones: [
        { id: 'com-m1', title: 'Historical Normalization & Ratio Audit', weekRange: 'Week 1', description: 'Clean historical filings and compute liquidity, leverage, and ROIC trends.', completed: false },
        { id: 'com-m2', title: 'Linked 3-Statement Forecast Model', weekRange: 'Week 2', description: 'Link revenue drivers, working capital days, and balanced cash-flow statement.', completed: false },
        { id: 'com-m3', title: 'DCF Valuation & Executive Memo', weekRange: 'Week 3', description: 'Run WACC/terminal-growth sensitivity tables and write a crisp investment thesis.', completed: false },
      ],
      evaluationCriteria: [
        { criterion: 'Accounting Integrity', weight: '40%', benchmark: 'Balance sheet balances across all projected years with clean cash-flow links' },
        { criterion: 'Valuation & Sensitivity Rigor', weight: '35%', benchmark: 'Defensible WACC, growth assumptions, and scenario range' },
        { criterion: 'Executive Clarity', weight: '25%', benchmark: 'Decision-ready memo highlighting key risks and drivers' },
      ],
      imageUrl: ASSETS.projectArchitecture,
      status: 'Recommended',
    };
  }

  if (cat === 'arts_humanities' || cat === 'media_communication' || /\b(content writer|copywriter|editor|journalist|public relations|communications|policy)\b/i.test(roleLabel)) {
    return {
      id: `proj-arts-${identity.legacyRoleBucket}`,
      roleId: identity.legacyRoleBucket,
      engineeringBranch: identity.displayDiscipline,
      targetGapSkill: 'Editorial Strategy & Research-Backed Writing',
      title: 'Multi-Format Editorial & Brand Content Portfolio Campaign',
      subtitle: `Research, write, edit, and measure a cohesive content suite (long-form feature, thought-leadership piece, and PR brief) for ${roleLabel}.`,
      whyRecommended: `Showcases verifiable writing craft, primary-source research, audience targeting, and editorial polish expected from ${roleLabel} candidates.`,
      skillsDeveloped: ['Editorial & Long-Form Writing', 'Audience & Tone Calibration', 'Primary-Source Fact Verification', 'Content Strategy & SEO Hierarchy'],
      difficulty: identity.skillLevel === 'Advanced' ? 'Advanced' : 'Intermediate',
      duration: '2 Weeks',
      estimatedHours: '14–18 hours',
      technologies: ['Editorial Style Guide', 'Primary Source Research', 'SEO Content Briefs', 'Readability Audits'],
      objectives: [
        'Define reader persona, editorial voice guide, and search/distribution intent.',
        'Draft and rigorously copyedit a 1,500-word researched feature article with verified primary citations.',
        'Produce an accompanying executive summary, social thread, and press pitch.',
      ],
      deliverables: ['Content strategy & voice brief', 'Published-ready long-form feature with citation ledger', 'Multi-channel distribution & PR adaptation pack'],
      milestones: [
        { id: 'arts-m1', title: 'Audience Brief & Primary Research', weekRange: 'Week 1', description: 'Gather primary sources, outline thesis hierarchy, and define brand tone.', completed: false },
        { id: 'arts-m2', title: 'Drafting & Structural Copyediting', weekRange: 'Week 2', description: 'Write full feature, verify all statistics, and tighten flow and readability.', completed: false },
        { id: 'arts-m3', title: 'Multi-Channel Packaging & Portfolio Polish', weekRange: 'Week 2', description: 'Create PR pitch and editorial reflection note for recruiter review.', completed: false },
      ],
      evaluationCriteria: [
        { criterion: 'Clarity, Voice & Narrative Flow', weight: '40%', benchmark: 'Compelling hook, zero fluff, consistent audience-appropriate tone' },
        { criterion: 'Research & Factual Accuracy', weight: '35%', benchmark: 'All claims traced to credible primary sources' },
        { criterion: 'Strategic Packaging', weight: '25%', benchmark: 'Clear content brief, scannable hierarchy, and multi-channel fit' },
      ],
      imageUrl: ASSETS.projectArchitecture,
      status: 'Recommended',
    };
  }

  // Generic tailored non-CSE or CSE project using exact resolved role & discipline
  return {
    id: `proj-domain-${identity.academicCategory ?? 'custom'}`,
    roleId: identity.legacyRoleBucket,
    engineeringBranch: identity.displayDiscipline,
    targetGapSkill: `${roleLabel} Core Execution`,
    title: `${roleLabel} Applied Capstone & Portfolio Case Study`,
    subtitle: `End-to-end practical deliverable designed for ${identity.displayDiscipline} targeting ${roleLabel}.`,
    whyRecommended: `Builds verifiable practical proof directly aligned with your saved academic program (${identity.displayDiscipline}) and target role (${roleLabel}).`,
    skillsDeveloped: [
      `${roleLabel} Core Fundamentals`,
      'Applied Analysis & Problem Solving',
      'Industry Documentation & Quality Review',
      'Portfolio Presentation',
    ],
    difficulty: identity.skillLevel === 'Advanced' ? 'Advanced' : 'Intermediate',
    duration: '3 Weeks',
    estimatedHours: '18–24 hours',
    technologies: ['Domain Standard Toolkit', 'Analytical Worksheets', 'Portfolio Documentation'],
    objectives: [
      `Scope a realistic industry problem aligned with ${roleLabel}.`,
      'Execute calculations, prototypes, or structured analysis using standard domain methods.',
      'Validate quality against a rubric and publish a concise recruiter-ready case study.',
    ],
    deliverables: ['Problem brief & methodology plan', 'Core practical artifact / analysis pack', 'Verification & outcomes summary'],
    milestones: [
      { id: 'dom-m1', title: 'Scope, Constraints & Research Baseline', weekRange: 'Week 1', description: `Define measurable goals and domain standards for ${roleLabel}.`, completed: false },
      { id: 'dom-m2', title: 'Core Practical Build & Analysis', weekRange: 'Week 2', description: 'Produce the primary deliverable and self-audit against industry checklists.', completed: false },
      { id: 'dom-m3', title: 'Validation & Portfolio Presentation', weekRange: 'Week 3', description: 'Finalize evidence summary and submit for AI rubric verification.', completed: false },
    ],
    evaluationCriteria: [
      { criterion: 'Domain Rigor', weight: '40%', benchmark: `Accurate application of ${identity.displayDiscipline} fundamentals` },
      { criterion: 'Practical Deliverable Quality', weight: '35%', benchmark: 'Complete, reproducible work ready for technical/hiring review' },
      { criterion: 'Communication & Evidence', weight: '25%', benchmark: 'Clear rationale, trade-offs, and measurable outcomes' },
    ],
    imageUrl: ASSETS.projectArchitecture,
    status: 'Recommended',
  };
}

/**
 * Generates a domain-authentic 90-day starter roadmap for the student's actual profile
 * so RoadmapPage NEVER starts with CSE / React / PostgreSQL tasks for ECE / Mechanical / B.Com / BA users.
 */
export function getDomainStarterRoadmapForProfile(
  identity: ResolvedAcademicIdentity
): RoadmapPhase[] {
  const roleLabel = identity.targetCareerRole || identity.displayDiscipline;
  const pack = getCuratedAssessmentPackForProfile(identity, identity.targetCareerRole);
  const s1 = pack.modules[0] ?? `${identity.displayDiscipline} Fundamentals`;
  const s2 = pack.modules[1] ?? `${roleLabel} Core Practice`;
  const s3 = pack.modules[2] ?? 'Applied Problem Solving';
  const s4 = pack.modules[3] ?? 'Portfolio & Interview Verification';

  return [
    {
      id: 'phase-1',
      dayRange: 'Days 1–30',
      title: `Core ${identity.displayShortLabel} Foundations`,
      focusSummary: `Establish verified baseline mastery in ${s1} and ${s2} aligned with ${roleLabel}.`,
      milestoneTitle: 'Verified Foundation Baseline',
      milestoneOutcome: `Complete diagnostic practical assessment and foundational lab deliverables in ${s1}.`,
      tasks: [
        {
          id: 'p1-t1',
          title: `Master core principles & diagnostic checklist for ${s1}`,
          type: 'Concept',
          estimatedHours: '6h',
          skillFocus: s1,
          completed: false,
          status: 'not_started',
        },
        {
          id: 'p1-t2',
          title: `Complete hands-on practical exercise in ${s2}`,
          type: 'Lab',
          estimatedHours: '8h',
          skillFocus: s2,
          completed: false,
          status: 'not_started',
        },
        {
          id: 'p1-t3',
          title: `Take Practical Skill Assessment for ${roleLabel} (>=75% target)`,
          type: 'Verification',
          estimatedHours: '2h',
          skillFocus: s1,
          completed: false,
          status: 'not_started',
        },
      ],
    },
    {
      id: 'phase-2',
      dayRange: 'Days 31–60',
      title: `Applied ${roleLabel} Execution`,
      focusSummary: `Bridge theory to real-world execution through ${s3} and an industry-aligned capstone build.`,
      milestoneTitle: 'Portfolio Capstone v1',
      milestoneOutcome: `Deliver a verified practical project demonstrating ${s2} and ${s3}.`,
      tasks: [
        {
          id: 'p2-t1',
          title: `Solve intermediate applied case / workflow in ${s3}`,
          type: 'Lab',
          estimatedHours: '8h',
          skillFocus: s3,
          completed: false,
          status: 'not_started',
        },
        {
          id: 'p2-t2',
          title: `Build primary ${roleLabel} portfolio project milestones`,
          type: 'Project Build',
          estimatedHours: '14h',
          skillFocus: s2,
          completed: false,
          status: 'not_started',
        },
        {
          id: 'p2-t3',
          title: `Submit capstone deliverable for AI rubric evaluation`,
          type: 'Verification',
          estimatedHours: '3h',
          skillFocus: s3,
          completed: false,
          status: 'not_started',
        },
      ],
    },
    {
      id: 'phase-3',
      dayRange: 'Days 61–90',
      title: `Hiring & Interview Readiness for ${roleLabel}`,
      focusSummary: `Close remaining gaps in ${s4}, polish evidence-backed resume bullets, and pass final verification.`,
      milestoneTitle: `${roleLabel} Recruiter Ready`,
      milestoneOutcome: `Publish verified portfolio, updated resume, and high-confidence readiness report.`,
      tasks: [
        {
          id: 'p3-t1',
          title: `Deep-dive refinement & edge-case practice in ${s4}`,
          type: 'Lab',
          estimatedHours: '6h',
          skillFocus: s4,
          completed: false,
          status: 'not_started',
        },
        {
          id: 'p3-t2',
          title: `Align resume & portfolio artifacts with ${roleLabel} market benchmarks`,
          type: 'Project Build',
          estimatedHours: '4h',
          skillFocus: s4,
          completed: false,
          status: 'not_started',
        },
        {
          id: 'p3-t3',
          title: `Complete final adaptive reassessment & Career Readiness check`,
          type: 'Verification',
          estimatedHours: '3h',
          skillFocus: s4,
          completed: false,
          status: 'not_started',
        },
      ],
    },
  ];
}

/**
 * Generates domain-matched market benchmarks and job postings for non-engineering
 * disciplines as well as engineering branches so Market Trends NEVER shows software jobs
 * to B.Com, BA, BBA, Law, or Science students.
 */
export function getDomainMarketFallbackForProfile(identity: ResolvedAcademicIdentity): {
  skills: MarketSkillBenchmark[];
  postings: MarketJobPosting[];
  disciplineLabel: string;
} {
  const roleLabel = identity.targetCareerRole || identity.displayDiscipline;
  const cat = identity.academicCategory;

  if (cat === 'commerce_finance') {
    return {
      disciplineLabel: roleLabel,
      skills: [
        { skill: 'Financial Statement & Ratio Analysis', demandFrequency: 94, type: 'Technical', trendDelta: '+12%', priority: 'Critical' },
        { skill: 'Advanced Excel & Financial Modeling', demandFrequency: 96, type: 'Technical', trendDelta: '+10%', priority: 'Critical' },
        { skill: 'Accounting & Reporting Standards (IFRS/Ind AS)', demandFrequency: 89, type: 'Technical', trendDelta: '+8%', priority: 'Critical' },
        { skill: 'Direct & Indirect Taxation (GST / Corporate)', demandFrequency: 85, type: 'Technical', trendDelta: '+9%', priority: 'High' },
        { skill: 'Auditing & Internal Risk Controls', demandFrequency: 82, type: 'Technical', trendDelta: '+7%', priority: 'High' },
        { skill: 'Executive Financial Communication', demandFrequency: 78, type: 'Soft', trendDelta: '+6%', priority: 'High' },
      ],
      postings: [
        {
          id: 'com-job-1',
          roleId: identity.legacyRoleBucket,
          title: roleLabel || 'Junior Financial Analyst',
          company: 'Apex Capital & Advisory (Benchmark)',
          location: 'Mumbai / Bengaluru · Hybrid',
          workMode: 'Hybrid',
          compensationRange: '₹6.5L – ₹10.5L / $70k–$92k (Benchmark)',
          postedLabel: 'Commerce Benchmark',
          experienceLevel: 'Entry Level / Fresh Graduate',
          requiredSkills: ['Financial Statement & Ratio Analysis', 'Advanced Excel & Financial Modeling', 'Accounting & Reporting Standards (IFRS/Ind AS)'],
          niceToHaveSkills: ['Power BI', 'SQL for Finance'],
          summary: 'Build monthly variance reports, maintain 3-statement forecast models, and prepare management financial commentary.',
          sourceLabel: 'Commerce & Finance Benchmark',
        },
      ],
    };
  }

  if (cat === 'business_management') {
    return {
      disciplineLabel: roleLabel,
      skills: [
        { skill: 'Business Analytics & KPI Modeling', demandFrequency: 92, type: 'Technical', trendDelta: '+14%', priority: 'Critical' },
        { skill: 'Strategic Case & Unit Economics', demandFrequency: 89, type: 'Technical', trendDelta: '+11%', priority: 'Critical' },
        { skill: 'Marketing & Go-To-Market Execution', demandFrequency: 84, type: 'Technical', trendDelta: '+9%', priority: 'High' },
        { skill: 'Operations & Supply Chain Planning', demandFrequency: 81, type: 'Technical', trendDelta: '+10%', priority: 'High' },
        { skill: 'Stakeholder & Executive Presentation', demandFrequency: 90, type: 'Soft', trendDelta: '+7%', priority: 'Critical' },
      ],
      postings: [
        {
          id: 'mgmt-job-1',
          roleId: identity.legacyRoleBucket,
          title: roleLabel || 'Associate Business Analyst',
          company: 'Northstar Strategy Partners (Benchmark)',
          location: 'Gurugram / Hybrid',
          workMode: 'Hybrid',
          compensationRange: '₹7L – ₹12L / $74k–$98k (Benchmark)',
          postedLabel: 'Management Benchmark',
          experienceLevel: 'Entry Level / Graduate',
          requiredSkills: ['Business Analytics & KPI Modeling', 'Strategic Case & Unit Economics', 'Stakeholder & Executive Presentation'],
          niceToHaveSkills: ['Tableau / Power BI', 'SQL'],
          summary: 'Analyze commercial funnel KPIs, support pricing and operations trade-offs, and present recommendations to business leads.',
          sourceLabel: 'Management Discipline Benchmark',
        },
      ],
    };
  }

  if (cat === 'arts_humanities' || cat === 'media_communication' || cat === 'social_sciences') {
    return {
      disciplineLabel: roleLabel,
      skills: [
        { skill: 'Editorial & Persuasive Content Writing', demandFrequency: 95, type: 'Technical', trendDelta: '+13%', priority: 'Critical' },
        { skill: 'Primary Research & Fact Verification', demandFrequency: 91, type: 'Technical', trendDelta: '+9%', priority: 'Critical' },
        { skill: 'SEO & Content Architecture', demandFrequency: 86, type: 'Technical', trendDelta: '+15%', priority: 'High' },
        { skill: 'Brand Voice & Public Relations', demandFrequency: 82, type: 'Technical', trendDelta: '+8%', priority: 'High' },
        { skill: 'Qualitative Interviewing & Synthesis', demandFrequency: 80, type: 'Soft', trendDelta: '+10%', priority: 'High' },
      ],
      postings: [
        {
          id: 'arts-job-1',
          roleId: identity.legacyRoleBucket,
          title: roleLabel || 'Content Writer & Editorial Associate',
          company: 'Meridian Media & Publishing (Benchmark)',
          location: 'Remote / Hybrid',
          workMode: 'Remote',
          compensationRange: '₹4.5L – ₹8.5L / $58k–$78k (Benchmark)',
          postedLabel: 'Arts & Communications Benchmark',
          experienceLevel: 'Entry Level / 0–2 Years',
          requiredSkills: ['Editorial & Persuasive Content Writing', 'Primary Research & Fact Verification', 'SEO & Content Architecture'],
          niceToHaveSkills: ['CMS Workflows', 'PR & Brand Storytelling'],
          summary: 'Research, write, and copyedit high-clarity articles, whitepapers, and campaign narratives with strict editorial verification.',
          sourceLabel: 'Arts & Communications Benchmark',
        },
      ],
    };
  }

  if (cat === 'law_legal') {
    return {
      disciplineLabel: roleLabel,
      skills: [
        { skill: 'Contract Drafting & Clause Negotiation', demandFrequency: 93, type: 'Technical', trendDelta: '+11%', priority: 'Critical' },
        { skill: 'Legal Research & Case Analysis (IRAC)', demandFrequency: 92, type: 'Technical', trendDelta: '+8%', priority: 'Critical' },
        { skill: 'Corporate Governance & Regulatory Compliance', demandFrequency: 88, type: 'Technical', trendDelta: '+14%', priority: 'Critical' },
        { skill: 'Legal Writing & Client Advisory', demandFrequency: 90, type: 'Soft', trendDelta: '+7%', priority: 'High' },
      ],
      postings: [
        {
          id: 'law-job-1',
          roleId: identity.legacyRoleBucket,
          title: roleLabel || 'Junior Corporate Legal Associate',
          company: 'Veritas Legal & Advisory (Benchmark)',
          location: 'Mumbai / Delhi · Hybrid',
          workMode: 'Hybrid',
          compensationRange: '₹7L – ₹14L / $85k–$115k (Benchmark)',
          postedLabel: 'Legal Benchmark',
          experienceLevel: 'Entry Level / Law Graduate',
          requiredSkills: ['Contract Drafting & Clause Negotiation', 'Legal Research & Case Analysis (IRAC)', 'Corporate Governance & Regulatory Compliance'],
          niceToHaveSkills: ['IP Law', 'Data Privacy Compliance'],
          summary: 'Draft and redline commercial agreements, prepare statutory research memos, and support corporate compliance audits.',
          sourceLabel: 'Law & Legal Benchmark',
        },
      ],
    };
  }

  if (cat === 'science_research' || cat === 'agriculture_environment') {
    return {
      disciplineLabel: roleLabel,
      skills: [
        { skill: 'Experimental Design & Methodology', demandFrequency: 91, type: 'Technical', trendDelta: '+9%', priority: 'Critical' },
        { skill: 'Statistical Analysis & Python/R', demandFrequency: 93, type: 'Technical', trendDelta: '+15%', priority: 'Critical' },
        { skill: 'Laboratory QA/QC & Error Analysis', demandFrequency: 86, type: 'Technical', trendDelta: '+8%', priority: 'High' },
        { skill: 'Scientific Writing & Documentation', demandFrequency: 85, type: 'Soft', trendDelta: '+6%', priority: 'High' },
      ],
      postings: [
        {
          id: 'sci-job-1',
          roleId: identity.legacyRoleBucket,
          title: roleLabel || 'Junior Research & Quantitative Analyst',
          company: 'Vanguard Applied Sciences (Benchmark)',
          location: 'Bengaluru / Hyderabad · Hybrid',
          workMode: 'Hybrid',
          compensationRange: '₹6L – ₹10L / $68k–$90k (Benchmark)',
          postedLabel: 'Science Benchmark',
          experienceLevel: 'Entry Level / Graduate',
          requiredSkills: ['Experimental Design & Methodology', 'Statistical Analysis & Python/R', 'Laboratory QA/QC & Error Analysis'],
          niceToHaveSkills: ['MATLAB', 'Technical Publishing'],
          summary: 'Execute controlled experiments, validate measurement uncertainty, and build reproducible statistical analysis reports.',
          sourceLabel: 'Science & Research Benchmark',
        },
      ],
    };
  }

  if (identity.isEngineering && identity.engineeringBranch && identity.engineeringBranch !== 'cse' && identity.engineeringBranch !== 'ise') {
    const branchId = identity.engineeringBranch;
    const branchCatalog: Record<
      string,
      {
        skills: MarketSkillBenchmark[];
        company: string;
        location: string;
        comp: string;
        summary: string;
        niceToHave: string[];
      }
    > = {
      ece: {
        skills: [
          { skill: 'Embedded C & Microcontroller Firmware (STM32 / ARM)', demandFrequency: 94, type: 'Technical', trendDelta: '+15%', priority: 'Critical' },
          { skill: 'Digital Design & Verilog / SystemVerilog', demandFrequency: 90, type: 'Technical', trendDelta: '+13%', priority: 'Critical' },
          { skill: 'PCB Layout & Schematic Capture (KiCad / Altium)', demandFrequency: 86, type: 'Technical', trendDelta: '+10%', priority: 'High' },
          { skill: 'Communication Protocols (SPI, I2C, UART, CAN)', demandFrequency: 91, type: 'Technical', trendDelta: '+12%', priority: 'Critical' },
          { skill: 'Signal Processing & Oscilloscope Hardware Bring-Up', demandFrequency: 84, type: 'Technical', trendDelta: '+8%', priority: 'High' },
          { skill: 'Hardware-Software Debugging & Test Documentation', demandFrequency: 79, type: 'Soft', trendDelta: '+6%', priority: 'High' },
        ],
        company: 'SiliconCore Embedded Systems (Benchmark)',
        location: 'Bengaluru / Hyderabad · Hybrid',
        comp: '₹8L – ₹15L / $88k–$118k (Benchmark)',
        summary: 'Develop bare-metal and RTOS firmware, bring up custom PCBs with logic analyzers, and validate sensor and RF interfaces.',
        niceToHave: ['FreeRTOS', 'SPICE Simulation', 'FPGA Synthesis'],
      },
      eee: {
        skills: [
          { skill: 'Power Systems Analysis & Grid Protection', demandFrequency: 92, type: 'Technical', trendDelta: '+14%', priority: 'Critical' },
          { skill: 'Power Electronics & Motor Drive Inverters', demandFrequency: 90, type: 'Technical', trendDelta: '+16%', priority: 'Critical' },
          { skill: 'MATLAB / Simulink & ETAP Load-Flow Modeling', demandFrequency: 89, type: 'Technical', trendDelta: '+11%', priority: 'Critical' },
          { skill: 'PLC / SCADA & Industrial Control Systems', demandFrequency: 85, type: 'Technical', trendDelta: '+9%', priority: 'High' },
          { skill: 'Electrical Safety Standards (IEC / IEEE)', demandFrequency: 83, type: 'Technical', trendDelta: '+7%', priority: 'High' },
          { skill: 'Substation & Commissioning Root-Cause Reporting', demandFrequency: 78, type: 'Soft', trendDelta: '+6%', priority: 'High' },
        ],
        company: 'GridPulse Power & Drives (Benchmark)',
        location: 'Pune / Chennai · On-Site / Hybrid',
        comp: '₹7L – ₹13L / $82k–$110k (Benchmark)',
        summary: 'Model three-phase power networks, design inverter protection loops, and commission industrial electrical control panels.',
        niceToHave: ['EV Battery Management', 'AutoCAD Electrical', 'Relay Coordination'],
      },
      mech: {
        skills: [
          { skill: '3D CAD Modeling & Assemblies (SolidWorks / CATIA)', demandFrequency: 95, type: 'Technical', trendDelta: '+11%', priority: 'Critical' },
          { skill: 'FEA & Structural Simulation (ANSYS / Abaqus)', demandFrequency: 90, type: 'Technical', trendDelta: '+13%', priority: 'Critical' },
          { skill: 'GD&T (ASME Y14.5) & Tolerance Stack-Up Analysis', demandFrequency: 89, type: 'Technical', trendDelta: '+9%', priority: 'Critical' },
          { skill: 'DFM / DFA & CNC / Additive Manufacturing', demandFrequency: 85, type: 'Technical', trendDelta: '+12%', priority: 'High' },
          { skill: 'Thermodynamics, Heat Transfer & CFD Basics', demandFrequency: 82, type: 'Technical', trendDelta: '+8%', priority: 'High' },
          { skill: 'Design Reviews & Supplier Quality Collaboration', demandFrequency: 78, type: 'Soft', trendDelta: '+6%', priority: 'High' },
        ],
        company: 'Apex Precision Mobility & Robotics (Benchmark)',
        location: 'Pune / Bengaluru · On-Site / Hybrid',
        comp: '₹6.5L – ₹12.5L / $78k–$105k (Benchmark)',
        summary: 'Design lightweight mechanical sub-assemblies, validate structural margins via FEA, and release GD&T drawings for manufacturing.',
        niceToHave: ['FMEA', 'Sheet Metal & Injection Molding', 'MATLAB'],
      },
      civil: {
        skills: [
          { skill: 'Structural Analysis & Design (STAAD.Pro / ETABS)', demandFrequency: 93, type: 'Technical', trendDelta: '+12%', priority: 'Critical' },
          { skill: 'AutoCAD Civil 3D & BIM Modeling (Revit)', demandFrequency: 94, type: 'Technical', trendDelta: '+15%', priority: 'Critical' },
          { skill: 'Reinforced Concrete & Steel Codes (IS / ACI / Eurocode)', demandFrequency: 90, type: 'Technical', trendDelta: '+8%', priority: 'Critical' },
          { skill: 'Geotechnical & Foundation Load Evaluation', demandFrequency: 84, type: 'Technical', trendDelta: '+7%', priority: 'High' },
          { skill: 'Quantity Surveying, BOQ & Construction Scheduling', demandFrequency: 86, type: 'Technical', trendDelta: '+10%', priority: 'High' },
          { skill: 'Site Safety & Multi-Disciplinary Coordination', demandFrequency: 80, type: 'Soft', trendDelta: '+6%', priority: 'High' },
        ],
        company: 'Meridian Structural & Infrastructure (Benchmark)',
        location: 'Mumbai / Delhi NCR · Hybrid / Site',
        comp: '₹6L – ₹11.5L / $74k–$98k (Benchmark)',
        summary: 'Perform seismic and wind load analysis, coordinate BIM structural models, and prepare code-compliant reinforcement drawings.',
        niceToHave: ['Primavera P6', 'GIS Mapping', 'Green Building Standards'],
      },
    };

    const selected = branchCatalog[branchId] ?? {
      skills: [
        { skill: `${identity.displayShortLabel} Core Design & Modeling`, demandFrequency: 92, type: 'Technical' as const, trendDelta: '+11%', priority: 'Critical' as const },
        { skill: 'Engineering Simulation & Quantitative Verification', demandFrequency: 89, type: 'Technical' as const, trendDelta: '+12%', priority: 'Critical' as const },
        { skill: 'Industry Standards, Safety & QA/QC', demandFrequency: 86, type: 'Technical' as const, trendDelta: '+8%', priority: 'High' as const },
        { skill: 'Experimental Validation & Root-Cause Analysis', demandFrequency: 84, type: 'Technical' as const, trendDelta: '+9%', priority: 'High' as const },
        { skill: 'Technical Documentation & Design Reviews', demandFrequency: 79, type: 'Soft' as const, trendDelta: '+6%', priority: 'High' as const },
      ],
      company: `${identity.displayShortLabel} Systems Corp (Benchmark)`,
      location: 'Bengaluru / Pune · Hybrid',
      comp: '₹6.5L – ₹12L / $76k–$102k (Benchmark)',
      summary: `Apply ${identity.displayDiscipline} fundamentals, simulation tools, and industry standards to deliver verified engineering designs.`,
      niceToHave: ['MATLAB / Python', 'CAD / Simulation', 'Technical Reporting'],
    };

    return {
      disciplineLabel: roleLabel,
      skills: selected.skills,
      postings: [
        {
          id: `eng-${branchId}-job-1`,
          roleId: identity.legacyRoleBucket,
          title: roleLabel || `${identity.displayShortLabel} Engineer`,
          company: selected.company,
          location: selected.location,
          workMode: 'Hybrid',
          compensationRange: selected.comp,
          postedLabel: `${identity.displayShortLabel} Benchmark`,
          experienceLevel: 'Entry Level / Engineering Graduate',
          requiredSkills: selected.skills.slice(0, 3).map((s) => s.skill),
          niceToHaveSkills: selected.niceToHave,
          summary: selected.summary,
          sourceLabel: `${identity.displayShortLabel} Discipline Benchmark`,
        },
      ],
    };
  }

  if (cat && cat !== 'engineering' && cat !== 'computer_it') {
    return {
      disciplineLabel: roleLabel,
      skills: [
        { skill: `${identity.displayShortLabel} Applied Domain Mastery`, demandFrequency: 92, type: 'Technical', trendDelta: '+10%', priority: 'Critical' },
        { skill: 'Structured Research & Analytical Synthesis', demandFrequency: 88, type: 'Technical', trendDelta: '+9%', priority: 'Critical' },
        { skill: 'Portfolio Case Study & Deliverable Execution', demandFrequency: 86, type: 'Technical', trendDelta: '+11%', priority: 'High' },
        { skill: 'Stakeholder Communication & Presentation', demandFrequency: 84, type: 'Soft', trendDelta: '+7%', priority: 'High' },
      ],
      postings: [
        {
          id: `domain-${cat}-job-1`,
          roleId: identity.legacyRoleBucket,
          title: roleLabel || `${identity.displayShortLabel} Associate`,
          company: `${identity.displayShortLabel} Practice Group (Benchmark)`,
          location: 'Remote / Hybrid',
          workMode: 'Hybrid',
          compensationRange: 'Market-Aligned Entry Band (Benchmark)',
          postedLabel: `${identity.displayShortLabel} Benchmark`,
          experienceLevel: 'Entry Level / Graduate',
          requiredSkills: [
            `${identity.displayShortLabel} Applied Domain Mastery`,
            'Structured Research & Analytical Synthesis',
            'Portfolio Case Study & Deliverable Execution',
          ],
          niceToHaveSkills: ['Project Coordination', 'Domain Tooling'],
          summary: `Deliver verified ${identity.displayDiscipline} case work, domain analysis, and stakeholder-ready documentation.`,
          sourceLabel: `${identity.displayShortLabel} Discipline Benchmark`,
        },
      ],
    };
  }

  return {
    disciplineLabel: roleLabel,
    skills: MARKET_SKILLS_BY_ROLE[identity.legacyRoleBucket] ?? MARKET_SKILLS_BY_ROLE.fullstack,
    postings: MARKET_JOB_POSTINGS.filter((p) => p.roleId === identity.legacyRoleBucket),
  };
}
