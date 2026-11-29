import { TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Palette, Radius } from '../../constants/theme';
import { AppText } from '../ui';

const ALERT_FG = '#8A4B00';

/**
 * Consignes de prélèvement d'un bilan (ex. « À jeun »), mises en avant à la planification.
 * `compact` : une ligne, pour les cartes de rendez-vous ; `color` force la couleur du texte (fond coloré).
 */
export function CheckupAlerts({
  alerts,
  compact,
  color,
}: {
  alerts: string[];
  compact?: boolean;
  color?: string;
}) {
  if (alerts.length === 0) return null;

  if (compact) {
    const fg = color ?? ALERT_FG;
    return (
      <View
        style={[styles.compact, !color && styles.compactBg]}
        accessibilityLabel={`À prévoir : ${alerts.join(', ')}`}>
        <TriangleAlert size={14} color={fg} />
        <AppText variant="labelSm" color={fg} style={{ flexShrink: 1 }} numberOfLines={2}>
          {alerts.join(' · ')}
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.block} accessibilityLabel={`À prévoir : ${alerts.join(', ')}`}>
      <View style={styles.title}>
        <TriangleAlert size={16} color={ALERT_FG} />
        <AppText variant="labelMd" color={ALERT_FG}>
          À prévoir
        </AppText>
      </View>
      {alerts.map((a) => (
        <AppText key={a} variant="bodySm" color={ALERT_FG}>
          • {a}
        </AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 4, backgroundColor: Palette.amberSoft, borderRadius: Radius.lg, padding: 12 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  compact: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%' },
  compactBg: { backgroundColor: Palette.amberSoft, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 5 },
});
