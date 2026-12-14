package com.shapearrowescape.game.monetization

import android.app.Activity
import android.content.Context
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback

enum class RewardType {
    HINT_BUNDLE,
    ACCURACY_REVIVE,
    EXTRA_MOVES
}

/**
 * Clean Google AdMob integration hooks + Play Billing entitlement wrapper.
 * Uses official Google test Ad Unit IDs until production units are supplied.
 */
class AdMobAndBillingManager(private val context: Context) {
    companion object {
        const val TEST_REWARDED_AD_UNIT = "ca-app-pub-3940256099942544/5224354917"
        const val TEST_INTERSTITIAL_AD_UNIT = "ca-app-pub-3940256099942544/1033173712"
        const val LEVELS_BETWEEN_INTERSTITIALS = 5
    }

    private var rewardedAd: RewardedAd? = null
    private var interstitialAd: InterstitialAd? = null

    fun initialize() {
        MobileAds.initialize(context)
        preloadRewarded()
        preloadInterstitial()
    }

    fun preloadRewarded() {
        val request = AdRequest.Builder().build()
        RewardedAd.load(
            context,
            TEST_REWARDED_AD_UNIT,
            request,
            object : RewardedAdLoadCallback() {
                override fun onAdLoaded(ad: RewardedAd) {
                    rewardedAd = ad
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    rewardedAd = null
                }
            }
        )
    }

    fun preloadInterstitial() {
        val request = AdRequest.Builder().build()
        InterstitialAd.load(
            context,
            TEST_INTERSTITIAL_AD_UNIT,
            request,
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    interstitialAd = ad
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    interstitialAd = null
                }
            }
        )
    }

    fun showRewardedAd(
        activity: Activity,
        rewardType: RewardType,
        onRewardEarned: (RewardType) -> Unit,
        onUnavailable: () -> Unit
    ) {
        val ad = rewardedAd
        if (ad == null) {
            preloadRewarded()
            onUnavailable()
            return
        }
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                rewardedAd = null
                preloadRewarded()
            }
        }
        ad.show(activity) {
            onRewardEarned(rewardType)
        }
    }

    fun maybeShowInterstitialAfterSet(
        activity: Activity,
        levelsClearedSinceLastAd: Int,
        isAdFree: Boolean,
        onCompleted: () -> Unit
    ) {
        if (isAdFree || levelsClearedSinceLastAd < LEVELS_BETWEEN_INTERSTITIALS) {
            onCompleted()
            return
        }
        val ad = interstitialAd
        if (ad == null) {
            preloadInterstitial()
            onCompleted()
            return
        }
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                interstitialAd = null
                preloadInterstitial()
                onCompleted()
            }
        }
        ad.show(activity)
    }
}
