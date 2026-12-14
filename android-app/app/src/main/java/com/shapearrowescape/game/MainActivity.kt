package com.shapearrowescape.game

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.material3.MaterialTheme
import androidx.lifecycle.lifecycleScope
import com.shapearrowescape.game.data.AuthAndSyncRepository
import com.shapearrowescape.game.monetization.AdMobAndBillingManager
import com.shapearrowescape.game.monetization.RewardType
import com.shapearrowescape.game.ui.GameViewModel
import com.shapearrowescape.game.ui.ShapeArrowEscapeRoot
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private val viewModel: GameViewModel by viewModels()
    private lateinit var adManager: AdMobAndBillingManager
    private val authRepo = AuthAndSyncRepository()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        adManager = AdMobAndBillingManager(this).apply { initialize() }

        setContent {
            MaterialTheme {
                ShapeArrowEscapeRoot(
                    viewModel = viewModel,
                    onShowRewardHint = {
                        adManager.showRewardedAd(
                            activity = this,
                            rewardType = RewardType.HINT_BUNDLE,
                            onRewardEarned = { viewModel.grantRewardHints(3) },
                            onUnavailable = { adManager.preloadRewarded() }
                        )
                    },
                    onShowGoogleSignIn = {
                        lifecycleScope.launch {
                            runCatching {
                                authRepo.signInWithGoogleOneTap(
                                    context = this@MainActivity,
                                    webClientId = "973018672905-4l65hc8mn78n1thbtfgliv8iad4j2spa.apps.googleusercontent.com"
                                )
                            }
                        }
                    },
                    onEmailAuth = { email, password, isSignUp ->
                        lifecycleScope.launch {
                            runCatching {
                                authRepo.authenticateWithEmailPassword(email, password, isSignUp)
                            }
                        }
                    }
                )
            }
        }
    }
}
