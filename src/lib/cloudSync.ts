import { StorageService } from '../services/storageService';
import { supabase } from './supabase';
import { isNetworkError } from './errors';
import { SyncErrorKind, SyncEvent } from './syncEvent';
import { Toast } from './toast';

export const SYNC_ERROR_MESSAGES: Record<SyncErrorKind, string> = {
  network: 'Connexion internet requise pour récupérer vos données',
  session: 'Session expirée : reconnecte-toi pour synchroniser',
  server: 'Synchronisation impossible : erreur serveur, réessaie plus tard',
};

/** Détermine la cause d'un échec de synchro : réseau, session expirée ou erreur serveur. */
function classifySyncError(e: unknown): SyncErrorKind {
  if (isNetworkError(e)) return 'network';
  const err = (e ?? {}) as { code?: string; status?: number; message?: string };
  if (
    err.status === 401 ||
    err.code === 'PGRST301' ||
    err.code === 'PGRST303' ||
    /jwt|non authentifié|refresh token/i.test(err.message ?? '')
  ) {
    return 'session';
  }
  return 'server';
}

/**
 * Synchronisation complète depuis le cloud, point d'entrée unique (connexion, renouvellement de session,
 * bouton « Resynchroniser »). Met à jour l'état « désynchronisé » et prévient les écrans.
 * Renvoie vrai si le cache est à jour.
 */
export async function syncFromCloud(userId: string): Promise<boolean> {
  try {
    const { synced } = await StorageService.syncFromCloud(userId);
    if (synced > 0) console.log(`[Sync] ${synced} entrée(s) restaurée(s) depuis le cloud`);
    SyncEvent.markSynced();
    return true;
  } catch (e) {
    console.error('[Sync] échec de la synchronisation', e);
    const kind = classifySyncError(e);
    SyncEvent.markFailed(kind);
    Toast.error(SYNC_ERROR_MESSAGES[kind]);
    return false;
  } finally {
    SyncEvent.emit();
  }
}

/** Resynchronisation demandée par l'utilisateur ; ignorée si une resynchro est déjà en cours. */
export async function resyncNow(): Promise<boolean> {
  if (SyncEvent.isResyncing()) return false;
  SyncEvent.setResyncing(true);
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) {
      SyncEvent.markFailed('session');
      Toast.error(SYNC_ERROR_MESSAGES.session);
      return false;
    }
    return await syncFromCloud(userId);
  } catch (e) {
    console.error('[Sync] resynchronisation', e);
    const kind = classifySyncError(e);
    SyncEvent.markFailed(kind);
    Toast.error(SYNC_ERROR_MESSAGES[kind]);
    return false;
  } finally {
    SyncEvent.setResyncing(false);
  }
}
