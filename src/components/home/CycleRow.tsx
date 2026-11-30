import { ChevronRight, CircleStop } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { frDate } from '../../lib/dates';
import { CyclePrediction, CycleStatus } from '../../types';
import { AppText, Badge, Card } from '../ui';
import { homeStyles } from './shared';

const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`;

/**
 * État du cycle menstruel : règles en cours, prochaines règles, règles attendues ou retard.
 * Carte rouge pâle, texte rouge, sans icône ; une seule date estimée (pas de fenêtre).
 */
export function CycleRow({
  status,
  prediction,
  onPress,
  onEndPeriod,
}: {
  status: CycleStatus;
  prediction: CyclePrediction | null;
  onPress: () => void;
  onEndPeriod: () => void;
}) {
  const estimated = (p: CyclePrediction) => `Date estimée le ${frDate(p.nextStart)}`;

  let title = 'Prochaines règles';
  let subtitle = 'Déclare tes règles depuis le journal pour obtenir une prédiction';
  let badge: string | undefined;
  switch (status.kind) {
    case 'ongoing':
      title = 'Règles en cours';
      subtitle = prediction ? `Prochaines estimées le ${frDate(prediction.nextStart)}` : '';
      badge = `Jour ${status.day}`;
      break;
    case 'upcoming':
      subtitle = estimated(status.prediction);
      badge = status.daysUntil === 0 ? "Aujourd'hui" : `Dans ${days(status.daysUntil)}`;
      break;
    case 'window':
      title = 'Règles attendues';
      subtitle = estimated(status.prediction);
      badge = 'Imminent';
      break;
    case 'late':
      title = 'Règles en retard';
      subtitle = estimated(status.prediction);
      badge = `Retard ${days(status.daysLate)}`;
      break;
  }

  return (
    // La carte n'est pas cliquable en bloc : le bouton « Règles arrêtées » reste atteignable au lecteur d'écran
    <Card style={styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={[title, subtitle, badge].filter(Boolean).join('. ')}
        accessibilityHint="Ouvre le journal du jour"
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <AppText variant="labelMd" color={Palette.menstrual} style={homeStyles.itemTitle} numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="bodySm" color={Palette.menstrualDeep} numberOfLines={2}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {badge ? <Badge label={badge} tone="menstrual" /> : <ChevronRight size={20} color={Palette.menstrual} />}
      </Pressable>

      {status.kind === 'ongoing' && (
        <Pressable
          onPress={onEndPeriod}
          accessibilityRole="button"
          accessibilityLabel="Règles arrêtées, saisir la date et l'heure de fin"
          style={({ pressed }) => [styles.endBtn, pressed && { opacity: 0.8 }]}>
          <CircleStop size={16} color={Palette.menstrualDeep} />
          <AppText variant="labelMd" color={Palette.menstrualDeep}>
            Règles arrêtées
          </AppText>
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 24, gap: 12, backgroundColor: Palette.menstrualSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  endBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 999,
    backgroundColor: Palette.card,
  },
});
