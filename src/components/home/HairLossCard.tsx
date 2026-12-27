import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { hairLossStats, type HairLossRange } from '../../lib/dashboard';
import { frDate } from '../../lib/dates';
import type { DailyLog } from '../../types';
import { TouchLineChart, type DayPoint } from '../charts';
import { AppText, Card, SectionHeader, Segmented } from '../ui';
import { EmptyHint } from './shared';

type RangeId = `${HairLossRange}`;

const RANGES: { id: RangeId; label: string }[] = [
  { id: '7', label: '7j' },
  { id: '30', label: '30j' },
  { id: '90', label: '90j' },
];

/** Un repère de date tous les N jours, en partant d'aujourd'hui. */
const LABEL_EVERY: Record<RangeId, number> = { '7': 1, '30': 7, '90': 15 };

const formatCount = (n: number | null) => (n === null ? '–' : String(Math.round(n)));

const describe = (p: DayPoint) =>
  `${frDate(p.date)} : ${p.value} cheveu${p.value > 1 ? 'x' : ''}${p.menstrual ? ' · règles' : ''}`;

/** Évolution de la chute estimée sur 7, 30 ou 90 jours (`logs` triés par date croissante). */
export function HairLossCard({ logs, today }: { logs: DailyLog[]; today: string }) {
  const [range, setRange] = useState<RangeId>('30');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const { from, points, avg, min, max } = hairLossStats(logs, today, Number(range) as HairLossRange);
  // Sans sélection dans la période affichée : dernier jour noté
  const selected = points.find((p) => p.date === selectedDate) ?? points.at(-1);

  return (
    <Card style={{ gap: 16 }}>
      <SectionHeader
        icon={Sparkles}
        iconColor={Palette.primary}
        iconBg={Palette.limeSoft}
        title="Perte de cheveux"
        subtitle="Estimation par jour"
      />
      <Segmented options={RANGES} value={range} onChange={setRange} size="lg" style={{ alignSelf: 'flex-start' }} />
      {!selected ? (
        <EmptyHint text={`Aucune estimation de chute notée sur les ${range} derniers jours.`} />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Moy. / jour" value={formatCount(avg)} />
            <Stat label="Minimum" value={formatCount(min)} />
            <Stat label="Maximum" value={formatCount(max)} />
            <Stat label="Jours notés" value={`${points.length}/${range}`} />
          </View>
          <AppText variant="labelMd" color={selected.menstrual ? Palette.menstrualDeep : Palette.text} style={styles.selected}>
            {describe(selected)}
          </AppText>
          <TouchLineChart
            points={points}
            fromIso={from}
            toIso={today}
            labelEvery={LABEL_EVERY[range]}
            selected={selected}
            onSelect={setSelectedDate}
            describe={describe}
          />
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} : ${value}`}>
      <AppText variant="headlineSm">{value}</AppText>
      <AppText variant="labelSm" color={Palette.textMuted}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, gap: 2 },
  selected: { textAlign: 'center' },
});
