package com.shapearrowescape.game.engine

import com.shapearrowescape.game.model.BoardShapeMask
import com.shapearrowescape.game.model.BoardShapes
import com.shapearrowescape.game.model.CellCoord
import com.shapearrowescape.game.model.ShapeKind
import com.shapearrowescape.game.model.ShapeScale
import kotlin.math.max
import kotlin.math.roundToInt

enum class Direction(val dx: Int, val dy: Int) {
    UP(0, -1),
    RIGHT(1, 0),
    DOWN(0, 1),
    LEFT(-1, 0)
}

enum class DifficultyTier(
    val id: String,
    val label: String,
    val minLevel: Int,
    val maxLevel: Int
) {
    EASY("easy", "Easy", 1, 250),
    HARD("hard", "Hard", 251, 600),
    MASTER("master", "Master Class", 601, 1000),
    ASCENSION("ascension", "Ascension", 1001, 5000);

    companion object {
        fun forLevel(levelNumber: Int): DifficultyTier = when {
            levelNumber <= 250 -> EASY
            levelNumber <= 600 -> HARD
            levelNumber <= 1000 -> MASTER
            else -> ASCENSION
        }

        fun ascensionRank(highestLevel: Int): Int =
            if (highestLevel <= 1000) 0 else ((highestLevel - 1001) / 25) + 1

        fun toRomanNumeral(num: Int): String {
            if (num <= 0) return ""
            val table = listOf(
                1000 to "M", 900 to "CM", 500 to "D", 400 to "CD",
                100 to "C", 90 to "XC", 50 to "L", 40 to "XL",
                10 to "X", 9 to "IX", 5 to "V", 4 to "IV", 1 to "I"
            )
            var rem = num
            val sb = StringBuilder()
            for ((value, sym) in table) {
                while (rem >= value) {
                    sb.append(sym)
                    rem -= value
                }
            }
            return sb.toString()
        }

        fun formattedBadge(levelNumber: Int): String {
            val tier = forLevel(levelNumber)
            return if (tier != ASCENSION) tier.label
            else "Ascension ${toRomanNumeral(max(1, ascensionRank(levelNumber)))}"
        }
    }
}

data class ArrowTile(
    val id: String,
    val cells: List<CellCoord>,
    val x: Int,
    val y: Int,
    val dir: Direction,
    val exitOrder: Int
)

data class GeneratedLevel(
    val levelNumber: Int,
    val tier: DifficultyTier,
    val stageNumber: Int,
    val shape: BoardShapeMask,
    val arrows: List<ArrowTile>,
    val parMoves: Int,
    val baseScore: Int,
    val isBossStage: Boolean
)

/**
 * Deterministic 32-bit PRNG matching the VeloDrift web engine bit-for-bit.
 */
class SeededRng(seed: Int) {
    private var state: UInt = (seed.toUInt() xor 0x9e3779b9u)

    fun nextUInt(): UInt {
        state += 0x6d2b79f5u
        var t = (state xor (state shr 15)) * (1u or state)
        t = (t + ((t xor (t shr 7)) * (61u or t))) xor t
        return t xor (t shr 14)
    }

    fun nextInt(bound: Int): Int = (nextUInt() % bound.toUInt()).toInt()
}

object LevelGenerator {
    private val shapeRotation = listOf(
        ShapeKind.DIAMOND,
        ShapeKind.HEXAGON,
        ShapeKind.CROSS,
        ShapeKind.HEART,
        ShapeKind.RING,
        ShapeKind.STAR,
        ShapeKind.SHIELD
    )

    private data class HeadCandidate(val head: CellCoord, val dir: Direction, val score: Double)
    private data class StepNeighbor(val cell: CellCoord, val dirIdx: Int, val score: Int)
    private data class PlacedPoly(val cells: List<CellCoord>, val dir: Direction)

    fun packKey(x: Int, y: Int): Long = (x.toLong() shl 16) or (y.toLong() and 0xFFFFL)

    fun buildOccupiedCellMap(arrows: List<ArrowTile>): Map<Long, ArrowTile> {
        val map = mutableMapOf<Long, ArrowTile>()
        for (a in arrows) {
            for (c in a.cells) {
                map[packKey(c.x, c.y)] = a
            }
        }
        return map
    }

    fun findBlockingArrow(
        arrow: ArrowTile,
        occupied: Map<Long, ArrowTile>,
        cols: Int,
        rows: Int
    ): ArrowTile? {
        var cx = arrow.x + arrow.dir.dx
        var cy = arrow.y + arrow.dir.dy
        while (cx in 0 until cols && cy in 0 until rows) {
            val hit = occupied[packKey(cx, cy)]
            if (hit != null && hit.id != arrow.id) return hit
            cx += arrow.dir.dx
            cy += arrow.dir.dy
        }
        return null
    }

    private fun getRayKeys(head: CellCoord, dir: Direction, cols: Int, rows: Int): Set<Long> {
        val keys = mutableSetOf<Long>()
        var cx = head.x + dir.dx
        var cy = head.y + dir.dy
        while (cx in 0 until cols && cy in 0 until rows) {
            keys.add(packKey(cx, cy))
            cx += dir.dx
            cy += dir.dy
        }
        return keys
    }

    fun generateLevel(levelNumber: Int): GeneratedLevel {
        val safeLevel = levelNumber.coerceIn(1, 5000)
        val tier = DifficultyTier.forLevel(safeLevel)
        val stageNumber = safeLevel - tier.minLevel + 1
        val isBossStage = safeLevel % 10 == 0

        if (safeLevel == 1) {
            val shape = BoardShapes.buildMask(ShapeKind.DIAMOND, ShapeScale.SM)
            val l1 = listOf(
                ArrowTile("L1-0", listOf(CellCoord(4, 2), CellCoord(4, 1)), 4, 1, Direction.UP, 0),
                ArrowTile("L1-1", listOf(CellCoord(5, 2), CellCoord(5, 3), CellCoord(6, 3)), 6, 3, Direction.RIGHT, 1),
                ArrowTile("L1-2", listOf(CellCoord(2, 2), CellCoord(1, 2), CellCoord(1, 3), CellCoord(0, 3)), 0, 3, Direction.LEFT, 2),
                ArrowTile("L1-3", listOf(CellCoord(2, 1), CellCoord(3, 1), CellCoord(3, 0)), 3, 0, Direction.UP, 3),
                ArrowTile("L1-4", listOf(CellCoord(4, 5), CellCoord(4, 4), CellCoord(5, 4)), 5, 4, Direction.RIGHT, 4),
                ArrowTile("L1-5", listOf(CellCoord(2, 5), CellCoord(2, 4), CellCoord(1, 4)), 1, 4, Direction.LEFT, 5),
                ArrowTile("L1-6", listOf(CellCoord(4, 3), CellCoord(3, 3), CellCoord(3, 2)), 3, 2, Direction.UP, 6),
                ArrowTile("L1-7", listOf(CellCoord(2, 3)), 2, 3, Direction.LEFT, 7),
                ArrowTile("L1-8", listOf(CellCoord(3, 6), CellCoord(3, 5), CellCoord(3, 4)), 3, 4, Direction.UP, 8)
            )
            return GeneratedLevel(
                levelNumber = 1,
                tier = DifficultyTier.EASY,
                stageNumber = 1,
                shape = shape,
                arrows = l1,
                parMoves = l1.size,
                baseScore = 120,
                isBossStage = false
            )
        }

        val rng = SeededRng(safeLevel * 7919 + 104729)
        val shapeKind = shapeRotation[(safeLevel - 1) % shapeRotation.size]

        val scale: ShapeScale
        val minArrowLen: Int
        var maxArrowLen: Int
        val turnChance: Int
        var blockerWeight: Int

        when (tier) {
            DifficultyTier.EASY -> {
                val progress = (safeLevel - 1) / 249.0
                scale = if (safeLevel <= 40) ShapeScale.SM else ShapeScale.MD
                minArrowLen = 2
                maxArrowLen = (4.0 + progress * 3.0).roundToInt()
                turnChance = (30.0 + progress * 20.0).roundToInt()
                blockerWeight = (4.0 + progress * 6.0).roundToInt()
            }
            DifficultyTier.HARD -> {
                val progress = (safeLevel - 251) / 349.0
                scale = if (safeLevel <= 400) ShapeScale.MD else ShapeScale.LG
                minArrowLen = 2
                maxArrowLen = (6.0 + progress * 4.0).roundToInt()
                turnChance = (45.0 + progress * 15.0).roundToInt()
                blockerWeight = (10.0 + progress * 8.0).roundToInt()
            }
            DifficultyTier.MASTER -> {
                val progress = (safeLevel - 601) / 399.0
                scale = if (safeLevel <= 800) ShapeScale.LG else ShapeScale.XL
                minArrowLen = 3
                maxArrowLen = (8.0 + progress * 5.0).roundToInt()
                turnChance = 58
                blockerWeight = (16.0 + progress * 10.0).roundToInt()
            }
            DifficultyTier.ASCENSION -> {
                scale = ShapeScale.XXL
                minArrowLen = 3
                maxArrowLen = 14
                turnChance = 62
                blockerWeight = 26
            }
        }

        if (isBossStage) {
            maxArrowLen += 2
            blockerWeight += 4
        }

        val shape = BoardShapes.buildMask(shapeKind, scale)
        val shapeSet = shape.cells.map { packKey(it.x, it.y) }.toSet()
        val occupiedKeys = mutableSetOf<Long>()
        val earlierRayCounts = mutableMapOf<Long, Int>()
        val placedRev = mutableListOf<PlacedPoly>()
        val dirCounts = IntArray(4)
        val targetCoverage = (shape.cells.size * 0.96).toInt()
        val allDirs = Direction.entries

        while (occupiedKeys.size < targetCoverage) {
            val headCandidates = mutableListOf<HeadCandidate>()
            for (cell in shape.cells) {
                val k = packKey(cell.x, cell.y)
                if (k in occupiedKeys) continue

                for (dir in allDirs) {
                    val rayKeys = getRayKeys(cell, dir, shape.cols, shape.rows)
                    if (rayKeys.any { it in occupiedKeys }) continue

                    val blocksCount = earlierRayCounts[k] ?: 0
                    val backKey = packKey(cell.x - dir.dx, cell.y - dir.dy)
                    val hasStraightBack = backKey in shapeSet && backKey !in occupiedKeys && backKey !in rayKeys

                    val score = blocksCount * blockerWeight +
                        (if (hasStraightBack) 8.0 else 0.0) -
                        dirCounts[dir.ordinal] * 1.5 +
                        rng.nextInt(6)
                    headCandidates.add(HeadCandidate(cell, dir, score))
                }
            }

            if (headCandidates.isEmpty()) break
            headCandidates.sortByDescending { it.score }
            val poolSize = minOf(headCandidates.size, if (tier == DifficultyTier.EASY) 6 else 4)
            val chosen = headCandidates[rng.nextInt(poolSize)]
            val head = chosen.head
            val dir = chosen.dir

            val rayKeys = getRayKeys(head, dir, shape.cols, shape.rows)
            val desiredLen = minArrowLen + rng.nextInt(max(1, maxArrowLen - minArrowLen + 1))

            val revPath = mutableListOf(head)
            val usedInSelf = mutableSetOf(packKey(head.x, head.y))
            var prevDirIdx = dir.ordinal

            for (step in 1 until desiredLen) {
                val curr = revPath.last()
                val neighbors = mutableListOf<StepNeighbor>()

                for (dIdx in allDirs.indices) {
                    val d = allDirs[dIdx]
                    val nx = curr.x - d.dx
                    val ny = curr.y - d.dy
                    val nk = packKey(nx, ny)
                    if (nk !in shapeSet || nk in occupiedKeys || nk in usedInSelf || nk in rayKeys) continue

                    val straightFromHead = step == 1 && d.dx == dir.dx && d.dy == dir.dy
                    val continuingStraight = dIdx == prevDirIdx
                    val blocksEarlier = earlierRayCounts[nk] ?: 0
                    val wantTurn = rng.nextInt(100) < turnChance

                    var score = blocksEarlier * 4 + rng.nextInt(5)
                    if (straightFromHead) score += 20
                    else if (wantTurn && !continuingStraight) score += 8
                    else if (!wantTurn && continuingStraight) score += 8

                    neighbors.add(StepNeighbor(CellCoord(nx, ny), dIdx, score))
                }

                if (neighbors.isEmpty()) break
                neighbors.sortByDescending { it.score }
                val nextStep = neighbors[0]
                revPath.add(nextStep.cell)
                usedInSelf.add(packKey(nextStep.cell.x, nextStep.cell.y))
                prevDirIdx = nextStep.dirIdx
            }

            val cells = revPath.reversed()
            for (c in cells) occupiedKeys.add(packKey(c.x, c.y))
            for (rk in rayKeys) earlierRayCounts[rk] = (earlierRayCounts[rk] ?: 0) + 1
            placedRev.add(PlacedPoly(cells, dir))
            dirCounts[dir.ordinal]++
        }

        val totalPlaced = placedRev.size
        val arrows = placedRev.mapIndexed { idx, item ->
            val exitOrder = totalPlaced - 1 - idx
            val head = item.cells.last()
            ArrowTile(
                id = "L$safeLevel-$exitOrder",
                cells = item.cells,
                x = head.x,
                y = head.y,
                dir = item.dir,
                exitOrder = exitOrder
            )
        }.sortedBy { it.exitOrder }

        val tierMult = when (tier) {
            DifficultyTier.EASY -> 1
            DifficultyTier.HARD -> 2
            DifficultyTier.MASTER -> 3
            DifficultyTier.ASCENSION -> 4
        }
        val baseScore = (80 + totalPlaced * 18) * tierMult + (if (isBossStage) 150 else 0)

        return GeneratedLevel(
            levelNumber = safeLevel,
            tier = tier,
            stageNumber = stageNumber,
            shape = shape,
            arrows = arrows,
            parMoves = arrows.size,
            baseScore = baseScore,
            isBossStage = isBossStage
        )
    }

    fun findBestHint(remaining: List<ArrowTile>, cols: Int, rows: Int): ArrowTile? {
        if (remaining.isEmpty()) return null
        val map = buildOccupiedCellMap(remaining)
        return remaining
            .filter { findBlockingArrow(it, map, cols, rows) == null }
            .minByOrNull { it.exitOrder }
    }
}
