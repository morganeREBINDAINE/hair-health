export type ChartPoint = { date: string; value: number };

export type MarkerChartSeries = {
  /** Mesures réelles de la période, de la plus ancienne à la plus récente. */
  points: ChartPoint[];
  /**
   * Valeur estimée au premier jour de la période, par interpolation linéaire entre la dernière
   * mesure avant la période et la première mesure de la période. Absente si l'une des deux manque.
   */
  estimatedStart: ChartPoint | null;
  /** Dernière mesure avant la période, pour l'afficher quand la période n'en contient aucune. */
  lastBefore: ChartPoint | null;
};

const time = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();

/** Découpe l'historique d'une molécule (dans n'importe quel ordre) pour le graphique d'une période. */
export function markerChartSeries(history: ChartPoint[], fromIso: string, toIso: string): MarkerChartSeries {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const points = sorted.filter((p) => p.date >= fromIso && p.date <= toIso);
  const before = sorted.filter((p) => p.date < fromIso);
  const lastBefore = before.length ? before[before.length - 1] : null;
  const firstIn = points[0];

  let estimatedStart: ChartPoint | null = null;
  if (lastBefore && firstIn && firstIn.date > fromIso) {
    const ratio = (time(fromIso) - time(lastBefore.date)) / (time(firstIn.date) - time(lastBefore.date));
    const value = lastBefore.value + (firstIn.value - lastBefore.value) * ratio;
    estimatedStart = { date: fromIso, value: Math.round(value * 100) / 100 };
  }

  return { points, estimatedStart, lastBefore };
}
