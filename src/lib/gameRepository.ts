import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  linkWithPopup,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { getAscensionRank, getTierForLevel, type DifficultyTier } from '../engine/levelGenerator';

export interface LocalLevelRecord {
  levelNumber: number;
  tier: DifficultyTier;
  flawless: boolean;
  bestAccuracy: number;
  bestMoves: number;
  updatedAtMs: number;
}

export interface PlayerProgressState {
  userId: string;
  nickname: string;
  authProvider: 'anonymous' | 'google' | 'password';
  highestLevel: number;
  unlockedTier: DifficultyTier;
  totalScore: number;
  weeklyScore: number;
  weekKey: string;
  flawlessCount: number;
  totalMoves: number;
  correctMoves: number;
  ascensionRank: number;
  adFree: boolean;
  hintCredits: number;
  interstitialCounter: number;
  levelRecords: Record<number, LocalLevelRecord>;
  pendingSync: boolean;
}

export interface LeaderboardRow {
  userId: string;
  nickname: string;
  score: number;
  weeklyScore: number;
  weekKey: string;
  highestLevel: number;
  flawlessCount: number;
  accuracyAvg: number;
  ascensionRank: number;
  tier: DifficultyTier;
}

const LOCAL_STORAGE_KEY = 'shape_arrow_escape_state_v1';

const ADJECTIVES = [
  'Swift',
  'Crisp',
  'Prism',
  'Vector',
  'Apex',
  'Cobalt',
  'Bright',
  'Kinetic',
  'Nimble',
  'Prime',
];
const NOUNS = [
  'Arrow',
  'Vertex',
  'Hex',
  'Facet',
  'Compass',
  'Spark',
  'Beacon',
  'Orbit',
  'Crest',
  'Glyph',
];

export function generateGuestNickname(seedText?: string): string {
  let hash = 2166136261;
  const src = seedText || `${Date.now()}-${Math.random()}`;
  for (let i = 0; i < src.length; i++) {
    hash ^= src.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const adj = ADJECTIVES[Math.abs(hash) % ADJECTIVES.length];
  const noun = NOUNS[Math.abs(hash >> 4) % NOUNS.length];
  const num = (Math.abs(hash >> 8) % 900) + 100;
  return `${adj}${noun}${num}`.slice(0, 32);
}

export function getCurrentWeekKey(): string {
  const now = new Date();
  const oneJan = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - oneJan.getTime()) / 86400000);
  const week = Math.ceil((days + oneJan.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function createDefaultProgress(uid = 'local-guest', nickname?: string): PlayerProgressState {
  return {
    userId: uid,
    nickname: nickname || generateGuestNickname(uid),
    authProvider: 'anonymous',
    highestLevel: 1,
    unlockedTier: 'easy',
    totalScore: 0,
    weeklyScore: 0,
    weekKey: getCurrentWeekKey(),
    flawlessCount: 0,
    totalMoves: 0,
    correctMoves: 0,
    ascensionRank: 0,
    adFree: false,
    hintCredits: 5,
    interstitialCounter: 0,
    levelRecords: {},
    pendingSync: false,
  };
}

export function loadLocalProgress(): PlayerProgressState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgressState>;
    const base = createDefaultProgress(parsed.userId || 'local-guest', parsed.nickname);
    const merged: PlayerProgressState = {
      ...base,
      ...parsed,
      levelRecords: parsed.levelRecords || {},
    };
    const currentWeek = getCurrentWeekKey();
    if (merged.weekKey !== currentWeek) {
      merged.weekKey = currentWeek;
      merged.weeklyScore = 0;
    }
    return merged;
  } catch {
    return createDefaultProgress();
  }
}

export function saveLocalProgress(state: PlayerProgressState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

function clampNickname(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length < 2) return 'GuestArrow';
  return clean.slice(0, 32);
}

function detectAuthProvider(user: User): 'anonymous' | 'google' | 'password' {
  if (user.isAnonymous) return 'anonymous';
  const hasGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return hasGoogle ? 'google' : 'password';
}

export async function ensureGuestAuth(): Promise<{
  user: User | null;
  anonymousDisabled: boolean;
}> {
  if (auth.currentUser) {
    return { user: auth.currentUser, anonymousDisabled: false };
  }
  try {
    const cred = await signInAnonymously(auth);
    return { user: cred.user, anonymousDisabled: false };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      return { user: null, anonymousDisabled: true };
    }
    return { user: null, anonymousDisabled: false };
  }
}

export async function linkOrSignInGoogle(): Promise<{
  user: User;
  note?: string;
}> {
  const current = auth.currentUser;
  if (current && current.isAnonymous) {
    try {
      const res = await linkWithPopup(current, googleProvider);
      return { user: res.user };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        const res = await signInWithPopup(auth, googleProvider);
        return { user: res.user, note: 'Signed into existing Google account and merged local progress.' };
      }
      throw err;
    }
  }
  const res = await signInWithPopup(auth, googleProvider);
  return { user: res.user };
}

export async function linkOrAuthEmailPassword(
  email: string,
  password: string,
  mode: 'signup' | 'signin'
): Promise<{ user: User; note?: string }> {
  const current = auth.currentUser;
  if (mode === 'signup') {
    if (current && current.isAnonymous) {
      try {
        const cred = EmailAuthProvider.credential(email, password);
        const res = await linkWithCredential(current, cred);
        return { user: res.user };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
          throw new Error('This email already has an account. Switch to Sign In to access it.');
        }
        throw err;
      }
    }
    const res = await createUserWithEmailAndPassword(auth, email, password);
    return { user: res.user };
  } else {
    const res = await signInWithEmailAndPassword(auth, email, password);
    return { user: res.user };
  }
}

export async function signOutToGuest(): Promise<void> {
  await signOut(auth);
}

/**
 * Syncs local PlayerProgressState with Firestore /users/{uid} and /leaderboards/{uid}.
 * Works offline via Firestore's persistentLocalCache.
 */
export async function syncProgressToCloud(
  state: PlayerProgressState,
  user: User | null,
  latestRecord?: LocalLevelRecord
): Promise<PlayerProgressState> {
  if (!user) {
    const next = { ...state, pendingSync: true };
    saveLocalProgress(next);
    return next;
  }

  const uid = user.uid;
  const currentWeek = getCurrentWeekKey();
  const weeklyScore = state.weekKey === currentWeek ? state.weeklyScore : 0;
  const highestLevel = Math.max(1, Math.min(5000, Math.floor(state.highestLevel)));
  const unlockedTier = getTierForLevel(highestLevel);
  const ascensionRank = getAscensionRank(highestLevel);
  const nickname = clampNickname(
    user.displayName && !user.isAnonymous && state.nickname.startsWith('Guest')
      ? user.displayName
      : state.nickname
  );
  const provider = detectAuthProvider(user);
  const accuracyAvg =
    state.totalMoves > 0
      ? Math.round((state.correctMoves / state.totalMoves) * 1000) / 10
      : 100;

  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboards', uid);

  try {
    const existingUserSnap = await getDoc(userRef);
    const existingLbSnap = await getDoc(lbRef);

    // Merge higher cloud values if user logged in on another device
    let mergedHighest = highestLevel;
    let mergedTotalScore = Math.max(0, Math.floor(state.totalScore));
    let mergedWeeklyScore = Math.max(0, Math.floor(weeklyScore));
    let mergedFlawless = Math.max(0, Math.floor(state.flawlessCount));
    let mergedTotalMoves = Math.max(0, Math.floor(state.totalMoves));
    let mergedCorrectMoves = Math.max(0, Math.floor(state.correctMoves));
    let mergedAdFree = state.adFree;
    let mergedHints = Math.max(0, Math.min(9999, Math.floor(state.hintCredits)));

    if (existingUserSnap.exists()) {
      const cloud = existingUserSnap.data();
      mergedHighest = Math.max(mergedHighest, Number(cloud.highestLevel || 1));
      mergedTotalScore = Math.max(mergedTotalScore, Number(cloud.totalScore || 0));
      if (cloud.weekKey === currentWeek) {
        mergedWeeklyScore = Math.max(mergedWeeklyScore, Number(cloud.weeklyScore || 0));
      }
      mergedFlawless = Math.max(mergedFlawless, Number(cloud.flawlessCount || 0));
      mergedTotalMoves = Math.max(mergedTotalMoves, Number(cloud.totalMoves || 0));
      mergedCorrectMoves = Math.max(mergedCorrectMoves, Number(cloud.correctMoves || 0));
      mergedAdFree = Boolean(mergedAdFree || cloud.adFree);
      mergedHints = Math.max(mergedHints, Number(cloud.hintCredits ?? 5));
    }

    const finalTier = getTierForLevel(mergedHighest);
    const finalAscension = getAscensionRank(mergedHighest);
    const clampedCorrect = Math.min(mergedCorrectMoves, mergedTotalMoves);
    const finalAccuracyAvg =
      mergedTotalMoves > 0
        ? Math.round((clampedCorrect / mergedTotalMoves) * 1000) / 10
        : accuracyAvg;

    const userPayload: Record<string, unknown> = {
      userId: uid,
      nickname,
      authProvider: provider,
      highestLevel: mergedHighest,
      unlockedTier: finalTier,
      totalScore: mergedTotalScore,
      weeklyScore: mergedWeeklyScore,
      weekKey: currentWeek,
      flawlessCount: mergedFlawless,
      totalMoves: mergedTotalMoves,
      correctMoves: clampedCorrect,
      ascensionRank: finalAscension,
      adFree: mergedAdFree,
      hintCredits: mergedHints,
      interstitialCounter: Math.max(0, Math.min(100, Math.floor(state.interstitialCounter))),
      updatedAt: serverTimestamp(),
    };
    if (!existingUserSnap.exists()) {
      userPayload.createdAt = serverTimestamp();
    }

    await setDoc(userRef, userPayload, { merge: true });

    if (latestRecord) {
      const recRef = doc(db, 'users', uid, 'levelRecords', `level_${latestRecord.levelNumber}`);
      await setDoc(
        recRef,
        {
          userId: uid,
          levelNumber: Math.max(1, Math.min(5000, latestRecord.levelNumber)),
          tier: latestRecord.tier,
          flawless: Boolean(latestRecord.flawless),
          bestAccuracy: Math.max(0, Math.min(100, Math.round(latestRecord.bestAccuracy))),
          bestMoves: Math.max(1, Math.min(1000, Math.round(latestRecord.bestMoves))),
          completedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    const lbPayload: Record<string, unknown> = {
      userId: uid,
      nickname,
      isPublic: true,
      score: mergedTotalScore,
      weeklyScore: mergedWeeklyScore,
      weekKey: currentWeek,
      highestLevel: mergedHighest,
      flawlessCount: mergedFlawless,
      accuracyAvg: finalAccuracyAvg,
      ascensionRank: finalAscension,
      tier: finalTier,
      updatedAt: serverTimestamp(),
    };
    if (!existingLbSnap.exists()) {
      lbPayload.createdAt = serverTimestamp();
    }

    await setDoc(lbRef, lbPayload, { merge: true });

    const updatedState: PlayerProgressState = {
      ...state,
      userId: uid,
      nickname,
      authProvider: provider,
      highestLevel: mergedHighest,
      unlockedTier: finalTier,
      totalScore: mergedTotalScore,
      weeklyScore: mergedWeeklyScore,
      weekKey: currentWeek,
      flawlessCount: mergedFlawless,
      totalMoves: mergedTotalMoves,
      correctMoves: clampedCorrect,
      ascensionRank: finalAscension,
      adFree: mergedAdFree,
      hintCredits: mergedHints,
      pendingSync: false,
    };
    saveLocalProgress(updatedState);
    return updatedState;
  } catch (err) {
    // If offline or permission error, inspect and report permission issues cleanly
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
    const offlineState = { ...state, userId: uid, pendingSync: true };
    saveLocalProgress(offlineState);
    return offlineState;
  }
}

export async function fetchLeaderboardRows(): Promise<LeaderboardRow[]> {
  if (!auth.currentUser) return [];
  const path = 'leaderboards';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: String(data.userId || d.id),
        nickname: String(data.nickname || 'Player'),
        score: Number(data.score || 0),
        weeklyScore: Number(data.weeklyScore || 0),
        weekKey: String(data.weekKey || getCurrentWeekKey()),
        highestLevel: Number(data.highestLevel || 1),
        flawlessCount: Number(data.flawlessCount || 0),
        accuracyAvg: Number(data.accuracyAvg || 100),
        ascensionRank: Number(data.ascensionRank || 0),
        tier: (data.tier as DifficultyTier) || 'easy',
      };
    });
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    return [];
  }
}
