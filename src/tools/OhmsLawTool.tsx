import { Lock, Unlock } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  MetricCard,
  PresetBar,
  PresetButton,
} from '../components/TactileControls';
import { ToolActionBar } from '../components/ToolActionBar';
import { playSfx } from '../utils/audio';
import {
  buildShareUrl,
  E24_BASE,
  formatCurrent,
  formatOhms,
  formatPower,
  formatVoltage,
  nearestStandardValue,
} from '../utils/electronics';

type VarKey = 'V' | 'I' | 'R' | 'P';

interface OhmsLawProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

export function OhmsLawTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: OhmsLawProps) {
  const [locked, setLocked] = useState<[VarKey, VarKey]>(['V', 'R']);
  const [inputs, setInputs] = useState<Record<VarKey, string>>({
    V: '5',
    I: '0.02',
    R: '250',
    P: '0.1',
  });

  useEffect(() => {
    if (!initialParams) return;
    const pV = initialParams.get('v');
    const pR = initialParams.get('r');
    const pI = initialParams.get('i');
    const pP = initialParams.get('p');
    const keys: VarKey[] = [];
    const next = { ...inputs };
    if (pV) { next.V = pV; keys.push('V'); }
    if (pI) { next.I = pI; keys.push('I'); }
    if (pR) { next.R = pR; keys.push('R'); }
    if (pP) { next.P = pP; keys.push('P'); }
    if (keys.length >= 2) {
      setLocked([keys[0], keys[1]]);
      setInputs(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialParams, presetNonce]);

  const toggleLock = (key: VarKey) => {
    playSfx('toggleOn');
    setLocked((prev) => {
      if (prev.includes(key)) return prev;
      return [prev[1], key];
    });
  };

  const setVal = (key: VarKey, val: string) => {
    setInputs((prev) => ({ ...prev, [key]: val }));
    if (!locked.includes(key)) {
      setLocked((prev) => [prev[1], key]);
    }
  };

  const solved = useMemo(() => {
    const num = (k: VarKey) => Math.max(0, Number(inputs[k]) || 0);
    const has = (a: VarKey, b: VarKey) => locked.includes(a) && locked.includes(b);
    let V = 0;
    let I = 0;
    let R = 0;
    let P = 0;

    if (has('V', 'R')) {
      V = num('V'); R = num('R');
      I = R > 0 ? V / R : 0;
      P = V * I;
    } else if (has('V', 'I')) {
      V = num('V'); I = num('I');
      R = I > 0 ? V / I : 0;
      P = V * I;
    } else if (has('V', 'P')) {
      V = num('V'); P = num('P');
      I = V > 0 ? P / V : 0;
      R = I > 0 ? V / I : 0;
    } else if (has('I', 'R')) {
      I = num('I'); R = num('R');
      V = I * R;
      P = I * I * R;
    } else if (has('P', 'R')) {
      P = num('P'); R = num('R');
      V = Math.sqrt(P * R);
      I = R > 0 ? Math.sqrt(P / R) : 0;
    } else if (has('P', 'I')) {
      P = num('P'); I = num('I');
      V = I > 0 ? P / I : 0;
      R = I > 0 ? P / (I * I) : 0;
    }

    const recommendedWattage =
      P * 2 <= 0.125 ? '1/8 W' :
      P * 2 <= 0.25 ? '1/4 W' :
      P * 2 <= 0.5 ? '1/2 W' :
      P * 2 <= 1 ? '1 W' :
      P * 2 <= 2 ? '2 W' :
      `${Math.ceil(P * 2)} W+`;

    return { V, I, R, P, recommendedWattage, e24: nearestStandardValue(R, E24_BASE) };
  }, [inputs, locked]);

  const shareUrl = buildShareUrl('ohms', {
    [locked[0].toLowerCase()]: solved[locked[0]].toPrecision(4),
    [locked[1].toLowerCase()]: solved[locked[1]].toPrecision(4),
  });

  const summaryText = `**VoltLogic — Ohm's Law & Power**\n- Voltage (V): ${formatVoltage(solved.V, 3)}\n- Current (I): ${formatCurrent(solved.I, 3)}\n- Resistance (R): ${formatOhms(solved.R, 3)} (Nearest E24: ${formatOhms(solved.e24, 3)})\n- Power (P): ${formatPower(solved.P, 3)} (Rec. rating with 2× margin: ${solved.recommendedWattage})`;

  const fields: Array<{ key: VarKey; label: string; unit: string; hint: string; formatted: string }> = [
    { key: 'V', label: 'Voltage (V)', unit: 'V', hint: 'Potential difference', formatted: formatVoltage(solved.V, 3) },
    { key: 'I', label: 'Current (I)', unit: 'A', hint: 'Amperes (e.g. 0.02 = 20mA)', formatted: formatCurrent(solved.I, 3) },
    { key: 'R', label: 'Resistance (R)', unit: 'Ω', hint: 'Ohms', formatted: formatOhms(solved.R, 3) },
    { key: 'P', label: 'Power (P)', unit: 'W', hint: 'Watts dissipated', formatted: formatPower(solved.P, 3) },
  ];

  // Current animation speed proportional to current
  const animDur = solved.I > 0 ? Math.max(0.35, Math.min(3.5, 0.12 / Math.max(0.005, solved.I))) : 0;

  return (
    <div>
      <ToolActionBar
        toolId="ohms"
        title="Ohm's Law & Power Solver"
        subtitle="Lock any two known quantities to solve Voltage, Current, Resistance, and Power dissipation with thermal derating."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar>
          <PresetButton onClick={() => { setLocked(['V', 'R']); setInputs({ V: '5', R: '220', I: '', P: '' }); }}>
            5V / 220 Ω
          </PresetButton>
          <PresetButton onClick={() => { setLocked(['V', 'I']); setInputs({ V: '12', I: '0.5', R: '', P: '' }); }}>
            12V @ 500 mA
          </PresetButton>
          <PresetButton onClick={() => { setLocked(['P', 'R']); setInputs({ P: '0.25', R: '100', V: '', I: '' }); }}>
            ¼W Max @ 100 Ω
          </PresetButton>
          <PresetButton onClick={() => { setLocked(['V', 'P']); setInputs({ V: '3.3', P: '0.1', I: '', R: '' }); }}>
            3.3V / 100 mW
          </PresetButton>
        </PresetBar>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="vl-panel vl-panel-interactive rounded-2xl p-5 lg:col-span-6 space-y-3">
          <p className="text-xs text-slate-400">
            Two inputs stay locked (cyan LED) as knowns; the other two update instantaneously.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f) => {
              const isLocked = locked.includes(f.key);
              return (
                <div
                  key={f.key}
                  className={`rounded-xl border p-3.5 transition-all ${
                    isLocked
                      ? 'border-cyan-400/55 bg-cyan-500/10 shadow-[0_0_16px_rgba(6,182,212,0.12)]'
                      : 'border-slate-700/70 bg-slate-950/65'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">{f.label}</span>
                    <button
                      type="button"
                      onClick={() => toggleLock(f.key)}
                      title={isLocked ? 'Locked known input' : 'Lock as known input'}
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                        isLocked
                          ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {isLocked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                      {isLocked ? 'Known' : 'Calc'}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={isLocked ? inputs[f.key] : Number(solved[f.key].toPrecision(5))}
                      onChange={(e) => setVal(f.key, e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 font-mono text-sm font-semibold text-white focus:border-cyan-400 focus:outline-none tabular-nums"
                    />
                    <span className="font-mono text-xs font-semibold text-slate-400">{f.unit}</span>
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-cyan-300 tabular-nums">
                    = {f.formatted}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-5 lg:col-span-6">
          {/* Live animated circuit loop SVG */}
          <div className="vl-panel rounded-2xl p-5">
            <h2 className="mb-3 font-display text-sm font-semibold text-white">
              Live Current Loop Schematic
            </h2>
            <svg viewBox="0 0 420 200" className="mx-auto block w-full max-w-md">
              {/* Loop wire */}
              <rect
                x="60"
                y="36"
                width="300"
                height="128"
                rx="10"
                fill="none"
                stroke="#334155"
                strokeWidth="3"
              />
              {/* Animated current pulses */}
              {solved.I > 0 && (
                <rect
                  x="60"
                  y="36"
                  width="300"
                  height="128"
                  rx="10"
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.5"
                  strokeDasharray="10 18"
                  style={{
                    filter: 'drop-shadow(0 0 6px rgba(6,182,212,0.8))',
                  }}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="28"
                    to="0"
                    dur={`${animDur}s`}
                    repeatCount="indefinite"
                  />
                </rect>
              )}

              {/* Battery symbol on left */}
              <rect x="42" y="78" width="36" height="44" fill="#0d131f" />
              <line x1="46" y1="92" x2="74" y2="92" stroke="#22d3ee" strokeWidth="3.5" />
              <line x1="52" y1="104" x2="68" y2="104" stroke="#94a3b8" strokeWidth="2.5" />
              <text x="26" y="103" textAnchor="end" className="fill-cyan-300 font-mono text-[12px] font-bold">
                {formatVoltage(solved.V, 2)}
              </text>

              {/* Resistor zigzag on right */}
              <rect x="342" y="64" width="36" height="72" fill="#0d131f" />
              <polyline
                points="360,64 360,72 349,78 371,88 349,98 371,108 349,118 371,126 360,130 360,136"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <text x="382" y="100" textAnchor="start" className="fill-amber-300 font-mono text-[11px] font-bold">
                {formatOhms(solved.R, 2)}
              </text>
              <text x="382" y="116" textAnchor="start" className="fill-slate-400 font-mono text-[10px]">
                {formatPower(solved.P, 2)}
              </text>

              {/* Top current label */}
              <rect x="155" y="20" width="110" height="28" rx="6" fill="#0b111d" stroke="#06b6d4" strokeOpacity="0.4" />
              <text x="210" y="39" textAnchor="middle" className="fill-emerald-300 font-mono text-[12px] font-semibold">
                I = {formatCurrent(solved.I, 2)}
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <MetricCard
              label="Power Dissipation"
              value={formatPower(solved.P, 2).split(' ')[0]}
              unit={formatPower(solved.P, 2).split(' ')[1]}
              sublabel={`Use ≥ ${solved.recommendedWattage} resistor`}
              accent={solved.P > 0.25 ? 'amber' : 'emerald'}
              led
            />
            <MetricCard
              label="Nearest E24 Value"
              value={formatOhms(solved.e24, 2).split(' ')[0]}
              unit={formatOhms(solved.e24, 2).split(' ')[1]}
              sublabel="Standard 5% series"
              accent="cyan"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
