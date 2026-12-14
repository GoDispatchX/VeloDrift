package com.shapearrowescape.game.ui

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import com.shapearrowescape.game.engine.ArrowTile
import com.shapearrowescape.game.model.BoardShapeMask
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

@Composable
fun ArrowEscapeBoard(
    shape: BoardShapeMask,
    arrows: List<ArrowTile>,
    slidingOutIds: Set<String>,
    bumpedArrowId: String?,
    blockerArrowId: String?,
    hintedArrowId: String?,
    disabled: Boolean = false,
    onTapArrow: (ArrowTile) -> Unit,
    modifier: Modifier = Modifier
) {
    val isDark = isSystemInDarkTheme()
    val defaultInk = if (isDark) Color(0xFFE4E7F0) else Color(0xFF1E2438)
    val hintColor = if (isDark) Color(0xFF6EB5AB) else Color(0xFF4A8B82)
    val bumpColor = if (isDark) Color(0xFFDF8D75) else Color(0xFFC97A63)
    val blockerColor = if (isDark) Color(0xFFDFB362) else Color(0xFFC79A4B)

    val slideProgressMap = arrows.associate { arrow ->
        val target = if (arrow.id in slidingOutIds) 1f else 0f
        val anim by animateFloatAsState(
            targetValue = target,
            animationSpec = tween(durationMillis = 250),
            label = "slide_${arrow.id}"
        )
        arrow.id to anim
    }

    val bounceMap = arrows.associate { arrow ->
        val target = if (arrow.id == bumpedArrowId) 1f else 0f
        val anim by animateFloatAsState(
            targetValue = target,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessMediumLow
            ),
            label = "bounce_${arrow.id}"
        )
        arrow.id to anim
    }

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(1f)
            .pointerInput(arrows, shape, disabled) {
                detectTapGestures(
                    onTap = { offset ->
                        if (disabled) return@detectTapGestures
                        val boardSize = min(size.width, size.height).toFloat()
                        val margin = boardSize * 0.08f
                        val gridMax = max(shape.cols, shape.rows).toFloat()
                        val cellSize = (boardSize - margin * 2f) / gridMax
                        val offsetX = (boardSize - shape.cols * cellSize) / 2f
                        val offsetY = (boardSize - shape.rows * cellSize) / 2f

                        var bestArrow: ArrowTile? = null
                        var bestDist = cellSize * 0.52f

                        for (arrow in arrows) {
                            val pts = arrow.cells.map { c ->
                                Offset(
                                    offsetX + (c.x + 0.5f) * cellSize,
                                    offsetY + (c.y + 0.5f) * cellSize
                                )
                            }
                            val dist = if (pts.size == 1) {
                                hypot(offset.x - pts[0].x, offset.y - pts[0].y)
                            } else {
                                pts.zipWithNext().minOf { (a, b) -> distPointToSegment(offset, a, b) }
                            }
                            if (dist < bestDist) {
                                bestDist = dist
                                bestArrow = arrow
                            }
                        }
                        bestArrow?.let(onTapArrow)
                    }
                )
            }
    ) {
        val boardSize = min(size.width, size.height)
        val margin = boardSize * 0.08f
        val gridMax = max(shape.cols, shape.rows).toFloat()
        val cellSize = (boardSize - margin * 2f) / gridMax
        val offsetX = (boardSize - shape.cols * cellSize) / 2f
        val offsetY = (boardSize - shape.rows * cellSize) / 2f

        val strokeWidth = (cellSize * 0.14f).coerceIn(boardSize * 0.0055f, boardSize * 0.0125f)
        val headHalfW = strokeWidth * 1.9f
        val headTipLen = strokeWidth * 3.15f
        val neckBack = headTipLen * 0.45f
        val slideDist = boardSize * 0.82f

        // Open canvas: zero background silhouette panels, zero cell boxes, zero sightlines.
        for (arrow in arrows) {
            val slide = slideProgressMap[arrow.id] ?: 0f
            val bounce = bounceMap[arrow.id] ?: 0f
            val alpha = (1f - slide).coerceIn(0f, 1f)

            val color = when {
                arrow.id == hintedArrowId -> hintColor
                arrow.id == bumpedArrowId -> bumpColor
                arrow.id == blockerArrowId -> blockerColor
                else -> defaultInk
            }.copy(alpha = alpha)

            val bumpDx = arrow.dir.dx * (bounce * cellSize * 0.14f)
            val bumpDy = arrow.dir.dy * (bounce * cellSize * 0.14f)

            val pts = arrow.cells.map { c ->
                Offset(
                    offsetX + (c.x + 0.5f) * cellSize + bumpDx,
                    offsetY + (c.y + 0.5f) * cellSize + bumpDy
                )
            }
            val headPt = pts.last()
            val neckPt = Offset(
                headPt.x - arrow.dir.dx * neckBack,
                headPt.y - arrow.dir.dy * neckBack
            )
            val exitEndPt = Offset(
                neckPt.x + arrow.dir.dx * (slideDist + boardSize * 0.14f),
                neckPt.y + arrow.dir.dy * (slideDist + boardSize * 0.14f)
            )

            val stemPts = if (pts.size == 1) {
                listOf(
                    Offset(
                        headPt.x - arrow.dir.dx * (cellSize * 0.34f),
                        headPt.y - arrow.dir.dy * (cellSize * 0.34f)
                    ),
                    neckPt
                )
            } else {
                pts.dropLast(1) + neckPt
            }

            var stemLen = 0f
            for (i in 1 until stemPts.size) {
                stemLen += hypot(stemPts[i].x - stemPts[i - 1].x, stemPts[i].y - stemPts[i - 1].y)
            }

            val fullPath = Path().apply {
                moveTo(stemPts[0].x, stemPts[0].y)
                for (i in 1 until stemPts.size) {
                    lineTo(stemPts[i].x, stemPts[i].y)
                }
                lineTo(exitEndPt.x, exitEndPt.y)
            }

            val measure = PathMeasure().apply { setPath(fullPath, false) }
            val startDist = slide * slideDist
            val endDist = startDist + stemLen
            val visibleSegment = Path()
            measure.getSegment(startDist, endDist, visibleSegment, true)

            if (arrow.id == hintedArrowId || arrow.id == bumpedArrowId) {
                drawPath(
                    path = visibleSegment,
                    color = color.copy(alpha = 0.22f * alpha),
                    style = Stroke(width = strokeWidth * 2.5f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                )
            }

            drawPath(
                path = visibleSegment,
                color = color,
                style = Stroke(width = strokeWidth, cap = StrokeCap.Round, join = StrokeJoin.Round)
            )

            val shiftedTip = Offset(
                headPt.x + arrow.dir.dx * (slide * slideDist),
                headPt.y + arrow.dir.dy * (slide * slideDist)
            )
            val px = -arrow.dir.dy.toFloat()
            val py = arrow.dir.dx.toFloat()
            val front = Offset(
                shiftedTip.x + arrow.dir.dx * (headTipLen * 0.48f),
                shiftedTip.y + arrow.dir.dy * (headTipLen * 0.48f)
            )
            val base = Offset(
                shiftedTip.x - arrow.dir.dx * (headTipLen * 0.52f),
                shiftedTip.y - arrow.dir.dy * (headTipLen * 0.52f)
            )
            val headTriangle = Path().apply {
                moveTo(front.x, front.y)
                lineTo(base.x + px * headHalfW, base.y + py * headHalfW)
                lineTo(base.x - px * headHalfW, base.y - py * headHalfW)
                close()
            }
            drawPath(path = headTriangle, color = color)
        }
    }
}

private fun distPointToSegment(p: Offset, a: Offset, b: Offset): Float {
    val dx = b.x - a.x
    val dy = b.y - a.y
    val lenSq = dx * dx + dy * dy
    if (lenSq == 0f) return hypot(p.x - a.x, p.y - a.y)
    val t = (((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq).coerceIn(0f, 1f)
    val projX = a.x + t * dx
    val projY = a.y + t * dy
    return hypot(p.x - projX, p.y - projY)
}
