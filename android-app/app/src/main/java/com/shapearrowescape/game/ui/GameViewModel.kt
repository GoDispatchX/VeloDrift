package com.shapearrowescape.game.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.shapearrowescape.game.data.AuthAndSyncRepository
import com.shapearrowescape.game.data.LeaderboardEntry
import com.shapearrowescape.game.data.PlayerProgress
import com.shapearrowescape.game.engine.ArrowTile
import com.shapearrowescape.game.engine.DifficultyTier
import com.shapearrowescape.game.engine.GeneratedLevel
import com.shapearrowescape.game.engine.LevelGenerator
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

data class LevelPlayUiState(
    val level: GeneratedLevel = LevelGenerator.generateLevel(1),
    val remainingArrows: List<ArrowTile> = level.arrows,
    val slidingOutIds: Set<String> = emptySet(),
    val bumpedArrowId: String? = null,
    val blockerArrowId: String? = null,
    val hintedArrowId: String? = null,
    val totalTaps: Int = 0,
    val wrongTaps: Int = 0,
    val isCleared: Boolean = false,
    val earnedFlawless: Boolean = false,
    val fastTrackedNextLevel: Int = 2,
    val earnedPoints: Int = 0
) {
    val livesRemaining: Int
        get() = (3 - wrongTaps).coerceAtLeast(0)

    val accuracyPct: Int
        get() = if (totalTaps == 0) 100 else (((totalTaps - wrongTaps).toDouble() / totalTaps) * 100.0).roundToInt()
}

data class AppUiState(
    val progress: PlayerProgress = PlayerProgress(),
    val playState: LevelPlayUiState = LevelPlayUiState(),
    val leaderboard: List<LeaderboardEntry> = emptyList(),
    val weeklyMode: Boolean = false,
    val nextRival: LeaderboardEntry? = null,
    val showAuthSheet: Boolean = false,
    val authError: String? = null
)

class GameViewModel(
    private val repo: AuthAndSyncRepository = AuthAndSyncRepository()
) : ViewModel() {

    private val _uiState = MutableStateFlow(AppUiState())
    val uiState: StateFlow<AppUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            runCatching {
                val user = repo.ensureGuestSession()
                val nickname = repo.generateGuestNickname(user.uid)
                _uiState.update {
                    it.copy(
                        progress = it.progress.copy(
                            userId = user.uid,
                            nickname = nickname,
                            authProvider = if (user.isAnonymous) "anonymous" else "google"
                        )
                    )
                }
                refreshLeaderboard()
            }
        }
    }

    fun loadLevel(levelNumber: Int) {
        val level = LevelGenerator.generateLevel(levelNumber)
        _uiState.update {
            it.copy(
                playState = LevelPlayUiState(
                    level = level,
                    remainingArrows = level.arrows
                )
            )
        }
    }

    fun onTapArrow(arrow: ArrowTile) {
        val current = _uiState.value.playState
        if (current.isCleared || arrow.id in current.slidingOutIds || current.wrongTaps >= 3) return

        val occupied = LevelGenerator.buildOccupiedCellMap(current.remainingArrows)
        val blocker = LevelGenerator.findBlockingArrow(
            arrow = arrow,
            occupied = occupied,
            cols = current.level.shape.cols,
            rows = current.level.shape.rows
        )

        if (blocker == null) {
            val newTaps = current.totalTaps + 1
            _uiState.update {
                it.copy(
                    playState = current.copy(
                        slidingOutIds = current.slidingOutIds + arrow.id,
                        hintedArrowId = if (current.hintedArrowId == arrow.id) null else current.hintedArrowId,
                        totalTaps = newTaps
                    )
                )
            }
            viewModelScope.launch {
                delay(240L)
                val afterSlide = _uiState.value.playState
                val nextRemaining = afterSlide.remainingArrows.filterNot { it.id == arrow.id }
                if (nextRemaining.isEmpty()) {
                    completeLevel(afterSlide.copy(remainingArrows = emptyList()))
                } else {
                    _uiState.update {
                        it.copy(playState = afterSlide.copy(remainingArrows = nextRemaining))
                    }
                }
            }
        } else {
            _uiState.update {
                it.copy(
                    playState = current.copy(
                        totalTaps = current.totalTaps + 1,
                        wrongTaps = (current.wrongTaps + 1).coerceAtMost(3),
                        bumpedArrowId = arrow.id,
                        blockerArrowId = blocker.id
                    )
                )
            }
            viewModelScope.launch {
                delay(250L)
                _uiState.update {
                    it.copy(
                        playState = it.playState.copy(
                            bumpedArrowId = null,
                            blockerArrowId = null
                        )
                    )
                }
            }
        }
    }

    private fun completeLevel(play: LevelPlayUiState) {
        val flawless = play.wrongTaps == 0
        val bonus = if (flawless) (play.level.baseScore * 0.5).roundToInt() else 0
        val points = play.level.baseScore + bonus
        val jump = if (flawless) 2 else 1
        val nextLevel = (play.level.levelNumber + jump).coerceAtMost(5000)

        val prev = _uiState.value.progress
        val updatedHighest = maxOf(prev.highestLevel, nextLevel)
        val updatedProgress = prev.copy(
            highestLevel = updatedHighest,
            unlockedTier = DifficultyTier.forLevel(updatedHighest),
            totalScore = prev.totalScore + points,
            weeklyScore = prev.weeklyScore + points,
            flawlessCount = prev.flawlessCount + if (flawless) 1 else 0,
            totalMoves = prev.totalMoves + play.totalTaps,
            correctMoves = prev.correctMoves + (play.totalTaps - play.wrongTaps),
            ascensionRank = DifficultyTier.ascensionRank(updatedHighest),
            interstitialCounter = prev.interstitialCounter + 1
        )

        _uiState.update {
            it.copy(
                progress = updatedProgress,
                playState = play.copy(
                    isCleared = true,
                    earnedFlawless = flawless,
                    fastTrackedNextLevel = nextLevel,
                    earnedPoints = points
                )
            )
        }

        viewModelScope.launch {
            runCatching {
                repo.syncProgressOfflineFirst(
                    progress = updatedProgress,
                    completedLevel = play.level.levelNumber,
                    flawless = flawless,
                    accuracyPct = play.accuracyPct,
                    movesTaken = play.totalTaps
                )
                refreshLeaderboard()
            }
        }
    }

    fun useHint(): Boolean {
        val state = _uiState.value
        if (state.progress.hintCredits <= 0) return false
        val best = LevelGenerator.findBestHint(
            state.playState.remainingArrows,
            state.playState.level.shape.cols,
            state.playState.level.shape.rows
        ) ?: return false

        _uiState.update {
            it.copy(
                progress = it.progress.copy(hintCredits = it.progress.hintCredits - 1),
                playState = it.playState.copy(hintedArrowId = best.id)
            )
        }
        return true
    }

    fun grantRewardHints(amount: Int = 3) {
        _uiState.update {
            it.copy(progress = it.progress.copy(hintCredits = it.progress.hintCredits + amount))
        }
    }

    fun grantAccuracyRevive() {
        _uiState.update {
            it.copy(playState = it.playState.copy(wrongTaps = 0))
        }
    }

    fun reviveHeart() {
        _uiState.update {
            it.copy(playState = it.playState.copy(wrongTaps = 2))
        }
    }

    fun unlockAdFree() {
        val next = _uiState.value.progress.copy(adFree = true, hintCredits = _uiState.value.progress.hintCredits + 25)
        _uiState.update { it.copy(progress = next) }
        viewModelScope.launch { runCatching { repo.syncProgressOfflineFirst(next) } }
    }

    fun refreshLeaderboard() {
        viewModelScope.launch {
            runCatching {
                val entries = repo.fetchLeaderboard(_uiState.value.weeklyMode)
                val rival = repo.findNextRival(entries, _uiState.value.progress.userId, _uiState.value.weeklyMode)
                _uiState.update { it.copy(leaderboard = entries, nextRival = rival) }
            }
        }
    }
}
