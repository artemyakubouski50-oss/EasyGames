import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { HistoryEntry, LeaderboardEntry, OwnedGift, PlayerState } from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    console.warn('Google Sign-In cancelled or failed:', err);
    return null;
  }
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'id';
}

export async function loadCloudPlayer(uid: string): Promise<Partial<PlayerState> | null> {
  const playerPath = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data();

    const invPath = `players/${uid}/inventory`;
    const invQ = query(
      collection(db, 'players', uid, 'inventory'),
      where('ownerId', '==', uid),
      orderBy('obtainedAt', 'desc'),
      limit(60)
    );
    const invSnap = await getDocs(invQ).catch((err) => {
      handleFirestoreError(err, OperationType.LIST, invPath);
    });
    const inventory: OwnedGift[] = invSnap.docs.map((d) => {
      const g = d.data();
      return {
        uid: String(g.uid),
        prizeId: String(g.prizeId),
        name: String(g.name),
        rarity: g.rarity as OwnedGift['rarity'],
        starsValue: Number(g.starsValue) || 0,
        icon: g.icon as OwnedGift['icon'],
        emoji: String(g.emoji || '🎁'),
        isNft: Boolean(g.isNft),
        obtainedAt: Number(g.obtainedAt) || Date.now(),
      };
    });

    const histPath = `players/${uid}/history`;
    const histQ = query(
      collection(db, 'players', uid, 'history'),
      where('ownerId', '==', uid),
      orderBy('timestamp', 'desc'),
      limit(25)
    );
    const histSnap = await getDocs(histQ).catch((err) => {
      handleFirestoreError(err, OperationType.LIST, histPath);
    });
    const history: HistoryEntry[] = histSnap.docs.map((d) => {
      const h = d.data();
      return {
        id: String(h.id),
        gameTitle: String(h.gameTitle),
        delta: Number(h.delta) || 0,
        detail: String(h.detail || ''),
        timestamp: Number(h.timestamp) || Date.now(),
      };
    });

    return {
      stars: Math.max(0, Math.round(Number(data.stars) || 0)),
      totalWon: Math.max(0, Math.round(Number(data.totalWon) || 0)),
      gamesPlayed: Math.max(0, Math.round(Number(data.gamesPlayed) || 0)),
      casesOpened: Math.max(0, Math.round(Number(data.casesOpened) || 0)),
      channelSubscribed: Boolean(data.channelSubscribed),
      channelRewardClaimed: Boolean(data.channelRewardClaimed),
      lastDailyCaseAt: typeof data.lastDailyCaseAt === 'number' ? data.lastDailyCaseAt : null,
      soundEnabled: typeof data.soundEnabled === 'boolean' ? data.soundEnabled : true,
      inventory,
      history,
      user: {
        id: typeof data.telegramId === 'number' ? data.telegramId : undefined,
        firstName: String(data.displayName || 'Игрок'),
        username: data.username ? String(data.username) : undefined,
        walletLabel: String(data.walletLabel || `EG...${uid.slice(-4)}`),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, playerPath);
  }
}

export async function syncCloudPlayer(uid: string, state: PlayerState): Promise<void> {
  const playerPath = `players/${uid}`;
  const displayName = (state.user.firstName || 'Игрок').slice(0, 80);
  const walletLabel = (state.user.walletLabel || `EG...${uid.slice(-4)}`).slice(0, 40);
  try {
    const ref = doc(db, 'players', uid);
    const existingSnap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      uid,
      stars: Math.max(0, Math.round(state.stars)),
      totalWon: Math.max(0, Math.round(state.totalWon)),
      gamesPlayed: Math.max(0, Math.round(state.gamesPlayed)),
      casesOpened: Math.max(0, Math.round(state.casesOpened)),
      channelSubscribed: Boolean(state.channelSubscribed),
      channelRewardClaimed: Boolean(state.channelRewardClaimed),
      soundEnabled: Boolean(state.soundEnabled),
      displayName,
      walletLabel,
      updatedAt: serverTimestamp(),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
    };
    if (typeof state.lastDailyCaseAt === 'number') {
      payload.lastDailyCaseAt = state.lastDailyCaseAt;
    }
    if (state.user.username) {
      payload.username = state.user.username.slice(0, 64);
    }
    if (typeof state.user.id === 'number') {
      payload.telegramId = state.user.id;
    }
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }

  // Sync public leaderboard row (zero PII)
  const lbPath = `leaderboard/${uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', uid), {
      uid,
      displayName,
      handle: (state.user.username || walletLabel).slice(0, 64),
      avatarInitial: displayName.slice(0, 1).toUpperCase() || 'E',
      stars: Math.max(0, Math.round(state.stars)),
      totalWon: Math.max(0, Math.round(state.totalWon)),
      gamesPlayed: Math.max(0, Math.round(state.gamesPlayed)),
      updatedAt: Date.now(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function addCloudGift(uid: string, gift: OwnedGift): Promise<void> {
  const giftId = safeId(gift.uid);
  const path = `players/${uid}/inventory/${giftId}`;
  try {
    await setDoc(doc(db, 'players', uid, 'inventory', giftId), {
      uid: giftId,
      ownerId: uid,
      prizeId: gift.prizeId.slice(0, 80),
      name: gift.name.slice(0, 80),
      rarity: gift.rarity,
      starsValue: Math.max(0, Math.round(gift.starsValue)),
      icon: gift.icon.slice(0, 32),
      emoji: gift.emoji.slice(0, 16),
      isNft: Boolean(gift.isNft),
      obtainedAt: gift.obtainedAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeCloudGift(uid: string, giftUid: string): Promise<void> {
  const giftId = safeId(giftUid);
  const path = `players/${uid}/inventory/${giftId}`;
  try {
    await deleteDoc(doc(db, 'players', uid, 'inventory', giftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addCloudHistory(uid: string, entry: HistoryEntry): Promise<void> {
  const entryId = safeId(entry.id);
  const path = `players/${uid}/history/${entryId}`;
  try {
    await setDoc(doc(db, 'players', uid, 'history', entryId), {
      id: entryId,
      ownerId: uid,
      gameTitle: entry.gameTitle.slice(0, 80),
      delta: Math.round(entry.delta),
      detail: entry.detail.slice(0, 160),
      timestamp: entry.timestamp,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeLeaderboard(
  currentUid: string | null,
  onData: (rows: LeaderboardEntry[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('totalWon', '>=', 0),
    orderBy('totalWon', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: LeaderboardEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid),
          displayName: String(data.displayName || 'Игрок'),
          handle: String(data.handle || ''),
          avatarInitial: String(data.avatarInitial || 'E'),
          stars: Number(data.stars) || 0,
          totalWon: Number(data.totalWon) || 0,
          gamesPlayed: Number(data.gamesPlayed) || 0,
          updatedAt: Number(data.updatedAt) || Date.now(),
          isCurrentUser: Boolean(currentUid && data.uid === currentUid),
        };
      });
      onData(rows);
    },
    (error) => {
      if (onError) onError(error);
      else console.error('Leaderboard listener error:', error);
    }
  );
}
