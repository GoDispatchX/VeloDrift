import settingsGradle from '../../android-app/settings.gradle.kts?raw';
import rootBuildGradle from '../../android-app/build.gradle.kts?raw';
import appBuildGradle from '../../android-app/app/build.gradle.kts?raw';
import androidManifest from '../../android-app/app/src/main/AndroidManifest.xml?raw';
import boardShapesKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/model/BoardShapes.kt?raw';
import levelGeneratorKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/engine/LevelGenerator.kt?raw';
import authSyncRepoKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/data/AuthAndSyncRepository.kt?raw';
import adMobBillingKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/monetization/AdMobAndBillingManager.kt?raw';
import gameViewModelKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/ui/GameViewModel.kt?raw';
import arrowEscapeBoardKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/ui/ArrowEscapeBoard.kt?raw';
import screensKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/ui/Screens.kt?raw';
import mainActivityKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/MainActivity.kt?raw';

export interface AndroidSourceFile {
  path: string;
  title: string;
  summary: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/com/shapearrowescape/game/engine/LevelGenerator.kt',
    title: 'LevelGenerator.kt',
    summary: 'Deterministic 1,000+ level PRNG seeded by level number with reverse-extraction solvability guarantee & hint solver.',
    content: levelGeneratorKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/model/BoardShapes.kt',
    title: 'BoardShapes.kt',
    summary: 'Custom non-square geometric silhouettes: Diamond, Hexagon, Cross, Heart, Starburst, Ring Frame, and Crest Shield.',
    content: boardShapesKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/ui/ArrowEscapeBoard.kt',
    title: 'ArrowEscapeBoard.kt',
    summary: 'Jetpack Compose Canvas + pointerInput board rendering full directional arrows with slide-out and bump animations.',
    content: arrowEscapeBoardKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/ui/GameViewModel.kt',
    title: 'GameViewModel.kt',
    summary: 'StateFlow gameplay controller tracking 100% accuracy, Flawless fast-track (+2), hints, and Ascension rank.',
    content: gameViewModelKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/data/AuthAndSyncRepository.kt',
    title: 'AuthAndSyncRepository.kt',
    summary: 'Guest-first Firebase Anonymous Auth, Credential Manager Google 1-Tap, Email+Password linking, and offline-first Firestore sync.',
    content: authSyncRepoKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/monetization/AdMobAndBillingManager.kt',
    title: 'AdMobAndBillingManager.kt',
    summary: 'Google AdMob Rewarded & Interstitial hooks plus Play Billing Ad-Free entitlement integration.',
    content: adMobBillingKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/ui/Screens.kt',
    title: 'Screens.kt',
    summary: 'Material 3 Jetpack Compose screens for gameplay, leaderboard with Beat Next Rival, and optional auth sheet.',
    content: screensKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/MainActivity.kt',
    title: 'MainActivity.kt',
    summary: 'Android Activity entry point wiring Compose UI, AdMob manager, and Firebase Auth.',
    content: mainActivityKt,
  },
  {
    path: 'app/build.gradle.kts',
    title: 'app/build.gradle.kts',
    summary: 'Module Gradle dependencies: Compose BOM, Firebase Auth & Firestore, Credential Manager, Play Services Ads, Billing KTX.',
    content: appBuildGradle,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    title: 'AndroidManifest.xml',
    summary: 'App manifest declaring INTERNET, ACCESS_NETWORK_STATE, and Google AdMob APPLICATION_ID metadata.',
    content: androidManifest,
  },
  {
    path: 'build.gradle.kts',
    title: 'build.gradle.kts',
    summary: 'Root Gradle plugin declarations for Android, Kotlin 2.0, Compose compiler, and Google Services.',
    content: rootBuildGradle,
  },
  {
    path: 'settings.gradle.kts',
    title: 'settings.gradle.kts',
    summary: 'Gradle project settings and plugin/dependency repositories.',
    content: settingsGradle,
  },
];
