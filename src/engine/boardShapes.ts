export type ShapeKind =
  | 'diamond'
  | 'hexagon'
  | 'cross'
  | 'heart'
  | 'star'
  | 'ring'
  | 'shield';

export interface CellCoord {
  x: number;
  y: number;
}

export interface BoardShapeMask {
  kind: ShapeKind;
  label: string;
  cols: number;
  rows: number;
  cells: CellCoord[];
}

export const SHAPE_LABELS: Record<ShapeKind, string> = {
  diamond: 'Diamond',
  hexagon: 'Hexagon',
  cross: 'Cross',
  heart: 'Heart',
  star: 'Starburst',
  ring: 'Ring Frame',
  shield: 'Crest Shield',
};

export function buildShapeMask(
  kind: ShapeKind,
  scale: 'sm' | 'md' | 'lg' | 'xl' | 'xxl'
): BoardShapeMask {
  const sizeMap: Record<'sm' | 'md' | 'lg' | 'xl' | 'xxl', number> = {
    sm: 7,
    md: 9,
    lg: 11,
    xl: 13,
    xxl: 15,
  };
  const n = sizeMap[scale];
  const half = Math.floor(n / 2);
  const cells: CellCoord[] = [];

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = Math.abs(x - half);
      const dy = Math.abs(y - half);
      const rx = x - half;
      const ry = y - half;
      let inside = false;

      switch (kind) {
        case 'diamond': {
          inside = dx + dy <= half;
          break;
        }
        case 'hexagon': {
          const cornerCut = Math.max(2, Math.floor(half / 2) + 1);
          inside = dx <= half && dy <= half && dx + dy <= n - 1 - cornerCut;
          break;
        }
        case 'cross': {
          const arm = Math.max(1, Math.floor(n / 5));
          inside = dx <= arm || dy <= arm;
          break;
        }
        case 'ring': {
          const innerHole = Math.max(1, Math.floor(half / 2) - 1);
          const outer = dx + dy <= half + Math.floor(half / 2);
          const hole = dx <= innerHole && dy <= innerHole;
          inside = outer && !hole;
          break;
        }
        case 'star': {
          const diagReach = Math.max(2, Math.floor(half * 0.65));
          inside =
            (dx === 0 && dy <= half) ||
            (dy === 0 && dx <= half) ||
            (dx <= 1 && dy <= Math.max(2, half - 1)) ||
            (dy <= 1 && dx <= Math.max(2, half - 1)) ||
            (dx === dy && dx <= diagReach) ||
            (dx <= 2 && dy <= 2);
          break;
        }
        case 'heart': {
          const nx = rx / half;
          const ny = -ry / half;
          const eq = Math.pow(nx * nx + ny * ny - 0.85, 3) - nx * nx * Math.pow(ny + 0.15, 3);
          inside = eq <= 0.16 && ny >= -1.05;
          break;
        }
        case 'shield': {
          if (ry <= 0) {
            inside = dx <= half - (ry === -half ? 1 : 0);
          } else {
            inside = dx <= Math.max(0, half - ry);
          }
          break;
        }
      }

      if (inside) {
        cells.push({ x, y });
      }
    }
  }

  return {
    kind,
    label: SHAPE_LABELS[kind],
    cols: n,
    rows: n,
    cells,
  };
}
