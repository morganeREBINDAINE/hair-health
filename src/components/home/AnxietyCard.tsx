import { Brain } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Palette, Type } from '../../constants/theme';
import type { AnxietyTrend } from '../../lib/dashboard';
import { frDate } from '../../lib/dates';
import { AppText, Badge, Card, SectionHeader } from '../ui';
import { EmptyHint } from './shared';

/** Hauteur de la zone des barres ; une barre à 10/10 l'occupe entièrement. */
const BARS_HEIGHT = 110;
const MIN_BAR = 6;

/** Niveaux d'anxiété : couleur de la barre selon le score. */
const LEVELS = [
  { max: 3, color: Palette.lime, label: 'Faible (0-3)' },
  { max: 6, color: Palette.amber, label: 'Modérée (4-6)' },
  { max: 10, color: Palette.coral, label: 'Élevée (7-10)' },
];
const levelOf = (score: number) => LEVELS.find((l) => score <= l.max) ?? LEVELS[LEVELS.length - 1];

const formatScore = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Anxiété des derniers jours : une barre par jour (score de 0 à 10) et moyenne de la période. */
export function AnxietyCard({ trend, today }: { trend: AnxietyTrend; today: string }) {
  const { days, avg } = trend;
  const noted = days.filter((d) => d.score !== null).length;

  return (
    <Card style={{ gap: 16 }}>
      <SectionHeader
        icon={Brain}
        iconColor={Palette.amber}
        iconBg={Palette.amberSoft}
        title="Mon anxiété"
        subtitle={`Score de 0 à 10 · ${days.length} derniers jours`}
        right={avg !== null ? <Badge label={`Moy. ${formatScore(avg)}/10`} tone={levelOf(avg).max > 6 ? 'coral' : 'neutral'} /> : undefined}
      />

      {noted === 0 ? (
        <EmptyHint text="Note ton anxiété dans le journal pour suivre son évolution." />
      ) : (
        <>
          <View style={styles.bars}>
            {days.map((d) => {
              const isToday = d.date === today;
              const h = d.score === null ? 0 : MIN_BAR + (d.score / 10) * (BARS_HEIGHT - MIN_BAR);
              return (
                <View
                  key={d.date}
                  style={styles.barCol}
                  accessible
                  accessibilityLabel={`${frDate(d.date)}${isToday ? ", aujourd'hui" : ''} : ${
                    d.score !== null ? `${d.score} sur 10` : 'non noté'
                  }`}>
                  <AppText variant="labelSm" color={Palette.textVariant} style={styles.value}>
                    {d.score ?? ''}
                  </AppText>
                  <View style={styles.track}>
                    {d.score !== null && <View style={[styles.bar, { height: h, backgroundColor: levelOf(d.score).color }]} />}
                  </View>
                  <AppText variant="labelSm" color={isToday ? Palette.primary : Palette.textMuted} style={styles.day}>
                    {d.label}
                  </AppText>
                </View>
              );
            })}
          </View>

          <View style={styles.legend}>
            {LEVELS.map((l) => (
              <View key={l.label} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: l.color }]} />
                <AppText variant="labelSm" color={Palette.textVariant}>
                  {l.label}
                </AppText>
              </View>
            ))}
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 3 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  value: { fontFamily: Type.labelMd.fontFamily, fontSize: 10, minHeight: 14 },
  track: {
    width: '100%',
    maxWidth: 16,
    height: BARS_HEIGHT,
    borderRadius: 8,
    backgroundColor: Palette.containerLow,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: { width: '100%', borderRadius: 8 },
  day: { fontSize: 9 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
});
