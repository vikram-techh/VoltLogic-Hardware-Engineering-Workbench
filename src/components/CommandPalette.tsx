import { ArrowRight, CornerDownLeft, Search, Star, Zap } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMMAND_PRESETS,
  TOOLS,
  type CommandPreset,
  type ToolId,
} from '../tools/registry';
import { playSfx } from '../utils/audio';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  favorites: ToolId[];
  onSelectTool: (id: ToolId) => void;
  onSelectPreset: (preset: CommandPreset) => void;
}

type Item =
  | { kind: 'tool'; id: string; toolId: ToolId; title: string; subtitle: string; category: string; pinned: boolean }
  | { kind: 'preset'; id: string; preset: CommandPreset; title: string; subtitle: string; category: string };

export function CommandPalette({
  open,
  onClose,
  favorites,
  onSelectTool,
  onSelectPreset,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const matchedTools: Item[] = TOOLS.filter((t) => {
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.includes(q))
      );
    }).map((t) => ({
      kind: 'tool',
      id: `tool-${t.id}`,
      toolId: t.id,
      title: t.name,
      subtitle: t.description,
      category: t.category,
      pinned: favorites.includes(t.id),
    }));

    const matchedPresets: Item[] = COMMAND_PRESETS.filter((p) => {
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.toolId.toLowerCase().includes(q)
      );
    }).map((p) => ({
      kind: 'preset',
      id: `preset-${p.id}`,
      preset: p,
      title: p.title,
      subtitle: p.subtitle,
      category: 'Preset',
    }));

    // Put pinned tools first when query is empty
    if (!q) {
      matchedTools.sort((a, b) => {
        if (a.kind === 'tool' && b.kind === 'tool') {
          return Number(b.pinned) - Number(a.pinned);
        }
        return 0;
      });
    }

    return [...matchedTools, ...matchedPresets];
  }, [query, favorites]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  if (!open) return null;

  const commit = (item: Item | undefined) => {
    if (!item) return;
    if (item.kind === 'tool') {
      playSfx('click');
      onSelectTool(item.toolId);
    } else {
      playSfx('preset');
      onSelectPreset(item.preset);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commit(items[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="vl-panel vl-modal-enter w-full max-w-2xl overflow-hidden rounded-2xl border-cyan-500/35"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-700/70 bg-slate-950/70 px-4 py-3.5">
          <Search className="h-4.5 w-4.5 shrink-0 text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools or jump to a preset (e.g., 555, 4.7k, kmap, bode, pcb)..."
            className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
          />
          <kbd className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
            ESC
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-400">
              No tools or presets match <span className="font-mono text-cyan-300">"{query}"</span>.
            </div>
          ) : (
            <div className="space-y-0.5">
              {items.map((item, idx) => {
                const isActive = idx === activeIndex;
                const toolMeta =
                  item.kind === 'tool'
                    ? TOOLS.find((t) => t.id === item.toolId)
                    : TOOLS.find((t) => t.id === item.preset.toolId);
                const Icon = toolMeta?.icon ?? Zap;

                return (
                  <button
                    key={item.id}
                    type="button"
                    data-idx={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => commit(item)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isActive
                        ? 'bg-cyan-500/16 text-white ring-1 ring-cyan-400/40'
                        : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        item.kind === 'preset'
                          ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                          : isActive
                            ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                            : 'border-slate-700/70 bg-slate-900/80 text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{item.title}</span>
                        {item.kind === 'tool' && item.pinned && (
                          <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-400">{item.subtitle}</p>
                    </div>
                    <span className="hidden shrink-0 font-mono text-[11px] text-slate-500 sm:inline">
                      {item.category}
                    </span>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-opacity ${
                        isActive ? 'text-cyan-300 opacity-100' : 'opacity-0'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-700/60 bg-slate-950/75 px-4 py-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[10px]">↑↓</kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex items-center rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[10px]">
                <CornerDownLeft className="h-2.5 w-2.5" />
              </kbd>
              Launch
            </span>
          </div>
          <span className="font-mono text-slate-500">{items.length} results</span>
        </div>
      </div>
    </div>
  );
}
