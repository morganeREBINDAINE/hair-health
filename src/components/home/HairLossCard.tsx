import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { hairLossStats, type HairChartPoint, type HairLossRange } from '../../lib/dashboard';
import { frDate, monthShort, shiftIso, shiftMonthsIso } from '../../lib/dates';
import type { DailyLog } from '../../types';
import { TouchLineChart } from '../charts';
import { AppText, Card, SectionHeader, Segmented } from '../ui';
import { EmptyHint } from './shared';

type RangeOption = {
  id: HairLossRange;
  label: string;
  /** Complète « Aucune estimation de chute notée sur les … ». */
  period: string;
  /** Écart entre deux repères de date : en jours depuis aujourd'hui, ou en mois (le 1er du mois). */
  labelEvery: { days: number } | { months: number };
};

const RANGES: RangeOption[] = [
  { id: '7d', label: '7j', period: '7 derniers jours', labelEvery: { days: 1 } },
  { id: '30d', label: '30j', period: '30 derniers jours', labelEvery: { days: 7 } },
  { id: '90d', label: '90j', period: '90 derniers jours', labelEvery: { days: 15 } },
  { id: '6m', label: '6 mois', period: '6 derniers mois', labelEvery: { months: 1 } },
  { id: '1y', label: '1 an', period: '12 derniers mois', labelEvery: { months: 2 } },
];

const dayMonth = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

/** Repères de date du plus récent au plus ancien, sans sortir de la période. */
function axisLabels(from: string, today: string, every: RangeOption['labelEvery']) {
  const byMonth = 'months' in every;
  const labels: { date: string; text: string }[] = [];
  let date = byMonth ? `${today.slice(0, 8)}01` : today;
  while (date >= from) {
    labels.push({ date, text: byMonth ? monthShort(date) : dayMonth(date) });
    date = byMonth ? shiftMonthsIso(date, -every.months) : shiftIso(date, -every.days);
  }
  return labels;
}

const formatCount = (n: number | null) => (n === null ? '–' : String(Math.round(n)));

function describe(p: HairChartPoint): string {
  const count = Math.round(p.value);
  const hairs = `${count} cheveu${count > 1 ? 'x' : ''}`;
  if (p.weekFrom) return `Semaine du ${dayMonth(p.weekFrom)} au ${frDate(p.date)} : ${hairs} en moyenne`;
  return `${frDate(p.date)} : ${hairs}${p.menstrual ? ' · règles' : ''}`;
}

/** Évolution de la chute estimée, de 7 jours à 1 an (`logs` triés par date croissante). */
export function HairLossCard({ logs, today }: { logs: DailyLog[]; today: string }) {
  const [range, setRange] = useState<HairLossRange>('30d');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const { period, labelEvery } = RANGES.find((r) => r.id === range) ?? RANGES[0];
  const { from, points, avg, min, max, notedDays, totalDays } = hairLossStats(logs, today, range);
  // Sans sélection dans la période affichée : point le plus récent
  const selected = points.find((p) => p.date === selectedDate) ?? points.at(-1);

  return (
    <Card style={{ gap: 16 }}>
      <SectionHeader
        icon={Sparkles}
        iconColor={Palette.primary}
        iconBg={Palette.limeSoft}
        title="Perte de cheveux"
        subtitle={selected?.weekFrom ? 'Moyenne par semaine' : 'Estimation par jour'}
      />
      <Segmented options={RANGES} value={range} onChange={setRange} style={{ alignSelf: 'flex-start' }} />
      {!selected ? (
        <EmptyHint text={`Aucune estimation de chute notée sur les ${period}.`} />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Moy. / jour" value={formatCount(avg)} />
            <Stat label="Minimum" value={formatCount(min)} />
            <Stat label="Maximum" value={formatCount(max)} />
            <Stat label="Jours notés" value={`${notedDays}/${totalDays}`} />
          </View>
          <AppText variant="labelMd" color={selected.menstrual ? Palette.menstrualDeep : Palette.text} style={styles.selected}>
            {describe(selected)}
          </AppText>
          <TouchLineChart
            points={points}
            fromIso={from}
            toIso={today}
            labels={axisLabels(from, today, labelEvery)}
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
