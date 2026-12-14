package com.shapearrowescape.game.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.shapearrowescape.game.engine.DifficultyTier

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ShapeArrowEscapeRoot(
    viewModel: GameViewModel,
    onShowRewardHint: () -> Unit,
    onShowGoogleSignIn: () -> Unit,
    onEmailAuth: (email: String, password: String, isSignUp: Boolean) -> Unit
) {
    val state by viewModel.uiState.collectAsState()
    var showLeaderboard by remember { mutableStateOf(false) }
    var showAuthSheet by remember { mutableStateOf(false) }

    val isDark = isSystemInDarkTheme()
    val canvasBg = if (isDark) Color(0xFF161922) else Color(0xFFF8F7F3)
    val surfaceBg = if (isDark) Color(0xFF1D2230) else Color.White
    val textPrimary = if (isDark) Color(0xFFE4E7F0) else Color(0xFF1E2438)
    val textMuted = if (isDark) Color(0xFF939AB0) else Color(0xFF646A7D)
    val dividerColor = if (isDark) Color(0xFF2A303E) else Color(0xFFE5E2D8)
    val heartActive = Color(0xFFD1665A)
    val heartInactive = if (isDark) Color(0xFF3A4154) else Color(0xFFC8C3B4)

    Scaffold(
        containerColor = canvasBg,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = canvasBg,
                    titleContentColor = textPrimary
                ),
                title = {
                    Text(
                        text = "VeloDrift",
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 22.sp
                    )
                },
                actions = {
                    TextButton(onClick = { showLeaderboard = !showLeaderboard }) {
                        Text(if (showLeaderboard) "Play" else "Ranks", color = textPrimary)
                    }
                    TextButton(onClick = { showAuthSheet = true }) {
                        Text(state.progress.nickname, color = textPrimary)
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(canvasBg)
                .padding(padding)
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            if (!showLeaderboard) {
                val play = state.playState
                val tierBadge = DifficultyTier.formattedBadge(play.level.levelNumber)
                val outOfHearts = play.livesRemaining == 0 && !play.isCleared

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.Bottom
                ) {
                    Column {
                        Text(
                            text = "Level ${play.level.levelNumber}",
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 30.sp,
                            color = textPrimary
                        )
                        Text(
                            text = "$tierBadge · ${play.level.shape.label}",
                            fontSize = 13.sp,
                            color = textMuted
                        )
                    }
                    Text(
                        text = "${play.remainingArrows.size} arrows · ${play.accuracyPct}%",
                        fontWeight = FontWeight.Medium,
                        fontSize = 14.sp,
                        color = textMuted
                    )
                }

                // 3-Heart HUD Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    repeat(3) { idx ->
                        val active = idx < play.livesRemaining
                        Icon(
                            imageVector = if (active) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder,
                            contentDescription = null,
                            tint = if (active) heartActive else heartInactive,
                            modifier = Modifier
                                .padding(horizontal = 4.dp)
                                .size(22.dp)
                        )
                    }
                }

                HorizontalDivider(color = dividerColor)

                Box(modifier = Modifier.fillMaxWidth()) {
                    ArrowEscapeBoard(
                        shape = play.level.shape,
                        arrows = play.remainingArrows,
                        slidingOutIds = play.slidingOutIds,
                        bumpedArrowId = play.bumpedArrowId,
                        blockerArrowId = play.blockerArrowId,
                        hintedArrowId = play.hintedArrowId,
                        disabled = outOfHearts || play.isCleared,
                        onTapArrow = viewModel::onTapArrow
                    )

                    if (outOfHearts) {
                        Card(
                            colors = CardDefaults.cardColors(containerColor = surfaceBg),
                            border = BorderStroke(1.dp, dividerColor),
                            modifier = Modifier
                                .align(Alignment.Center)
                                .fillMaxWidth()
                                .padding(16.dp)
                        ) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Text(
                                    text = "Out of Hearts",
                                    fontFamily = FontFamily.Serif,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 22.sp,
                                    color = textPrimary
                                )
                                Text(
                                    text = "Three blocked taps paused this run. Restore a heart or restart cleanly.",
                                    fontSize = 12.sp,
                                    color = textMuted
                                )
                                Button(
                                    onClick = { viewModel.reviveHeart() },
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = textPrimary,
                                        contentColor = canvasBg
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("Revive +1 Heart (Ad)")
                                }
                                OutlinedButton(
                                    onClick = { viewModel.loadLevel(play.level.levelNumber) },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("Restart Level", color = textPrimary)
                                }
                            }
                        }
                    }
                }

                // Clean Circular Floating Bottom Action Buttons
                if (!play.isCleared) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(28.dp, Alignment.CenterHorizontally),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Box {
                                OutlinedButton(
                                    onClick = { if (!viewModel.useHint()) onShowRewardHint() },
                                    shape = CircleShape,
                                    border = BorderStroke(1.dp, dividerColor),
                                    colors = ButtonDefaults.outlinedButtonColors(containerColor = surfaceBg),
                                    contentPadding = PaddingValues(0.dp),
                                    modifier = Modifier.size(56.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Lightbulb,
                                        contentDescription = "Hint",
                                        tint = Color(0xFFC79A4B)
                                    )
                                }
                                Surface(
                                    shape = CircleShape,
                                    color = if (state.progress.hintCredits <= 0) Color(0xFF5E6AD2) else textPrimary,
                                    modifier = Modifier.align(Alignment.TopEnd)
                                ) {
                                    Text(
                                        text = if (state.progress.hintCredits <= 0) "Ad" else "${state.progress.hintCredits}",
                                        color = if (state.progress.hintCredits <= 0) Color.White else canvasBg,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 5.dp, vertical = 1.dp)
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text("Hint", fontSize = 12.sp, color = textMuted)
                        }

                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            OutlinedButton(
                                onClick = { viewModel.loadLevel(play.level.levelNumber) },
                                shape = CircleShape,
                                border = BorderStroke(1.dp, dividerColor),
                                colors = ButtonDefaults.outlinedButtonColors(containerColor = surfaceBg),
                                contentPadding = PaddingValues(0.dp),
                                modifier = Modifier.size(56.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = "Restart",
                                    tint = textPrimary
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text("Restart", fontSize = 12.sp, color = textMuted)
                        }
                    }
                } else {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = surfaceBg),
                        border = BorderStroke(1.dp, dividerColor),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(18.dp)) {
                            Text(
                                text = if (play.earnedFlawless) "Flawless 100% Clear · Fast-Track +2" else "Level Cleared",
                                fontFamily = FontFamily.Serif,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 20.sp,
                                color = textPrimary
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "+${play.earnedPoints} pts · Advancing to Level ${play.fastTrackedNextLevel}",
                                fontSize = 13.sp,
                                color = textMuted
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                            Button(
                                onClick = { viewModel.loadLevel(play.fastTrackedNextLevel) },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = textPrimary,
                                    contentColor = canvasBg
                                ),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Continue to Level ${play.fastTrackedNextLevel}")
                            }
                        }
                    }
                }
            } else {
                state.nextRival?.let { rival ->
                    Card(
                        colors = CardDefaults.cardColors(containerColor = surfaceBg),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text("Next Rival: ${rival.nickname}", fontWeight = FontWeight.Bold, color = textPrimary)
                            Text("${rival.score - state.progress.totalScore} pts ahead · Level ${rival.highestLevel}", color = textMuted)
                        }
                    }
                }
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    itemsIndexed(state.leaderboard) { index, item ->
                        Card(
                            colors = CardDefaults.cardColors(containerColor = surfaceBg),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("#${index + 1} ${item.nickname}", color = textPrimary)
                                Text("${item.score} pts · Lv ${item.highestLevel}", color = textMuted)
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAuthSheet) {
        var email by remember { mutableStateOf("") }
        var password by remember { mutableStateOf("") }
        var isSignUp by remember { mutableStateOf(true) }

        ModalBottomSheet(
            containerColor = surfaceBg,
            onDismissRequest = { showAuthSheet = false }
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Save VeloDrift Progress",
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 22.sp,
                    color = textPrimary
                )
                Button(
                    onClick = onShowGoogleSignIn,
                    colors = ButtonDefaults.buttonColors(containerColor = textPrimary, contentColor = canvasBg),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Continue with Google")
                }
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email") },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    label = { Text("Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { onEmailAuth(email, password, isSignUp) },
                    colors = ButtonDefaults.buttonColors(containerColor = textPrimary, contentColor = canvasBg),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(if (isSignUp) "Create Account" else "Sign In")
                }
                TextButton(onClick = { isSignUp = !isSignUp }) {
                    Text(if (isSignUp) "Already have an account? Sign In" else "Need an account? Sign Up")
                }
            }
        }
    }
}
