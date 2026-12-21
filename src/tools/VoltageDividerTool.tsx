import { useEffect, useMemo, useState } from 'react';
import {
  HardwareToggle,
  MetricCard,
  PresetBar,
  PresetButton,
  TactileSlider,
} from '../components/TactileControls';
import { ToolActionBar } from '../components/ToolActionBar';
import {
  buildShareUrl,
  formatCurrent,
  formatOhms,
  formatPower,
  formatVoltage,
} from '../utils/electronics';

interface VoltageDividerProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

export function VoltageDividerTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: VoltageDividerProps) {
  const [vin, setVin] = useState(5);
  const [r1, setR1] = useState(1800);
  const [r2, setR2] = useState(3300);
  const [useLoad, setUseLoad] = useState(false);
  const [rl, setRl] = useState(10000);
  const [tol, setTol] = useState(1);

  useEffect(() => {
    if (!initialParams) return;
    const pVin = Number(initialParams.get('vin'));
    if (Number.isFinite(pVin) && pVin > 0) setVin(pVin);
    const pR1 = Number(initialParams.get('r1'));
    if (Number.isFinite(pR1) && pR1 > 0) setR1(pR1);
    const pR2 = Number(initialParams.get('r2'));
    if (Number.isFinite(pR2) && pR2 > 0) setR2(pR2);
    const pRl = Number(initialParams.get('rl'));
    if (Number.isFinite(pRl) && pRl > 0) { setUseLoad(true); setRl(pRl); }
  }, [initialParams, presetNonce]);

  const calc = useMemo(() => {
    const rBottom = useLoad ? (r2 * rl) / (r2 + rl) : r2;
    const ratio = rBottom / (r1 + rBottom);
    const vout = vin * ratio;
    const iTotal = vin / (r1 + rBottom);
    const pR1 = iTotal * iTotal * r1;
    const pR2 = (vout * vout) / r2;
    const unloadedVout = vin * (r2 / (r1 + r2));
    const droopPct = unloadedVout > 0 ? ((unloadedVout - vout) / unloadedVout) * 100 : 0;

    // Tolerance corners
    const t = tol / 100;
    const r2Min = useLoad ? ((r2 * (1 - t)) * rl) / (r2 * (1 - t) + rl) : r2 * (1 - t);
    const r2Max = useLoad ? ((r2 * (1 + t)) * rl) / (r2 * (1 + t) + rl) : r2 * (1 + t);
    const vMin = vin * (r2Min / (r1 * (1 + t) + r2Min));
    const vMax = vin * (r2Max / (r1 * (1 - t) + r2Max));

    return { vout, ratio, iTotal, pR1, pR2, droopPct, vMin, vMax };
  }, [vin, r1, r2, useLoad, rl, tol]);

  const shareUrl = buildShareUrl('divider', {
    vin,
    r1: Math.round(r1),
    r2: Math.round(r2),
    ...(useLoad ? { rl: Math.round(rl) } : {}),
  });

  const summaryText = `**VoltLogic — Voltage Divider**\n- Vin: ${formatVoltage(vin, 2)} · R1: ${formatOhms(r1)} · R2: ${formatOhms(r2)}${useLoad ? ` · Load RL: ${formatOhms(rl)}` : ''}\n- Vout: ${formatVoltage(calc.vout, 3)} (${(calc.ratio * 100).toFixed(1)}% ratio)\n- Worst-Case (±${tol}%): ${formatVoltage(calc.vMin, 3)} to ${formatVoltage(calc.vMax, 3)}\n- Quiescent Current: ${formatCurrent(calc.iTotal, 3)}`;

  return (
    <div>
      <ToolActionBar
        toolId="divider"
        title="Voltage Divider & Load Calculator"
        subtitle="Compute unloaded or loaded output voltage, quiescent current, resistor power, and ± tolerance corner bounds."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar>
          <PresetButton onClick={() => { setVin(5); setR1(1800); setR2(3300); setUseLoad(false); }}>
            5V → 3.3V Logic
          </PresetButton>
          <PresetButton onClick={() => { setVin(12); setR1(10000); setR2(3300); setUseLoad(false); }}>
            12V → 3.0V ADC
          </PresetButton>
          <PresetButton onClick={() => { setVin(9); setR1(10000); setR2(10000); setUseLoad(false); }}>
            9V Half Rail (4.5V)
          </PresetButton>
          <PresetButton onClick={() => { setVin(5); setR1(10000); setR2(10000); setUseLoad(true); setRl(10000); }}>
            Loaded Droop Demo
          </PresetButton>
        </PresetBar>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="vl-panel vl-panel-interactive rounded-2xl p-5 lg:col-span-5 space-y-5">
          <TactileSlider
            label="Input Voltage (Vin)"
            value={vin}
            min={1}
            max={48}
            step={0.1}
            displayValue={`${vin.toFixed(1)} V`}
            minLabel="1 V"
            maxLabel="48 V"
            onChange={setVin}
          />
          <TactileSlider
            label="Top Resistor (R1)"
            value={Math.log10(Math.max(100, Math.min(1e6, r1)))}
            min={2}
            max={6}
            step={0.01}
            displayValue={formatOhms(r1, 2)}
            minLabel="100 Ω"
            maxLabel="1 MΩ"
            onChange={(v) => setR1(Number(Math.pow(10, v).toPrecision(3)))}
          />
          <TactileSlider
            label="Bottom Resistor (R2)"
            value={Math.log10(Math.max(100, Math.min(1e6, r2)))}
            min={2}
            max={6}
            step={0.01}
            displayValue={formatOhms(r2, 2)}
            minLabel="100 Ω"
            maxLabel="1 MΩ"
            onChange={(v) => setR2(Number(Math.pow(10, v).toPrecision(3)))}
          />
          <TactileSlider
            label="Resistor Tolerance"
            value={tol}
            min={0.1}
            max={10}
            step={0.1}
            displayValue={`±${tol.toFixed(1)}%`}
            minLabel="0.1%"
            maxLabel="10%"
            onChange={setTol}
          />

          <HardwareToggle
            checked={useLoad}
            onChange={setUseLoad}
            label="Connect Load Resistor (RL)"
            description="Simulate ADC or downstream loading droop"
            accent="amber"
          />

          {useLoad && (
            <TactileSlider
              label="Load Resistance (RL)"
              value={Math.log10(Math.max(100, Math.min(1e6, rl)))}
              min={2}
              max={6}
              step={0.01}
              displayValue={formatOhms(rl, 2)}
              minLabel="100 Ω"
              maxLabel="1 MΩ"
              onChange={(v) => setRl(Number(Math.pow(10, v).toPrecision(3)))}
            />
          )}
        </div>

        <div className="space-y-5 lg:col-span-7">
          <div className="vl-panel rounded-2xl p-5">
            <h2 className="mb-3 font-display text-sm font-semibold text-white">
              Live Node Probe Schematic
            </h2>
            <svg viewBox="0 0 420 230" className="mx-auto block w-full max-w-md">
              {/* Vin rail */}
              <circle cx="150" cy="24" r="5" fill="#06b6d4" />
              <text x="136" y="29" textAnchor="end" className="fill-cyan-300 font-mono text-[12px] font-bold">
                Vin = {formatVoltage(vin, 2)}
              </text>
              <line x1="150" y1="29" x2="150" y2="54" stroke="#94a3b8" strokeWidth="2.5" />

              {/* R1 */}
              <rect x="136" y="54" width="28" height="52" rx="4" fill="#1e293b" stroke="#06b6d4" strokeWidth="2" />
              <text x="126" y="84" textAnchor="end" className="fill-slate-200 font-mono text-[11px] font-semibold">
                R1 {formatOhms(r1, 2)}
              </text>

              {/* Center node */}
              <line x1="150" y1="106" x2="150" y2="138" stroke="#94a3b8" strokeWidth="2.5" />
              <line x1="150" y1="122" x2="290" y2="122" stroke="#10b981" strokeWidth="2.5" />
              <circle cx="150" cy="122" r="4.5" fill="#10b981" />
              <circle cx="290" cy="122" r="5" fill="#10b981" />
              <text x="302" y="120" className="fill-emerald-300 font-mono text-[12px] font-bold">
                Vout = {formatVoltage(calc.vout, 3)}
              </text>
              <text x="302" y="135" className="fill-slate-400 font-mono text-[10px]">
                Ratio: {(calc.ratio * 100).toFixed(1)}%
              </text>

              {/* R2 */}
              <rect x="136" y="138" width="28" height="52" rx="4" fill="#1e293b" stroke="#34d399" strokeWidth="2" />
              <text x="126" y="168" textAnchor="end" className="fill-slate-200 font-mono text-[11px] font-semibold">
                R2 {formatOhms(r2, 2)}
              </text>
              <line x1="150" y1="190" x2="150" y2="208" stroke="#94a3b8" strokeWidth="2.5" />

              {/* Load Resistor RL if enabled */}
              {useLoad && (
                <g>
                  <line x1="250" y1="122" x2="250" y2="138" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />
                  <rect x="236" y="138" width="28" height="52" rx="4" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
                  <text x="272" y="168" className="fill-amber-300 font-mono text-[11px] font-semibold">
                    RL {formatOhms(rl, 2)}
                  </text>
                  <line x1="250" y1="190" x2="250" y2="208" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />
                  <line x1="234" y1="208" x2="266" y2="208" stroke="#64748b" strokeWidth="2" />
                  <line x1="240" y1="214" x2="260" y2="214" stroke="#64748b" strokeWidth="2" />
                </g>
              )}

              {/* Ground */}
              <line x1="134" y1="208" x2="166" y2="208" stroke="#64748b" strokeWidth="2.5" />
              <line x1="140" y1="214" x2="160" y2="214" stroke="#64748b" strokeWidth="2" />
              <line x1="146" y1="220" x2="154" y2="220" stroke="#64748b" strokeWidth="1.5" />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard
              label="Output Voltage"
              value={calc.vout.toFixed(3)}
              unit="V"
              sublabel={useLoad ? `Droop: -${calc.droopPct.toFixed(1)}%` : 'Unloaded'}
              accent="emerald"
              led
            />
            <MetricCard
              label="Worst-Case Min"
              value={calc.vMin.toFixed(3)}
              unit="V"
              sublabel={`±${tol}% tol`}
              accent="slate"
            />
            <MetricCard
              label="Worst-Case Max"
              value={calc.vMax.toFixed(3)}
              unit="V"
              sublabel={`±${tol}% tol`}
              accent="slate"
            />
            <MetricCard
              label="Branch Current"
              value={formatCurrent(calc.iTotal, 2).split(' ')[0]}
              unit={formatCurrent(calc.iTotal, 2).split(' ')[1]}
              sublabel={`P1: ${formatPower(calc.pR1, 1)} · P2: ${formatPower(calc.pR2, 1)}`}
              accent="cyan"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
