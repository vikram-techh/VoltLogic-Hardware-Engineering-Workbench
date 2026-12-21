import { RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  MetricCard,
  PresetBar,
  PresetButton,
  SegmentedControl,
} from '../components/TactileControls';
import { ToolActionBar } from '../components/ToolActionBar';
import { playSfx } from '../utils/audio';
import { buildShareUrl } from '../utils/electronics';
import {
  formatMintermList,
  getGridDimensions,
  indexFromRowCol,
  solveKMap,
  type CellValue,
  type KMapMode,
  type KMapVars,
} from '../utils/kmapSolver';

interface KMapToolProps {
  isPinned: boolean;
  onTogglePin: () => void;
  initialParams?: URLSearchParams;
  presetNonce?: number;
}

const DEFAULT_4VAR: CellValue[] = [
  1, 0, 1, 0,
  0, 0, 0, 0,
  1, 2, 1, 0,
  0, 0, 0, 0,
];

function padCells(cells: CellValue[], vars: KMapVars): CellValue[] {
  const len = 1 << vars;
  if (cells.length === len) return cells;
  return Array.from({ length: len }, (_, i) => cells[i] ?? 0);
}

export function KMapTool({
  isPinned,
  onTogglePin,
  initialParams,
  presetNonce,
}: KMapToolProps) {
  const [vars, setVars] = useState<KMapVars>(4);
  const [mode, setMode] = useState<KMapMode>('SOP');
  const [cells, setCells] = useState<CellValue[]>(DEFAULT_4VAR);
  const [hoveredGroupId, setHoveredGroupId] = useState<number | null>(null);
  const [mintermInput, setMintermInput] = useState('');

  useEffect(() => {
    if (!initialParams) return;
    const pVars = Number(initialParams.get('vars'));
    const nextVars: KMapVars = pVars === 2 ? 2 : pVars === 3 ? 3 : 4;
    if (pVars === 2 || pVars === 3 || pVars === 4) setVars(nextVars);
    const pMode = initialParams.get('mode');
    if (pMode === 'SOP' || pMode === 'POS') setMode(pMode);
    const pMap = initialParams.get('m');
    if (pMap && pMap.length >= 4) {
      const parsed: CellValue[] = pMap.split('').map((ch) => (ch === '1' ? 1 : ch === '2' ? 2 : 0));
      setCells(padCells(parsed, nextVars));
    }
  }, [initialParams, presetNonce]);

  const dims = useMemo(() => getGridDimensions(vars), [vars]);
  const solution = useMemo(() => solveKMap(padCells(cells, vars), vars, mode), [cells, vars, mode]);

  const cycleCell = (idx: number) => {
    playSfx('cell');
    setCells((prev) => {
      const next = padCells([...prev], vars);
      next[idx] = ((next[idx] + 1) % 3) as CellValue;
      return next;
    });
  };

  const applyVars = (nextVars: KMapVars) => {
    setVars(nextVars);
    setHoveredGroupId(null);
    setCells((prev) => padCells(prev, nextVars));
  };

  const applyMintermText = () => {
    const tokens = mintermInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const len = 1 << vars;
    const next: CellValue[] = Array(len).fill(mode === 'SOP' ? 0 : 1);
    for (const tok of tokens) {
      if (tok.toLowerCase().startsWith('d') || tok.toLowerCase().startsWith('x')) {
        const n = Number(tok.slice(1));
        if (Number.isInteger(n) && n >= 0 && n < len) next[n] = 2;
      } else {
        const n = Number(tok);
        if (Number.isInteger(n) && n >= 0 && n < len) next[n] = mode === 'SOP' ? 1 : 0;
      }
    }
    playSfx('preset');
    setCells(next);
  };

  const ones = useMemo(() => formatMintermList(padCells(cells, vars), 1), [cells, vars]);
  const zeros = useMemo(() => formatMintermList(padCells(cells, vars), 0), [cells, vars]);
  const dcs = useMemo(() => formatMintermList(padCells(cells, vars), 2), [cells, vars]);

  const encoded = padCells(cells, vars).join('');
  const shareUrl = buildShareUrl('kmap', { vars, mode, m: encoded });

  const summaryText = `**VoltLogic — Karnaugh Map Solver (${vars}-Var ${mode})**\n- Simplified Equation: F(${dims.varNames.join(', ')}) = ${solution.expression}\n- Minterms Σm: (${ones.join(', ') || 'none'})${dcs.length ? ` + d(${dcs.join(', ')})` : ''}\n- Groups: ${solution.groups.length} · Literals: ${solution.literalCount} · Est. Gates: ${solution.gateEstimate}`;

  // Visual geometry constants for the K-Map overlay SVG
  const cellSize = vars === 2 ? 96 : vars === 3 ? 82 : 76;
  const gridGap = 8;
  const gridW = dims.cols * cellSize + (dims.cols - 1) * gridGap;
  const gridH = dims.rows * cellSize + (dims.rows - 1) * gridGap;
  const padOverlay = 14;

  return (
    <div>
      <ToolActionBar
        toolId="kmap"
        title="Interactive Karnaugh Map Solver"
        subtitle="Click cells to cycle 0 → 1 → X (don't care). Hover any term in the Boolean equation to light up its exact colored loop on the grid."
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        shareUrl={shareUrl}
        summaryText={summaryText}
      />

      <div className="mb-5">
        <PresetBar>
          <PresetButton
            onClick={() => {
              setVars(4);
              setMode('SOP');
              setCells(DEFAULT_4VAR);
              setHoveredGroupId(null);
            }}
          >
            Toroidal Wrap Demo
          </PresetButton>
          <PresetButton
            onClick={() => {
              setVars(3);
              setMode('SOP');
              setCells([0, 0, 0, 1, 0, 1, 1, 1]);
              setHoveredGroupId(null);
            }}
          >
            3-Var Majority Voter
          </PresetButton>
          <PresetButton
            onClick={() => {
              setVars(4);
              setMode('SOP');
              setCells([1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 2, 2, 2, 2, 2, 2]);
              setHoveredGroupId(null);
            }}
          >
            BCD with Don’t Cares
          </PresetButton>
          <PresetButton
            onClick={() => {
              setVars(2);
              setMode('SOP');
              setCells([0, 1, 1, 0]);
              setHoveredGroupId(null);
            }}
          >
            2-Var XOR
          </PresetButton>
          <PresetButton
            onClick={() => {
              setCells(Array(1 << vars).fill(0));
              setHoveredGroupId(null);
            }}
          >
            Clear All
          </PresetButton>
        </PresetBar>
      </div>

      {/* Prominent Simplified Equation Bar with Interactive Hover-to-Loop Highlighting */}
      <div className="vl-panel vl-panel-interactive mb-5 rounded-2xl p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            <span>Simplified {mode} Equation</span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-400">Hover any term to isolate its K-Map loop</span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {mode === 'SOP' ? `Σm(${ones.join(',') || '∅'})` : `ΠM(${zeros.join(',') || '∅'})`}
            {dcs.length > 0 ? ` + d(${dcs.join(',')})` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-950/85 px-4 py-4 font-mono text-lg sm:text-xl">
          <span className="mr-1 font-semibold text-slate-300">
            F({dims.varNames.join(',')}) =
          </span>

          {solution.isConstant !== null ? (
            <span className="rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1 font-bold text-cyan-200">
              {solution.isConstant}
            </span>
          ) : (
            solution.groups.map((g, i) => {
              const active = hoveredGroupId === g.id;
              const dimmed = hoveredGroupId !== null && !active;
              return (
                <div key={g.id} className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onMouseEnter={() => {
                      setHoveredGroupId(g.id);
                    }}
                    onMouseLeave={() => setHoveredGroupId(null)}
                    onFocus={() => setHoveredGroupId(g.id)}
                    onBlur={() => setHoveredGroupId(null)}
                    onClick={() => {
                      playSfx('click');
                      setHoveredGroupId((curr) => (curr === g.id ? null : g.id));
                    }}
                    className={`rounded-lg border px-3 py-1 font-bold tracking-wide transition-all duration-150 ${
                      dimmed ? 'opacity-35' : 'opacity-100'
                    } ${active ? 'scale-105' : ''}`}
                    style={{
                      borderColor: active ? g.color.border : `${g.color.hex}80`,
                      backgroundColor: active ? `${g.color.hex}36` : g.color.bg,
                      color: '#f8fafc',
                      boxShadow: active ? `0 0 18px ${g.color.hex}66` : 'none',
                    }}
                  >
                    {g.term}
                  </button>
                  {i < solution.groups.length - 1 && (
                    <span className="text-slate-500">{mode === 'SOP' ? '+' : '·'}</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Interactive K-Map Grid + Animated Glow Loops */}
        <div className="vl-panel rounded-2xl p-5 lg:col-span-7 flex flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl<KMapVars>
              size="sm"
              value={vars}
              onChange={applyVars}
              options={[
                { value: 2, label: '2 Vars' },
                { value: 3, label: '3 Vars' },
                { value: 4, label: '4 Vars' },
              ]}
            />
            <SegmentedControl<KMapMode>
              size="sm"
              value={mode}
              onChange={(m) => {
                setMode(m);
                setHoveredGroupId(null);
              }}
              options={[
                { value: 'SOP', label: 'SOP (1s)' },
                { value: 'POS', label: 'POS (0s)' },
              ]}
            />
            <button
              type="button"
              onClick={() => {
                playSfx('click');
                setCells(Array(1 << vars).fill(0));
                setHoveredGroupId(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-400/40 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex flex-1 items-center justify-center overflow-x-auto py-4">
            <div className="inline-block">
              {/* Column Gray code labels */}
              <div className="flex items-end">
                <div
                  className="mr-3 flex flex-col items-end justify-end pb-1 font-mono text-xs font-semibold text-cyan-300"
                  style={{ width: 58 }}
                >
                  <span className="text-[10px] text-slate-400">
                    {dims.rowVars.join('')} \ {dims.colVars.join('')}
                  </span>
                </div>
                <div className="flex" style={{ gap: gridGap }}>
                  {dims.colBits.map((bits, ci) => (
                    <div
                      key={ci}
                      className="pb-1.5 text-center font-mono text-xs font-semibold text-cyan-300"
                      style={{ width: cellSize }}
                    >
                      {bits.toString(2).padStart(dims.colVars.length, '0')}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex">
                {/* Row Gray code labels */}
                <div className="mr-3 flex flex-col" style={{ gap: gridGap, width: 58 }}>
                  {dims.rowBits.map((bits, ri) => (
                    <div
                      key={ri}
                      className="flex items-center justify-end font-mono text-xs font-semibold text-cyan-300"
                      style={{ height: cellSize }}
                    >
                      {bits.toString(2).padStart(dims.rowVars.length, '0')}
                    </div>
                  ))}
                </div>

                {/* Interactive cells + SVG animated loop overlay */}
                <div className="relative" style={{ width: gridW, height: gridH }}>
                  <div
                    className="grid"
                    style={{
                      gridTemplateColumns: `repeat(${dims.cols}, ${cellSize}px)`,
                      gridTemplateRows: `repeat(${dims.rows}, ${cellSize}px)`,
                      gap: gridGap,
                    }}
                  >
                    {Array.from({ length: dims.rows }).map((_, r) =>
                      Array.from({ length: dims.cols }).map((__, c) => {
                        const idx = indexFromRowCol(vars, r, c);
                        const val = cells[idx] ?? 0;
                        const activeGroup =
                          hoveredGroupId !== null
                            ? solution.groups.find((g) => g.id === hoveredGroupId)
                            : null;
                        const inHovered = activeGroup?.minterms.includes(idx) ?? false;

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => cycleCell(idx)}
                            className={`group relative z-10 flex flex-col items-center justify-center rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                              val === 1
                                ? 'border-emerald-400/50 bg-emerald-500/14 text-emerald-200'
                                : val === 2
                                  ? 'border-amber-400/45 bg-amber-500/12 text-amber-200'
                                  : 'border-slate-700/75 bg-slate-950/75 text-slate-400 hover:border-slate-500'
                            } ${
                              activeGroup && !inHovered ? 'opacity-35' : 'opacity-100'
                            }`}
                          >
                            <span className="font-mono text-2xl font-bold leading-none">
                              {val === 2 ? 'X' : val}
                            </span>
                            <span className="absolute right-2 bottom-1.5 font-mono text-[10px] text-slate-500">
                              m{idx}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Animated Glow Borders SVG Overlay */}
                  <svg
                    width={gridW + padOverlay * 2}
                    height={gridH + padOverlay * 2}
                    viewBox={`${-padOverlay} ${-padOverlay} ${gridW + padOverlay * 2} ${gridH + padOverlay * 2}`}
                    className="pointer-events-none absolute z-20"
                    style={{ left: -padOverlay, top: -padOverlay }}
                  >
                    {solution.groups.map((g, gIdx) => {
                      const isActive = hoveredGroupId === g.id;
                      const isDimmed = hoveredGroupId !== null && !isActive;
                      // Slight inset offset per group so overlapping loops stay cleanly distinguishable
                      const inset = 3 + (gIdx % 4) * 3.5;

                      return (
                        <g
                          key={g.id}
                          style={{
                            opacity: isDimmed ? 0.12 : isActive ? 1 : 0.78,
                            transition: 'opacity 160ms ease',
                            ['--loop-color' as string]: g.color.hex,
                          }}
                          className={isActive ? 'kmap-loop-active' : ''}
                        >
                          {g.rects.map((rect, rIdx) => {
                            const x = rect.cStart * (cellSize + gridGap) + inset;
                            const y = rect.rStart * (cellSize + gridGap) + inset;
                            const w = rect.cSpan * cellSize + (rect.cSpan - 1) * gridGap - inset * 2;
                            const h = rect.rSpan * cellSize + (rect.rSpan - 1) * gridGap - inset * 2;

                            // If toroidal wrap, add subtle overhang indicator dash on wrapped edge
                            return (
                              <rect
                                key={rIdx}
                                x={rect.wrapLeft ? x - 8 : x}
                                y={rect.wrapTop ? y - 8 : y}
                                width={w + (rect.wrapLeft ? 8 : 0) + (rect.wrapRight ? 8 : 0)}
                                height={h + (rect.wrapTop ? 8 : 0) + (rect.wrapBottom ? 8 : 0)}
                                rx={12}
                                fill={isActive ? `${g.color.hex}24` : 'transparent'}
                                stroke={g.color.border}
                                strokeWidth={isActive ? 3 : 2}
                                strokeDasharray={
                                  rect.wrapLeft || rect.wrapRight || rect.wrapTop || rect.wrapBottom
                                    ? '6 4'
                                    : undefined
                                }
                              />
                            );
                          })}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Minterm / Maxterm Quick Entry */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyMintermText();
            }}
            className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-700/50 pt-4"
          >
            <input
              type="text"
              value={mintermInput}
              onChange={(e) => setMintermInput(e.target.value)}
              placeholder={`Enter ${mode === 'SOP' ? 'minterms' : 'maxterms'} e.g. 0, 2, 8, 10, d9`}
              className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25"
            >
              Apply Terms
            </button>
          </form>
        </div>

        {/* Right: Group Breakdown, Stats & Truth Table */}
        <div className="space-y-5 lg:col-span-5">
          <div className="grid grid-cols-3 gap-3">
            <MetricCard label="Groups" value={String(solution.groups.length)} accent="cyan" />
            <MetricCard label="Literals" value={String(solution.literalCount)} accent="emerald" />
            <MetricCard label="Est. Gates" value={String(solution.gateEstimate)} accent="amber" />
          </div>

          <div className="vl-panel rounded-2xl p-4">
            <h2 className="mb-3 font-display text-sm font-semibold text-white">
              Prime Implicant Loops
            </h2>
            {solution.groups.length === 0 ? (
              <p className="text-xs text-slate-400">
                No {mode === 'SOP' ? '1' : '0'} cells selected. Click cells on the grid to form Boolean groups.
              </p>
            ) : (
              <div className="space-y-2">
                {solution.groups.map((g) => {
                  const active = hoveredGroupId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onMouseEnter={() => setHoveredGroupId(g.id)}
                      onMouseLeave={() => setHoveredGroupId(null)}
                      onClick={() => {
                        playSfx('click');
                        setHoveredGroupId((curr) => (curr === g.id ? null : g.id));
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-all ${
                        active ? 'bg-slate-800/80' : 'bg-slate-950/60 hover:bg-slate-900/80'
                      }`}
                      style={{
                        borderColor: active ? g.color.border : `${g.color.hex}48`,
                        boxShadow: active ? `0 0 14px ${g.color.hex}40` : 'none',
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-sm"
                          style={{
                            backgroundColor: g.color.hex,
                            boxShadow: `0 0 8px ${g.color.hex}`,
                          }}
                        />
                        <span className="font-mono text-sm font-bold text-white">{g.term}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        m({g.minterms.join(',')})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="vl-panel rounded-2xl p-4">
            <h2 className="mb-2.5 font-display text-sm font-semibold text-white">
              Truth Table ({1 << vars} Rows)
            </h2>
            <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-700/60">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead className="sticky top-0 bg-slate-900 text-slate-400">
                  <tr>
                    <th className="px-2.5 py-1.5 font-medium">#</th>
                    {dims.varNames.map((v) => (
                      <th key={v} className="px-2 py-1.5 text-center font-medium">
                        {v}
                      </th>
                    ))}
                    <th className="px-2.5 py-1.5 text-right font-medium">Out</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {Array.from({ length: 1 << vars }).map((_, idx) => {
                    const bits = idx.toString(2).padStart(vars, '0').split('');
                    const val = cells[idx] ?? 0;
                    const activeGroup =
                      hoveredGroupId !== null
                        ? solution.groups.find((g) => g.id === hoveredGroupId)
                        : null;
                    const highlighted = activeGroup?.minterms.includes(idx) ?? false;

                    return (
                      <tr
                        key={idx}
                        onClick={() => cycleCell(idx)}
                        className={`cursor-pointer transition-colors ${
                          highlighted
                            ? 'bg-cyan-500/18 text-white'
                            : 'hover:bg-slate-800/50 text-slate-300'
                        }`}
                      >
                        <td className="px-2.5 py-1 text-slate-500">{idx}</td>
                        {bits.map((b, i) => (
                          <td key={i} className="px-2 py-1 text-center">
                            {b}
                          </td>
                        ))}
                        <td
                          className={`px-2.5 py-1 text-right font-bold ${
                            val === 1
                              ? 'text-emerald-300'
                              : val === 2
                                ? 'text-amber-300'
                                : 'text-slate-500'
                          }`}
                        >
                          {val === 2 ? 'X' : val}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
