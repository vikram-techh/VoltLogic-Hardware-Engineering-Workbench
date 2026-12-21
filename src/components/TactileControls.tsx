import type { CSSProperties, ReactNode } from 'react';
import { playSfx } from '../utils/audio';
import { sliderPercent } from '../utils/electronics';

interface HardwareToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  accent?: 'cyan' | 'emerald' | 'amber';
}

export function HardwareToggle({
  checked,
  onChange,
  label,
  description,
  accent = 'cyan',
}: HardwareToggleProps) {
  const activeTrack =
    accent === 'emerald'
      ? 'bg-emerald-500/25 border-emerald-400/60 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
      : accent === 'amber'
        ? 'bg-amber-500/25 border-amber-400/60 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
        : 'bg-cyan-500/25 border-cyan-400/60 shadow-[0_0_12px_rgba(6,182,212,0.25)]';

  const activeLed =
    accent === 'emerald'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]'
      : accent === 'amber'
        ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.9)]'
        : 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        playSfx(checked ? 'toggleOff' : 'toggleOn');
        onChange(!checked);
      }}
      className="group flex w-full items-center justify-between gap-3 rounded-lg border border-slate-700/60 bg-slate-900/65 px-3 py-2.5 text-left transition-colors hover:border-cyan-500/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
          <span
            className={`inline-block h-2 w-2 rounded-full transition-all ${
              checked ? activeLed : 'bg-slate-600'
            }`}
          />
          <span className="truncate">{label}</span>
        </div>
        {description && (
          <p className="mt-0.5 truncate pl-4 text-xs text-slate-400">{description}</p>
        )}
      </div>
      <div
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-all duration-150 ${
          checked ? activeTrack : 'border-slate-700 bg-slate-950/90'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full border border-white/30 bg-gradient-to-b from-slate-200 to-slate-400 shadow-md transition-transform duration-150 ${
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
          }`}
        />
      </div>
    </button>
  );
}

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string | number> {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string | number>({
  value,
  options,
  onChange,
  size = 'md',
  fullWidth = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={`inline-flex rounded-lg border border-slate-700/70 bg-slate-950/80 p-1 ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => {
              if (!active) {
                playSfx('click');
                onChange(opt.value);
              }
            }}
            className={`whitespace-nowrap shrink-0 rounded-md font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 ${
              fullWidth ? 'flex-1 text-center' : ''
            } ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm'} ${
              active
                ? 'border border-cyan-400/45 bg-cyan-500/18 text-cyan-200 shadow-[0_0_14px_rgba(6,182,212,0.18)]'
                : 'border border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface TactileSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue: string;
  onChange: (next: number) => void;
  minLabel?: string;
  maxLabel?: string;
  ticks?: number;
}

export function TactileSlider({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
  minLabel,
  maxLabel,
  ticks = 5,
}: TactileSliderProps) {
  const style = {
    '--slider-pct': sliderPercent(value, min, max),
  } as CSSProperties;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
          {displayValue}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={style}
        onChange={(e) => onChange(Number(e.target.value))}
        className="vl-slider w-full"
      />
      <div className="flex items-center justify-between px-0.5">
        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
          {minLabel ?? ''}
        </span>
        {ticks > 0 && (
          <div className="flex flex-1 items-center justify-evenly px-3 opacity-35">
            {Array.from({ length: ticks }).map((_, i) => (
              <span key={i} className="h-1.5 w-px bg-slate-500" />
            ))}
          </div>
        )}
        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
          {maxLabel ?? ''}
        </span>
      </div>
    </div>
  );
}

interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  sublabel?: string;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'slate';
  led?: boolean;
}

export function MetricCard({
  label,
  value,
  unit,
  sublabel,
  accent = 'cyan',
  led = false,
}: MetricCardProps) {
  const colorMap = {
    cyan: 'text-cyan-300',
    emerald: 'text-emerald-300',
    amber: 'text-amber-300',
    rose: 'text-rose-300',
    slate: 'text-slate-100',
  };
  const ledMap = {
    cyan: 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.85)]',
    emerald: 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.85)]',
    amber: 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.85)]',
    rose: 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.85)]',
    slate: 'bg-slate-400',
  };

  return (
    <div className="rounded-xl border border-slate-700/60 bg-slate-900/65 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium tracking-wide text-slate-400">
          {label}
        </span>
        {led && <span className={`h-2 w-2 rounded-full ${ledMap[accent]}`} />}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${colorMap[accent]}`}>
          {value}
        </span>
        {unit && (
          <span className="font-mono text-xs font-medium text-slate-400">{unit}</span>
        )}
      </div>
      {sublabel && (
        <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">{sublabel}</p>
      )}
    </div>
  );
}

interface PresetChipBarProps {
  label?: string;
  children: ReactNode;
}

export function PresetBar({ label = 'Quick Presets', children }: PresetChipBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      {children}
    </div>
  );
}

export function PresetButton({
  children,
  onClick,
  active = false,
}: {
  children: ReactNode;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        playSfx('preset');
        onClick();
      }}
      className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-all ${
        active
          ? 'border-cyan-400/55 bg-cyan-500/20 text-cyan-200'
          : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-cyan-500/45 hover:text-cyan-200'
      }`}
    >
      {children}
    </button>
  );
}
