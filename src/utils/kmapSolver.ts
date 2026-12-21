// Exact Quine-McCluskey Boolean minimizer for 2, 3, and 4 variable Karnaugh maps.
// Produces prime implicants, selects minimum essential cover, and computes toroidal
// wrap-around visual rectangles for smooth hover-to-loop highlighting.

export type CellValue = 0 | 1 | 2; // 2 represents Don't Care ('X')
export type KMapVars = 2 | 3 | 4;
export type KMapMode = 'SOP' | 'POS';

export const LOOP_PALETTE = [
  { name: 'Cyan', hex: '#06B6D4', bg: 'rgba(6, 182, 212, 0.16)', border: '#22D3EE' },
  { name: 'Emerald', hex: '#10B981', bg: 'rgba(16, 185, 129, 0.16)', border: '#34D399' },
  { name: 'Amber', hex: '#F59E0B', bg: 'rgba(245, 158, 11, 0.16)', border: '#FBBF24' },
  { name: 'Rose', hex: '#F43F5E', bg: 'rgba(244, 63, 94, 0.16)', border: '#FB7185' },
  { name: 'Violet', hex: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.16)', border: '#A78BFA' },
  { name: 'Sky', hex: '#38BDF8', bg: 'rgba(56, 189, 248, 0.16)', border: '#7DD3FC' },
  { name: 'Lime', hex: '#84CC16', bg: 'rgba(132, 204, 22, 0.16)', border: '#A3E635' },
  { name: 'Orange', hex: '#FB923C', bg: 'rgba(251, 146, 60, 0.16)', border: '#FDBA74' },
];

export interface GridRect {
  rStart: number;
  rSpan: number;
  cStart: number;
  cSpan: number;
  wrapLeft?: boolean;
  wrapRight?: boolean;
  wrapTop?: boolean;
  wrapBottom?: boolean;
}

export interface KMapGroup {
  id: number;
  pattern: string; // e.g., "1-0-"
  term: string; // Formatted SOP or POS term, e.g., "A·C'" or "(A'+C)"
  minterms: number[]; // All indices covered by this implicant (0..2^vars-1)
  color: (typeof LOOP_PALETTE)[number];
  rects: GridRect[]; // Contiguous visual rectangles on the Gray-code grid
}

export interface KMapSolution {
  vars: KMapVars;
  mode: KMapMode;
  groups: KMapGroup[];
  expression: string;
  isConstant: null | '0' | '1';
  varNames: string[];
  literalCount: number;
  gateEstimate: number;
}

const GRAY_1 = [0, 1];
const GRAY_2 = [0, 1, 3, 2];

export function getGridDimensions(vars: KMapVars): {
  rows: number;
  cols: number;
  rowBits: number[];
  colBits: number[];
  rowVars: string[];
  colVars: string[];
  varNames: string[];
} {
  if (vars === 2) {
    return {
      rows: 2,
      cols: 2,
      rowBits: GRAY_1,
      colBits: GRAY_1,
      rowVars: ['A'],
      colVars: ['B'],
      varNames: ['A', 'B'],
    };
  }
  if (vars === 3) {
    return {
      rows: 2,
      cols: 4,
      rowBits: GRAY_1,
      colBits: GRAY_2,
      rowVars: ['A'],
      colVars: ['B', 'C'],
      varNames: ['A', 'B', 'C'],
    };
  }
  return {
    rows: 4,
    cols: 4,
    rowBits: GRAY_2,
    colBits: GRAY_2,
    rowVars: ['A', 'B'],
    colVars: ['C', 'D'],
    varNames: ['A', 'B', 'C', 'D'],
  };
}

export function indexFromRowCol(vars: KMapVars, r: number, c: number): number {
  const { rowBits, colBits, cols } = getGridDimensions(vars);
  const colWidthBits = cols === 4 ? 2 : 1;
  return (rowBits[r] << colWidthBits) | colBits[c];
}

export function rowColFromIndex(vars: KMapVars, idx: number): { r: number; c: number } {
  const { rowBits, colBits, cols } = getGridDimensions(vars);
  const colMask = cols === 4 ? 0b11 : 0b1;
  const colShift = cols === 4 ? 2 : 1;
  const rVal = idx >> colShift;
  const cVal = idx & colMask;
  return {
    r: rowBits.indexOf(rVal),
    c: colBits.indexOf(cVal),
  };
}

function toPattern(num: number, bits: number): string {
  return num.toString(2).padStart(bits, '0');
}

function combinePatterns(a: string, b: string): string | null {
  let diffs = 0;
  let res = '';
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) {
      res += a[i];
    } else if (a[i] === '-' || b[i] === '-') {
      return null;
    } else {
      diffs++;
      res += '-';
      if (diffs > 1) return null;
    }
  }
  return diffs === 1 ? res : null;
}

function covers(pattern: string, num: number): boolean {
  const bin = toPattern(num, pattern.length);
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] !== '-' && pattern[i] !== bin[i]) return false;
  }
  return true;
}

function countLiterals(pattern: string): number {
  let count = 0;
  for (const ch of pattern) if (ch !== '-') count++;
  return count;
}

function formatTerm(pattern: string, varNames: string[], mode: KMapMode): string {
  const parts: string[] = [];
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '-') continue;
    const v = varNames[i];
    if (mode === 'SOP') {
      parts.push(ch === '1' ? v : `${v}'`);
    } else {
      parts.push(ch === '0' ? v : `${v}'`);
    }
  }
  if (parts.length === 0) return mode === 'SOP' ? '1' : '0';
  return mode === 'SOP' ? parts.join('·') : `(${parts.join(' + ')})`;
}

// Compute contiguous toroidal runs on a circular axis of length len (1, 2, or 4)
function axisSegments(indices: number[], len: number): Array<{ start: number; span: number; wrapStart?: boolean; wrapEnd?: boolean }> {
  const unique = Array.from(new Set(indices)).sort((a, b) => a - b);
  if (unique.length === len) return [{ start: 0, span: len }];
  if (unique.length === 1) return [{ start: unique[0], span: 1 }];
  if (unique.length === 2 && len === 4 && unique[0] === 0 && unique[1] === 3) {
    // Toroidal wrap between index 3 and index 0
    return [
      { start: 0, span: 1, wrapStart: true },
      { start: 3, span: 1, wrapEnd: true },
    ];
  }
  // Contiguous run
  return [{ start: unique[0], span: unique.length }];
}

function buildGroupRects(vars: KMapVars, coveredIndices: number[]): GridRect[] {
  const { rows, cols } = getGridDimensions(vars);
  const coords = coveredIndices.map((idx) => rowColFromIndex(vars, idx));
  const rowSegs = axisSegments(coords.map((c) => c.r), rows);
  const colSegs = axisSegments(coords.map((c) => c.c), cols);

  const rects: GridRect[] = [];
  for (const rs of rowSegs) {
    for (const cs of colSegs) {
      rects.push({
        rStart: rs.start,
        rSpan: rs.span,
        cStart: cs.start,
        cSpan: cs.span,
        wrapTop: rs.wrapStart,
        wrapBottom: rs.wrapEnd,
        wrapLeft: cs.wrapStart,
        wrapRight: cs.wrapEnd,
      });
    }
  }
  return rects;
}

export function solveKMap(cells: CellValue[], vars: KMapVars, mode: KMapMode): KMapSolution {
  const total = 1 << vars;
  const { varNames } = getGridDimensions(vars);
  const targetVal: CellValue = mode === 'SOP' ? 1 : 0;

  const targets: number[] = [];
  const dontCares: number[] = [];

  for (let i = 0; i < total; i++) {
    if (cells[i] === targetVal) targets.push(i);
    else if (cells[i] === 2) dontCares.push(i);
  }

  if (targets.length === 0) {
    const constant = mode === 'SOP' ? '0' : '1';
    return {
      vars,
      mode,
      groups: [],
      expression: constant,
      isConstant: constant,
      varNames,
      literalCount: 0,
      gateEstimate: 0,
    };
  }

  const allOn = [...targets, ...dontCares];
  if (allOn.length === total) {
    const constant = mode === 'SOP' ? '1' : '0';
    return {
      vars,
      mode,
      groups: [
        {
          id: 0,
          pattern: '-'.repeat(vars),
          term: constant,
          minterms: Array.from({ length: total }, (_, i) => i),
          color: LOOP_PALETTE[0],
          rects: buildGroupRects(vars, Array.from({ length: total }, (_, i) => i)),
        },
      ],
      expression: constant,
      isConstant: constant,
      varNames,
      literalCount: 0,
      gateEstimate: 0,
    };
  }

  // Step 1: Find all prime implicants via iterative merging
  let current = new Set<string>(allOn.map((n) => toPattern(n, vars)));
  const primeImplicants = new Set<string>();

  while (current.size > 0) {
    const items = Array.from(current);
    const used = new Set<string>();
    const next = new Set<string>();

    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const merged = combinePatterns(items[i], items[j]);
        if (merged) {
          used.add(items[i]);
          used.add(items[j]);
          next.add(merged);
        }
      }
    }

    for (const item of items) {
      if (!used.has(item)) primeImplicants.add(item);
    }
    current = next;
  }

  // Filter PIs that cover at least one real target minterm/maxterm
  const piList = Array.from(primeImplicants)
    .map((pattern) => ({
      pattern,
      coveredTargets: targets.filter((t) => covers(pattern, t)),
      literals: countLiterals(pattern),
    }))
    .filter((pi) => pi.coveredTargets.length > 0);

  // Step 2: Essential prime implicants
  const chosen: string[] = [];
  const covered = new Set<number>();

  for (const t of targets) {
    const covering = piList.filter((pi) => pi.coveredTargets.includes(t));
    if (covering.length === 1 && !chosen.includes(covering[0].pattern)) {
      chosen.push(covering[0].pattern);
      covering[0].coveredTargets.forEach((m) => covered.add(m));
    }
  }

  // Step 3: Exact minimal cover for remaining uncovered targets (fast for <= 4 vars)
  const remainingTargets = targets.filter((t) => !covered.has(t));
  if (remainingTargets.length > 0) {
    const candidatePIs = piList
      .filter((pi) => !chosen.includes(pi.pattern))
      .sort((a, b) => a.literals - b.literals || b.coveredTargets.length - a.coveredTargets.length);

    const result: { extra: string[] | null; cost: number } = {
      extra: null,
      cost: Infinity,
    };

    const search = (uncov: number[], startIdx: number, acc: string[], accLit: number) => {
      if (uncov.length === 0) {
        const cost = acc.length * 100 + accLit;
        if (cost < result.cost) {
          result.cost = cost;
          result.extra = [...acc];
        }
        return;
      }
      if (acc.length * 100 + accLit >= result.cost) return;
      // Pick first uncovered target
      const target = uncov[0];
      for (let i = startIdx; i < candidatePIs.length; i++) {
        const pi = candidatePIs[i];
        if (!pi.coveredTargets.includes(target)) continue;
        const nextUncov = uncov.filter((u) => !pi.coveredTargets.includes(u));
        acc.push(pi.pattern);
        search(nextUncov, i + 1, acc, accLit + pi.literals);
        acc.pop();
      }
    };

    search(remainingTargets, 0, [], 0);
    if (result.extra) {
      chosen.push(...result.extra);
    } else {
      // Greedy fallback safety net
      let uncov = [...remainingTargets];
      while (uncov.length > 0) {
        let bestPi = candidatePIs[0];
        let bestGain = -1;
        for (const pi of candidatePIs) {
          const gain = uncov.filter((u) => pi.coveredTargets.includes(u)).length;
          if (gain > bestGain || (gain === bestGain && pi.literals < bestPi.literals)) {
            bestGain = gain;
            bestPi = pi;
          }
        }
        if (!bestPi || bestGain <= 0) break;
        chosen.push(bestPi.pattern);
        uncov = uncov.filter((u) => !bestPi.coveredTargets.includes(u));
      }
    }
  }

  // Build ordered groups with distinct vibrant colors
  const allIndices = Array.from({ length: total }, (_, i) => i);
  const groups: KMapGroup[] = chosen.map((pattern, idx) => {
    const coveredAll = allIndices.filter((i) => covers(pattern, i));
    return {
      id: idx,
      pattern,
      term: formatTerm(pattern, varNames, mode),
      minterms: coveredAll,
      color: LOOP_PALETTE[idx % LOOP_PALETTE.length],
      rects: buildGroupRects(vars, coveredAll),
    };
  });

  const literalCount = groups.reduce((acc, g) => acc + countLiterals(g.pattern), 0);
  const multiInputTerms = groups.filter((g) => countLiterals(g.pattern) > 1).length;
  const gateEstimate = multiInputTerms + (groups.length > 1 ? 1 : 0);

  const expression =
    mode === 'SOP'
      ? groups.map((g) => g.term).join(' + ')
      : groups.map((g) => g.term).join(' · ');

  return {
    vars,
    mode,
    groups,
    expression,
    isConstant: null,
    varNames,
    literalCount,
    gateEstimate,
  };
}

export function formatMintermList(cells: CellValue[], target: CellValue): number[] {
  const out: number[] = [];
  cells.forEach((v, i) => {
    if (v === target) out.push(i);
  });
  return out;
}
