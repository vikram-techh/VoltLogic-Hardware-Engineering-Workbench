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
  E24_BASE,
  formatOhms,
  formatPower,
  nearestStandardValue,
} from '../utils/electronics';

interface LedProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

const LED_PRESETS = [
  { name: 'Red', vf: 1.9, hex: '#ef4444' },
  { name: 'Amber', vf: 2.1, hex: '#f59e0b' },
  { name: 'Green', vf: 2.2, hex: '#22c55e' },
  { name: 'Blue', vf: 3.0, hex: '#3b82f6' },
  { name: 'White', vf: 3.2, hex: '#e2e8f0' },
  { name: 'UV', vf: 3.4, hex: '#8b5cf6' },
];

export function LedResistorTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: LedProps) {
  const [vs, setVs] = useState(5);
  const [vf, setVf] = useState(3.2);
  const [currentMa, setCurrentMa] = useState(20);
  const [count, setCount] = useState(1);
  const [cfg, setCfg] = useState<'series' | 'parallel'>('series');

  useEffect(() => {
    if (!initialParams) return;
    const pVs = Number(initialParams.get('vs'));
    if (Number.isFinite(pVs) && pVs > 0) setVs(pVs);
    const pVf = Number(initialParams.get('vf'));
    if (Number.isFinite(pVf) && pVf > 0) setVf(pVf);
    const pIf = Number(initialParams.get('if'));
    if (Number.isFinite(pIf) && pIf > 0) setCurrentMa(pIf);
    const pCount = Number(initialParams.get('count'));
    if (Number.isInteger(pCount) && pCount >= 1 && pCount <= 12) setCount(pCount);
    const pCfg = initialParams.get('cfg');
    if (pCfg === 'series' || pCfg === 'parallel') setCfg(pCfg);
  }, [initialParams, presetNonce]);

  const ledColor = useMemo(() => {
    return LED_PRESETS.reduce((best, p) =>
      Math.abs(p.vf - vf) < Math.abs(best.vf - vf) ? p : best
    );
  }, [vf]);

  const calc = useMemo(() => {
    const vDropLed = cfg === 'series' ? vf * count : vf;
    const iTotalA = ((cfg === 'parallel' ? currentMa * count : currentMa) / 1000);
    const vRes = vs - vDropLed;
    const valid = vRes > 0;
    const exactR = valid ? vRes / iTotalA : 0;
    const e24R = valid ? nearestStandardValue(exactR, E24_BASE) : 0;
    const actualCurrentMa = valid && e24R > 0 ? (vRes / e24R) * 1000 : 0;
    const powerR = valid && e24R > 0 ? (vRes * vRes) / e24R : 0;
    const powerLed = (vDropLed * actualCurrentMa) / 1000;
    const efficiency = vs > 0 ? (vDropLed / vs) * 100 : 0;

    return { valid, vRes, vDropLed, exactR, e24R, actualCurrentMa, powerR, powerLed, efficiency };
  }, [vs, vf, currentMa, count, cfg]);

  const shareUrl = buildShareUrl('led', { vs, vf, if: currentMa, count, cfg });

  const summaryText = `**VoltLogic — LED Resistor Calculator**\n- Config: ${count}× ${ledColor.name} LED (${cfg}), Vs = ${vs} V, Vf = ${vf} V, If = ${currentMa} mA\n- Exact R: ${calc.valid ? formatOhms(calc.exactR, 2) : 'Insufficient Vs'}\n- Recommended E24: ${calc.valid ? formatOhms(calc.e24R, 2) : '—'} (actual ${calc.actualCurrentMa.toFixed(1)} mA)\n- Resistor Power: ${formatPower(calc.powerR, 2)} · Efficiency: ${calc.efficiency.toFixed(1)}%`;

  return (
    <div>
      <ToolActionBar
        toolId="led"
        title="LED Series Resistor Calculator"
        subtitle="Size current-limiting resistors for single, series, or parallel LED arrays with live diode glow feedback and wattage checks."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar label="LED Color (Vf)">
          {LED_PRESETS.map((p) => (
            <PresetButton key={p.name} active={Math.abs(vf - p.vf) < 0.05} onClick={() => setVf(p.vf)}>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.hex }} />
                {p.name} ({p.vf}V)
              </span>
            </PresetButton>
          ))}
        </PresetBar>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="vl-panel vl-panel-interactive rounded-2xl p-5 lg:col-span-5 space-y-5">
          <SegmentedControl<'series' | 'parallel'>
            fullWidth
            value={cfg}
            onChange={setCfg}
            options={[
              { value: 'series', label: 'Series String' },
              { value: 'parallel', label: 'Parallel (Shared R)' },
            ]}
          />

          <TactileSlider
            label="Supply Voltage (Vs)"
            value={vs}
            min={1.8}
            max={24}
            step={0.1}
            displayValue={`${vs.toFixed(1)} V`}
            minLabel="1.8 V"
            maxLabel="24 V"
            onChange={setVs}
          />
          <TactileSlider
            label="LED Forward Voltage (Vf)"
            value={vf}
            min={1.2}
            max={4.0}
            step={0.05}
            displayValue={`${vf.toFixed(2)} V`}
            minLabel="1.2 V"
            maxLabel="4.0 V"
            onChange={setVf}
          />
          <TactileSlider
            label="Target Current per LED (If)"
            value={currentMa}
            min={1}
            max={50}
            step={1}
            displayValue={`${currentMa} mA`}
            minLabel="1 mA"
            maxLabel="50 mA"
            onChange={setCurrentMa}
          />
          <TactileSlider
            label="Number of LEDs"
            value={count}
            min={1}
            max={8}
            step={1}
            displayValue={`${count} LED${count > 1 ? 's' : ''}`}
            minLabel="1"
            maxLabel="8"
            onChange={setCount}
          />
        </div>

        <div className="space-y-5 lg:col-span-7">
          {/* Glowing LED Visualizer */}
          <div className="vl-panel rounded-2xl p-5">
            <div className="flex flex-col items-center justify-center py-6">
              {!calc.valid && (
                <div className="mb-4 rounded-lg border border-rose-500/45 bg-rose-500/12 px-4 py-2 text-xs font-medium text-rose-200">
                  Supply voltage ({vs.toFixed(1)} V) is below total forward drop ({calc.vDropLed.toFixed(1)} V). Raise Vs or reduce series count.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-4">
                <div className="flex flex-col items-center">
                  <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-cyan-300">
                    +{vs.toFixed(1)}V
                  </div>
                </div>
                <span className="h-0.5 w-6 bg-slate-600" />
                <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-4 py-2 font-mono text-sm font-bold text-amber-200">
                  {calc.valid ? formatOhms(calc.e24R, 2) : '—'}
                </div>
                <span className="h-0.5 w-6 bg-slate-600" />
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {Array.from({ length: Math.min(count, 6) }).map((_, i) => (
                    <div
                      key={i}
                      className="relative flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all"
                      style={{
                        borderColor: calc.valid ? ledColor.hex : '#475569',
                        backgroundColor: calc.valid ? `${ledColor.hex}33` : '#0f172a',
                        boxShadow: calc.valid
                          ? `0 0 ${Math.min(34, 8 + calc.actualCurrentMa * 0.9)}px ${ledColor.hex}`
                          : 'none',
                      }}
                    >
                      <span
                        className="h-4 w-4 rounded-full"
                        style={{
                          backgroundColor: calc.valid ? ledColor.hex : '#334155',
                          opacity: calc.valid ? Math.min(1, 0.35 + calc.actualCurrentMa / 30) : 0.4,
                        }}
                      />
                    </div>
                  ))}
                  {count > 6 && (
                    <span className="font-mono text-xs text-slate-400">+{count - 6}</span>
                  )}
                </div>
                <span className="h-0.5 w-6 bg-slate-600" />
                <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-400">
                  GND
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard
              label="Nearest E24"
              value={calc.valid ? formatOhms(calc.e24R, 2).split(' ')[0] : '—'}
              unit={calc.valid ? formatOhms(calc.e24R, 2).split(' ')[1] : undefined}
              sublabel={calc.valid ? `Exact: ${formatOhms(calc.exactR, 1)}` : 'Raise Vs'}
              accent="emerald"
              led={calc.valid}
            />
            <MetricCard
              label="Actual Current"
              value={calc.valid ? calc.actualCurrentMa.toFixed(1) : '0'}
              unit="mA"
              sublabel="With E24 value"
              accent="cyan"
            />
            <MetricCard
              label="Resistor Power"
              value={formatPower(calc.powerR, 1).split(' ')[0]}
              unit={formatPower(calc.powerR, 1).split(' ')[1]}
              sublabel={calc.powerR > 0.125 ? 'Use ≥ 1/2 W' : '1/4 W OK'}
              accent={calc.powerR > 0.25 ? 'rose' : 'amber'}
            />
            <MetricCard
              label="Efficiency"
              value={calc.valid ? calc.efficiency.toFixed(1) : '0'}
              unit="%"
              sublabel={`Drop: ${calc.vDropLed.toFixed(1)}V`}
              accent="slate"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
