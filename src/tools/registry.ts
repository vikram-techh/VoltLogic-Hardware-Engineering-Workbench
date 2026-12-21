import {
  Activity,
  Binary,
  CircuitBoard,
  Cpu,
  Gauge,
  Grid3X3,
  Lightbulb,
  Palette,
  Sliders,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type ToolId =
  | 'home'
  | '555'
  | 'resistor'
  | 'kmap'
  | 'ohms'
  | 'divider'
  | 'led'
  | 'rc'
  | 'base'
  | 'pcb';

export interface ToolMeta {
  id: ToolId;
  name: string;
  shortName: string;
  route: string;
  category: 'Bench' | 'Timing & Signal' | 'Digital Logic' | 'Analog & Power' | 'Layout';
  description: string;
  icon: LucideIcon;
  keywords: string[];
  accent: 'cyan' | 'emerald' | 'amber';
}

export const TOOLS: ToolMeta[] = [
  {
    id: 'home',
    name: 'Workbench Overview',
    shortName: 'Workbench',
    route: '/bench',
    category: 'Bench',
    description: 'Flagship command hub with live visualizers, pinned favorites, and quick presets.',
    icon: CircuitBoard,
    keywords: ['home', 'overview', 'dashboard', 'bench', 'voltlogic'],
    accent: 'cyan',
  },
  {
    id: '555',
    name: '555 Timer & CRT Scope',
    shortName: '555 Timer',
    route: '/tools/555-timer',
    category: 'Timing & Signal',
    description: 'Astable/Monostable calculator with live scrolling phosphor CRT oscilloscope and timebase zoom.',
    icon: Activity,
    keywords: ['555', 'oscillator', 'oscilloscope', 'crt', 'pwm', 'astable', 'monostable', 'square wave', 'timer', 'frequency', 'duty cycle'],
    accent: 'emerald',
  },
  {
    id: 'resistor',
    name: 'Resistor Color Code',
    shortName: 'Resistors',
    route: '/tools/resistor-code',
    category: 'Analog & Power',
    description: '3D cylindrical shaded SVG resistor with 4/5/6-band color transitions and reverse E24 lookup.',
    icon: Palette,
    keywords: ['resistor', 'color code', 'band', 'ohm', 'tolerance', 'ppm', 'e12', 'e24', 'pullup'],
    accent: 'amber',
  },
  {
    id: 'kmap',
    name: 'Karnaugh Map Solver',
    shortName: 'K-Map Solver',
    route: '/tools/kmap-solver',
    category: 'Digital Logic',
    description: '2/3/4-var Quine-McCluskey minimizer with animated loops and hover-to-loop equation highlighting.',
    icon: Grid3X3,
    keywords: ['kmap', 'karnaugh', 'boolean', 'sop', 'pos', 'minterm', 'maxterm', 'logic', 'simplify', 'quine'],
    accent: 'cyan',
  },
  {
    id: 'ohms',
    name: "Ohm's Law & Power",
    shortName: "Ohm's Law",
    route: '/tools/ohms-law',
    category: 'Analog & Power',
    description: 'Solve V, I, R, and P from any two known values with live current-flow schematic and E24 wattage check.',
    icon: Zap,
    keywords: ['ohm', 'voltage', 'current', 'power', 'watt', 'amp', 'resistance'],
    accent: 'cyan',
  },
  {
    id: 'divider',
    name: 'Voltage Divider',
    shortName: 'V-Divider',
    route: '/tools/voltage-divider',
    category: 'Analog & Power',
    description: 'Unloaded and loaded divider solver with tolerance corners, E24 ratio finder, and node probes.',
    icon: Sliders,
    keywords: ['voltage divider', 'r1', 'r2', 'load', 'vout', 'attenuator', 'adc', 'sensor'],
    accent: 'emerald',
  },
  {
    id: 'led',
    name: 'LED Resistor Calc',
    shortName: 'LED Calc',
    route: '/tools/led-resistor',
    category: 'Analog & Power',
    description: 'Single, series, and parallel LED array resistor sizing with color presets and power derating.',
    icon: Lightbulb,
    keywords: ['led', 'diode', 'series', 'resistor', 'forward voltage', 'brightness', 'array'],
    accent: 'amber',
  },
  {
    id: 'rc',
    name: 'RC Filter & Bode Plot',
    shortName: 'RC Filter',
    route: '/tools/rc-filter',
    category: 'Timing & Signal',
    description: 'Cutoff frequency, time constant tau, interactive Bode magnitude plot, and step response curve.',
    icon: Gauge,
    keywords: ['rc', 'filter', 'bode', 'low pass', 'high pass', 'cutoff', 'tau', 'capacitor', 'time constant'],
    accent: 'cyan',
  },
  {
    id: 'base',
    name: 'Number Base & Bitwise',
    shortName: 'Bitwise Lab',
    route: '/tools/number-base',
    category: 'Digital Logic',
    description: 'Sync binary LED bit toggles, hex, decimal, octal, signed integers, and bitwise logic operations.',
    icon: Binary,
    keywords: ['binary', 'hex', 'decimal', 'octal', 'bitwise', 'xor', 'and', 'or', 'shift', 'twos complement'],
    accent: 'emerald',
  },
  {
    id: 'pcb',
    name: 'PCB Trace Width',
    shortName: 'PCB Trace',
    route: '/tools/pcb-trace',
    category: 'Layout',
    description: 'IPC-2221 trace width estimator with copper weight, temperature rise, voltage drop, and cross-section SVG.',
    icon: Cpu,
    keywords: ['pcb', 'trace', 'ipc', '2221', 'copper', 'oz', 'mil', 'current', 'width', 'drop'],
    accent: 'cyan',
  },
];

export interface CommandPreset {
  id: string;
  toolId: ToolId;
  title: string;
  subtitle: string;
  params: Record<string, string>;
}

export const COMMAND_PRESETS: CommandPreset[] = [
  {
    id: '555-1khz',
    toolId: '555',
    title: '555 Timer: 1 kHz Audio Tone',
    subtitle: 'Astable · Ra 1 kΩ, Rb 6.8 kΩ, C 100 nF',
    params: { mode: 'astable', ra: '1000', rb: '6800', c: '1e-7' },
  },
  {
    id: '555-1hz',
    toolId: '555',
    title: '555 Timer: 1 Hz LED Blinker',
    subtitle: 'Astable · Ra 1 kΩ, Rb 68 kΩ, C 10 µF',
    params: { mode: 'astable', ra: '1000', rb: '68000', c: '0.00001' },
  },
  {
    id: '555-38khz',
    toolId: '555',
    title: '555 Timer: 38 kHz IR Carrier',
    subtitle: 'Astable · Ra 1 kΩ, Rb 1.8 kΩ, C 8.2 nF',
    params: { mode: 'astable', ra: '1000', rb: '1800', c: '8.2e-9' },
  },
  {
    id: 'res-4k7',
    toolId: 'resistor',
    title: 'Resistor: 4.7 kΩ I2C Pull-Up',
    subtitle: '4-band · Yellow · Violet · Red · Gold',
    params: { bands: '4', value: '4700', tol: '5' },
  },
  {
    id: 'res-10k',
    toolId: 'resistor',
    title: 'Resistor: 10 kΩ 1% Precision',
    subtitle: '5-band · Brown · Black · Black · Red · Brown',
    params: { bands: '5', value: '10000', tol: '1' },
  },
  {
    id: 'res-220',
    toolId: 'resistor',
    title: 'Resistor: 220 Ω LED Limiter',
    subtitle: '4-band · Red · Red · Brown · Gold',
    params: { bands: '4', value: '220', tol: '5' },
  },
  {
    id: 'kmap-majority',
    toolId: 'kmap',
    title: 'K-Map: 3-Var Majority Voter',
    subtitle: 'SOP · m(3, 5, 6, 7)',
    params: { vars: '3', mode: 'SOP', m: '00010111' },
  },
  {
    id: 'kmap-corners',
    toolId: 'kmap',
    title: 'K-Map: 4-Var Toroidal Wrap Demo',
    subtitle: 'SOP · Corner + Edge wraps with Don’t Cares',
    params: { vars: '4', mode: 'SOP', m: '1010000012100000' },
  },
  {
    id: 'divider-5v-3v3',
    toolId: 'divider',
    title: 'Divider: 5V → 3.3V Logic Level',
    subtitle: 'Vin 5V · R1 1.8 kΩ, R2 3.3 kΩ',
    params: { vin: '5', r1: '1800', r2: '3300' },
  },
  {
    id: 'led-5v-white',
    toolId: 'led',
    title: 'LED: 5V Supply White LED (20 mA)',
    subtitle: 'Vf 3.2V · Recommended 91 Ω E24',
    params: { vs: '5', vf: '3.2', if: '20', count: '1', cfg: 'series' },
  },
  {
    id: 'rc-1khz',
    toolId: 'rc',
    title: 'RC Low-Pass: 1 kHz Audio Filter',
    subtitle: 'R 1.6 kΩ · C 100 nF · fc ≈ 995 Hz',
    params: { r: '1600', c: '1e-7', type: 'lowpass' },
  },
];

export function getToolById(id: ToolId): ToolMeta {
  return TOOLS.find((t) => t.id === id) ?? TOOLS[0];
}
