import { useEffect, useMemo, useState } from 'react';
import {
  MetricCard,
  PresetBar,
  PresetButton,
  SegmentedControl,
  TactileSlider,
} from '../components/TactileControls';
import { ToolActionBar } from '../components/ToolActionBar';
import {
  buildShareUrl,
  formatCap,
  formatFreq,
  formatOhms,
  formatTime,
} from '../utils/electronics';

interface RcFilterProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

export function RcFilterTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: RcFilterProps) {
  const [r, setR] = useState(1600);
  const [c, setC] = useState(1e-7);
  const [type, setType] = useState<'lowpass' | 'highpass'>('lowpass');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!initialParams) return;
    const pR = Number(initialParams.get('r'));
    if (Number.isFinite(pR) && pR > 0) setR(pR);
    const pC = Number(initialParams.get('c'));
    if (Number.isFinite(pC) && pC > 0) setC(pC);
    const pType = initialParams.get('type');
    if (pType === 'lowpass' || pType === 'highpass') setType(pType);
  }, [initialParams, presetNonce]);

  const calc = useMemo(() => {
    const tau = r * c;
    const fc = tau > 0 ? 1 / (2 * Math.PI * tau) : 0;
    const settle99 = 5 * tau;
    return { tau, fc, settle99 };
  }, [r, c]);

  // Generate 60 logarithmic Bode points spanning ±2.5 decades around fc
  const bodePoints = useMemo(() => {
    const centerExp = Math.log10(Math.max(0.1, calc.fc));
    const minExp = centerExp - 2.5;
    const maxExp = centerExp + 2.5;
    const n = 60;
    const pts: Array<{ f: number; db: number; phase: number; x: number; y: number }> = [];
    const w = 520;
    const h = 190;
    for (let i = 0; i <= n; i++) {
      const frac = i / n;
      const f = Math.pow(10, minExp + frac * (maxExp - minExp));
      const ratio = f / calc.fc;
      const mag =
        type === 'lowpass'
          ? 1 / Math.sqrt(1 + ratio * ratio)
          : ratio / Math.sqrt(1 + ratio * ratio);
      const db = 20 * Math.log10(Math.max(1e-4, mag));
      const phase =
        type === 'lowpass'
          ? (-Math.atan(ratio) * 180) / Math.PI
          : (Math.atan(1 / Math.max(1e-6, ratio)) * 180) / Math.PI;
      const clampedDb = Math.max(-42, Math.min(2, db));
      const y = ((2 - clampedDb) / 44) * h;
      pts.push({ f, db, phase, x: frac * w, y });
    }
    return pts;
  }, [calc.fc, type]);

  const pathD = bodePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const activePt = hoverIdx !== null ? bodePoints[hoverIdx] : null;

  const shareUrl = buildShareUrl('rc', { r: Math.round(r), c, type });

  const summaryText = `**VoltLogic — RC ${type === 'lowpass' ? 'Low-Pass' : 'High-Pass'} Filter**\n- Inputs: R = ${formatOhms(r)}, C = ${formatCap(c)}\n- Cutoff (-3 dB): ${formatFreq(calc.fc, 3)}\n- Time Constant (τ = RC): ${formatTime(calc.tau, 3)}\n- 99% Settling (5τ): ${formatTime(calc.settle99, 3)}`;

  return (
    <div>
      <ToolActionBar
        toolId="rc"
        title="RC Filter & Bode Plot Analyzer"
        subtitle="Inspect cutoff frequency, time constant τ, and interactive logarithmic magnitude response with crosshair probing."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar>
          <PresetButton onClick={() => { setType('lowpass'); setR(1600); setC(1e-7); }}>
            1 kHz Audio LPF
          </PresetButton>
          <PresetButton onClick={() => { setType('lowpass'); setR(10000); setC(1e-7); }}>
            159 Hz Debounce
          </PresetButton>
          <PresetButton onClick={() => { setType('highpass'); setR(10000); setC(1e-6); }}>
            16 Hz DC Blocker
          </PresetButton>
          <PresetButton onClick={() => { setType('lowpass'); setR(1000); setC(1e-9); }}>
            159 kHz Anti-Alias
          </PresetButton>
        </PresetBar>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="vl-panel vl-panel-interactive rounded-2xl p-5 lg:col-span-4 space-y-5">
          <SegmentedControl<'lowpass' | 'highpass'>
            fullWidth
            value={type}
            onChange={setType}
            options={[
              { value: 'lowpass', label: 'Low-Pass' },
              { value: 'highpass', label: 'High-Pass' },
            ]}
          />
          <TactileSlider
            label="Resistance (R)"
            value={Math.log10(Math.max(10, Math.min(1e6, r)))}
            min={1}
            max={6}
            step={0.01}
            displayValue={formatOhms(r, 2)}
            minLabel="10 Ω"
            maxLabel="1 MΩ"
            onChange={(v) => setR(Number(Math.pow(10, v).toPrecision(3)))}
          />
          <TactileSlider
            label="Capacitance (C)"
            value={Math.log10(Math.max(1e-10, Math.min(1e-3, c)))}
            min={-10}
            max={-3}
            step={0.01}
            displayValue={formatCap(c, 2)}
            minLabel="100 pF"
            maxLabel="1 mF"
            onChange={(v) => setC(Number(Math.pow(10, v).toPrecision(3)))}
          />
          <div className="rounded-xl border border-slate-700/50 bg-slate-950/75 p-3 font-mono text-[11px] text-slate-300 space-y-1">
            <div>fc = 1 / (2π · R · C)</div>
            <div>τ = R · C ({formatTime(calc.tau, 3)})</div>
            <div>Roll-off: ±20 dB / decade</div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-8">
          <div className="vl-panel rounded-2xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white">
                Bode Magnitude Response (dB)
              </h2>
              <span className="font-mono text-xs text-cyan-300 tabular-nums">
                {activePt
                  ? `${formatFreq(activePt.f, 2)} · ${activePt.db.toFixed(1)} dB · ${activePt.phase.toFixed(0)}°`
                  : `Hover curve to probe · -3 dB @ ${formatFreq(calc.fc, 2)}`}
              </span>
            </div>

            <div className="rounded-xl border border-slate-700/60 bg-[#040a10] p-3">
              <svg
                viewBox="-42 -12 580 228"
                className="block w-full cursor-crosshair select-none"
                onMouseLeave={() => setHoverIdx(null)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * 580 - 42;
                  const idx = Math.round((Math.max(0, Math.min(520, relX)) / 520) * (bodePoints.length - 1));
                  setHoverIdx(idx);
                }}
              >
                {/* Horizontal dB gridlines */}
                {[0, -3, -10, -20, -30, -40].map((db) => {
                  const y = ((2 - db) / 44) * 190;
                  return (
                    <g key={db}>
                      <line
                        x1="0"
                        y1={y}
                        x2="520"
                        y2={y}
                        stroke={db === -3 ? 'rgba(245,158,11,0.45)' : 'rgba(148,163,184,0.14)'}
                        strokeDasharray={db === -3 ? '4 4' : undefined}
                      />
                      <text x="-8" y={y + 3} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
                        {db} dB
                      </text>
                    </g>
                  );
                })}

                {/* Center fc vertical line */}
                <line x1="260" y1="0" x2="260" y2="190" stroke="rgba(16,185,129,0.4)" strokeDasharray="4 4" />
                <text x="260" y="206" textAnchor="middle" className="fill-emerald-300 font-mono text-[10px]">
                  fc = {formatFreq(calc.fc, 2)}
                </text>

                {/* Magnitude trace */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.5"
                  style={{ filter: 'drop-shadow(0 0 6px rgba(6,182,212,0.75))' }}
                />

                {/* Hover crosshair */}
                {activePt && (
                  <g>
                    <line x1={activePt.x} y1="0" x2={activePt.x} y2="190" stroke="rgba(226,232,240,0.35)" strokeWidth="1" />
                    <circle cx={activePt.x} cy={activePt.y} r="4.5" fill="#22d3ee" stroke="#06090f" strokeWidth="1.5" />
                  </g>
                )}
              </svg>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <MetricCard
              label="Cutoff (-3 dB)"
              value={formatFreq(calc.fc, 2).split(' ')[0]}
              unit={formatFreq(calc.fc, 2).split(' ')[1]}
              accent="emerald"
              led
            />
            <MetricCard
              label="Time Constant (τ)"
              value={formatTime(calc.tau, 2).split(' ')[0]}
              unit={formatTime(calc.tau, 2).split(' ')[1]}
              sublabel="63.2% step charge"
              accent="cyan"
            />
            <MetricCard
              label="99% Settling (5τ)"
              value={formatTime(calc.settle99, 2).split(' ')[0]}
              unit={formatTime(calc.settle99, 2).split(' ')[1]}
              sublabel="Full steady state"
              accent="amber"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
