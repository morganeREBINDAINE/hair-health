import { StorageService } from '../services/storageService';
import { supabase } from './supabase';
import { SyncEvent } from './syncEvent';
import { Toast } from './toast';

/**
 * Synchronisation complète depuis le cloud, point d'entrée unique (connexion, renouvellement de session,
 * bouton « Resynchroniser »). Met à jour l'état « désynchronisé » et prévient les écrans.
 * Renvoie vrai si le cache est à jour.
 */
export async function syncFromCloud(userId: string): Promise<boolean> {
  try {
    const { synced } = await StorageService.syncFromCloud(userId);
    if (synced > 0) console.log(`[Sync] ${synced} entrée(s) restaurée(s) depuis le cloud`);
    SyncEvent.setSyncFailed(false);
    return true;
  } catch (e) {
    console.error('[Sync] échec de la synchronisation', e);
    SyncEvent.setSyncFailed(true);
    Toast.error('Connexion internet requise pour récupérer vos données');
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
      Toast.error('Session expirée : reconnecte-toi pour synchroniser');
      return false;
    }
    return await syncFromCloud(userId);
  } catch (e) {
    console.error('[Sync] resynchronisation', e);
    Toast.error('Connexion internet requise pour récupérer vos données');
    return false;
  } finally {
    SyncEvent.setResyncing(false);
  }
}
