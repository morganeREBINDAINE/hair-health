import { Brain } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Palette, Type } from '../../constants/theme';
import { ANXIETY_DAYS, type AnxietyDay, type AnxietyTrend } from '../../lib/dashboard';
import { dayNum, frDate, monthShort } from '../../lib/dates';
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

/** Anxiété : une barre par jour (score de 0 à 10), défilable vers le passé, et moyenne des derniers jours. */
export function AnxietyCard({ trend, today }: { trend: AnxietyTrend; today: string }) {
  const { days, avg } = trend;
  // Largeur mesurée : `ANXIETY_DAYS` barres remplissent exactement la carte
  const [width, setWidth] = useState(0);
  const dayWidth = width / ANXIETY_DAYS;

  return (
    <Card style={{ gap: 16 }}>
      <SectionHeader
        icon={Brain}
        iconColor={Palette.amber}
        iconBg={Palette.amberSoft}
        title="Mon anxiété"
        subtitle="Score de 0 à 10"
        right={avg !== null ? <Badge label={`Moy. ${ANXIETY_DAYS} j : ${formatScore(avg)}`} tone={levelOf(avg).max > 6 ? 'coral' : 'neutral'} /> : undefined}
      />

      {days.length === 0 ? (
        <EmptyHint text="Note ton anxiété dans le journal pour suivre son évolution." />
      ) : (
        <>
          <View style={styles.bars} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            {width > 0 && (
              // Liste inversée : aujourd'hui à droite, le passé se découvre en glissant vers la droite
              <FlatList
                horizontal
                inverted
                data={days}
                keyExtractor={(d) => d.date}
                renderItem={({ item, index }) => (
                  <DayBar
                    day={item}
                    width={dayWidth}
                    isToday={item.date === today}
                    showMonth={item.date.endsWith('-01') || index === days.length - 1}
                  />
                )}
                getItemLayout={(_, index) => ({ length: dayWidth, offset: dayWidth * index, index })}
                initialNumToRender={ANXIETY_DAYS + 1}
                showsHorizontalScrollIndicator={false}
              />
            )}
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

function DayBar({ day, width, isToday, showMonth }: { day: AnxietyDay; width: number; isToday: boolean; showMonth: boolean }) {
  const { date, score } = day;
  const h = score === null ? 0 : MIN_BAR + (score / 10) * (BARS_HEIGHT - MIN_BAR);
  return (
    <View
      style={[styles.barCol, { width }]}
      accessible
      accessibilityLabel={`${frDate(date)}${isToday ? ", aujourd'hui" : ''} : ${score !== null ? `${score} sur 10` : 'non noté'}`}>
      <AppText variant="labelSm" color={Palette.textVariant} style={styles.value}>
        {score ?? ''}
      </AppText>
      <View style={styles.track}>
        {score !== null && <View style={[styles.bar, { height: h, backgroundColor: levelOf(score).color }]} />}
      </View>
      <View style={styles.dayLabels}>
        <AppText variant="labelSm" color={isToday ? Palette.primary : Palette.textMuted} style={styles.day}>
          {dayNum(date)}
        </AppText>
        {showMonth && (
          <AppText variant="labelSm" color={Palette.textVariant} style={styles.day} numberOfLines={1}>
            {monthShort(date)}
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Hauteur réservée avant la mesure de la largeur, pour éviter un saut de mise en page
  bars: { minHeight: BARS_HEIGHT + 50 },
  barCol: { alignItems: 'center', gap: 4, paddingHorizontal: 1.5 },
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
  dayLabels: { alignItems: 'center', height: 28 },
  day: { fontSize: 9 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
});
