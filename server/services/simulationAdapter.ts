/**
 * Pluggable Hardware & Circuit Simulation Adapter Registry + Progressive Component BOM
 *
 * Designed so real external simulation engines (Ngspice, LTspice bridge,
 * Wokwi MCU simulator, Verilator RTL simulator) can be connected cleanly via
 * environment configuration.
 *
 * HONESTY GUARANTEE:
 * SkillPilot NEVER fabricates or pretends to execute circuit/waveform simulations
 * when an actual simulation engine is not configured. Disconnected tools are
 * clearly labeled as `external_tool` with direct external launch links, starter
 * templates, and an explicit AI-assisted analytical review workflow.
 */

export interface SimulationAdapterStatus {
  id: 'ngspice' | 'wokwi' | 'ltspice' | 'verilator';
  name: string;
  domain: string;
  configured: boolean;
  status: 'connected' | 'external_tool' | 'not_connected';
  requiredEnvVar: string;
  notes: string;
  externalUrl: string;
  workflowHint: string;
  starterTemplate: string;
}

export interface CircuitComponentCatalogItem {
  id: string;
  name: string;
  category:
    | 'Passive'
    | 'Power & Prototyping'
    | 'Indicators & Switches'
    | 'Active & Analog'
    | 'Power Electronics'
    | 'Microcontrollers & Digital'
    | 'Sensors & Instrumentation';
  level: 'Foundational' | 'Intermediate' | 'Advanced';
  typicalSpecs: string;
  description: string;
  spicePrefix: string;
  topics: string[];
}

export const ELECTRONICS_COMPONENT_CATALOG: CircuitComponentCatalogItem[] = [
  // ── FOUNDATIONAL (Basic components only — clean & beginner-friendly) ──
  {
    id: 'resistor',
    name: 'Resistor (1/4W Carbon / Metal Film)',
    category: 'Passive',
    level: 'Foundational',
    typicalSpecs: '220Ω, 1kΩ, 10kΩ · 0.25W · ±5% / ±1%',
    description: 'Limits current through LEDs and forms basic voltage dividers and pull-up/pull-down networks.',
    spicePrefix: 'R',
    topics: ['all', 'led', 'divider', 'analog', 'digital', 'sensor', 'mcu'],
  },
  {
    id: 'led',
    name: 'Standard LED (5mm Red / Green)',
    category: 'Indicators & Switches',
    level: 'Foundational',
    typicalSpecs: 'Vf ≈ 2.0V, If = 10–20mA max',
    description: 'Visual indicator diode; always pair with a series current-limiting resistor.',
    spicePrefix: 'D',
    topics: ['all', 'led', 'divider', 'digital', 'mcu'],
  },
  {
    id: 'switch',
    name: 'Tactile Push-Button / Slide Switch (SPST)',
    category: 'Indicators & Switches',
    level: 'Foundational',
    typicalSpecs: '50mA @ 12V DC · Momentary or Latching',
    description: 'Controls circuit continuity or digital input logic states (use pull-up/down resistor to avoid floating input).',
    spicePrefix: 'S',
    topics: ['all', 'led', 'digital', 'mcu'],
  },
  {
    id: 'breadboard',
    name: 'Solderless Breadboard & Jumper Wires',
    category: 'Power & Prototyping',
    level: 'Foundational',
    typicalSpecs: '400 / 830 tie-points · Dual power rails',
    description: 'Reusable prototyping board with connected terminal strips and power/ground bus rails.',
    spicePrefix: 'X_BB',
    topics: ['all', 'led', 'divider', 'analog', 'digital', 'sensor', 'mcu'],
  },
  {
    id: 'capacitor-basic',
    name: 'Basic Capacitor (Ceramic / Electrolytic)',
    category: 'Passive',
    level: 'Foundational',
    typicalSpecs: '100nF ceramic, 10µF – 100µF electrolytic · 16V–50V',
    description: 'Stores charge for power rail decoupling, switch debouncing, and basic RC low-pass/high-pass filters.',
    spicePrefix: 'C',
    topics: ['all', 'divider', 'analog', 'power', 'sensor', 'mcu'],
  },
  {
    id: 'dc-supply',
    name: 'Battery / Bench DC Power Supply',
    category: 'Power & Prototyping',
    level: 'Foundational',
    typicalSpecs: '5V / 9V Battery or 0–12V Regulated Bench DC',
    description: 'Provides regulated DC voltage and common ground reference for basic circuits.',
    spicePrefix: 'V',
    topics: ['all', 'led', 'divider', 'analog', 'digital', 'power', 'sensor', 'mcu'],
  },
  {
    id: 'potentiometer',
    name: 'Potentiometer (10kΩ Linear Trim/Rotary)',
    category: 'Passive',
    level: 'Foundational',
    typicalSpecs: '10kΩ · 3-terminal adjustable divider',
    description: 'Variable resistor useful for analog tuning, brightness testing, and threshold adjustment.',
    spicePrefix: 'R_POT',
    topics: ['all', 'divider', 'analog', 'sensor', 'mcu'],
  },
  {
    id: 'sensor-basic',
    name: 'Basic Sensor (LDR Photoresistor / LM35 Temp)',
    category: 'Sensors & Instrumentation',
    level: 'Foundational',
    typicalSpecs: 'LDR 1kΩ–100kΩ · LM35 10mV/°C analog out',
    description: 'Simple light or temperature sensor for foundational voltage-divider and sensing exercises.',
    spicePrefix: 'X_SENS',
    topics: ['sensor', 'divider', 'analog', 'mcu'],
  },

  // ── INTERMEDIATE (Active devices, Op-Amps, Logic ICs, MCUs, Linear Regulation) ──
  {
    id: 'bjt',
    name: 'NPN / PNP BJT Transistor (2N2222 / BC547)',
    category: 'Active & Analog',
    level: 'Intermediate',
    typicalSpecs: 'Vce 40V, Ic 600mA, hFE ~100–300',
    description: 'Used for low-side load switching, small-signal amplification, and emitter-follower buffering.',
    spicePrefix: 'Q',
    topics: ['analog', 'power', 'mcu', 'led'],
  },
  {
    id: 'opamp',
    name: 'General-Purpose Op-Amp (LM358 / TL072)',
    category: 'Active & Analog',
    level: 'Intermediate',
    typicalSpecs: 'GBW 1–3MHz · Inverting / Non-inverting / Active Filter',
    description: 'Amplifies small analog sensor signals, builds active RC filters, and acts as a voltage comparator/buffer.',
    spicePrefix: 'XU',
    topics: ['analog', 'sensor', 'dsp', 'comm'],
  },
  {
    id: 'logic-ic',
    name: '74HCxx CMOS Logic Gate / Flip-Flop IC',
    category: 'Microcontrollers & Digital',
    level: 'Intermediate',
    typicalSpecs: '74HC00 / 74HC04 / 74HC74 · 2V–6V Vcc',
    description: 'Discrete combinational logic gates and D flip-flops for synchronous counters and digital logic labs.',
    spicePrefix: 'U_DIG',
    topics: ['digital', 'vlsi'],
  },
  {
    id: 'timer-555',
    name: '555 Precision Timer IC (NE555 / TLC555)',
    category: 'Active & Analog',
    level: 'Intermediate',
    typicalSpecs: '4.5V–15V · Astable clock / Monostable pulse',
    description: 'Generates square-wave clock pulses, PWM duty cycles, and timed delays with RC networks.',
    spicePrefix: 'U_555',
    topics: ['analog', 'digital', 'led'],
  },
  {
    id: 'diode-rectifier',
    name: 'Signal / Rectifier Diode (1N4148 / 1N4007)',
    category: 'Active & Analog',
    level: 'Intermediate',
    typicalSpecs: 'Vf ≈ 0.7V · Reverse protection & flyback',
    description: 'Rectification, reverse-polarity protection, clamping, and basic inductive flyback suppression.',
    spicePrefix: 'D',
    topics: ['analog', 'power'],
  },
  {
    id: 'ldo',
    name: '3.3V / 5V LDO Voltage Regulator (AMS1117 / LM7805)',
    category: 'Power Electronics',
    level: 'Intermediate',
    typicalSpecs: 'Up to 800mA–1A · Input/Output decoupling required',
    description: 'Steps down higher DC voltage to a clean regulated rail for logic ICs and microcontrollers.',
    spicePrefix: 'XU',
    topics: ['power', 'mcu', 'analog'],
  },
  {
    id: 'arduino',
    name: 'Arduino Uno (ATmega328P MCU)',
    category: 'Microcontrollers & Digital',
    level: 'Intermediate',
    typicalSpecs: '5V GPIO, 10-bit ADC, 16MHz, UART/I2C/SPI/PWM',
    description: 'Accessible 8-bit microcontroller board for GPIO, ADC sensing, PWM control, and serial debugging.',
    spicePrefix: 'U_MCU',
    topics: ['mcu', 'sensor', 'digital'],
  },
  {
    id: 'sensor-intermediate',
    name: 'Digital Sensor Module (HC-SR04 / DHT22 / I2C IMU)',
    category: 'Sensors & Instrumentation',
    level: 'Intermediate',
    typicalSpecs: 'Pulse-width or I2C/1-Wire digital interface',
    description: 'Interfaced via microcontroller timers or I2C bus with pull-up resistors and level matching.',
    spicePrefix: 'X_SENS',
    topics: ['mcu', 'sensor'],
  },

  // ── ADVANCED (Power Electronics, High-Speed MCUs, FPGA/VLSI, Precision Instrumentation) ──
  {
    id: 'mosfet',
    name: 'N-Channel Power MOSFET (IRLZ44N / AO3400)',
    category: 'Power Electronics',
    level: 'Advanced',
    typicalSpecs: 'Logic-level Vgs(th), low Rds(on), gate resistor needed',
    description: 'High-efficiency power switching for DC-DC converters, motor drives, and PWM high-current loads.',
    spicePrefix: 'M',
    topics: ['power', 'vlsi', 'mcu'],
  },
  {
    id: 'inductor',
    name: 'Shielded Power Inductor',
    category: 'Power Electronics',
    level: 'Advanced',
    typicalSpecs: '10µH – 470µH · 2A–5A Isat · Low DCR',
    description: 'Energy storage element for switching buck/boost converters and RF/EMI LC filters.',
    spicePrefix: 'L',
    topics: ['power', 'comm', 'analog'],
  },
  {
    id: 'schottky',
    name: 'Schottky Freewheeling Diode (1N5819 / SS34)',
    category: 'Power Electronics',
    level: 'Advanced',
    typicalSpecs: 'Vf ~0.35V · Ultra-fast switching recovery',
    description: 'Minimizes conduction and reverse-recovery losses in high-frequency switching regulators.',
    spicePrefix: 'D',
    topics: ['power'],
  },
  {
    id: 'buck',
    name: 'Switching Buck/Boost Regulator IC (LM2596 / MP1584)',
    category: 'Power Electronics',
    level: 'Advanced',
    typicalSpecs: 'Vin 7–36V · PWM 150kHz–1MHz · Feedback divider',
    description: 'High-efficiency DC-DC step-down/step-up controller requiring careful inductor and layout loop sizing.',
    spicePrefix: 'XU',
    topics: ['power', 'pcb'],
  },
  {
    id: 'esp32',
    name: 'ESP32 DevKit (Dual-Core 3.3V Wi-Fi/BLE MCU)',
    category: 'Microcontrollers & Digital',
    level: 'Advanced',
    typicalSpecs: '3.3V-only GPIO, 12-bit ADC, SPI/I2C/UART/PWM/RTOS',
    description: '32-bit wireless SoC requiring strict 3.3V logic protection, brownout decoupling, and RTOS task design.',
    spicePrefix: 'U_MCU',
    topics: ['mcu', 'comm', 'sensor', 'pcb'],
  },
  {
    id: 'stm32',
    name: 'STM32F4 / ARM Cortex-M4 MCU',
    category: 'Microcontrollers & Digital',
    level: 'Advanced',
    typicalSpecs: '3.3V, DMA, 12-bit ADC, CAN/SPI/Advanced Timers',
    description: 'Industrial-grade ARM microcontroller for real-time DSP, DMA acquisition, and bare-metal firmware.',
    spicePrefix: 'U_MCU',
    topics: ['mcu', 'dsp', 'pcb'],
  },
  {
    id: 'fpga',
    name: 'FPGA / Verilog RTL Target (Artix-7 / iCE40)',
    category: 'Microcontrollers & Digital',
    level: 'Advanced',
    typicalSpecs: 'Synthesizable Verilog/SystemVerilog FSM & STA',
    description: 'Reconfigurable digital fabric for pipelined datapaths, synchronous FSMs, and timing-closure labs.',
    spicePrefix: 'U_FPGA',
    topics: ['vlsi', 'digital', 'dsp'],
  },
  {
    id: 'sensor-precision',
    name: 'Instrumentation Amp + RTD PT100 / Hall Current Sensor',
    category: 'Sensors & Instrumentation',
    level: 'Advanced',
    typicalSpecs: 'INA128 + Wheatstone bridge or isolated shunt',
    description: 'High-CMRR differential sensing stage for noisy industrial or low-millivolt analog measurements.',
    spicePrefix: 'X_SENS',
    topics: ['sensor', 'analog', 'pcb'],
  },
  {
    id: 'adc-ref',
    name: 'Precision 2.5V Vref & Anti-Aliasing Filter Stage',
    category: 'Sensors & Instrumentation',
    level: 'Advanced',
    typicalSpecs: '2.500V ±0.1% Vref · Nyquist fc < fs/2',
    description: 'Ensures accurate ADC full-scale conversion and prevents spectral aliasing above Nyquist.',
    spicePrefix: 'X_REF',
    topics: ['dsp', 'analog', 'sensor', 'pcb'],
  },
];

export function getSimulationAdaptersStatus(): {
  anyEngineConnected: boolean;
  mode: string;
  adapters: SimulationAdapterStatus[];
} {
  const ngspiceConfigured = Boolean(process.env.NGSPICE_RUNNER_URL?.trim());
  const wokwiConfigured = Boolean(process.env.WOKWI_API_TOKEN?.trim());
  const ltspiceConfigured = Boolean(process.env.LTSPICE_BRIDGE_URL?.trim());
  const verilatorConfigured = Boolean(process.env.VERILATOR_RUNNER_URL?.trim());

  const adapters: SimulationAdapterStatus[] = [
    {
      id: 'ngspice',
      name: 'NGSPICE',
      domain: 'Analog, DC/AC, RC/RLC & SPICE Netlist Analysis',
      configured: ngspiceConfigured,
      status: ngspiceConfigured ? 'connected' : 'external_tool',
      requiredEnvVar: 'NGSPICE_RUNNER_URL',
      notes: ngspiceConfigured
        ? 'Connected via NGSPICE_RUNNER_URL for server-side SPICE execution.'
        : 'External Tool (not connected live). Load a SPICE starter netlist below, run it externally in Ngspice/Falstad if desired, and paste your netlist + outputs here for AI analytical review.',
      externalUrl: 'https://ngspice.sourceforge.io/',
      workflowHint:
        'Use the starter SPICE netlist below or export a .cir/.net netlist from Ngspice, then submit it for AI-assisted analytical review.',
      starterTemplate: `* Basic RC Low-Pass Filter & Voltage Divider (NGSPICE)
Vin in 0 DC 5 AC 1
R1 in out 1k
C1 out 0 100n
.ac dec 20 10 100k
.op
.end`,
    },
    {
      id: 'wokwi',
      name: 'WOKWI',
      domain: 'Arduino, ESP32 & Embedded Circuit Prototyping',
      configured: wokwiConfigured,
      status: wokwiConfigured ? 'connected' : 'external_tool',
      requiredEnvVar: 'WOKWI_API_TOKEN',
      notes: wokwiConfigured
        ? 'Connected via WOKWI_API_TOKEN.'
        : 'External Browser Simulator (not embedded live). Open Wokwi in a new tab to build and simulate your Arduino/ESP32 wiring, then paste your pinout, code, and serial logs here for AI analytical review.',
      externalUrl: 'https://wokwi.com/projects/new/arduino-uno',
      workflowHint:
        'Launch Wokwi in a new tab to test your breadboard wiring and firmware, then paste your wiring summary, sketch, and Serial Monitor output into the editor below.',
      starterTemplate: `// Wokwi Arduino Uno Starter — LED Current-Limiting & Button Input
// Wiring: Pin 2 -> Pushbutton -> GND (INPUT_PULLUP); Pin 13 -> 220 Ohm -> LED -> GND
const int BTN_PIN = 2;
const int LED_PIN = 13;

void setup() {
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  bool pressed = (digitalRead(BTN_PIN) == LOW);
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
  delay(20);
}`,
    },
    {
      id: 'ltspice',
      name: 'LTSPICE',
      domain: 'Desktop Schematic Capture & Waveform Verification',
      configured: ltspiceConfigured,
      status: ltspiceConfigured ? 'connected' : 'external_tool',
      requiredEnvVar: 'LTSPICE_BRIDGE_URL',
      notes: ltspiceConfigured
        ? 'Connected via LTSPICE_BRIDGE_URL.'
        : 'External Desktop Tool (not connected live). Export your LTspice .net netlist or upload a schematic/waveform PNG/JPG screenshot below for multimodal AI analytical review.',
      externalUrl:
        'https://www.analog.com/en/resources/design-tools-and-calculators/ltspice-simulator.html',
      workflowHint:
        'In LTspice, go to View -> SPICE Netlist to copy your circuit text, or export a schematic/waveform screenshot and upload it below.',
      starterTemplate: `* LTspice Non-Inverting Op-Amp Stage (Gain = 1 + R2/R1 = 11)
V1 in 0 SIN(0 0.1 1k)
Vpos vcc 0 12
Vneg vee 0 -12
R1 fb 0 1k
R2 out fb 10k
XU1 in fb vcc vee out LM358
.tran 0 5m 0 10u
.end`,
    },
    {
      id: 'verilator',
      name: 'VERILATOR',
      domain: 'VLSI, Digital Logic & Verilog / SystemVerilog RTL',
      configured: verilatorConfigured,
      status: verilatorConfigured ? 'connected' : 'external_tool',
      requiredEnvVar: 'VERILATOR_RUNNER_URL',
      notes: verilatorConfigured
        ? 'Connected via VERILATOR_RUNNER_URL.'
        : 'External RTL Tool (not connected live). Run Verilog/SystemVerilog testbenches externally on EDA Playground or local Verilator, then paste your RTL module and simulation log here for AI timing & synthesis review.',
      externalUrl: 'https://www.edaplayground.com/',
      workflowHint:
        'Load the Verilog starter template below or test it on EDA Playground, then submit your RTL + waveform/testbench output for AI-assisted analytical review.',
      starterTemplate: `// Synchronous 4-Bit Counter with Active-Low Reset (Verilog RTL)
module counter_4bit (
  input  wire       clk,
  input  wire       rst_n,
  input  wire       en,
  output reg  [3:0] count
);
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n)
      count <= 4'd0;
    else if (en)
      count <= count + 4'd1;
  end
endmodule`,
    },
  ];

  const anyEngineConnected = adapters.some((a) => a.configured);
  return {
    anyEngineConnected,
    mode: anyEngineConnected
      ? 'External Simulation Adapter Connected'
      : 'AI-Assisted Analytical Review (External Simulators Not Connected Live)',
    adapters,
  };
}
