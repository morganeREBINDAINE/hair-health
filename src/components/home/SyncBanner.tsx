import { CloudOff, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Palette, Radius } from '../../constants/theme';
import { resyncNow } from '../../lib/cloudSync';
import { useResyncing, useSyncFailed } from '../../lib/syncEvent';
import { AppText, PillButton } from '../ui';

/**
 * Bandeau affiché quand la dernière synchronisation avec le cloud a échoué :
 * les données affichées peuvent ne pas être à jour. Le bouton relance la synchronisation.
 */
export function SyncBanner() {
  const failed = useSyncFailed();
  const resyncing = useResyncing();
  if (!failed) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={styles.row}>
        <CloudOff size={20} color={Palette.coralDeep} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="labelMd" color={Palette.coralDeep}>
            Données peut-être pas à jour
          </AppText>
          <AppText variant="bodySm" color={Palette.onCoral}>
            La synchronisation avec le cloud a échoué. Vérifie ta connexion puis resynchronise.
          </AppText>
        </View>
      </View>
      <PillButton
        label="Resynchroniser"
        icon={RefreshCw}
        variant="dark"
        compact
        onPress={resyncNow}
        loading={resyncing}
        disabled={resyncing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { gap: 12, backgroundColor: Palette.coralSoft, borderRadius: Radius.lg, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
