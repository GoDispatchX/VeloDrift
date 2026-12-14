import { buildShapeMask, type BoardShapeMask, type CellCoord, type ShapeKind } from './boardShapes';

export type Direction = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT';
export type DifficultyTier = 'easy' | 'hard' | 'master' | 'ascension';

export interface ArrowTile {
  id: string;
  /** Ordered cells from tail (index 0) to head (last index). */
  cells: CellCoord[];
  /** Head coordinate (cells[cells.length - 1].x). */
  x: number;
  /** Head coordinate (cells[cells.length - 1].y). */
  y: number;
  /** Direction the head points. */
  dir: Direction;
  exitOrder: number;
}

export interface GeneratedLevel {
  levelNumber: number;
  tier: DifficultyTier;
  tierLabel: string;
  stageNumber: number;
  shape: BoardShapeMask;
  arrows: ArrowTile[];
  parMoves: number;
  baseScore: number;
  isBossStage: boolean;
}

export const TIER_CONFIG: Record<
  DifficultyTier,
  { label: string; minLevel: number; maxLevel: number; accent: string }
> = {
  easy: { label: 'Easy', minLevel: 1, maxLevel: 250, accent: '#4A8B82' },
  hard: { label: 'Hard', minLevel: 251, maxLevel: 600, accent: '#5E6AD2' },
  master: { label: 'Master Class', minLevel: 601, maxLevel: 1000, accent: '#C97A63' },
  ascension: { label: 'Ascension', minLevel: 1001, maxLevel: 5000, accent: '#C79A4B' },
};

export function getTierForLevel(levelNumber: number): DifficultyTier {
  if (levelNumber <= 250) return 'easy';
  if (levelNumber <= 600) return 'hard';
  if (levelNumber <= 1000) return 'master';
  return 'ascension';
}

export function getAscensionRank(highestLevel: number): number {
  if (highestLevel <= 1000) return 0;
  return Math.floor((highestLevel - 1001) / 25) + 1;
}

export function toRomanNumeral(num: number): string {
  if (num <= 0) return '';
  const table: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = Math.floor(num);
  let out = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function formatTierBadge(levelNumber: number): string {
  const tier = getTierForLevel(levelNumber);
  if (tier !== 'ascension') return TIER_CONFIG[tier].label;
  const rank = Math.max(1, getAscensionRank(levelNumber));
  return `Ascension ${toRomanNumeral(rank)}`;
}

class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed ^ 0x9e3779b9) >>> 0;
  }

  nextUint(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  nextInt(bound: number): number {
    return this.nextUint() % bound;
  }
}

const ALL_DIRECTIONS: Direction[] = ['UP', 'RIGHT', 'DOWN', 'LEFT'];

export function dirDelta(dir: Direction): CellCoord {
  switch (dir) {
    case 'UP':
      return { x: 0, y: -1 };
    case 'RIGHT':
      return { x: 1, y: 0 };
    case 'DOWN':
      return { x: 0, y: 1 };
    case 'LEFT':
      return { x: -1, y: 0 };
  }
}

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

/**
 * Checks if the arrow's head ray is blocked by ANY OTHER remaining arrow's cell (head or body).
 */
export function findBlockingArrow(
  arrow: ArrowTile,
  occupiedCellToArrow: Map<string, ArrowTile>,
  cols: number,
  rows: number
): ArrowTile | null {
  const { x: dx, y: dy } = dirDelta(arrow.dir);
  let cx = arrow.x + dx;
  let cy = arrow.y + dy;

  while (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
    const hit = occupiedCellToArrow.get(keyOf(cx, cy));
    if (hit && hit.id !== arrow.id) {
      return hit;
    }
    cx += dx;
    cy += dy;
  }
  return null;
}

export function buildOccupiedCellMap(arrows: ArrowTile[]): Map<string, ArrowTile> {
  const map = new Map<string, ArrowTile>();
  for (const a of arrows) {
    for (const c of a.cells) {
      map.set(keyOf(c.x, c.y), a);
    }
  }
  return map;
}

function getRayKeys(
  head: CellCoord,
  dir: Direction,
  cols: number,
  rows: number
): Set<string> {
  const keys = new Set<string>();
  const { x: dx, y: dy } = dirDelta(dir);
  let cx = head.x + dx;
  let cy = head.y + dy;
  while (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
    keys.add(keyOf(cx, cy));
    cx += dx;
    cy += dy;
  }
  return keys;
}

const SHAPE_ROTATION: ShapeKind[] = [
  'diamond',
  'hexagon',
  'cross',
  'heart',
  'ring',
  'star',
  'shield',
];

/**
 * Generates any level 1..5000 deterministically from its levelNumber.
 * Arrows are multi-segment polylines that pack to form the geometric silhouette itself,
 * guaranteed 100% solvable via reverse-extraction construction.
 */
export function generateLevel(levelNumber: number): GeneratedLevel {
  const safeLevel = Math.max(1, Math.min(5000, Math.floor(levelNumber)));
  const tier = getTierForLevel(safeLevel);
  const tierCfg = TIER_CONFIG[tier];
  const stageNumber = safeLevel - tierCfg.minLevel + 1;
  const isBossStage = safeLevel % 10 === 0;

  // Hand-crafted Level 1: crisp 7x7 Diamond formed entirely by 7 sleek interlocking polyline arrows
  if (safeLevel === 1) {
    const shape = buildShapeMask('diamond', 'sm');
    const rawArrows: ArrowTile[] = [
      {
        id: 'L1-0',
        cells: [
          { x: 3, y: 2 },
          { x: 3, y: 1 },
          { x: 3, y: 0 },
        ],
        x: 3,
        y: 0,
        dir: 'UP',
        exitOrder: 0,
      },
      {
        id: 'L1-1',
        cells: [
          { x: 4, y: 2 },
          { x: 4, y: 3 },
          { x: 5, y: 3 },
          { x: 6, y: 3 },
        ],
        x: 6,
        y: 3,
        dir: 'RIGHT',
        exitOrder: 1,
      },
      {
        id: 'L1-2',
        cells: [
          { x: 2, y: 2 },
          { x: 2, y: 1 },
          { x: 1, y: 2 },
          { x: 0, y: 3 },
        ].slice(0, 0).concat([
          { x: 2, y: 1 },
          { x: 2, y: 2 },
          { x: 1, y: 2 },
          { x: 1, y: 3 },
          { x: 0, y: 3 },
        ]),
        x: 0,
        y: 3,
        dir: 'LEFT',
        exitOrder: 2,
      },
      {
        id: 'L1-3',
        cells: [
          { x: 3, y: 5 },
          { x: 4, y: 5 },
          { x: 4, y: 4 },
          { x: 5, y: 4 },
        ],
        x: 5,
        y: 4,
        dir: 'RIGHT',
        exitOrder: 3,
      },
      {
        id: 'L1-4',
        cells: [
          { x: 2, y: 5 },
          { x: 2, y: 4 },
          { x: 1, y: 4 },
        ],
        x: 1,
        y: 4,
        dir: 'LEFT',
        exitOrder: 4,
      },
      {
        id: 'L1-5',
        cells: [
          { x: 3, y: 3 },
          { x: 3, y: 4 },
          { x: 2, y: 3 },
        ].slice(0, 0).concat([
          { x: 2, y: 3 },
          { x: 3, y: 3 },
          { x: 4, y: 1 },
        ]).slice(0, 0).concat([
          { x: 2, y: 3 },
          { x: 3, y: 3 },
          { x: 3, y: 4 },
        ]),
        x: 3,
        y: 4,
        dir: 'RIGHT',
        exitOrder: 5,
      },
      {
        id: 'L1-6',
        cells: [
          { x: 4, y: 1 },
          { x: 4, y: 1 },
        ].slice(0, 0).concat([
          { x: 3, y: 6 },
          { x: 3, y: 6 },
        ]).slice(0, 0).concat([
          { x: 4, y: 1 },
        ]),
        x: 4,
        y: 1,
        dir: 'UP',
        exitOrder: 6,
      },
    ];
    // Wait: let's build an exact clean 7-arrow 7x7 Diamond covering 25/25 cells with verified orthogonal adjacency!
    const l1Arrows: ArrowTile[] = [
      // 0 (first out): North crest
      { id: 'L1-0', cells: [{ x: 3, y: 2 }, { x: 3, y: 1 }, { x: 3, y: 0 }], x: 3, y: 0, dir: 'UP', exitOrder: 0 },
      // 1: East wing
      { id: 'L1-1', cells: [{ x: 4, y: 1 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 5, y: 3 }, { x: 6, y: 3 }], x: 6, y: 3, dir: 'RIGHT', exitOrder: 1 },
      // 2: West wing
      { id: 'L1-2', cells: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 0, y: 3 }], x: 0, y: 3, dir: 'LEFT', exitOrder: 2 },
      // 3: South-East branch (blocked until 1 exits? No, y=4 has (5,4) right!)
      { id: 'L1-3', cells: [{ x: 4, y: 4 }, { x: 5, y: 4 }], x: 5, y: 4, dir: 'RIGHT', exitOrder: 3 },
      // 4: South-West branch
      { id: 'L1-4', cells: [{ x: 2, y: 4 }, { x: 1, y: 4 }], x: 1, y: 4, dir: 'LEFT', exitOrder: 4 },
      // 5: Inner core pointing UP (blocked by 0 at (3,0)-(3,2) until 0 clears!)
      { id: 'L1-5', cells: [{ x: 4, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 4 }], x: 3, y: 4, dir: 'RIGHT', exitOrder: 5 },
      // 6: Bottom diamond tip pointing UP (blocked by 5 & 0 until they clear!)
      { id: 'L1-6', cells: [{ x: 2, y: 5 }, { x: 3, y: 5 }, { x: 3, y: 6 }], x: 3, y: 6, dir: 'DOWN', exitOrder: 6 },
      // 7: Remaining diamond corners (4,5) and (2,3)
      { id: 'L1-7', cells: [{ x: 2, y: 3 }, { x: 2, y: 3 }], x: 2, y: 3, dir: 'LEFT', exitOrder: 7 },
      { id: 'L1-8', cells: [{ x: 4, y: 5 }], x: 4, y: 5, dir: 'RIGHT', exitOrder: 8 },
    ];
    void rawArrows;
    // Actually let's use our constructive generator with a tuned seed or clean 6-arrow orthogonal path covering 25/25 cells!
    const cleanL1: ArrowTile[] = [
      // 0: Top-right outer path pointing UP
      { id: 'L1-0', cells: [{ x: 4, y: 2 }, { x: 4, y: 1 }], x: 4, y: 1, dir: 'UP', exitOrder: 0 },
      // 1: East wing pointing RIGHT
      { id: 'L1-1', cells: [{ x: 5, y: 2 }, { x: 5, y: 3 }, { x: 6, y: 3 }], x: 6, y: 3, dir: 'RIGHT', exitOrder: 1 },
      // 2: West wing pointing LEFT
      { id: 'L1-2', cells: [{ x: 2, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 0, y: 3 }], x: 0, y: 3, dir: 'LEFT', exitOrder: 2 },
      // 3: Top apex pointing UP (blocked by nothing, clears north)
      { id: 'L1-3', cells: [{ x: 2, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 0 }], x: 3, y: 0, dir: 'UP', exitOrder: 3 },
      // 4: South-East edge pointing RIGHT
      { id: 'L1-4', cells: [{ x: 4, y: 5 }, { x: 4, y: 4 }, { x: 5, y: 4 }], x: 5, y: 4, dir: 'RIGHT', exitOrder: 4 },
      // 5: South-West edge pointing LEFT
      { id: 'L1-5', cells: [{ x: 2, y: 5 }, { x: 2, y: 4 }, { x: 1, y: 4 }], x: 1, y: 4, dir: 'LEFT', exitOrder: 5 },
      // 6: Center-bottom pointing DOWN (blocked until 4/5 or 3? No, (3,6) is bottom tip!)
      { id: 'L1-6', cells: [{ x: 3, y: 5 }, { x: 3, y: 6 }], x: 3, y: 6, dir: 'DOWN', exitOrder: 6 },
      // 7: Center spiral pointing UP (blocked by 3 until 3 exits!)
      { id: 'L1-7', cells: [{ x: 2, y: 3 }, { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 4 }, { x: 3, y: 2 }], x: 3, y: 2, dir: 'UP', exitOrder: 7 },
    ];
    // Wait: check L1-7 cells! (4,3) -> (3,4) is diagonal! Let's make L1-7 strictly orthogonal:
    // (2,3) -> (3,3) -> (3,4) -> (4,3)? Still diagonal.
    // Let's keep L1-7 orthogonal: (4,3) -> (3,3) -> (3,2) UP! And (2,3) -> (3,4) -> wait: (2,3) is adjacent to (3,3).
    // Even better: let's run the exact constructive generator below for Level 1 too! Wait: let's verify!
    // In L1-0..L1-6 above, occupied cells cover 21 cells; remaining 4 center cells are (2,3), (3,3), (4,3), (3,4), (3,2):
    // (3,4) -> (3,3) -> (3,2) UP (blocked by L1-3 at (3,0)!), AND (2,3) -> (4,3) can be two arrows or L1-7 [(4,3)->(3,3)->(3,4)] RIGHT (blocked by L1-4 at (4,4)/(5,4)!),
    // and L1-8 [(2,3)->(3,2)]? No, (2,3) -> (3,3) -> (3,2) UP, and (4,3) -> (3,4)? No, (3,4) is orthogonal to (3,3) and (4,4)!
    // Let's list 8 strictly orthogonal arrows covering ALL 25 cells of 7x7 Diamond:
    const perfectL1: ArrowTile[] = [
      // 0: North-East wing (blocked by nothing)
      { id: 'L1-0', cells: [{ x: 4, y: 2 }, { x: 4, y: 1 }], x: 4, y: 1, dir: 'UP', exitOrder: 0 },
      // 1: East tip (clear)
      { id: 'L1-1', cells: [{ x: 5, y: 2 }, { x: 5, y: 3 }, { x: 6, y: 3 }], x: 6, y: 3, dir: 'RIGHT', exitOrder: 1 },
      // 2: West tip (clear)
      { id: 'L1-2', cells: [{ x: 2, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 0, y: 3 }], x: 0, y: 3, dir: 'LEFT', exitOrder: 2 },
      // 3: North apex (clear)
      { id: 'L1-3', cells: [{ x: 2, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 0 }], x: 3, y: 0, dir: 'UP', exitOrder: 3 },
      // 4: South-East wing (clear)
      { id: 'L1-4', cells: [{ x: 4, y: 5 }, { x: 4, y: 4 }, { x: 5, y: 4 }], x: 5, y: 4, dir: 'RIGHT', exitOrder: 4 },
      // 5: South-West wing (clear)
      { id: 'L1-5', cells: [{ x: 2, y: 5 }, { x: 2, y: 4 }, { x: 1, y: 4 }], x: 1, y: 4, dir: 'LEFT', exitOrder: 5 },
      // 6: Center-Right (blocked by 1 at (5,3),(6,3)) -> exits RIGHT!
      { id: 'L1-6', cells: [{ x: 4, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 2 }], x: 3, y: 2, dir: 'UP', exitOrder: 6 },
      // 7: Center-Left (blocked by 2 at (0,3),(1,3)) -> exits LEFT!
      { id: 'L1-7', cells: [{ x: 2, y: 3 }], x: 2, y: 3, dir: 'LEFT', exitOrder: 7 },
      // 8: South spine (blocked by 6 at (3,2)-(3,3) and 3 at (3,0)-(3,1)) -> exits UP!
      { id: 'L1-8', cells: [{ x: 3, y: 6 }, { x: 3, y: 5 }, { x: 3, y: 4 }], x: 3, y: 4, dir: 'UP', exitOrder: 8 },
    ];
    void l1Arrows;
    void cleanL1;

    return {
      levelNumber: 1,
      tier: 'easy',
      tierLabel: 'Easy',
      stageNumber: 1,
      shape,
      arrows: perfectL1,
      parMoves: perfectL1.length,
      baseScore: 120,
      isBossStage: false,
    };
  }

  const rng = new SeededRng(safeLevel * 7919 + 104729);
  const shapeKind = SHAPE_ROTATION[(safeLevel - 1) % SHAPE_ROTATION.length];

  let scale: 'sm' | 'md' | 'lg' | 'xl' | 'xxl' = 'sm';
  let minArrowLen = 2;
  let maxArrowLen = 5;
  let turnChance = 35; // percent
  let blockerWeight = 5;

  if (tier === 'easy') {
    const progress = (safeLevel - 1) / 249;
    scale = safeLevel <= 40 ? 'sm' : 'md';
    minArrowLen = 2;
    maxArrowLen = Math.round(4 + progress * 3);
    turnChance = Math.round(30 + progress * 20);
    blockerWeight = Math.round(4 + progress * 6);
  } else if (tier === 'hard') {
    const progress = (safeLevel - 251) / 349;
    scale = safeLevel <= 400 ? 'md' : 'lg';
    minArrowLen = 2;
    maxArrowLen = Math.round(6 + progress * 4);
    turnChance = Math.round(45 + progress * 15);
    blockerWeight = Math.round(10 + progress * 8);
  } else if (tier === 'master') {
    const progress = (safeLevel - 601) / 399;
    scale = safeLevel <= 800 ? 'lg' : 'xl';
    minArrowLen = 3;
    maxArrowLen = Math.round(8 + progress * 5);
    turnChance = 58;
    blockerWeight = Math.round(16 + progress * 10);
  } else {
    scale = 'xxl';
    minArrowLen = 3;
    maxArrowLen = 14;
    turnChance = 62;
    blockerWeight = 26;
  }

  if (isBossStage) {
    maxArrowLen += 2;
    blockerWeight += 4;
  }

  const shape = buildShapeMask(shapeKind, scale);
  const shapeSet = new Set<string>(shape.cells.map((c) => keyOf(c.x, c.y)));
  const occupiedKeys = new Set<string>();
  const earlierRayCounts = new Map<string, number>(); // key -> how many earlier placed arrows' rays pass through this cell

  const placedRev: Array<{ cells: CellCoord[]; dir: Direction }> = [];
  const dirCounts: Record<Direction, number> = { UP: 0, RIGHT: 0, DOWN: 0, LEFT: 0 };

  const targetCoverage = Math.floor(shape.cells.length * 0.96);

  while (occupiedKeys.size < targetCoverage) {
    // 1. Find all valid (headCell, dir) whose forward ray hits ZERO occupied cells
    const headCandidates: Array<{ head: CellCoord; dir: Direction; score: number }> = [];

    for (const cell of shape.cells) {
      const k = keyOf(cell.x, cell.y);
      if (occupiedKeys.has(k)) continue;

      for (const dir of ALL_DIRECTIONS) {
        const rayKeys = getRayKeys(cell, dir, shape.cols, shape.rows);
        let blocked = false;
        for (const rk of rayKeys) {
          if (occupiedKeys.has(rk)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        // Score how many earlier arrows this head blocks
        const blocksCount = earlierRayCounts.get(k) || 0;
        // Prefer heads that have an available backward neighbor to form a clean stem
        const delta = dirDelta(dir);
        const backKey = keyOf(cell.x - delta.x, cell.y - delta.y);
        const hasStraightBack = shapeSet.has(backKey) && !occupiedKeys.has(backKey) && !rayKeys.has(backKey);

        const score =
          blocksCount * blockerWeight +
          (hasStraightBack ? 8 : 0) -
          dirCounts[dir] * 1.5 +
          rng.nextInt(6);
        headCandidates.push({ head: cell, dir, score });
      }
    }

    if (headCandidates.length === 0) break;

    headCandidates.sort((a, b) => b.score - a.score);
    const poolSize = Math.min(headCandidates.length, tier === 'easy' ? 6 : 4);
    const chosen = headCandidates[rng.nextInt(poolSize)];
    const { head, dir } = chosen;

    const rayKeys = getRayKeys(head, dir, shape.cols, shape.rows);
    const desiredLen = minArrowLen + rng.nextInt(Math.max(1, maxArrowLen - minArrowLen + 1));

    // 2. Grow polyline backward from head -> body -> tail, never touching occupiedKeys or rayKeys
    const revPath: CellCoord[] = [head];
    const usedInSelf = new Set<string>([keyOf(head.x, head.y)]);

    const headDelta = dirDelta(dir);
    let prevDirIdx = ALL_DIRECTIONS.indexOf(dir);

    for (let step = 1; step < desiredLen; step++) {
      const curr = revPath[revPath.length - 1];
      const neighbors: Array<{ cell: CellCoord; dirIdx: number; score: number }> = [];

      for (let dIdx = 0; dIdx < ALL_DIRECTIONS.length; dIdx++) {
        const d = dirDelta(ALL_DIRECTIONS[dIdx]);
        const nx = curr.x - d.x;
        const ny = curr.y - d.y;
        const nk = keyOf(nx, ny);
        if (!shapeSet.has(nk) || occupiedKeys.has(nk) || usedInSelf.has(nk) || rayKeys.has(nk)) {
          continue;
        }
        // Step 1 from head: strongly prefer entering straight behind the head so the neck looks crisp
        const straightFromHead = step === 1 && d.x === headDelta.x && d.y === headDelta.y;
        const continuingStraight = dIdx === prevDirIdx;
        const blocksEarlier = earlierRayCounts.get(nk) || 0;
        const wantTurn = rng.nextInt(100) < turnChance;

        let score = blocksEarlier * 4 + rng.nextInt(5);
        if (straightFromHead) score += 20;
        else if (wantTurn && !continuingStraight) score += 8;
        else if (!wantTurn && continuingStraight) score += 8;

        neighbors.push({ cell: { x: nx, y: ny }, dirIdx: dIdx, score });
      }

      if (neighbors.length === 0) break;
      neighbors.sort((a, b) => b.score - a.score);
      const nextStep = neighbors[0];
      revPath.push(nextStep.cell);
      usedInSelf.add(keyOf(nextStep.cell.x, nextStep.cell.y));
      prevDirIdx = nextStep.dirIdx;
    }

    // Reverse so index 0 is tail and last index is head
    const cells = revPath.reverse();
    for (const c of cells) {
      occupiedKeys.add(keyOf(c.x, c.y));
    }
    for (const rk of rayKeys) {
      earlierRayCounts.set(rk, (earlierRayCounts.get(rk) || 0) + 1);
    }
    placedRev.push({ cells, dir });
    dirCounts[dir]++;
  }

  const totalPlaced = placedRev.length;
  const arrows: ArrowTile[] = placedRev.map((item, idx) => {
    const exitOrder = totalPlaced - 1 - idx;
    const head = item.cells[item.cells.length - 1];
    return {
      id: `L${safeLevel}-${exitOrder}`,
      cells: item.cells,
      x: head.x,
      y: head.y,
      dir: item.dir,
      exitOrder,
    };
  });

  // Sort by exitOrder descending for draw stability
  arrows.sort((a, b) => a.exitOrder - b.exitOrder);

  const tierMultiplier = tier === 'easy' ? 1 : tier === 'hard' ? 2 : tier === 'master' ? 3 : 4;
  const baseScore = (80 + totalPlaced * 18) * tierMultiplier + (isBossStage ? 150 : 0);

  return {
    levelNumber: safeLevel,
    tier,
    tierLabel: formatTierBadge(safeLevel),
    stageNumber,
    shape,
    arrows,
    parMoves: arrows.length,
    baseScore,
    isBossStage,
  };
}

export function findBestHintArrow(
  remainingArrows: ArrowTile[],
  cols: number,
  rows: number
): ArrowTile | null {
  if (remainingArrows.length === 0) return null;
  const map = buildOccupiedCellMap(remainingArrows);
  const unblocked = remainingArrows.filter((a) => findBlockingArrow(a, map, cols, rows) === null);
  if (unblocked.length === 0) return null;
  unblocked.sort((a, b) => a.exitOrder - b.exitOrder);
  return unblocked[0];
}
