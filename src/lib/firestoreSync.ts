import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import type { LocalStoreState } from './localStore.ts';
import type { WordItem } from '../types/app.ts';
import { buildWordShards, dedupeWords, mergeWordShards } from './wordShards.ts';

const WORD_GROUPS = 'wordGroups';

/**
 * Позначка «є локальні зміни, які ще не доїхали в хмару».
 * Якщо вона є при запуску — локальні дані головніші за хмарні (інакше видалені слова
 * «повертаються» зі старої хмарної копії).
 */
const DIRTY_KEY = 'rytm_cloud_dirty_v1';
let queuedVersion = 0;

function setDirty(value: boolean) {
  try {
    if (value) window.localStorage.setItem(DIRTY_KEY, '1');
    else window.localStorage.removeItem(DIRTY_KEY);
  } catch {
    /* ignore */
  }
}

function isDirty(): boolean {
  try {
    return window.localStorage.getItem(DIRTY_KEY) === '1';
  } catch {
    return false;
  }
}

/** docId групи → JSON її слів, як воно зараз у хмарі (щоб писати лише змінені групи). */
let groupCache: Map<string, string> | null = null;

async function readWordGroups(user: User): Promise<WordItem[][]> {
  const path = `users/${user.uid}/${WORD_GROUPS}`;
  let snap;
  try {
    snap = await getDocs(collection(db, 'users', user.uid, WORD_GROUPS));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
  const cache = new Map<string, string>();
  const lists: WordItem[][] = [];
  snap.forEach((d) => {
    const words = ((d.data() as { words?: WordItem[] }).words || []) as WordItem[];
    cache.set(d.id, JSON.stringify(words));
    lists.push(words);
  });
  groupCache = cache;
  return lists;
}

async function writeWordGroups(user: User, words: WordItem[]): Promise<void> {
  if (!groupCache) await readWordGroups(user);
  const cache = groupCache!;
  const shards = buildWordShards(words);

  const ops: Array<{ id: string; json?: string; list?: WordItem[] }> = [];
  for (const [id, list] of shards) {
    const json = JSON.stringify(stripUndefined(list));
    if (cache.get(id) !== json) ops.push({ id, json, list });
  }
  for (const id of cache.keys()) {
    if (!shards.has(id)) ops.push({ id }); // група спорожніла — видаляємо документ
  }

  for (let i = 0; i < ops.length; i += 400) {
    const slice = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of slice) {
      const ref = doc(db, 'users', user.uid, WORD_GROUPS, op.id);
      if (op.list) {
        batch.set(ref, {
          uid: user.uid,
          count: op.list.length,
          words: stripUndefined(op.list),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.delete(ref);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/${WORD_GROUPS}`);
    }
    for (const op of slice) {
      if (op.json !== undefined) cache.set(op.id, op.json);
      else cache.delete(op.id);
    }
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefined(val);
      }
    }
    return result as T;
  }
  return value;
}

export async function ensureUserProfileDoc(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const email = (user.email || '').slice(0, 320);
  const displayName = (user.displayName || user.email || 'Користувач').slice(0, 120);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    const existingData = snap.data() as { email?: string; displayName?: string };
    if (existingData.email !== email || existingData.displayName !== displayName) {
      try {
        await updateDoc(ref, {
          email,
          displayName,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  }
}

export async function loadCloudAppState(
  user: User,
  localState: LocalStoreState
): Promise<LocalStoreState> {
  await ensureUserProfileDoc(user);

  const path = `users/${user.uid}/appState/main`;
  const stateRef = doc(db, 'users', user.uid, 'appState', 'main');

  let snap;
  try {
    snap = await getDoc(stateRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  // Слова лежать в окремих документах-групах (users/{uid}/wordGroups/*).
  const groupLists = await readWordGroups(user);

  // Є незбережені локальні зміни (наприклад, видалення слів, яке не встигло піти в хмару):
  // вони головніші за хмарну копію — відправляємо їх, а не затираємо ними.
  if (isDirty() && Array.isArray(localState.words)) {
    const localWins: LocalStoreState = {
      ...localState,
      words: dedupeWords(localState.words),
      user: {
        ...localState.user,
        uid: user.uid,
        email: user.email || localState.user.email,
        displayName: user.displayName || localState.user.displayName,
      },
    };
    try {
      await runWrite(user, localWins);
      setDirty(false);
    } catch (err) {
      console.error('Не вдалося відправити локальні зміни в хмару:', err);
    }
    return localWins;
  }

  if (snap.exists()) {
    const docData = snap.data() as { state?: LocalStoreState; wordsSharded?: boolean };
    if (docData?.state && typeof docData.state === 'object') {
      const legacyWords = Array.isArray(docData.state.words) ? docData.state.words : [];
      // Старий формат: усі слова були всередині основного документа → мігруємо в групи.
      const needsMigration = !docData.wordsSharded && legacyWords.length > 0;
      const words = needsMigration ? dedupeWords(legacyWords) : mergeWordShards(groupLists);

      const deletedWordKeys = Array.from(
        new Set([...(docData.state.deletedWordKeys || []), ...(localState.deletedWordKeys || [])])
      );
      const merged: LocalStoreState = {
        ...localState,
        ...docData.state,
        deletedWordKeys,
        words,
        user: {
          ...localState.user,
          ...docData.state.user,
          uid: user.uid,
          email: user.email || docData.state.user?.email || localState.user.email,
          displayName:
            user.displayName ||
            docData.state.user?.displayName ||
            localState.user.displayName,
        },
      };

      if (needsMigration) {
        try {
          await runWrite(user, merged);
        } catch (err) {
          console.error('Міграцію словника в групи не завершено:', err);
        }
      }
      return merged;
    }
  }

  const initialForUser: LocalStoreState = {
    ...localState,
    words: dedupeWords(localState.words || []),
    user: {
      ...localState.user,
      uid: user.uid,
      email: user.email || localState.user.email,
      displayName: user.displayName || localState.user.displayName,
    },
  };

  await runWrite(user, initialForUser);
  return initialForUser;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingState: LocalStoreState | null = null;
let writeChain: Promise<void> = Promise.resolve();

/** Записи йдуть строго по черзі, щоб не перетиналися. */
function runWrite(user: User, state: LocalStoreState): Promise<void> {
  const next = writeChain.then(() => writeCloudAppState(user, state));
  writeChain = next.catch(() => undefined);
  return next;
}

export function queueCloudAppStateSave(state: LocalStoreState) {
  const user = auth.currentUser;
  if (!user) return;

  pendingState = state;
  queuedVersion += 1;
  setDirty(true);
  if (syncTimer) {
    clearTimeout(syncTimer);
  }
  syncTimer = setTimeout(() => {
    syncTimer = null;
    const snapshot = pendingState;
    pendingState = null;
    if (!snapshot || !auth.currentUser) return;
    const version = queuedVersion;
    void runWrite(auth.currentUser, snapshot)
      .then(() => {
        if (version === queuedVersion) setDirty(false);
      })
      .catch((err) => {
        console.error('Cloud sync failed:', err);
      });
  }, 600);
}

async function writeCloudAppState(user: User, state: LocalStoreState): Promise<void> {
  const path = `users/${user.uid}/appState/main`;
  const stateRef = doc(db, 'users', user.uid, 'appState', 'main');

  // 1) слова → окремі групи (пишуться лише змінені)
  await writeWordGroups(user, dedupeWords(state.words || []));

  // 2) решта стану (без слів) → основний документ
  const cleanState = stripUndefined({
    ...state,
    words: [],
    user: {
      ...state.user,
      uid: user.uid,
      email: user.email || state.user.email,
    },
  });

  const approxSize = JSON.stringify(cleanState).length;
  if (approxSize > 900_000) {
    console.warn(`Основний документ (${approxSize} байт) наближається до ліміту Firestore 1 МБ.`);
  }

  try {
    await updateDoc(stateRef, {
      state: cleanState,
      wordsSharded: true,
      updatedAt: serverTimestamp(),
    });
  } catch (updateErr) {
    try {
      await ensureUserProfileDoc(user);
      await setDoc(stateRef, {
        uid: user.uid,
        state: cleanState,
        wordsSharded: true,
        updatedAt: serverTimestamp(),
      });
    } catch (createErr) {
      handleFirestoreError(createErr ?? updateErr, OperationType.WRITE, path);
    }
  }
}

/** Негайно відправляє відкладені зміни (викликається при закритті/згортанні вкладки). */
export function flushCloudAppStateSave() {
  const user = auth.currentUser;
  if (!user || !pendingState) return;
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  const snapshot = pendingState;
  pendingState = null;
  const version = queuedVersion;
  void runWrite(user, snapshot)
    .then(() => {
      if (version === queuedVersion) setDirty(false);
    })
    .catch((err) => {
      console.error('Cloud flush failed:', err);
    });
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushCloudAppStateSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushCloudAppStateSave();
  });
}
