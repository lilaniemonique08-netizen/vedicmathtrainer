import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { saveLastPlayerName } from './storage';

export interface CloudLeaderboardEntry {
  id: string;
  uid: string;
  playerName: string;
  correct: number;
  wrong: number;
  elapsedSec: number;
  reason: 'timeout' | 'strikes';
  createdAtIso: string;
}

export function sanitizeNickname(raw: string, fallback = 'Challenger'): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 20);
  if (cleaned.length > 0) return cleaned;
  const fallbackClean = fallback.replace(/\s+/g, ' ').trim().slice(0, 20);
  return fallbackClean.length > 0 ? fallbackClean : 'Challenger';
}

export function sortCloudLeaderboard(
  entries: CloudLeaderboardEntry[]
): CloudLeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.correct !== a.correct) return b.correct - a.correct;
    if (a.wrong !== b.wrong) return a.wrong - b.wrong;
    if (a.elapsedSec !== b.elapsedSec) return a.elapsedSec - b.elapsedSec;
    return b.createdAtIso.localeCompare(a.createdAtIso);
  });
}

export async function loadPlayerProfileNickname(uid: string): Promise<string | null> {
  const path = `playerProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'playerProfiles', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return typeof data.nickname === 'string' && data.nickname.trim().length > 0
      ? sanitizeNickname(data.nickname)
      : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlayerNickname(uid: string, rawNickname: string): Promise<string> {
  const nickname = sanitizeNickname(rawNickname);
  saveLastPlayerName(nickname);

  const profilePath = `playerProfiles/${uid}`;
  try {
    await setDoc(
      doc(db, 'playerProfiles', uid),
      {
        uid,
        nickname,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  // Update player's existing cloud leaderboard entries to reflect the new nickname
  const leaderboardPath = 'mathRushLeaderboard';
  try {
    const ownQuery = query(
      collection(db, leaderboardPath),
      where('uid', '==', uid),
      limit(20)
    );
    const snap = await getDocs(ownQuery);
    if (!snap.empty) {
      const batch = writeBatch(db);
      let hasChanges = false;
      snap.docs.forEach((docSnap) => {
        if (docSnap.data().playerName !== nickname) {
          batch.update(docSnap.ref, {
            playerName: nickname,
            updatedAt: serverTimestamp(),
          });
          hasChanges = true;
        }
      });
      if (hasChanges) {
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, leaderboardPath);
  }

  return nickname;
}

export async function submitCloudMathRushScore(params: {
  uid: string;
  playerName: string;
  correct: number;
  wrong: number;
  elapsedSec: number;
  reason: 'timeout' | 'strikes';
}): Promise<string> {
  const cleanName = sanitizeNickname(params.playerName);
  const safeCorrect = Math.max(0, Math.min(500, Math.round(params.correct)));
  const safeWrong = Math.max(0, Math.min(3, Math.round(params.wrong)));
  const safeElapsed = Math.max(1, Math.min(180, Math.round(params.elapsedSec)));

  // Persist nickname & update prior leaderboard entries if nickname changed
  await savePlayerNickname(params.uid, cleanName);

  const leaderboardPath = 'mathRushLeaderboard';
  const entryRef = doc(collection(db, leaderboardPath));
  try {
    await setDoc(entryRef, {
      uid: params.uid,
      playerName: cleanName,
      correct: safeCorrect,
      wrong: safeWrong,
      elapsedSec: safeElapsed,
      reason: params.reason,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return entryRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${leaderboardPath}/${entryRef.id}`);
  }
}

export function subscribeGlobalLeaderboard(
  onEntries: (entries: CloudLeaderboardEntry[]) => void,
  onError: (message: string) => void
): () => void {
  const path = 'mathRushLeaderboard';
  const q = query(
    collection(db, path),
    where('correct', '>=', 0),
    orderBy('correct', 'desc'),
    limit(30)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: CloudLeaderboardEntry[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const createdAt = data.createdAt;
        let createdAtIso = '';
        if (createdAt instanceof Timestamp) {
          createdAtIso = createdAt.toDate().toISOString();
        }
        return {
          id: docSnap.id,
          uid: typeof data.uid === 'string' ? data.uid : '',
          playerName: typeof data.playerName === 'string' ? data.playerName : 'Challenger',
          correct: typeof data.correct === 'number' ? data.correct : 0,
          wrong: typeof data.wrong === 'number' ? data.wrong : 0,
          elapsedSec: typeof data.elapsedSec === 'number' ? data.elapsedSec : 180,
          reason: data.reason === 'strikes' ? 'strikes' : 'timeout',
          createdAtIso,
        };
      });
      onEntries(sortCloudLeaderboard(parsed).slice(0, 20));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? 'Could not load cloud leaderboard right now.'
            : 'Leaderboard sync failed.'
        );
      }
    }
  );
}
