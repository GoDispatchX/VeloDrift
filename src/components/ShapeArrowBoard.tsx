import React, { useMemo } from 'react';
import {
  dirDelta,
  type ArrowTile,
  type Direction,
  type GeneratedLevel,
} from '../engine/levelGenerator';

interface ShapeArrowBoardProps {
  level: GeneratedLevel;
  remainingArrows: ArrowTile[];
  slidingOutIds: Set<string>;
  bumpedArrowId: string | null;
  blockerArrowId: string | null;
  hintedArrowId: string | null;
  disabled?: boolean;
  onTapArrow: (arrow: ArrowTile) => void;
}

interface ArrowGeometry {
  arrow: ArrowTile;
  extPathD: string;
  stemLen: number;
  totalLen: number;
  slideDist: number;
  headPt: { x: number; y: number };
  headPoints: string;
  bumpDx: number;
  bumpDy: number;
  exitDx: number;
  exitDy: number;
}

function buildArrowHeadPolygon(
  tipX: number,
  tipY: number,
  dir: Direction,
  halfWidth: number,
  tipLength: number
): string {
  const d = dirDelta(dir);
  // Perpendicular vector
  const px = -d.y;
  const py = d.x;

  const frontX = tipX + d.x * (tipLength * 0.48);
  const frontY = tipY + d.y * (tipLength * 0.48);
  const baseX = tipX - d.x * (tipLength * 0.52);
  const baseY = tipY - d.y * (tipLength * 0.52);

  const leftX = baseX + px * halfWidth;
  const leftY = baseY + py * halfWidth;
  const rightX = baseX - px * halfWidth;
  const rightY = baseY - py * halfWidth;

  return `${frontX.toFixed(2)},${frontY.toFixed(2)} ${leftX.toFixed(2)},${leftY.toFixed(2)} ${rightX.toFixed(2)},${rightY.toFixed(2)}`;
}

export const ShapeArrowBoard: React.FC<ShapeArrowBoardProps> = ({
  level,
  remainingArrows,
  slidingOutIds,
  bumpedArrowId,
  blockerArrowId,
  hintedArrowId,
  disabled = false,
  onTapArrow,
}) => {
  const { cols, rows } = level.shape;

  const { geometries, strokeWidth, hitWidth } = useMemo(() => {
    const margin = 8;
    const gridMax = Math.max(cols, rows);
    const cellSpan = (100 - margin * 2) / gridMax;
    const offsetX = (100 - cols * cellSpan) / 2;
    const offsetY = (100 - rows * cellSpan) / 2;

    const sw = Math.max(0.55, Math.min(1.25, cellSpan * 0.14));
    const hw = Math.max(8.5, cellSpan * 0.9);
    const headHalfWidth = sw * 1.9;
    const headTipLength = sw * 3.15;
    const neckBack = headTipLength * 0.45;
    const slideDist = 82;

    const toSvg = (cx: number, cy: number) => ({
      x: offsetX + (cx + 0.5) * cellSpan,
      y: offsetY + (cy + 0.5) * cellSpan,
    });

    const items: ArrowGeometry[] = remainingArrows.map((arrow) => {
      const d = dirDelta(arrow.dir);
      const pts = arrow.cells.map((c) => toSvg(c.x, c.y));
      const headPt = pts[pts.length - 1];
      const neckPt = {
        x: headPt.x - d.x * neckBack,
        y: headPt.y - d.y * neckBack,
      };
      const exitEndPt = {
        x: neckPt.x + d.x * (slideDist + 14),
        y: neckPt.y + d.y * (slideDist + 14),
      };

      const stemPts: Array<{ x: number; y: number }> = [];
      if (pts.length === 1) {
        // Short tail behind a single-cell arrow so direction reads cleanly
        const tailStart = {
          x: headPt.x - d.x * (cellSpan * 0.34),
          y: headPt.y - d.y * (cellSpan * 0.34),
        };
        stemPts.push(tailStart, neckPt);
      } else {
        for (let i = 0; i < pts.length - 1; i++) {
          stemPts.push(pts[i]);
        }
        stemPts.push(neckPt);
      }

      let stemLen = 0;
      for (let i = 1; i < stemPts.length; i++) {
        const dx = stemPts[i].x - stemPts[i - 1].x;
        const dy = stemPts[i].y - stemPts[i - 1].y;
        stemLen += Math.hypot(dx, dy);
      }
      const exitSegLen = Math.hypot(exitEndPt.x - neckPt.x, exitEndPt.y - neckPt.y);
      const totalLen = stemLen + exitSegLen;

      const allExt = [...stemPts, exitEndPt];
      const extPathD = allExt
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
        .join(' ');

      const headPoints = buildArrowHeadPolygon(
        headPt.x,
        headPt.y,
        arrow.dir,
        headHalfWidth,
        headTipLength
      );

      return {
        arrow,
        extPathD,
        stemLen,
        totalLen,
        slideDist,
        headPt,
        headPoints,
        bumpDx: d.x * (cellSpan * 0.14),
        bumpDy: d.y * (cellSpan * 0.14),
        exitDx: d.x * slideDist,
        exitDy: d.y * slideDist,
      };
    });

    return { geometries: items, strokeWidth: sw, hitWidth: hw };
  }, [remainingArrows, cols, rows]);

  return (
    <div className="relative flex items-center justify-center w-full py-2 select-none">
      {/* Completely open canvas: zero background silhouette panels, zero cell boxes, zero sightlines */}
      <div
        className="relative w-full max-w-[500px] aspect-square"
        role="group"
        aria-label={`Level ${level.levelNumber} ${level.shape.label} arrow flow puzzle`}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
          {geometries.map((g) => {
            const { arrow } = g;
            const isSliding = slidingOutIds.has(arrow.id);
            const isBumped = arrow.id === bumpedArrowId;
            const isBlocker = arrow.id === blockerArrowId;
            const isHinted = arrow.id === hintedArrowId;

            const groupTransform = isBumped
              ? `translate(${g.bumpDx.toFixed(2)}, ${g.bumpDy.toFixed(2)})`
              : 'translate(0, 0)';

            const strokeClass = isHinted
              ? 'stroke-[#4A8B82] dark:stroke-[#6EB5AB]'
              : isBumped
                ? 'stroke-[#C97A63] dark:stroke-[#DF8D75]'
                : isBlocker
                  ? 'stroke-[#C79A4B] dark:stroke-[#DFB362]'
                  : 'stroke-[#1E2438] dark:stroke-[#E4E7F0]';

            const fillClass = isHinted
              ? 'fill-[#4A8B82] dark:fill-[#6EB5AB]'
              : isBumped
                ? 'fill-[#C97A63] dark:fill-[#DF8D75]'
                : isBlocker
                  ? 'fill-[#C79A4B] dark:fill-[#DFB362]'
                  : 'fill-[#1E2438] dark:fill-[#E4E7F0]';

            return (
              <g
                key={arrow.id}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-label={`Arrow pointing ${arrow.dir.toLowerCase()} at column ${arrow.x + 1}, row ${arrow.y + 1}`}
                onClick={() => {
                  if (!disabled) onTapArrow(arrow);
                }}
                onKeyDown={(e) => {
                  if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onTapArrow(arrow);
                  }
                }}
                className="cursor-pointer focus:outline-none group"
                style={{
                  transform: groupTransform,
                  opacity: isSliding ? 0 : 1,
                  transition: isSliding
                    ? 'opacity 220ms ease-out'
                    : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {/* Soft hover/hint glow along the arrow path itself */}
                <path
                  d={g.extPathD}
                  fill="none"
                  strokeWidth={strokeWidth * 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={`${g.stemLen.toFixed(2)} ${g.totalLen.toFixed(2)}`}
                  strokeDashoffset={isSliding ? -g.slideDist : 0}
                  className={
                    isHinted
                      ? 'stroke-[#4A8B82]/25 dark:stroke-[#6EB5AB]/25'
                      : isBumped
                        ? 'stroke-[#C97A63]/25'
                        : 'stroke-transparent group-hover:stroke-[#1E2438]/10 dark:group-hover:stroke-[#E4E7F0]/12 group-focus-visible:stroke-[#5E6AD2]/35'
                  }
                  style={{
                    transition: 'stroke-dashoffset 260ms cubic-bezier(0.22, 1, 0.36, 1), stroke 150ms ease',
                  }}
                />

                {/* Primary sleek directional arrow stem */}
                <path
                  d={g.extPathD}
                  fill="none"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={`${g.stemLen.toFixed(2)} ${g.totalLen.toFixed(2)}`}
                  strokeDashoffset={isSliding ? -g.slideDist : 0}
                  className={`${strokeClass} transition-colors duration-150`}
                  style={{
                    transition:
                      'stroke-dashoffset 260ms cubic-bezier(0.22, 1, 0.36, 1), stroke 150ms ease',
                  }}
                />

                {/* Crisp arrowhead polygon gliding smoothly with the dash tip */}
                <polygon
                  points={g.headPoints}
                  className={`${fillClass} transition-colors duration-150`}
                  style={{
                    transform: isSliding
                      ? `translate(${g.exitDx.toFixed(2)}px, ${g.exitDy.toFixed(2)}px)`
                      : 'translate(0px, 0px)',
                    transition:
                      'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), fill 150ms ease',
                  }}
                />

                {/* Generous invisible tap target covering the entire arrow body */}
                <path
                  d={g.extPathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={hitWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={`${g.stemLen.toFixed(2)} ${g.totalLen.toFixed(2)}`}
                  strokeDashoffset={0}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
