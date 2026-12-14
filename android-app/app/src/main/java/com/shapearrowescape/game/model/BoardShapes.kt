package com.shapearrowescape.game.model

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.pow

enum class ShapeKind(val displayName: String) {
    DIAMOND("Diamond"),
    HEXAGON("Hexagon"),
    CROSS("Cross"),
    HEART("Heart"),
    STAR("Starburst"),
    RING("Ring Frame"),
    SHIELD("Crest Shield")
}

enum class ShapeScale(val gridSize: Int) {
    SM(7),
    MD(9),
    LG(11),
    XL(13),
    XXL(15)
}

data class CellCoord(val x: Int, val y: Int)

data class BoardShapeMask(
    val kind: ShapeKind,
    val label: String,
    val cols: Int,
    val rows: Int,
    val cells: List<CellCoord>
)

object BoardShapes {
    fun buildMask(kind: ShapeKind, scale: ShapeScale): BoardShapeMask {
        val n = scale.gridSize
        val half = n / 2
        val cells = mutableListOf<CellCoord>()

        for (y in 0 until n) {
            for (x in 0 until n) {
                val dx = abs(x - half)
                val dy = abs(y - half)
                val rx = x - half
                val ry = y - half

                val inside = when (kind) {
                    ShapeKind.DIAMOND -> dx + dy <= half
                    ShapeKind.HEXAGON -> {
                        val cornerCut = max(2, half / 2 + 1)
                        dx <= half && dy <= half && dx + dy <= n - 1 - cornerCut
                    }
                    ShapeKind.CROSS -> {
                        val arm = max(1, n / 5)
                        dx <= arm || dy <= arm
                    }
                    ShapeKind.RING -> {
                        val innerHole = max(1, half / 2 - 1)
                        val outer = dx + dy <= half + half / 2
                        val hole = dx <= innerHole && dy <= innerHole
                        outer && !hole
                    }
                    ShapeKind.STAR -> {
                        val diagReach = max(2, (half * 0.65).toInt())
                        (dx == 0 && dy <= half) ||
                            (dy == 0 && dx <= half) ||
                            (dx <= 1 && dy <= max(2, half - 1)) ||
                            (dy <= 1 && dx <= max(2, half - 1)) ||
                            (dx == dy && dx <= diagReach) ||
                            (dx <= 2 && dy <= 2)
                    }
                    ShapeKind.HEART -> {
                        val nx = rx.toDouble() / half.toDouble()
                        val ny = -ry.toDouble() / half.toDouble()
                        val eq = (nx * nx + ny * ny - 0.85).pow(3) - nx * nx * (ny + 0.15).pow(3)
                        eq <= 0.16 && ny >= -1.05
                    }
                    ShapeKind.SHIELD -> {
                        if (ry <= 0) {
                            dx <= half - (if (ry == -half) 1 else 0)
                        } else {
                            dx <= max(0, half - ry)
                        }
                    }
                }

                if (inside) {
                    cells.add(CellCoord(x, y))
                }
            }
        }

        return BoardShapeMask(
            kind = kind,
            label = kind.displayName,
            cols = n,
            rows = n,
            cells = cells
        )
    }
}
