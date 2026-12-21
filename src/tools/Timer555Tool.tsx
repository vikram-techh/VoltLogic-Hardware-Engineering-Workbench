import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MetricCard,
  PresetBar,
  PresetButton,
  SegmentedControl,
  TactileSlider,
} from '../components/TactileControls';
import { ToolActionBar } from '../components/ToolActionBar';
import { playSfx } from '../utils/audio';
import {
  buildShareUrl,
  formatCap,
  formatFreq,
  formatOhms,
  formatTime,
} from '../utils/electronics';

interface Timer555Props {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

type TimerMode = 'astable' | 'monostable';
type Timebase = 0.5 | 1 | 2;

export function Timer555Tool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: Timer555Props) {
  const [mode, setMode] = useState<TimerMode>('astable');
  const [ra, setRa] = useState(1000); // ohms
  const [rb, setRb] = useState(6800); // ohms
  const [cap, setCap] = useState(1e-7); // farads (100 nF)
  const [vcc, setVcc] = useState(5);
  const [timebase, setTimebase] = useState<Timebase>(1);
  const [running, setRunning] = useState(true);
  const [monoTriggerTick, setMonoTriggerTick] = useState(0);

  // Sync from URL / preset jumps
  useEffect(() => {
    if (!initialParams) return;
    const pMode = initialParams.get('mode');
    if (pMode === 'astable' || pMode === 'monostable') setMode(pMode);
    const pRa = Number(initialParams.get('ra'));
    if (Number.isFinite(pRa) && pRa >= 10) setRa(pRa);
    const pRb = Number(initialParams.get('rb'));
    if (Number.isFinite(pRb) && pRb >= 10) setRb(pRb);
    const pC = Number(initialParams.get('c'));
    if (Number.isFinite(pC) && pC >= 1e-12) setCap(pC);
    const pVcc = Number(initialParams.get('vcc'));
    if (Number.isFinite(pVcc) && pVcc >= 3 && pVcc <= 18) setVcc(pVcc);
  }, [initialParams, presetNonce]);

  const calc = useMemo(() => {
    if (mode === 'astable') {
      const tHigh = 0.693 * (ra + rb) * cap;
      const tLow = 0.693 * rb * cap;
      const period = tHigh + tLow;
      const freq = period > 0 ? 1 / period : 0;
      const duty = period > 0 ? (tHigh / period) * 100 : 50;
      return { tHigh, tLow, period, freq, duty, pulseWidth: tHigh };
    } else {
      const pulseWidth = 1.1 * ra * cap;
      return {
        tHigh: pulseWidth,
        tLow: pulseWidth * 0.5,
        period: pulseWidth * 1.5,
        freq: pulseWidth > 0 ? 1 / pulseWidth : 0,
        duty: 100,
        pulseWidth,
      };
    }
  }, [mode, ra, rb, cap]);

  // Live CRT Oscilloscope Canvas
  const scopeRef = useRef<HTMLCanvasElement | null>(null);
  const monoFlashRef = useRef<number>(0);

  useEffect(() => {
    if (monoTriggerTick > 0) {
      monoFlashRef.current = performance.now();
    }
  }, [monoTriggerTick]);

  useEffect(() => {
    const canvas = scopeRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phaseOffset = 0;
    let last = performance.now();

    const drawScope = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(220, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep phosphor CRT glass background
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.65);
      bgGrad.addColorStop(0, '#071b18');
      bgGrad.addColorStop(0.65, '#040e0f');
      bgGrad.addColorStop(1, '#020608');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Graticule grid (10x8 divisions like a classic Tektronix CRT)
      const cols = 10;
      const rows = 8;
      const cellW = w / cols;
      const cellH = h / rows;

      ctx.strokeStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 1; i < cols; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cellW, 0);
        ctx.lineTo(i * cellW, h);
        ctx.stroke();
      }
      for (let j = 1; j < rows; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * cellH);
        ctx.lineTo(w, j * cellH);
        ctx.stroke();
      }

      // Center axes with fine ticks
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.32)';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(16, 185, 129, 0.42)';
      for (let x = 0; x <= w; x += cellW / 5) {
        ctx.beginPath();
        ctx.moveTo(x, h / 2 - 3);
        ctx.lineTo(x, h / 2 + 3);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += cellH / 5) {
        ctx.beginPath();
        ctx.moveTo(w / 2 - 3, y);
        ctx.lineTo(w / 2 + 3, y);
        ctx.stroke();
      }

      // Scroll phase when running
      if (running && !prefersReduced) {
        const scrollRate = mode === 'astable' ? 0.58 * timebase : 0.3;
        phaseOffset = (phaseOffset + dt * scrollRate) % 1;
      }

      // Waveform vertical coordinates
      const yLow = h * 0.74;
      const yHigh = h * 0.24;
      const yCapMin = h * 0.74 - (h * 0.5) * (1 / 3); // 1/3 Vcc
      const yCapMax = h * 0.74 - (h * 0.5) * (2 / 3); // 2/3 Vcc

      // Draw faint 1/3 & 2/3 Vcc threshold markers
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, yCapMax);
      ctx.lineTo(w, yCapMax);
      ctx.moveTo(0, yCapMin);
      ctx.lineTo(w, yCapMin);
      ctx.stroke();
      ctx.restore();

      // Number of cycles visible on screen depends on timebase
      const cyclesVisible = mode === 'astable' ? 4 / timebase : 1;
      const dutyFrac = Math.min(0.98, Math.max(0.05, calc.duty / 100));

      // CH2: Capacitor voltage trace (subtle cyan)
      ctx.save();
      ctx.beginPath();
      const samples = Math.min(600, w);
      for (let i = 0; i <= samples; i++) {
        const x = (i / samples) * w;
        let vNorm = 0;
        if (mode === 'astable') {
          const u = ((i / samples) * cyclesVisible + phaseOffset) % 1;
          if (u < dutyFrac) {
            // Charging toward Vcc from 1/3 to 2/3
            const p = u / dutyFrac;
            vNorm = 1 / 3 + (1 / 3) * ((1 - Math.exp(-2.2 * p)) / (1 - Math.exp(-2.2)));
          } else {
            // Discharging from 2/3 to 1/3
            const p = (u - dutyFrac) / (1 - dutyFrac);
            vNorm = 1 / 3 + (1 / 3) * (Math.exp(-2.2 * p) - Math.exp(-2.2)) / (1 - Math.exp(-2.2));
          }
        } else {
          const u = (i / samples) * (1.8 / timebase);
          const triggerStart = 0.25;
          const pw = 0.85;
          if (u < triggerStart) {
            vNorm = 0;
          } else if (u < triggerStart + pw) {
            const p = (u - triggerStart) / pw;
            vNorm = (2 / 3) * ((1 - Math.exp(-2.4 * p)) / (1 - Math.exp(-2.4)));
          } else {
            const p = Math.min(1, (u - (triggerStart + pw)) * 8);
            vNorm = (2 / 3) * Math.exp(-4 * p);
          }
        }
        const y = yLow - vNorm * (yLow - yHigh);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.shadowColor = 'rgba(6, 182, 212, 0.7)';
      ctx.shadowBlur = 7;
      ctx.stroke();
      ctx.restore();

      // CH1: 555 Output Square Wave (luminous phosphor emerald)
      const tracePath = () => {
        ctx.beginPath();
        let prevY = yLow;
        for (let i = 0; i <= samples; i++) {
          const x = (i / samples) * w;
          let high = false;
          if (mode === 'astable') {
            const u = ((i / samples) * cyclesVisible + phaseOffset) % 1;
            high = u < dutyFrac;
          } else {
            const u = (i / samples) * (1.8 / timebase);
            high = u >= 0.25 && u < 1.1;
          }
          const y = high ? yHigh : yLow;
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            if (y !== prevY) {
              ctx.lineTo(x, prevY);
              ctx.lineTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          prevY = y;
        }
      };

      // Outer phosphor bloom
      ctx.save();
      tracePath();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 6.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Core beam
      tracePath();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 12;
      ctx.stroke();

      // Crisp white-hot center filament
      tracePath();
      ctx.strokeStyle = 'rgba(220, 252, 231, 0.85)';
      ctx.lineWidth = 0.9;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();

      // On-screen phosphor labels
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(52, 211, 153, 0.9)';
      ctx.fillText(`CH1 OUT: ${vcc.toFixed(1)} Vpp`, 12, 20);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.fillText(`CH2 CAP: Vth 2/3 · Vtr 1/3`, 12, 35);

      const timePerDiv = (calc.period * cyclesVisible) / cols;
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(167, 243, 208, 0.88)';
      ctx.fillText(`TIME/DIV: ${formatTime(timePerDiv, 2)}`, w - 12, 20);
      ctx.fillStyle = running ? 'rgba(52, 211, 153, 0.9)' : 'rgba(251, 191, 36, 0.9)';
      ctx.fillText(running ? 'TRIG: AUTO · RUN' : 'TRIG: HOLD', w - 12, 35);
      ctx.textAlign = 'left';

      // Monostable trigger pulse indicator flash
      if (mode === 'monostable' && now - monoFlashRef.current < 420) {
        const a = 1 - (now - monoFlashRef.current) / 420;
        ctx.fillStyle = `rgba(6, 182, 212, ${(a * 0.25).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Sweep cursor line when running
      if (running && !prefersReduced) {
        const scanX = ((now * 0.00018 * timebase) % 1) * w;
        const scanGrad = ctx.createLinearGradient(scanX - 28, 0, scanX, 0);
        scanGrad.addColorStop(0, 'rgba(16, 185, 129, 0)');
        scanGrad.addColorStop(1, 'rgba(16, 185, 129, 0.14)');
        ctx.fillStyle = scanGrad;
        ctx.fillRect(scanX - 28, 0, 28, h);
        rafId = requestAnimationFrame(drawScope);
      }
    };

    if (prefersReduced || !running) {
      drawScope(performance.now());
    } else {
      rafId = requestAnimationFrame(drawScope);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [calc, mode, running, timebase, vcc, monoTriggerTick]);

  // Logarithmic slider mappings for wide R and C ranges
  const raLog = Math.log10(Math.max(100, Math.min(1e6, ra)));
  const rbLog = Math.log10(Math.max(100, Math.min(1e6, rb)));
  const cLog = Math.log10(Math.max(1e-9, Math.min(1e-3, cap)));

  const shareUrl = buildShareUrl('555', { mode, ra: Math.round(ra), rb: Math.round(rb), c: cap, vcc });

  const summaryText =
    mode === 'astable'
      ? `**VoltLogic — 555 Timer (Astable)**\n- Inputs: Ra = ${formatOhms(ra)}, Rb = ${formatOhms(rb)}, C = ${formatCap(cap)}, Vcc = ${vcc} V\n- Frequency: ${formatFreq(calc.freq, 3)}\n- Duty Cycle: ${calc.duty.toFixed(1)}%\n- Period: ${formatTime(calc.period, 3)} (HIGH: ${formatTime(calc.tHigh, 3)}, LOW: ${formatTime(calc.tLow, 3)})\n- Formula: f = 1.44 / ((Ra + 2·Rb) · C)`
      : `**VoltLogic — 555 Timer (Monostable)**\n- Inputs: R = ${formatOhms(ra)}, C = ${formatCap(cap)}, Vcc = ${vcc} V\n- Pulse Width (tW): ${formatTime(calc.pulseWidth, 3)}\n- Formula: tW = 1.1 · R · C`;

  return (
    <div>
      <ToolActionBar
        toolId="555"
        title="555 Timer & CRT Oscilloscope"
        subtitle="Configure astable oscillators or monostable one-shots with a live dual-channel phosphor CRT waveform display."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar>
          <PresetButton onClick={() => { setMode('astable'); setRa(1000); setRb(68000); setCap(1e-5); }}>
            1 Hz LED Blink
          </PresetButton>
          <PresetButton onClick={() => { setMode('astable'); setRa(1000); setRb(6800); setCap(1e-7); }}>
            1 kHz Audio Tone
          </PresetButton>
          <PresetButton onClick={() => { setMode('astable'); setRa(1000); setRb(1800); setCap(8.2e-9); }}>
            38 kHz IR Carrier
          </PresetButton>
          <PresetButton onClick={() => { setMode('astable'); setRa(10000); setRb(10000); setCap(4.7e-7); }}>
            100 Hz PWM
          </PresetButton>
          <PresetButton onClick={() => { setMode('monostable'); setRa(100000); setCap(1e-5); }}>
            1.1 s One-Shot
          </PresetButton>
        </PresetBar>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Control Console */}
        <div className="vl-panel vl-panel-interactive rounded-2xl p-5 lg:col-span-4 space-y-5">
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-400">
              Operating Mode
            </label>
            <SegmentedControl<TimerMode>
              value={mode}
              fullWidth
              onChange={setMode}
              options={[
                { value: 'astable', label: 'Astable (Clock)' },
                { value: 'monostable', label: 'Monostable' },
              ]}
            />
          </div>

          <TactileSlider
            label={mode === 'astable' ? 'Resistor R1 (Ra)' : 'Timing Resistor R'}
            value={raLog}
            min={2}
            max={6}
            step={0.01}
            displayValue={formatOhms(ra, 2)}
            minLabel="100 Ω"
            maxLabel="1 MΩ"
            onChange={(v) => setRa(Number(Math.pow(10, v).toPrecision(3)))}
          />

          {mode === 'astable' && (
            <TactileSlider
              label="Resistor R2 (Rb)"
              value={rbLog}
              min={2}
              max={6}
              step={0.01}
              displayValue={formatOhms(rb, 2)}
              minLabel="100 Ω"
              maxLabel="1 MΩ"
              onChange={(v) => setRb(Number(Math.pow(10, v).toPrecision(3)))}
            />
          )}

          <TactileSlider
            label="Timing Capacitor C"
            value={cLog}
            min={-9}
            max={-3}
            step={0.01}
            displayValue={formatCap(cap, 2)}
            minLabel="1 nF"
            maxLabel="1 mF"
            onChange={(v) => setCap(Number(Math.pow(10, v).toPrecision(3)))}
          />

          <TactileSlider
            label="Supply Voltage (Vcc)"
            value={vcc}
            min={3}
            max={15}
            step={0.5}
            displayValue={`${vcc.toFixed(1)} V`}
            minLabel="3 V"
            maxLabel="15 V"
            onChange={setVcc}
          />

          {/* Exact numeric inputs */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-700/50 pt-4">
            <label className="block">
              <span className="text-[11px] text-slate-400">Ra (Ω)</span>
              <input
                type="number"
                min={10}
                value={Math.round(ra)}
                onChange={(e) => setRa(Math.max(10, Number(e.target.value) || 1000))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none tabular-nums"
              />
            </label>
            {mode === 'astable' ? (
              <label className="block">
                <span className="text-[11px] text-slate-400">Rb (Ω)</span>
                <input
                  type="number"
                  min={10}
                  value={Math.round(rb)}
                  onChange={(e) => setRb(Math.max(10, Number(e.target.value) || 1000))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none tabular-nums"
                />
              </label>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playSfx('toggleOn');
                  setMonoTriggerTick((t) => t + 1);
                }}
                className="mt-4.5 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/30"
              >
                Fire Trigger
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-700/50 bg-slate-950/70 p-3 font-mono text-[11px] text-slate-300 leading-relaxed">
            {mode === 'astable' ? (
              <>
                <div>f = 1.44 / ((R1 + 2·R2) · C)</div>
                <div>tH = 0.693 · (R1 + R2) · C</div>
                <div>tL = 0.693 · R2 · C</div>
              </>
            ) : (
              <>
                <div>tW = 1.1 · R · C</div>
                <div>Vth = 2/3 · Vcc ({((2 / 3) * vcc).toFixed(2)} V)</div>
              </>
            )}
          </div>
        </div>

        {/* Right CRT Oscilloscope Stage & Readouts */}
        <div className="space-y-5 lg:col-span-8">
          <div className="vl-panel rounded-2xl p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    running
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]'
                      : 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.9)]'
                  }`}
                />
                <span className="font-display text-sm font-semibold text-slate-100">
                  Dual-Trace Phosphor CRT Oscilloscope
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-slate-400">TIMEBASE</span>
                  <SegmentedControl<Timebase>
                    size="sm"
                    value={timebase}
                    onChange={setTimebase}
                    options={[
                      { value: 0.5, label: '0.5×' },
                      { value: 1, label: '1×' },
                      { value: 2, label: '2×' },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSfx(running ? 'toggleOff' : 'toggleOn');
                    setRunning((r) => !r);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    running
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  }`}
                >
                  {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{running ? 'Hold' : 'Run'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    setTimebase(1);
                    setRunning(true);
                  }}
                  aria-label="Reset scope timebase"
                  className="rounded-lg border border-slate-700/70 bg-slate-900/75 p-1.5 text-slate-400 hover:border-cyan-400/40 hover:text-cyan-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* CRT bezel */}
            <div className="relative overflow-hidden rounded-xl border-2 border-slate-700/80 bg-[#020608] crt-vignette">
              <canvas ref={scopeRef} className="block h-[290px] w-full sm:h-[340px]" />
              <div className="crt-scanlines pointer-events-none absolute inset-0" />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <span className="h-0.5 w-4 bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.9)]" />
                  Pin 3 Output
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <span className="h-0.5 w-4 bg-cyan-400 shadow-[0_0_6px_rgba(6,182,212,0.9)]" />
                  Pin 2/6 Cap Charge
                </span>
              </div>
              <span className="font-mono text-slate-500">
                Vth = {((2 / 3) * vcc).toFixed(2)}V · Vtr = {((1 / 3) * vcc).toFixed(2)}V
              </span>
            </div>
          </div>

          {/* Numeric telemetry cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {mode === 'astable' ? (
              <>
                <MetricCard
                  label="Frequency"
                  value={formatFreq(calc.freq, 2).split(' ')[0]}
                  unit={formatFreq(calc.freq, 2).split(' ')[1]}
                  accent="emerald"
                  led
                />
                <MetricCard
                  label="Duty Cycle"
                  value={calc.duty.toFixed(1)}
                  unit="%"
                  sublabel="Always > 50% std"
                  accent="cyan"
                />
                <MetricCard
                  label="High Time (tH)"
                  value={formatTime(calc.tHigh, 2).split(' ')[0]}
                  unit={formatTime(calc.tHigh, 2).split(' ')[1]}
                  sublabel={`Period: ${formatTime(calc.period, 2)}`}
                  accent="slate"
                />
                <MetricCard
                  label="Low Time (tL)"
                  value={formatTime(calc.tLow, 2).split(' ')[0]}
                  unit={formatTime(calc.tLow, 2).split(' ')[1]}
                  sublabel={`Ra/Rb: ${(ra / rb).toFixed(2)}`}
                  accent="slate"
                />
              </>
            ) : (
              <>
                <MetricCard
                  label="Pulse Width (tW)"
                  value={formatTime(calc.pulseWidth, 3).split(' ')[0]}
                  unit={formatTime(calc.pulseWidth, 3).split(' ')[1]}
                  accent="emerald"
                  led
                />
                <MetricCard
                  label="Max Trigger Rate"
                  value={formatFreq(calc.freq, 2).split(' ')[0]}
                  unit={formatFreq(calc.freq, 2).split(' ')[1]}
                  accent="cyan"
                />
                <MetricCard
                  label="Upper Threshold"
                  value={((2 / 3) * vcc).toFixed(2)}
                  unit="V"
                  accent="slate"
                />
                <MetricCard
                  label="Output Peak"
                  value={Math.max(0, vcc - 1.2).toFixed(2)}
                  unit="V"
                  sublabel="BJT typ. drop ~1.2V"
                  accent="amber"
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
