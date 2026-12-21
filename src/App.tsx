/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Menu,
  Search,
  Star,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CircuitBackground } from './components/CircuitBackground';
import { CommandPalette } from './components/CommandPalette';
import { KMapTool } from './tools/KMapTool';
import { LedResistorTool } from './tools/LedResistorTool';
import { NumberBaseTool } from './tools/NumberBaseTool';
import { OhmsLawTool } from './tools/OhmsLawTool';
import { PcbTraceTool } from './tools/PcbTraceTool';
import { RcFilterTool } from './tools/RcFilterTool';
import {
  getToolById,
  TOOLS,
  type CommandPreset,
  type ToolId,
} from './tools/registry';
import { ResistorTool } from './tools/ResistorTool';
import { Timer555Tool } from './tools/Timer555Tool';
import { VoltageDividerTool } from './tools/VoltageDividerTool';
import { WorkbenchHome } from './tools/WorkbenchHome';
import { playSfx, setSfxEnabled } from './utils/audio';
import { readUrlParams } from './utils/electronics';

const FAVORITES_KEY = 'voltlogic.favorites.v1';
const DEFAULT_FAVORITES: ToolId[] = ['555', 'resistor', 'kmap'];

function loadFavorites(): ToolId[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return DEFAULT_FAVORITES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter((id): id is ToolId =>
        TOOLS.some((t) => t.id === id && t.id !== 'home')
      );
      return valid;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FAVORITES;
}

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>(() => {
    const params = readUrlParams();
    const t = params.get('tool');
    if (t && TOOLS.some((item) => item.id === t)) return t as ToolId;
    return 'home';
  });

  const [incomingParams, setIncomingParams] = useState<URLSearchParams | undefined>(() => {
    const p = readUrlParams();
    return Array.from(p.keys()).length > 0 ? p : undefined;
  });
  const [presetNonce, setPresetNonce] = useState(0);

  const [favorites, setFavorites] = useState<ToolId[]>(loadFavorites);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sfxOn, setSfxOn] = useState(false);
  const [clockText, setClockText] = useState('');
  const [tickerFreq, setTickerFreq] = useState('1.000 kHz');

  // Persist favorites
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage errors
    }
  }, [favorites]);

  // Global Cmd+K / Ctrl+K listener
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        playSfx('click');
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Subtle live clock & reference oscillator readout in top telemetry bar
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString([], {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      const jitter = (Math.sin(now.getTime() / 900) * 0.002).toFixed(3);
      const val = (1 + Number(jitter)).toFixed(3);
      setTickerFreq(`${val} kHz`);
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, []);

  const toggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) {
      playSfx('toggleOn', true);
    }
  };

  const togglePin = (id: ToolId) => {
    if (id === 'home') return;
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectTool = (id: ToolId) => {
    setActiveTool(id);
    setMobileNavOpen(false);
    // Keep URL clean when switching manually without preset params
    try {
      const url = new URL(window.location.href);
      url.search = id === 'home' ? '' : `?tool=${id}`;
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history errors inside restricted iframes
    }
  };

  const handleSelectPreset = (preset: CommandPreset) => {
    const params = new URLSearchParams({ tool: preset.toolId, ...preset.params });
    setIncomingParams(params);
    setPresetNonce((n) => n + 1);
    setActiveTool(preset.toolId);
    setMobileNavOpen(false);
  };

  const activeMeta = useMemo(() => getToolById(activeTool), [activeTool]);
  const pinnedTools = useMemo(
    () => TOOLS.filter((t) => favorites.includes(t.id)),
    [favorites]
  );

  const groupedTools = useMemo(() => {
    const order: Array<(typeof TOOLS)[number]['category']> = [
      'Timing & Signal',
      'Digital Logic',
      'Analog & Power',
      'Layout',
    ];
    return order.map((cat) => ({
      category: cat,
      items: TOOLS.filter((t) => t.category === cat),
    }));
  }, []);

  const renderTool = () => {
    const isPinned = favorites.includes(activeTool);
    const shared = {
      isPinned,
      onTogglePin: () => togglePin(activeTool),
      initialParams: incomingParams,
      presetNonce,
    };

    switch (activeTool) {
      case '555':
        return <Timer555Tool {...shared} />;
      case 'resistor':
        return <ResistorTool {...shared} />;
      case 'kmap':
        return <KMapTool {...shared} />;
      case 'ohms':
        return <OhmsLawTool {...shared} />;
      case 'divider':
        return <VoltageDividerTool {...shared} />;
      case 'led':
        return <LedResistorTool {...shared} />;
      case 'rc':
        return <RcFilterTool {...shared} />;
      case 'base':
        return <NumberBaseTool {...shared} />;
      case 'pcb':
        return <PcbTraceTool {...shared} />;
      default:
        return (
          <WorkbenchHome
            favorites={favorites}
            onTogglePin={togglePin}
            onSelectTool={handleSelectTool}
            onSelectPreset={handleSelectPreset}
            onOpenPalette={() => setPaletteOpen(true)}
          />
        );
    }
  };

  return (
    <div className="relative min-h-screen bg-[#06090f] text-slate-100">
      {/* Live PCB Circuit-Node Animated Canvas Background */}
      <CircuitBackground />

      {/* Top Telemetry Header */}
      <header className="sticky top-0 z-30 border-b border-slate-700/55 bg-[#070b13]/85 backdrop-blur-xl">
        <div className="flex h-12 items-center justify-between gap-3 px-3 sm:px-5">
          {/* Left: Mobile Drawer Toggle + Brand + BENCH ONLINE LED */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                setMobileNavOpen((o) => !o);
              }}
              aria-label="Toggle navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/80 text-slate-300 hover:border-cyan-400/50 hover:text-white lg:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                playSfx('click');
                handleSelectTool('home');
              }}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-left focus-visible:outline-none"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/50 bg-cyan-500/15 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.28)]">
                <Zap className="h-4 w-4" />
              </span>
              <span className="font-display text-base font-bold tracking-tight text-white">
                VoltLogic
              </span>
            </button>

            <div className="hidden h-4 w-px bg-slate-700/70 sm:block" />

            {/* Pulsing BENCH ONLINE LED Status Indicator */}
            <div className="hidden shrink-0 items-center gap-2 whitespace-nowrap sm:flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]" />
              </span>
              <span className="font-mono text-[11px] font-semibold tracking-wider text-emerald-300">
                BENCH ONLINE
              </span>
            </div>

            <div className="hidden h-4 w-px bg-slate-700/70 md:block" />

            {/* Active Tool Route */}
            <span className="hidden truncate font-mono text-[11px] text-slate-400 md:inline">
              {activeMeta.route}
            </span>
          </div>

          {/* Right: Live Clock/Freq Ticker + SFX Toggle + Cmd+K Trigger */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <div className="hidden items-center gap-2.5 font-mono text-[11px] text-slate-400 tabular-nums xl:flex">
              <span className="text-cyan-300">REF {tickerFreq}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>{clockText}</span>
            </div>

            <button
              type="button"
              onClick={toggleSfx}
              aria-pressed={sfxOn}
              title={sfxOn ? 'Mute hardware click SFX' : 'Enable subtle hardware click SFX'}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 font-mono text-[11px] font-medium transition-all ${
                sfxOn
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                  : 'border-slate-700/70 bg-slate-900/75 text-slate-400 hover:border-slate-500 hover:text-slate-200'
              }`}
            >
              {sfxOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">SFX</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playSfx('click');
                setPaletteOpen(true);
              }}
              className="inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700/80 bg-slate-900/85 px-2.5 text-xs text-slate-300 transition-all hover:border-cyan-400/55 hover:text-white hover:shadow-[0_0_14px_rgba(6,182,212,0.2)] sm:px-3"
            >
              <Search className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                Cmd+K
              </kbd>
            </button>
          </div>
        </div>
      </header>

      <div className="relative z-10 flex min-h-[calc(100vh-3rem)]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-12 hidden h-[calc(100vh-3rem)] w-64 shrink-0 overflow-y-auto border-r border-slate-700/45 bg-[#070b13]/72 px-3 py-4 backdrop-blur-xl lg:block">
          <nav className="space-y-5">
            {/* Home / Workbench link */}
            <div>
              {(() => {
                const HomeIcon = TOOLS[0].icon;
                const active = activeTool === 'home';
                return (
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click');
                      handleSelectTool('home');
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-all ${
                      active
                        ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-100 shadow-[0_0_16px_rgba(6,182,212,0.14)]'
                        : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white'
                    }`}
                  >
                    <HomeIcon className="h-4 w-4 shrink-0 text-cyan-400" />
                    <span className="truncate">Workbench Home</span>
                  </button>
                );
              })()}
            </div>

            {/* Pinned Favorites Quick-Access Dock */}
            {pinnedTools.length > 0 && (
              <div>
                <div className="mb-1.5 flex items-center justify-between px-2">
                  <span className="text-[11px] font-semibold tracking-wide text-amber-300/90">
                    Pinned Favorites
                  </span>
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                </div>
                <div className="space-y-0.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] p-1.5">
                  {pinnedTools.map((t) => {
                    const Icon = t.icon;
                    const active = activeTool === t.id;
                    return (
                      <button
                        key={`pin-${t.id}`}
                        type="button"
                        onClick={() => {
                          playSfx('click');
                          handleSelectTool(t.id);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'bg-cyan-500/20 text-cyan-100'
                            : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span className="truncate">{t.shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Categorized Engineering Instruments */}
            {groupedTools.map((group) => (
              <div key={group.category}>
                <div className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-500">
                  {group.category}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((tool) => {
                    const Icon = tool.icon;
                    const active = activeTool === tool.id;
                    const pinned = favorites.includes(tool.id);
                    return (
                      <div key={tool.id} className="group flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('click');
                            handleSelectTool(tool.id);
                          }}
                          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                            active
                              ? 'border-cyan-400/45 bg-cyan-500/16 text-cyan-100 shadow-[0_0_12px_rgba(6,182,212,0.14)]'
                              : 'border-transparent text-slate-300 hover:bg-slate-800/55 hover:text-white'
                          }`}
                        >
                          <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-400 group-hover:text-cyan-300'}`} />
                          <span className="truncate">{tool.shortName}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSfx(pinned ? 'toggleOff' : 'toggleOn');
                            togglePin(tool.id);
                          }}
                          aria-label={pinned ? `Unpin ${tool.shortName}` : `Pin ${tool.shortName}`}
                          className={`rounded-md p-1.5 transition-opacity ${
                            pinned
                              ? 'text-amber-300 opacity-100'
                              : 'text-slate-600 opacity-0 hover:text-amber-200 group-hover:opacity-100 focus:opacity-100'
                          }`}
                        >
                          <Star className={`h-3 w-3 ${pinned ? 'fill-amber-300' : ''}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="h-full w-72 overflow-y-auto border-r border-slate-700/70 bg-[#070b13] p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-base font-bold text-white">VoltLogic</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-1">
                {TOOLS.map((tool) => {
                  const Icon = tool.icon;
                  const active = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        playSfx('click');
                        handleSelectTool(tool.id);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium ${
                        active
                          ? 'border-cyan-400/50 bg-cyan-500/18 text-cyan-100'
                          : 'border-transparent text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-cyan-400" />
                      <span>{tool.shortName}</span>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            {/* Compact Pinned Favorites Quick Bar when inside a tool */}
            {activeTool !== 'home' && pinnedTools.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  Pinned:
                </span>
                {pinnedTools.map((t) => {
                  const active = t.id === activeTool;
                  return (
                    <button
                      key={`bar-${t.id}`}
                      type="button"
                      onClick={() => {
                        playSfx('click');
                        handleSelectTool(t.id);
                      }}
                      className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-cyan-400/55 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-700/70 bg-slate-900/65 text-slate-300 hover:border-cyan-400/40 hover:text-white'
                      }`}
                    >
                      {t.shortName}
                    </button>
                  );
                })}
              </div>
            )}

            {renderTool()}

            {/* Quiet Footer */}
            <footer className="mt-10 border-t border-slate-800/70 pt-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>VoltLogic — Hardware Engineering Workbench</span>
              <div className="flex flex-wrap items-center gap-3 font-mono">
                <span>Ctrl+K Palette · URL State Sync</span>
                <span aria-hidden="true">·</span>
                <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="transition-colors hover:text-slate-300">
                  sitemap.xml
                </a>
              </div>
            </footer>
          </div>
        </main>
      </div>

      {/* Cmd+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        favorites={favorites}
        onSelectTool={handleSelectTool}
        onSelectPreset={handleSelectPreset}
      />
    </div>
  );
}
