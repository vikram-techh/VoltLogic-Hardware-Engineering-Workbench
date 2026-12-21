import { ArrowRight, QrCode, Search, Star } from 'lucide-react';
import {
  COMMAND_PRESETS,
  TOOLS,
  type CommandPreset,
  type ToolId,
} from './registry';
import { playSfx } from '../utils/audio';

interface WorkbenchHomeProps {
  favorites: ToolId[];
  onTogglePin: (id: ToolId) => void;
  onSelectTool: (id: ToolId) => void;
  onSelectPreset: (preset: CommandPreset) => void;
  onOpenPalette: () => void;
}

export function WorkbenchHome({
  favorites,
  onTogglePin,
  onSelectTool,
  onSelectPreset,
  onOpenPalette,
}: WorkbenchHomeProps) {
  const workbenchTools = TOOLS.filter((t) => t.id !== 'home');
  const pinnedTools = workbenchTools.filter((t) => favorites.includes(t.id));

  const accentText = {
    cyan: 'text-cyan-300',
    emerald: 'text-emerald-300',
    amber: 'text-amber-300',
  };

  const accentBorder = {
    cyan: 'border-cyan-400/35 bg-cyan-500/12 text-cyan-300',
    emerald: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300',
    amber: 'border-amber-400/35 bg-amber-500/12 text-amber-300',
  };

  return (
    <div className="space-y-8">
      {/* Hero Showcase */}
      <section className="vl-panel relative overflow-hidden rounded-3xl p-6 sm:p-9">
        <div className="relative z-10 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl [text-wrap:balance]">
              Hardware Engineering, Live on Your Bench
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Real-time phosphor CRT oscilloscope simulation, 3D shaded resistor decoding, Quine-McCluskey K-Map hover-to-loop highlighting, and instant lab-to-phone QR handoff—engineered for speed without clutter.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onSelectTool('555');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/60 bg-cyan-500/20 px-5 py-2.5 text-sm font-semibold text-cyan-100 shadow-[0_0_24px_rgba(6,182,212,0.22)] transition-all hover:bg-cyan-500/30"
              >
                <span>Open 555 Oscilloscope</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  onOpenPalette();
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-400/45 hover:text-white"
              >
                <Search className="h-4 w-4 text-cyan-400" />
                <span>Jump with</span>
                <kbd className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                  Ctrl+K
                </kbd>
              </button>
            </div>
          </div>

          {/* Live Mini Hardware Preview Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-700/70 bg-[#050d0e] p-4 shadow-inner">
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-emerald-300">
                <span>CH1 · 1.0 kHz ASTABLE</span>
                <span>5.0 Vpp</span>
              </div>
              <svg viewBox="0 0 320 92" className="block w-full">
                {/* Faint graticule */}
                {[1, 2, 3, 4].map((i) => (
                  <line key={`v${i}`} x1={i * 64} y1="0" x2={i * 64} y2="92" stroke="rgba(16,185,129,0.12)" />
                ))}
                {[1, 2, 3].map((j) => (
                  <line key={`h${j}`} x1="0" y1={j * 23} x2="320" y2={j * 23} stroke="rgba(16,185,129,0.12)" />
                ))}
                {/* Capacitor curve */}
                <path
                  d="M0,62 Q22,30 44,30 Q62,56 80,62 Q102,30 124,30 Q142,56 160,62 Q182,30 204,30 Q222,56 240,62 Q262,30 284,30 Q302,56 320,62"
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="1.5"
                  opacity="0.75"
                />
                {/* Square wave phosphor beam */}
                <path
                  d="M0,72 L0,20 L44,20 L44,72 L80,72 L80,20 L124,20 L124,72 L160,72 L160,20 L204,20 L204,72 L240,72 L240,20 L284,20 L284,72 L320,72"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.4"
                  style={{ filter: 'drop-shadow(0 0 8px rgba(16,185,129,0.9))' }}
                />
              </svg>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 font-mono text-[10px]">
                <div>
                  <span className="text-slate-500">9 Tools</span>
                  <div className="text-slate-200 font-semibold">Live SVG/CRT</div>
                </div>
                <div>
                  <span className="text-slate-500">Shortcuts</span>
                  <div className="text-cyan-300 font-semibold">Cmd+K Ready</div>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">Handoff</span>
                  <div className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                    <QrCode className="h-3 w-3" /> QR Sync
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pinned Favorites Quick Dock */}
      {pinnedTools.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">
              Pinned Favorites
            </h2>
            <span className="text-xs text-slate-400">Saved locally in your browser</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {pinnedTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    playSfx('click');
                    onSelectTool(tool.id);
                  }}
                  className="vl-panel vl-panel-interactive group flex items-center gap-3 rounded-xl p-3.5 text-left"
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${accentBorder[tool.accent]}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-white group-hover:text-cyan-200">
                      {tool.shortName}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      {tool.route}
                    </div>
                  </div>
                  <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Full Engineering Suite */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-white">
            Engineering Suite
          </h2>
          <span className="text-xs text-slate-400">Star any instrument to pin it to your quick dock</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {workbenchTools.map((tool) => {
            const Icon = tool.icon;
            const pinned = favorites.includes(tool.id);
            return (
              <div
                key={tool.id}
                className="vl-panel vl-panel-interactive group relative flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${accentBorder[tool.accent]}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSfx(pinned ? 'toggleOff' : 'toggleOn');
                        onTogglePin(tool.id);
                      }}
                      aria-label={pinned ? `Unpin ${tool.name}` : `Pin ${tool.name}`}
                      className={`rounded-lg border p-1.5 transition-colors ${
                        pinned
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                          : 'border-slate-700/70 bg-slate-900/70 text-slate-500 hover:border-amber-400/40 hover:text-amber-200'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${pinned ? 'fill-amber-300' : ''}`} />
                    </button>
                  </div>

                  <div className="mt-4">
                    <div className="text-[11px] font-medium text-slate-400">
                      {tool.category}
                    </div>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-white group-hover:text-cyan-200">
                      {tool.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <span className="font-mono text-[11px] text-slate-500">{tool.route}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      onSelectTool(tool.id);
                    }}
                    className={`inline-flex items-center gap-1 text-xs font-semibold transition-transform group-hover:translate-x-0.5 ${accentText[tool.accent]}`}
                  >
                    <span>Launch</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* One-Click Circuit Presets */}
      <section className="vl-panel rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">
            Instant Lab Presets
          </h2>
          <span className="text-xs text-slate-400">Load pre-tuned configurations in one click</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {COMMAND_PRESETS.slice(0, 6).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                playSfx('preset');
                onSelectPreset(preset);
              }}
              className="group flex items-center justify-between gap-2 rounded-xl border border-slate-700/60 bg-slate-950/60 px-3.5 py-2.5 text-left transition-all hover:border-cyan-400/45 hover:bg-slate-900/80"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-slate-100 group-hover:text-cyan-200">
                  {preset.title}
                </div>
                <div className="truncate font-mono text-[11px] text-slate-400">
                  {preset.subtitle}
                </div>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-colors group-hover:text-cyan-300" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
