import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { hairLossStats, type HairChartPoint, type HairLossRange } from '../../lib/dashboard';
import { frDate } from '../../lib/dates';
import type { DailyLog } from '../../types';
import { PillBarChart } from '../charts';
import { AppText, Card, SectionHeader, Segmented } from '../ui';
import { EmptyHint } from './shared';

type RangeId = `${HairLossRange}`;

const RANGES: { id: RangeId; label: string }[] = [
  { id: '7', label: '7j' },
  { id: '30', label: '30j' },
  { id: '90', label: '90j' },
];

/** Un repère de date toutes les N barres, en partant de la plus récente. */
const LABEL_EVERY: Record<RangeId, number> = { '7': 1, '30': 7, '90': 2 };

const dayMonth = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const formatCount = (n: number | null) => (n === null ? '–' : String(Math.round(n)));

function describe(p: HairChartPoint, weekly: boolean): string {
  const when = weekly ? `Du ${frDate(p.date)} au ${frDate(p.endDate)}` : frDate(p.date);
  if (p.value === null) return `${when} : non noté`;
  return `${when} : ${weekly ? 'en moyenne ' : ''}${Math.round(p.value)} cheveux${p.menstrual ? ', jour de règles' : ''}`;
}

/** Évolution de la chute estimée sur 7, 30 ou 90 jours (`logs` triés par date croissante). */
export function HairLossCard({ logs, today }: { logs: DailyLog[]; today: string }) {
  const [range, setRange] = useState<RangeId>('30');
  const { points, weekly, avg, min, max, days } = hairLossStats(logs, today, Number(range) as HairLossRange);

  return (
    <Card style={{ gap: 16 }}>
      <SectionHeader
        icon={Sparkles}
        iconColor={Palette.primary}
        iconBg={Palette.limeSoft}
        title="Perte de cheveux"
        subtitle={weekly ? 'Moyenne par semaine' : 'Estimation par jour'}
      />
      <Segmented options={RANGES} value={range} onChange={setRange} size="lg" style={{ alignSelf: 'flex-start' }} />
      {days === 0 ? (
        <EmptyHint text={`Aucune estimation de chute notée sur les ${range} derniers jours.`} />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Moy. / jour" value={formatCount(avg)} />
            <Stat label="Minimum" value={formatCount(min)} />
            <Stat label="Maximum" value={formatCount(max)} />
            <Stat label="Jours notés" value={`${days}/${range}`} />
          </View>
          <PillBarChart
            data={points.map((p, i) => ({
              key: p.endDate,
              value: p.value,
              label: (points.length - 1 - i) % LABEL_EVERY[range] === 0 ? dayMonth(p.date) : undefined,
              menstrual: p.menstrual,
              accessibilityLabel: describe(p, weekly),
            }))}
            average={avg}
            showValues={range !== '30'}
            menstrualLegend={!weekly}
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
});
