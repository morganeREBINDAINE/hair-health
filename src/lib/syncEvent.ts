import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export type SyncErrorKind = 'network' | 'session' | 'server';
export type SyncState = 'syncing' | 'synced' | 'failed' | 'session_expired' | 'never';

const LAST_SYNC_KEY = '@sync_last_synced_at';

type Listener = () => void;

const listeners = new Set<Listener>();
const statusListeners = new Set<Listener>();

// Vrai pendant la synchro cloud qui suit une connexion : les écrans affichent alors des squelettes
let initialSyncing = false;
// Vrai quand la dernière synchro cloud a échoué : l'accueil propose de resynchroniser
let syncFailed = false;
// Vrai pendant une resynchro manuelle (bouton de l'accueil)
let resyncing = false;
// Date (ISO) de la dernière synchro réussie, conservée entre deux lancements
let lastSyncedAt: string | null = null;
// Cause du dernier échec de synchro (null si la dernière synchro a réussi)
let lastSyncError: SyncErrorKind | null = null;
// Instantané stable pour useSyncExternalStore
let statusSnapshot: { state: SyncState; lastSyncedAt: string | null; error: SyncErrorKind | null } = {
  state: 'never',
  lastSyncedAt: null,
  error: null,
};

function computeSnapshot() {
  const state: SyncState =
    initialSyncing || resyncing
      ? 'syncing'
      : lastSyncError === 'session'
        ? 'session_expired'
        : syncFailed
          ? 'failed'
          : lastSyncedAt
            ? 'synced'
            : 'never';
  if (
    state !== statusSnapshot.state ||
    lastSyncedAt !== statusSnapshot.lastSyncedAt ||
    lastSyncError !== statusSnapshot.error
  ) {
    statusSnapshot = { state, lastSyncedAt, error: lastSyncError };
  }
}

const notifyStatus = () => {
  computeSnapshot();
  statusListeners.forEach((fn) => fn());
};

// Restaure la date de dernière synchro au lancement
AsyncStorage.getItem(LAST_SYNC_KEY)
  .then((value) => {
    if (value && !lastSyncedAt) {
      lastSyncedAt = value;
      notifyStatus();
    }
  })
  .catch((e) => console.warn('[Sync] lecture de la date de dernière synchro', e));

export const SyncEvent = {
  /** Notifie les écrans que le cache vient d'être actualisé depuis le cloud. */
  emit() {
    listeners.forEach((fn) => fn());
  },
  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  setInitialSyncing(value: boolean) {
    if (initialSyncing === value) return;
    initialSyncing = value;
    notifyStatus();
  },
  isInitialSyncing(): boolean {
    return initialSyncing;
  },

  setSyncFailed(value: boolean) {
    if (syncFailed === value) return;
    syncFailed = value;
    notifyStatus();
  },
  isSyncFailed(): boolean {
    return syncFailed;
  },

  setResyncing(value: boolean) {
    if (resyncing === value) return;
    resyncing = value;
    notifyStatus();
  },
  isResyncing(): boolean {
    return resyncing;
  },

  /** Enregistre une synchro réussie (efface l'erreur précédente). */
  markSynced() {
    lastSyncedAt = new Date().toISOString();
    lastSyncError = null;
    syncFailed = false;
    notifyStatus();
    AsyncStorage.setItem(LAST_SYNC_KEY, lastSyncedAt).catch((e) =>
      console.warn('[Sync] enregistrement de la date de dernière synchro', e),
    );
  },
  /** Enregistre un échec de synchro et sa cause. */
  markFailed(kind: SyncErrorKind) {
    lastSyncError = kind;
    syncFailed = true;
    notifyStatus();
  },
  /** Réinitialise l'état à la déconnexion. */
  reset() {
    lastSyncedAt = null;
    lastSyncError = null;
    syncFailed = false;
    notifyStatus();
    AsyncStorage.removeItem(LAST_SYNC_KEY).catch((e) => console.warn('[Sync] effacement de la date de synchro', e));
  },
  getStatus() {
    return statusSnapshot;
  },

  subscribeStatus(fn: Listener): () => void {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
  },
};

export function useInitialSyncing(): boolean {
  return useSyncExternalStore(SyncEvent.subscribeStatus, SyncEvent.isInitialSyncing);
}

export function useSyncFailed(): boolean {
  return useSyncExternalStore(SyncEvent.subscribeStatus, SyncEvent.isSyncFailed);
}

export function useResyncing(): boolean {
  return useSyncExternalStore(SyncEvent.subscribeStatus, SyncEvent.isResyncing);
}

/** État global de la synchronisation, pour l'écran Paramètres. */
export function useSyncStatus() {
  return useSyncExternalStore(SyncEvent.subscribeStatus, SyncEvent.getStatus);
}
