import { useSyncExternalStore } from 'react';

type Listener = () => void;

const listeners = new Set<Listener>();
const statusListeners = new Set<Listener>();

// Vrai pendant la synchro cloud qui suit une connexion : les écrans affichent alors des squelettes
let initialSyncing = false;
// Vrai quand la dernière synchro cloud a échoué : l'accueil propose de resynchroniser
let syncFailed = false;
// Vrai pendant une resynchro manuelle (bouton de l'accueil)
let resyncing = false;

const notifyStatus = () => statusListeners.forEach((fn) => fn());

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
