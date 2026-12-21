import { useEffect, useMemo, useState } from 'react';
import {
  MetricCard,
  PresetBar,
  PresetButton,
  SegmentedControl,
} from '../components/TactileControls';
import { ToolActionBar } from '../components/ToolActionBar';
import { playSfx } from '../utils/audio';
import {
  buildShareUrl,
  E12_BASE,
  E24_BASE,
  formatOhms,
  nearestStandardValue,
} from '../utils/electronics';

interface ResistorToolProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

interface BandColor {
  key: string;
  label: string;
  hex: string;
  textDark?: boolean;
  digit?: number;
  mult?: number;
  tol?: number;
  ppm?: number;
}

const COLORS: BandColor[] = [
  { key: 'black', label: 'Black', hex: '#181a1f', digit: 0, mult: 1 },
  { key: 'brown', label: 'Brown', hex: '#7c4324', digit: 1, mult: 10, tol: 1, ppm: 100 },
  { key: 'red', label: 'Red', hex: '#c82829', digit: 2, mult: 100, tol: 2, ppm: 50 },
  { key: 'orange', label: 'Orange', hex: '#ea6c1a', digit: 3, mult: 1e3, ppm: 15 },
  { key: 'yellow', label: 'Yellow', hex: '#e7c41d', textDark: true, digit: 4, mult: 1e4, ppm: 25 },
  { key: 'green', label: 'Green', hex: '#1e9350', digit: 5, mult: 1e5, tol: 0.5 },
  { key: 'blue', label: 'Blue', hex: '#2563eb', digit: 6, mult: 1e6, tol: 0.25, ppm: 10 },
  { key: 'violet', label: 'Violet', hex: '#7c3aed', digit: 7, mult: 1e7, tol: 0.1, ppm: 5 },
  { key: 'grey', label: 'Grey', hex: '#64748b', digit: 8, mult: 1e8, tol: 0.05 },
  { key: 'white', label: 'White', hex: '#e2e8f0', textDark: true, digit: 9, mult: 1e9 },
  { key: 'gold', label: 'Gold', hex: '#d4a129', textDark: true, mult: 0.1, tol: 5 },
  { key: 'silver', label: 'Silver', hex: '#9ea7b4', textDark: true, mult: 0.01, tol: 10 },
];

const colorByKey = (k: string) => COLORS.find((c) => c.key === k) ?? COLORS[0];

const DIGIT_COLORS = COLORS.filter((c) => c.digit !== undefined);
const MULT_COLORS = COLORS.filter((c) => c.mult !== undefined);
const TOL_COLORS = COLORS.filter((c) => c.tol !== undefined);
const PPM_COLORS = COLORS.filter((c) => c.ppm !== undefined);

function encodeResistance(value: number, bandCount: 4 | 5 | 6, tolVal = 5) {
  const safe = Math.max(0.1, value);
  const sigDigits = bandCount === 4 ? 2 : 3;
  const exp = Math.floor(Math.log10(safe)) - (sigDigits - 1);
  let mantissa = Math.round(safe / Math.pow(10, exp));
  let finalExp = exp;

  const maxMantissa = bandCount === 4 ? 99 : 999;
  if (mantissa > maxMantissa) {
    mantissa = Math.round(mantissa / 10);
    finalExp += 1;
  }

  const str = String(mantissa).padStart(sigDigits, '0');
  const d1 = DIGIT_COLORS[Number(str[0])]?.key ?? 'brown';
  const d2 = DIGIT_COLORS[Number(str[1])]?.key ?? 'black';
  const d3 = bandCount >= 5 ? DIGIT_COLORS[Number(str[2])]?.key ?? 'black' : 'black';

  const multVal = Math.pow(10, finalExp);
  const multMatch =
    MULT_COLORS.reduce((best, c) => {
      if (!c.mult) return best;
      const err = Math.abs(Math.log10(c.mult) - Math.log10(multVal));
      const bestErr = best.mult ? Math.abs(Math.log10(best.mult) - Math.log10(multVal)) : Infinity;
      return err < bestErr ? c : best;
    }, MULT_COLORS[0])?.key ?? 'red';

  const tolMatch =
    TOL_COLORS.reduce((best, c) => {
      if (!c.tol) return best;
      return Math.abs(c.tol - tolVal) < Math.abs((best.tol ?? 99) - tolVal) ? c : best;
    }, TOL_COLORS[0])?.key ?? 'gold';

  return { d1, d2, d3, mult: multMatch, tol: tolMatch };
}

export function ResistorTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: ResistorToolProps) {
  const [bandCount, setBandCount] = useState<4 | 5 | 6>(4);
  const [d1, setD1] = useState('yellow');
  const [d2, setD2] = useState('violet');
  const [d3, setD3] = useState('black');
  const [mult, setMult] = useState('red');
  const [tol, setTol] = useState('gold');
  const [ppm, setPpm] = useState('brown');
  const [reverseInput, setReverseInput] = useState('4700');

  useEffect(() => {
    if (!initialParams) return;
    const pBands = Number(initialParams.get('bands'));
    const nextBands: 4 | 5 | 6 = pBands === 5 ? 5 : pBands === 6 ? 6 : 4;
    if (pBands === 4 || pBands === 5 || pBands === 6) setBandCount(nextBands);

    const pVal = Number(initialParams.get('value'));
    const pTol = Number(initialParams.get('tol')) || (nextBands === 4 ? 5 : 1);
    if (Number.isFinite(pVal) && pVal > 0) {
      const enc = encodeResistance(pVal, nextBands, pTol);
      setD1(enc.d1);
      setD2(enc.d2);
      setD3(enc.d3);
      setMult(enc.mult);
      setTol(enc.tol);
      setReverseInput(String(pVal));
    }
  }, [initialParams, presetNonce]);

  const result = useMemo(() => {
    const v1 = colorByKey(d1).digit ?? 0;
    const v2 = colorByKey(d2).digit ?? 0;
    const v3 = colorByKey(d3).digit ?? 0;
    const m = colorByKey(mult).mult ?? 1;
    const t = colorByKey(tol).tol ?? 5;
    const p = colorByKey(ppm).ppm ?? 100;

    const sig = bandCount === 4 ? v1 * 10 + v2 : v1 * 100 + v2 * 10 + v3;
    const ohms = sig * m;
    const minOhms = ohms * (1 - t / 100);
    const maxOhms = ohms * (1 + t / 100);
    const e12 = nearestStandardValue(ohms, E12_BASE);
    const e24 = nearestStandardValue(ohms, E24_BASE);

    return { ohms, tol: t, ppm: p, minOhms, maxOhms, e12, e24 };
  }, [bandCount, d1, d2, d3, mult, tol, ppm]);

  const applyReverseValue = (val: number, nextBands = bandCount, nextTol?: number) => {
    if (!Number.isFinite(val) || val <= 0) return;
    const enc = encodeResistance(val, nextBands, nextTol ?? result.tol);
    setD1(enc.d1);
    setD2(enc.d2);
    setD3(enc.d3);
    setMult(enc.mult);
    setTol(enc.tol);
    setReverseInput(String(val));
  };

  // Band positions across the realistic 3D cylindrical resistor body
  const bandsToRender = useMemo(() => {
    if (bandCount === 4) {
      return [
        { key: 'd1', label: '1st Digit', color: colorByKey(d1), x: 204, w: 18 },
        { key: 'd2', label: '2nd Digit', color: colorByKey(d2), x: 244, w: 18 },
        { key: 'mult', label: 'Multiplier', color: colorByKey(mult), x: 284, w: 18 },
        { key: 'tol', label: 'Tolerance', color: colorByKey(tol), x: 368, w: 18 },
      ];
    }
    if (bandCount === 5) {
      return [
        { key: 'd1', label: '1st', color: colorByKey(d1), x: 194, w: 15 },
        { key: 'd2', label: '2nd', color: colorByKey(d2), x: 226, w: 15 },
        { key: 'd3', label: '3rd', color: colorByKey(d3), x: 258, w: 15 },
        { key: 'mult', label: 'Mult', color: colorByKey(mult), x: 292, w: 15 },
        { key: 'tol', label: 'Tol', color: colorByKey(tol), x: 372, w: 15 },
      ];
    }
    return [
      { key: 'd1', label: '1st', color: colorByKey(d1), x: 188, w: 14 },
      { key: 'd2', label: '2nd', color: colorByKey(d2), x: 217, w: 14 },
      { key: 'd3', label: '3rd', color: colorByKey(d3), x: 246, w: 14 },
      { key: 'mult', label: 'Mult', color: colorByKey(mult), x: 277, w: 14 },
      { key: 'tol', label: 'Tol', color: colorByKey(tol), x: 338, w: 14 },
      { key: 'ppm', label: 'TCR', color: colorByKey(ppm), x: 375, w: 14 },
    ];
  }, [bandCount, d1, d2, d3, mult, tol, ppm]);

  const bodyIsMetalFilm = bandCount >= 5;

  const shareUrl = buildShareUrl('resistor', {
    bands: bandCount,
    value: Number(result.ohms.toPrecision(4)),
    tol: result.tol,
  });

  const summaryText = `**VoltLogic — Resistor Color Code (${bandCount}-Band)**\n- Value: ${formatOhms(result.ohms, 3)} ±${result.tol}%${bandCount === 6 ? ` (${result.ppm} ppm/K)` : ''}\n- Range: ${formatOhms(result.minOhms, 3)} – ${formatOhms(result.maxOhms, 3)}\n- Bands: ${bandsToRender.map((b) => b.color.label).join(' · ')}\n- Nearest E24: ${formatOhms(result.e24, 3)}`;

  const renderSwatchRow = (
    title: string,
    options: BandColor[],
    selectedKey: string,
    onSelect: (k: string) => void,
    formatSub: (c: BandColor) => string
  ) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">{title}</span>
        <span className="font-mono text-[11px] text-cyan-300">
          {colorByKey(selectedKey).label} ({formatSub(colorByKey(selectedKey))})
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((c) => {
          const active = c.key === selectedKey;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                playSfx('click');
                onSelect(c.key);
              }}
              title={`${c.label} (${formatSub(c)})`}
              className={`group flex h-8 min-w-[44px] flex-col items-center justify-center rounded-md border px-1.5 font-mono text-[10px] font-semibold transition-all ${
                active
                  ? 'scale-105 border-cyan-300 ring-2 ring-cyan-400/50 shadow-[0_0_12px_rgba(6,182,212,0.35)]'
                  : 'border-white/15 hover:scale-105 hover:border-white/40'
              } ${c.textDark ? 'text-slate-900' : 'text-white'}`}
              style={{ backgroundColor: c.hex }}
            >
              <span className="leading-none">{formatSub(c)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div>
      <ToolActionBar
        toolId="resistor"
        title="Resistor Color Code Visualizer"
        subtitle="Photorealistic 3D cylindrical resistor model with smooth color-band transitions and reverse E12/E24 lookup."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar>
          <PresetButton onClick={() => { setBandCount(4); applyReverseValue(220, 4, 5); }}>
            220 Ω LED
          </PresetButton>
          <PresetButton onClick={() => { setBandCount(4); applyReverseValue(1000, 4, 5); }}>
            1 kΩ
          </PresetButton>
          <PresetButton onClick={() => { setBandCount(4); applyReverseValue(4700, 4, 5); }}>
            4.7 kΩ I2C
          </PresetButton>
          <PresetButton onClick={() => { setBandCount(5); applyReverseValue(10000, 5, 1); }}>
            10 kΩ 1%
          </PresetButton>
          <PresetButton onClick={() => { setBandCount(6); applyReverseValue(33200, 6, 1); }}>
            33.2 kΩ 6-Band
          </PresetButton>
        </PresetBar>
      </div>

      {/* 3D Cylindrical Resistor Stage */}
      <div className="vl-panel vl-panel-interactive mb-5 rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl<4 | 5 | 6>
            value={bandCount}
            onChange={(next) => {
              setBandCount(next);
              if (next >= 5 && tol === 'gold') setTol('brown');
            }}
            options={[
              { value: 4, label: '4-Band (Carbon)' },
              { value: 5, label: '5-Band (Precision)' },
              { value: 6, label: '6-Band (+TCR)' },
            ]}
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              playSfx('preset');
              applyReverseValue(Number(reverseInput));
            }}
            className="flex items-center gap-2"
          >
            <label className="sr-only" htmlFor="reverse-ohms">
              Target resistance in ohms
            </label>
            <input
              id="reverse-ohms"
              type="number"
              step="any"
              min="0.1"
              value={reverseInput}
              onChange={(e) => setReverseInput(e.target.value)}
              placeholder="e.g. 4700"
              className="w-32 rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none tabular-nums"
            />
            <button
              type="submit"
              className="whitespace-nowrap rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25"
            >
              Find Bands (Ω)
            </button>
          </form>
        </div>

        {/* High-craft 3D Cylindrical SVG */}
        <div className="relative overflow-hidden rounded-xl border border-slate-700/60 bg-[radial-gradient(ellipse_at_center,rgba(30,41,59,0.55),rgba(7,11,18,0.95))] px-2 py-6">
          <svg
            viewBox="0 0 600 180"
            className="mx-auto block w-full max-w-3xl select-none"
            role="img"
            aria-label={`Resistor rendered as ${formatOhms(result.ohms)} plus or minus ${result.tol} percent`}
          >
            <defs>
              {/* Metallic brushed axial lead gradient */}
              <linearGradient id="leadMetal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="22%" stopColor="#e2e8f0" />
                <stop offset="48%" stopColor="#cbd5e1" />
                <stop offset="76%" stopColor="#475569" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>

              {/* Carbon film warm tan ceramic body */}
              <linearGradient id="bodyCarbon" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a67c52" />
                <stop offset="18%" stopColor="#f3d8ad" />
                <stop offset="34%" stopColor="#e6c08a" />
                <stop offset="68%" stopColor="#b98b56" />
                <stop offset="88%" stopColor="#75512d" />
                <stop offset="100%" stopColor="#3f2a15" />
              </linearGradient>

              {/* Metal film precision blue ceramic body */}
              <linearGradient id="bodyMetalFilm" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e3a5f" />
                <stop offset="18%" stopColor="#7dd3fc" />
                <stop offset="36%" stopColor="#38bdf8" />
                <stop offset="70%" stopColor="#0284c7" />
                <stop offset="90%" stopColor="#0c4a6e" />
                <stop offset="100%" stopColor="#082f49" />
              </linearGradient>

              {/* Specular glossy cylinder highlight overlaid on bands too */}
              <linearGradient id="cylinderSheen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(0,0,0,0.42)" />
                <stop offset="18%" stopColor="rgba(255,255,255,0.34)" />
                <stop offset="30%" stopColor="rgba(255,255,255,0.08)" />
                <stop offset="68%" stopColor="rgba(0,0,0,0.06)" />
                <stop offset="92%" stopColor="rgba(0,0,0,0.48)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.68)" />
              </linearGradient>

              {/* Ambient drop shadow beneath resistor */}
              <radialGradient id="floorShadow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(0,0,0,0.68)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>

              {/* Clip path matching the peanut-shaped axial resistor body */}
              <clipPath id="resistorBodyClip">
                <path d="M148,50 C148,38 172,38 192,45 C215,52 385,52 408,45 C428,38 452,38 452,50 L452,130 C452,142 428,142 408,135 C385,128 215,128 192,135 C172,142 148,142 148,130 Z" />
              </clipPath>
            </defs>

            {/* Cast shadow */}
            <ellipse cx="300" cy="158" rx="185" ry="11" fill="url(#floorShadow)" />

            {/* Left & Right Metallic Leads */}
            <rect x="28" y="83" width="124" height="14" rx="4" fill="url(#leadMetal)" />
            <rect x="448" y="83" width="124" height="14" rx="4" fill="url(#leadMetal)" />
            {/* Solder end-caps shadow */}
            <rect x="144" y="76" width="8" height="28" rx="2" fill="#334155" opacity="0.55" />
            <rect x="448" y="76" width="8" height="28" rx="2" fill="#334155" opacity="0.55" />

            {/* Base ceramic peanut body */}
            <path
              d="M148,50 C148,38 172,38 192,45 C215,52 385,52 408,45 C428,38 452,38 452,50 L452,130 C452,142 428,142 408,135 C385,128 215,128 192,135 C172,142 148,142 148,130 Z"
              fill={bodyIsMetalFilm ? 'url(#bodyMetalFilm)' : 'url(#bodyCarbon)'}
              stroke="rgba(15,23,42,0.45)"
              strokeWidth="1.2"
              className="resistor-band-transition"
            />

            {/* Color bands clipped inside the 3D body */}
            <g clipPath="url(#resistorBodyClip)">
              {bandsToRender.map((band) => (
                <rect
                  key={band.key}
                  x={band.x}
                  y="32"
                  width={band.w}
                  height="118"
                  fill={band.color.hex}
                  className="resistor-band-transition"
                />
              ))}

              {/* Realistic cylindrical sheen overlay on top of the bands */}
              <rect x="140" y="34" width="320" height="114" fill="url(#cylinderSheen)" />

              {/* Specular narrow highlight strip */}
              <rect
                x="156"
                y="58"
                width="288"
                height="5"
                rx="2.5"
                fill="rgba(255,255,255,0.22)"
              />
            </g>

            {/* Clean callout pointers below resistor */}
            {bandsToRender.map((band) => {
              const cx = band.x + band.w / 2;
              return (
                <g key={`lbl-${band.key}`}>
                  <line
                    x1={cx}
                    y1="133"
                    x2={cx}
                    y2="147"
                    stroke="rgba(148,163,184,0.45)"
                    strokeWidth="1"
                  />
                  <text
                    x={cx}
                    y="158"
                    textAnchor="middle"
                    className="fill-slate-400 font-mono text-[9px]"
                  >
                    {band.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Big Metric Readouts */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MetricCard
            label="Resistance"
            value={formatOhms(result.ohms, 3).split(' ')[0]}
            unit={formatOhms(result.ohms, 3).split(' ')[1]}
            accent="cyan"
            led
          />
          <MetricCard
            label="Tolerance"
            value={`±${result.tol}`}
            unit="%"
            sublabel={bandCount === 6 ? `${result.ppm} ppm/°C` : 'Standard rating'}
            accent="amber"
          />
          <MetricCard
            label="Min / Max Range"
            value={formatOhms(result.minOhms, 2)}
            sublabel={`to ${formatOhms(result.maxOhms, 2)}`}
            accent="slate"
          />
          <MetricCard
            label="Nearest E24"
            value={formatOhms(result.e24, 3).split(' ')[0]}
            unit={formatOhms(result.e24, 3).split(' ')[1]}
            sublabel={`E12: ${formatOhms(result.e12, 2)}`}
            accent="emerald"
          />
        </div>
      </div>

      {/* Band Selectors */}
      <div className="vl-panel rounded-2xl p-5 space-y-5">
        {renderSwatchRow('1st Significant Digit', DIGIT_COLORS, d1, setD1, (c) => String(c.digit))}
        {renderSwatchRow('2nd Significant Digit', DIGIT_COLORS, d2, setD2, (c) => String(c.digit))}
        {bandCount >= 5 &&
          renderSwatchRow('3rd Significant Digit', DIGIT_COLORS, d3, setD3, (c) => String(c.digit))}
        {renderSwatchRow('Multiplier', MULT_COLORS, mult, setMult, (c) => {
          const m = c.mult ?? 1;
          if (m >= 1e9) return '1G';
          if (m >= 1e6) return `${m / 1e6}M`;
          if (m >= 1e3) return `${m / 1e3}k`;
          return String(m);
        })}
        {renderSwatchRow('Tolerance', TOL_COLORS, tol, setTol, (c) => `±${c.tol}%`)}
        {bandCount === 6 &&
          renderSwatchRow('Temperature Coefficient (TCR)', PPM_COLORS, ppm, setPpm, (c) => `${c.ppm}`)}
      </div>
    </div>
  );
}
