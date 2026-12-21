import { useEffect, useState } from 'react';
import {
  MetricCard,
  SegmentedControl,
} from '../components/TactileControls';
import { ToolActionBar } from '../components/ToolActionBar';
import { playSfx } from '../utils/audio';
import { buildShareUrl } from '../utils/electronics';

interface NumberBaseProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

export function NumberBaseTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: NumberBaseProps) {
  const [bits, setBits] = useState<8 | 16>(8);
  const [val, setVal] = useState(170); // 0xAA = 10101010
  const [operandB, setOperandB] = useState(15); // 0x0F

  useEffect(() => {
    if (!initialParams) return;
    const pVal = Number(initialParams.get('v'));
    if (Number.isInteger(pVal) && pVal >= 0) setVal(pVal);
    const pBits = Number(initialParams.get('bits'));
    if (pBits === 8 || pBits === 16) setBits(pBits);
  }, [initialParams, presetNonce]);

  const mask = (1 << bits) - 1;
  const masked = val & mask;
  const maskedB = operandB & mask;
  const signedVal = masked >= 1 << (bits - 1) ? masked - (1 << bits) : masked;

  const toggleBit = (bitIdx: number) => {
    playSfx('cell');
    setVal((prev) => (prev ^ (1 << bitIdx)) & mask);
  };

  const applyText = (str: string, radix: number) => {
    const clean = str.trim().replace(/^0[xXbBoO]/, '');
    if (clean === '') { setVal(0); return; }
    const parsed = parseInt(clean, radix);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setVal(parsed & mask);
    }
  };

  const shareUrl = buildShareUrl('base', { v: masked, bits });

  const summaryText = `**VoltLogic — Number Base & Bitwise (${bits}-Bit)**\n- Decimal (Unsigned): ${masked} (Signed: ${signedVal})\n- Hexadecimal: 0x${masked.toString(16).toUpperCase().padStart(bits / 4, '0')}\n- Binary: 0b${masked.toString(2).padStart(bits, '0')}\n- Octal: 0o${masked.toString(8)}`;

  return (
    <div>
      <ToolActionBar
        toolId="base"
        title="Number Base & Bitwise Lab"
        subtitle="Flip tactile binary LED bit switches to synchronize HEX, Decimal, Octal, Two's Complement, and bitwise operations."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      {/* Interactive LED Bit Register */}
      <div className="vl-panel vl-panel-interactive mb-5 rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-sm font-semibold text-white">
              Register A Bit Switches
            </h2>
            <SegmentedControl<8 | 16>
              size="sm"
              value={bits}
              onChange={(next) => {
                setBits(next);
                setVal((v) => v & ((1 << next) - 1));
              }}
              options={[
                { value: 8, label: '8-Bit' },
                { value: 16, label: '16-Bit' },
              ]}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { playSfx('click'); setVal((v) => (~v) & mask); }}
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-cyan-400/50 hover:text-white"
            >
              NOT (~)
            </button>
            <button
              type="button"
              onClick={() => { playSfx('click'); setVal((v) => (v << 1) & mask); }}
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-cyan-400/50 hover:text-white"
            >
              &lt;&lt; 1
            </button>
            <button
              type="button"
              onClick={() => { playSfx('click'); setVal((v) => (v >>> 1) & mask); }}
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-cyan-400/50 hover:text-white"
            >
              &gt;&gt; 1
            </button>
            <button
              type="button"
              onClick={() => { playSfx('click'); setVal(0); }}
              className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-rose-400/50 hover:text-rose-200"
            >
              CLR
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {Array.from({ length: bits }).map((_, i) => {
            const bitIdx = bits - 1 - i;
            const on = ((masked >> bitIdx) & 1) === 1;
            return (
              <button
                key={bitIdx}
                type="button"
                onClick={() => toggleBit(bitIdx)}
                className={`flex flex-col items-center justify-center rounded-xl border py-2.5 transition-all ${
                  on
                    ? 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                    : 'border-slate-700/70 bg-slate-950/75 text-slate-500 hover:border-slate-500'
                }`}
              >
                <span
                  className={`mb-1.5 h-2 w-2 rounded-full ${
                    on ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]' : 'bg-slate-700'
                  }`}
                />
                <span className="font-mono text-lg font-bold leading-none">{on ? 1 : 0}</span>
                <span className="mt-1 font-mono text-[10px] opacity-70">b{bitIdx}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Synchronized Radix Inputs */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="vl-panel rounded-xl p-4">
          <label className="text-xs font-medium text-slate-400">Decimal (Unsigned)</label>
          <input
            type="text"
            value={masked}
            onChange={(e) => applyText(e.target.value, 10)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-2 font-mono text-base font-bold text-cyan-300 focus:border-cyan-400 focus:outline-none tabular-nums"
          />
          <p className="mt-1 font-mono text-[11px] text-slate-500">Signed: {signedVal}</p>
        </div>

        <div className="vl-panel rounded-xl p-4">
          <label className="text-xs font-medium text-slate-400">Hexadecimal (0x)</label>
          <input
            type="text"
            value={masked.toString(16).toUpperCase().padStart(bits / 4, '0')}
            onChange={(e) => applyText(e.target.value, 16)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-2 font-mono text-base font-bold text-emerald-300 focus:border-cyan-400 focus:outline-none tabular-nums"
          />
        </div>

        <div className="vl-panel rounded-xl p-4">
          <label className="text-xs font-medium text-slate-400">Octal (0o)</label>
          <input
            type="text"
            value={masked.toString(8)}
            onChange={(e) => applyText(e.target.value, 8)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-2 font-mono text-base font-bold text-amber-300 focus:border-cyan-400 focus:outline-none tabular-nums"
          />
        </div>

        <div className="vl-panel rounded-xl p-4">
          <label className="text-xs font-medium text-slate-400">Operand B (Mask, Dec)</label>
          <input
            type="number"
            min={0}
            value={maskedB}
            onChange={(e) => setOperandB(Math.max(0, Number(e.target.value) || 0) & mask)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-2 font-mono text-base font-bold text-slate-200 focus:border-cyan-400 focus:outline-none tabular-nums"
          />
          <p className="mt-1 font-mono text-[11px] text-slate-500">
            0x{maskedB.toString(16).toUpperCase().padStart(bits / 4, '0')}
          </p>
        </div>
      </div>

      {/* Bitwise outputs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard
          label="A AND B (Mask)"
          value={`0x${(masked & maskedB).toString(16).toUpperCase().padStart(bits / 4, '0')}`}
          sublabel={`Dec: ${masked & maskedB}`}
          accent="cyan"
        />
        <MetricCard
          label="A OR B (Set)"
          value={`0x${(masked | maskedB).toString(16).toUpperCase().padStart(bits / 4, '0')}`}
          sublabel={`Dec: ${masked | maskedB}`}
          accent="emerald"
        />
        <MetricCard
          label="A XOR B (Toggle)"
          value={`0x${(masked ^ maskedB).toString(16).toUpperCase().padStart(bits / 4, '0')}`}
          sublabel={`Dec: ${masked ^ maskedB}`}
          accent="amber"
        />
      </div>
    </div>
  );
}
