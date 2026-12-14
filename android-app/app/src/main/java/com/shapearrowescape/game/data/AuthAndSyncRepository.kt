package com.shapearrowescape.game.data

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.EmailAuthProvider
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.PersistentCacheSettings
import com.google.firebase.firestore.SetOptions
import com.shapearrowescape.game.engine.DifficultyTier
import kotlinx.coroutines.tasks.await
import java.util.Calendar
import kotlin.math.abs
import kotlin.math.max

data class PlayerProgress(
    val userId: String = "",
    val nickname: String = "SwiftArrow101",
    val authProvider: String = "anonymous",
    val highestLevel: Int = 1,
    val unlockedTier: DifficultyTier = DifficultyTier.EASY,
    val totalScore: Int = 0,
    val weeklyScore: Int = 0,
    val weekKey: String = currentWeekKey(),
    val flawlessCount: Int = 0,
    val totalMoves: Int = 0,
    val correctMoves: Int = 0,
    val ascensionRank: Int = 0,
    val adFree: Boolean = false,
    val hintCredits: Int = 5,
    val interstitialCounter: Int = 0
)

data class LeaderboardEntry(
    val userId: String,
    val nickname: String,
    val score: Int,
    val weeklyScore: Int,
    val highestLevel: Int,
    val flawlessCount: Int,
    val accuracyAvg: Double,
    val ascensionRank: Int,
    val tier: String
)

fun currentWeekKey(): String {
    val cal = Calendar.getInstance()
    val year = cal.get(Calendar.YEAR)
    val week = cal.get(Calendar.WEEK_OF_YEAR)
    return "%04d-W%02d".format(year, week)
}

class AuthAndSyncRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance(),
    private val firestore: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    init {
        // Enable offline-first Cloud Firestore persistent disk cache
        val settings = FirebaseFirestoreSettings.Builder()
            .setLocalCacheSettings(PersistentCacheSettings.newBuilder().build())
            .build()
        firestore.firestoreSettings = settings
    }

    private val adjectives = listOf("Swift", "Crisp", "Prism", "Vector", "Apex", "Cobalt", "Bright", "Kinetic")
    private val nouns = listOf("Arrow", "Vertex", "Hex", "Facet", "Compass", "Spark", "Beacon", "Glyph")

    fun generateGuestNickname(uid: String): String {
        val hash = abs(uid.hashCode())
        val adj = adjectives[hash % adjectives.size]
        val noun = nouns[(hash / 8) % nouns.size]
        val num = (hash % 900) + 100
        return "$adj$noun$num"
    }

    suspend fun ensureGuestSession(): FirebaseUser {
        auth.currentUser?.let { return it }
        val result = auth.signInAnonymously().await()
        return requireNotNull(result.user)
    }

    suspend fun signInWithGoogleOneTap(context: Context, webClientId: String): FirebaseUser {
        val credentialManager = CredentialManager.create(context)
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(webClientId)
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        val result = credentialManager.getCredential(context, request)
        val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(result.credential.data)
        val firebaseCred = GoogleAuthProvider.getCredential(googleIdTokenCredential.idToken, null)

        val current = auth.currentUser
        return if (current != null && current.isAnonymous) {
            try {
                current.linkWithCredential(firebaseCred).await().user!!
            } catch (_: Exception) {
                auth.signInWithCredential(firebaseCred).await().user!!
            }
        } else {
            auth.signInWithCredential(firebaseCred).await().user!!
        }
    }

    suspend fun authenticateWithEmailPassword(
        email: String,
        password: String,
        isSignUp: Boolean
    ): FirebaseUser {
        val current = auth.currentUser
        return if (isSignUp) {
            if (current != null && current.isAnonymous) {
                val cred = EmailAuthProvider.getCredential(email.trim(), password)
                current.linkWithCredential(cred).await().user!!
            } else {
                auth.createUserWithEmailAndPassword(email.trim(), password).await().user!!
            }
        } else {
            auth.signInWithEmailAndPassword(email.trim(), password).await().user!!
        }
    }

    suspend fun syncProgressOfflineFirst(
        progress: PlayerProgress,
        completedLevel: Int? = null,
        flawless: Boolean = false,
        accuracyPct: Int = 100,
        movesTaken: Int = 1
    ) {
        val user = ensureGuestSession()
        val uid = user.uid
        val weekKey = currentWeekKey()
        val tier = DifficultyTier.forLevel(progress.highestLevel)
        val ascension = DifficultyTier.ascensionRank(progress.highestLevel)
        val accuracyAvg = if (progress.totalMoves > 0) {
            ((progress.correctMoves.toDouble() / progress.totalMoves.toDouble()) * 1000.0).toInt() / 10.0
        } else 100.0

        val userRef = firestore.collection("users").document(uid)
        val lbRef = firestore.collection("leaderboards").document(uid)

        val userPayload = hashMapOf(
            "userId" to uid,
            "nickname" to progress.nickname.take(32),
            "authProvider" to progress.authProvider,
            "highestLevel" to progress.highestLevel.coerceIn(1, 5000),
            "unlockedTier" to tier.id,
            "totalScore" to max(0, progress.totalScore),
            "weeklyScore" to max(0, progress.weeklyScore),
            "weekKey" to weekKey,
            "flawlessCount" to max(0, progress.flawlessCount),
            "totalMoves" to max(0, progress.totalMoves),
            "correctMoves" to progress.correctMoves.coerceIn(0, progress.totalMoves),
            "ascensionRank" to ascension,
            "adFree" to progress.adFree,
            "hintCredits" to progress.hintCredits.coerceIn(0, 9999),
            "interstitialCounter" to progress.interstitialCounter.coerceIn(0, 100),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        userRef.set(userPayload, SetOptions.merge())

        if (completedLevel != null) {
            userRef.collection("levelRecords").document("level_$completedLevel").set(
                hashMapOf(
                    "userId" to uid,
                    "levelNumber" to completedLevel,
                    "tier" to DifficultyTier.forLevel(completedLevel).id,
                    "flawless" to flawless,
                    "bestAccuracy" to accuracyPct.coerceIn(0, 100),
                    "bestMoves" to movesTaken.coerceAtLeast(1),
                    "completedAt" to FieldValue.serverTimestamp()
                ),
                SetOptions.merge()
            )
        }

        val lbPayload = hashMapOf(
            "userId" to uid,
            "nickname" to progress.nickname.take(32),
            "isPublic" to true,
            "score" to max(0, progress.totalScore),
            "weeklyScore" to max(0, progress.weeklyScore),
            "weekKey" to weekKey,
            "highestLevel" to progress.highestLevel.coerceIn(1, 5000),
            "flawlessCount" to max(0, progress.flawlessCount),
            "accuracyAvg" to accuracyAvg,
            "ascensionRank" to ascension,
            "tier" to tier.id,
            "updatedAt" to FieldValue.serverTimestamp()
        )
        lbRef.set(lbPayload, SetOptions.merge())
    }

    suspend fun fetchLeaderboard(weeklyOnly: Boolean): List<LeaderboardEntry> {
        val snap = firestore.collection("leaderboards")
            .whereEqualTo("isPublic", true)
            .limit(100)
            .get()
            .await()

        val entries = snap.documents.map { doc ->
            LeaderboardEntry(
                userId = doc.getString("userId") ?: doc.id,
                nickname = doc.getString("nickname") ?: "Player",
                score = (doc.getLong("score") ?: 0L).toInt(),
                weeklyScore = (doc.getLong("weeklyScore") ?: 0L).toInt(),
                highestLevel = (doc.getLong("highestLevel") ?: 1L).toInt(),
                flawlessCount = (doc.getLong("flawlessCount") ?: 0L).toInt(),
                accuracyAvg = doc.getDouble("accuracyAvg") ?: 100.0,
                ascensionRank = (doc.getLong("ascensionRank") ?: 0L).toInt(),
                tier = doc.getString("tier") ?: "easy"
            )
        }

        return if (weeklyOnly) {
            entries.sortedByDescending { it.weeklyScore }
        } else {
            entries.sortedByDescending { it.score }
        }
    }

    fun findNextRival(entries: List<LeaderboardEntry>, myUid: String, weeklyOnly: Boolean): LeaderboardEntry? {
        val myIndex = entries.indexOfFirst { it.userId == myUid }
        if (myIndex <= 0) return null
        return entries[myIndex - 1]
    }
}
