import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CircleAlert, CircleCheck, CloudOff, Lock, LogIn, RefreshCw, type LucideIcon } from 'lucide-react-native';
import { Palette, Radius } from '../../constants/theme';
import { resyncNow, SYNC_ERROR_MESSAGES } from '../../lib/cloudSync';
import { supabase } from '../../lib/supabase';
import { SyncState, useSyncStatus } from '../../lib/syncEvent';
import { Toast } from '../../lib/toast';
import { AppText, PillButton } from '../ui';

const STATE_UI: Record<SyncState, { label: string; icon: LucideIcon; color: string; bg: string }> = {
  synced: { label: 'Synchronisé', icon: CircleCheck, color: Palette.onLime, bg: Palette.lime },
  syncing: { label: 'Synchronisation…', icon: RefreshCw, color: Palette.textVariant, bg: Palette.container },
  failed: { label: 'Échec de la synchronisation', icon: CloudOff, color: Palette.coralDeep, bg: Palette.coralSoft },
  session_expired: { label: 'Reconnexion requise', icon: Lock, color: Palette.coralDeep, bg: Palette.coralSoft },
  never: { label: 'Jamais synchronisé', icon: CircleAlert, color: Palette.textVariant, bg: Palette.amberSoft },
};

/** Libellé court de la sous-ligne de la carte « Mon compte ». */
export function syncSubtitle(state: SyncState): string {
  return STATE_UI[state].label;
}

/** « aujourd'hui à 20h34 », « hier à 9h05 » ou « le 3 nov. 2026 à 20h34 ». */
function formatLastSync(iso: string): string {
  const date = new Date(iso);
  const time = `${date.getHours()}h${String(date.getMinutes()).padStart(2, '0')}`;
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return `aujourd'hui à ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `hier à ${time}`;
  return `le ${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} à ${time}`;
}

/**
 * État de la synchronisation avec le cloud (encart sombre) : statut — avec l'heure de la dernière
 * synchro quand elle a réussi —, cause du dernier échec, et action pour resynchroniser ou se reconnecter.
 * Aucune file d'attente locale n'existe (cf. docs/STORAGE.md) : rien n'est jamais « en attente ».
 */
export function SyncStatusPanel() {
  const { state, lastSyncedAt, error } = useSyncStatus();
  const [reconnecting, setReconnecting] = useState(false);
  const ui = STATE_UI[state];
  const Icon = ui.icon;
  const statusLabel = state === 'synced' && lastSyncedAt ? `Dernière synchro ${formatLastSync(lastSyncedAt)}` : ui.label;

  const handleReconnect = async () => {
    setReconnecting(true);
    try {
      // Déconnexion locale : renvoie vers l'écran de connexion même hors ligne
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
      if (signOutError) throw signOutError;
    } catch (e) {
      console.error('[Sync] reconnexion', e);
      Toast.error('Impossible de te déconnecter, réessaie');
      setReconnecting(false);
    }
  };

  return (
    <View style={styles.panel}>
      <AppText variant="labelMd" color={Palette.obsidianMuted}>
        Synchronisation
      </AppText>

      <View style={[styles.status, { backgroundColor: ui.bg }]} accessibilityRole="summary">
        <Icon size={18} color={ui.color} />
        <AppText variant="labelMd" color={ui.color} style={{ flex: 1 }}>
          {statusLabel}
        </AppText>
      </View>

      {error && state !== 'syncing' && (
        <AppText variant="bodySm" color={Palette.coralContainer}>
          {SYNC_ERROR_MESSAGES[error]}
        </AppText>
      )}

      {state === 'session_expired' ? (
        <PillButton
          label="Se reconnecter"
          icon={LogIn}
          variant="lime"
          compact
          onPress={handleReconnect}
          loading={reconnecting}
          disabled={reconnecting}
        />
      ) : (
        <PillButton
          label="Resynchroniser"
          icon={RefreshCw}
          variant="ghost"
          compact
          onPress={resyncNow}
          loading={state === 'syncing'}
          disabled={state === 'syncing'}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10, backgroundColor: Palette.obsidian, borderRadius: Radius.lg, padding: 14 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: Radius.full, paddingHorizontal: 14, paddingVertical: 10 },
});
