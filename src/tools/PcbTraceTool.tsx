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
  formatOhms,
  formatPower,
  formatVoltage,
} from '../utils/electronics';

interface PcbTraceProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

export function PcbTraceTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: PcbTraceProps) {
  const [current, setCurrent] = useState(2.0); // A
  const [cuOz, setCuOz] = useState<0.5 | 1 | 2>(1);
  const [tempRise, setTempRise] = useState(10); // °C
  const [layer, setLayer] = useState<'external' | 'internal'>('external');
  const [lengthMm, setLengthMm] = useState(50);

  useEffect(() => {
    if (!initialParams) return;
    const pI = Number(initialParams.get('i'));
    if (Number.isFinite(pI) && pI > 0) setCurrent(pI);
    const pOz = Number(initialParams.get('oz'));
    if (pOz === 0.5 || pOz === 1 || pOz === 2) setCuOz(pOz);
    const pLayer = initialParams.get('layer');
    if (pLayer === 'external' || pLayer === 'internal') setLayer(pLayer);
  }, [initialParams, presetNonce]);

  const calc = useMemo(() => {
    // IPC-2221 constants
    const k = layer === 'external' ? 0.048 : 0.024;
    const b = 0.44;
    const c = 0.725;
    const areaMil2 = Math.pow(current / (k * Math.pow(tempRise, b)), 1 / c);
    const thicknessMil = cuOz * 1.378; // 1 oz ≈ 1.378 mil (35 µm)
    const widthMil = areaMil2 / thicknessMil;
    const widthMm = widthMil * 0.0254;
    const thicknessUm = cuOz * 35;

    // Resistance at 25°C + tempRise (copper ρ ≈ 1.724e-8 Ω·m, α ≈ 0.00393 /°C)
    const rho = 1.724e-8 * (1 + 0.00393 * (tempRise));
    const areaM2 = (widthMm / 1000) * (thicknessUm / 1e6);
    const resistance = areaM2 > 0 ? rho * ((lengthMm / 1000) / areaM2) : 0;
    const vDrop = current * resistance;
    const powerLoss = current * current * resistance;

    return { widthMil, widthMm, thicknessUm, areaMil2, resistance, vDrop, powerLoss };
  }, [current, cuOz, tempRise, layer, lengthMm]);

  const shareUrl = buildShareUrl('pcb', { i: current, oz: cuOz, layer, dt: tempRise });

  const summaryText = `**VoltLogic — IPC-2221 PCB Trace Width**\n- Current: ${current.toFixed(2)} A · Copper: ${cuOz} oz/ft² (${calc.thicknessUm} µm) · ΔT: ${tempRise} °C · Layer: ${layer}\n- Required Width: ${calc.widthMm.toFixed(3)} mm (${calc.widthMil.toFixed(1)} mil)\n- Resistance (${lengthMm} mm): ${formatOhms(calc.resistance, 3)}\n- Voltage Drop: ${formatVoltage(calc.vDrop, 3)} · Power Loss: ${formatPower(calc.powerLoss, 2)}`;

  const visualWidth = Math.min(260, Math.max(26, calc.widthMm * 80));
  const visualHeight = cuOz === 0.5 ? 10 : cuOz === 1 ? 18 : 30;

  return (
    <div>
      <ToolActionBar
        toolId="pcb"
        title="PCB Trace Width Calculator (IPC-2221)"
        subtitle="Estimate minimum copper trace width, resistance, voltage drop, and thermal loss for external or internal PCB layers."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar>
          <PresetButton onClick={() => { setCurrent(0.5); setCuOz(1); setLayer('external'); setTempRise(10); }}>
            0.5A Signal / Power
          </PresetButton>
          <PresetButton onClick={() => { setCurrent(2); setCuOz(1); setLayer('external'); setTempRise(10); }}>
            2A USB-C Rail
          </PresetButton>
          <PresetButton onClick={() => { setCurrent(5); setCuOz(2); setLayer('external'); setTempRise(15); }}>
            5A Motor Driver
          </PresetButton>
          <PresetButton onClick={() => { setCurrent(3); setCuOz(1); setLayer('internal'); setTempRise(10); }}>
            3A Inner Plane
          </PresetButton>
        </PresetBar>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="vl-panel vl-panel-interactive rounded-2xl p-5 lg:col-span-5 space-y-5">
          <SegmentedControl<'external' | 'internal'>
            fullWidth
            value={layer}
            onChange={setLayer}
            options={[
              { value: 'external', label: 'External Layer' },
              { value: 'internal', label: 'Internal Layer' },
            ]}
          />

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-400">
              Copper Weight (oz/ft²)
            </span>
            <SegmentedControl<0.5 | 1 | 2>
              fullWidth
              value={cuOz}
              onChange={setCuOz}
              options={[
                { value: 0.5, label: '0.5 oz (17.5 µm)' },
                { value: 1, label: '1 oz (35 µm)' },
                { value: 2, label: '2 oz (70 µm)' },
              ]}
            />
          </div>

          <TactileSlider
            label="Continuous Current"
            value={current}
            min={0.1}
            max={12}
            step={0.1}
            displayValue={`${current.toFixed(1)} A`}
            minLabel="0.1 A"
            maxLabel="12 A"
            onChange={setCurrent}
          />
          <TactileSlider
            label="Max Temp Rise (ΔT)"
            value={tempRise}
            min={5}
            max={40}
            step={1}
            displayValue={`${tempRise} °C`}
            minLabel="5 °C"
            maxLabel="40 °C"
            onChange={setTempRise}
          />
          <TactileSlider
            label="Trace Length"
            value={lengthMm}
            min={5}
            max={250}
            step={5}
            displayValue={`${lengthMm} mm`}
            minLabel="5 mm"
            maxLabel="250 mm"
            onChange={setLengthMm}
          />
        </div>

        <div className="space-y-5 lg:col-span-7">
          {/* PCB Cross-Section Visualizer */}
          <div className="vl-panel rounded-2xl p-5">
            <h2 className="mb-3 font-display text-sm font-semibold text-white">
              Copper Trace Cross-Section ({layer === 'external' ? 'Top Microstrip' : 'Buried Stripline'})
            </h2>
            <svg viewBox="0 0 420 190" className="mx-auto block w-full max-w-lg rounded-xl border border-slate-700/60 bg-[#040a10]">
              {/* FR-4 Dielectric */}
              <rect
                x="20"
                y={layer === 'external' ? 102 : 48}
                width="380"
                height={layer === 'external' ? 68 : 122}
                rx="4"
                fill="#14332a"
                stroke="#10b981"
                strokeOpacity="0.35"
              />
              <text x="32" y="158" className="fill-emerald-300/70 font-mono text-[10px]">
                FR-4 Substrate (εr ≈ 4.4)
              </text>

              {/* Copper trace */}
              <rect
                x={210 - visualWidth / 2}
                y={layer === 'external' ? 102 - visualHeight : 98 - visualHeight / 2}
                width={visualWidth}
                height={visualHeight}
                rx="2"
                fill="url(#cuGrad)"
                stroke="#fbbf24"
                strokeWidth="1"
              />
              <defs>
                <linearGradient id="cuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="50%" stopColor="#d97706" />
                  <stop offset="100%" stopColor="#92400e" />
                </linearGradient>
              </defs>

              {/* Dimension callout line */}
              <line
                x1={210 - visualWidth / 2}
                y1={layer === 'external' ? 88 - visualHeight : 66}
                x2={210 + visualWidth / 2}
                y2={layer === 'external' ? 88 - visualHeight : 66}
                stroke="#22d3ee"
                strokeWidth="1.5"
              />
              <text
                x="210"
                y={layer === 'external' ? 80 - visualHeight : 58}
                textAnchor="middle"
                className="fill-cyan-300 font-mono text-[11px] font-bold"
              >
                {calc.widthMm.toFixed(3)} mm ({calc.widthMil.toFixed(1)} mil)
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard
              label="Trace Width"
              value={calc.widthMm.toFixed(2)}
              unit="mm"
              sublabel={`${calc.widthMil.toFixed(1)} mil`}
              accent="cyan"
              led
            />
            <MetricCard
              label="Resistance"
              value={formatOhms(calc.resistance, 2).split(' ')[0]}
              unit={formatOhms(calc.resistance, 2).split(' ')[1]}
              sublabel={`Over ${lengthMm} mm`}
              accent="slate"
            />
            <MetricCard
              label="Voltage Drop"
              value={formatVoltage(calc.vDrop, 2).split(' ')[0]}
              unit={formatVoltage(calc.vDrop, 2).split(' ')[1]}
              accent={calc.vDrop > 0.25 ? 'amber' : 'emerald'}
            />
            <MetricCard
              label="Power Loss"
              value={formatPower(calc.powerLoss, 2).split(' ')[0]}
              unit={formatPower(calc.powerLoss, 2).split(' ')[1]}
              sublabel={`+${tempRise} °C rise`}
              accent="amber"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
