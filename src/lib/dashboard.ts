// Calculs de l'accueil : fonctions pures, sans affichage, à partir des données déjà chargées.

import { FATIGUE_OPTIONS } from '../constants/fatigue';
import { DailyLog, FatigueLevel, PlannedCheckup } from '../types';
import { hasFlow } from './cycle';
import { dayShort, daysBetween, shiftIso, shiftMonthsIso, weekStart } from './dates';
import type { RecheckReminder } from './labStatus';

/** Horizon des rendez-vous planifiés et des molécules à contrôler affichés sur l'accueil. */
export const HOME_HORIZON_DAYS = 30;

export const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Journaux compris entre `from` et `to` inclus. */
const between = (logs: DailyLog[], from: string, to: string) => logs.filter((l) => l.date >= from && l.date <= to);

const values = (logs: DailyLog[], pick: (l: DailyLog) => number | null | undefined) =>
  logs.map(pick).filter((v): v is number => v != null);

// ─── Chute de cheveux ───────────────────────────────────────────────────────

export type HairLossSummary = {
  /** Moyenne des 7 derniers jours, null si aucune saisie. */
  avg: number | null;
  /** Nombre de jours notés sur les 7 derniers jours. */
  days: number;
  /** Écart arrondi avec la moyenne des 7 jours précédents, null si une des deux semaines est vide. */
  delta: number | null;
};

export function hairLossSummary(logs: DailyLog[], today: string): HairLossSummary {
  const current = values(between(logs, shiftIso(today, -6), today), (l) => l.hairLossAmount);
  const previous = values(between(logs, shiftIso(today, -13), shiftIso(today, -7)), (l) => l.hairLossAmount);
  const avg = average(current);
  const prevAvg = average(previous);
  return {
    avg,
    days: current.length,
    delta: avg !== null && prevAvg !== null ? Math.round(avg - prevAvg) : null,
  };
}

/** Périodes proposées dans la carte « Perte de cheveux ». */
export type HairLossRange = '7d' | '30d' | '90d' | '6m' | '1y';

const HAIR_RANGE_START: Record<HairLossRange, (today: string) => string> = {
  '7d': (today) => shiftIso(today, -6),
  '30d': (today) => shiftIso(today, -29),
  '90d': (today) => shiftIso(today, -89),
  '6m': (today) => shiftIso(shiftMonthsIso(today, -6), 1),
  '1y': (today) => shiftIso(shiftMonthsIso(today, -12), 1),
};

export type HairChartPoint = {
  /** Jour noté, ou dernier jour de la semaine en vue hebdomadaire. */
  date: string;
  /** Premier jour de la semaine, en vue hebdomadaire uniquement. */
  weekFrom?: string;
  /** Estimation du jour, ou moyenne des jours notés de la semaine. */
  value: number;
  menstrual: boolean;
};

export type HairLossStats = {
  /** Premier jour de la période. */
  from: string;
  /** Du plus ancien au plus récent : jours notés, ou semaines ayant au moins un jour noté (6 mois et 1 an). */
  points: HairChartPoint[];
  /** Moyenne, minimum et maximum des jours notés ; null si aucune saisie. */
  avg: number | null;
  min: number | null;
  max: number | null;
  /** Nombre de jours notés et nombre total de jours de la période. */
  notedDays: number;
  totalDays: number;
};

/** Statistiques de chute sur la période, aujourd'hui compris (journaux triés par date croissante). */
export function hairLossStats(logs: DailyLog[], today: string, range: HairLossRange): HairLossStats {
  const from = HAIR_RANGE_START[range](today);
  const daily: HairChartPoint[] = between(logs, from, today).flatMap((l) =>
    l.hairLossAmount == null ? [] : [{ date: l.date, value: l.hairLossAmount, menstrual: hasFlow(l) }]
  );
  const noted = daily.map((p) => p.value);
  return {
    from,
    points: range === '6m' || range === '1y' ? weeklyAverages(daily, from, today) : daily,
    avg: average(noted),
    min: noted.length ? Math.min(...noted) : null,
    max: noted.length ? Math.max(...noted) : null,
    notedDays: noted.length,
    totalDays: daysBetween(from, today) + 1,
  };
}

/** Un point par semaine (lundi à dimanche) ; première et dernière semaines limitées à la période. */
function weeklyAverages(daily: HairChartPoint[], from: string, to: string): HairChartPoint[] {
  const weeks = new Map<string, number[]>();
  daily.forEach((p) => {
    const monday = weekStart(p.date);
    weeks.set(monday, [...(weeks.get(monday) ?? []), p.value]);
  });
  return [...weeks].map(([monday, weekValues]) => {
    const sunday = shiftIso(monday, 6);
    return {
      date: sunday > to ? to : sunday,
      weekFrom: monday < from ? from : monday,
      value: average(weekValues) as number,
      menstrual: false,
    };
  });
}

// ─── Disputes ───────────────────────────────────────────────────────────────

/** Dernière grosse dispute de tout l'historique (journaux triés par date croissante). */
export function findLastConflict(logs: DailyLog[], today: string): DailyLog | undefined {
  return logs.findLast((l) => l.conflictWithHusband && l.date <= today);
}

// ─── Sommeil ────────────────────────────────────────────────────────────────

export type SleepNight = { date: string; label: string; hours: number | null };

export type SleepWeek = {
  /** Les 7 derniers jours, aujourd'hui compris (heures notées dans le journal de chaque jour). */
  nights: SleepNight[];
  /** Heures de sommeil moyennes sur les nuits notées. */
  avgSleep: number | null;
  /** Niveau de fatigue le plus fréquent ; à égalité, le plus fatigué. Null si rien n'est noté. */
  usualFatigue: FatigueLevel | null;
  /** Évolution de la moyenne par rapport aux 7 jours précédents ; null si une des deux semaines est vide. */
  sleepTrend: 'up' | 'down' | 'stable' | null;
};

/** En dessous de cet écart (en heures), la moyenne de sommeil est considérée stable. */
const SLEEP_STABLE_HOURS = 0.25;

export function sleepWeek(logs: DailyLog[], today: string): SleepWeek {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const nights = Array.from({ length: 7 }, (_, i) => {
    const date = shiftIso(today, i - 6);
    return { date, label: dayShort(date), hours: byDate.get(date)?.sleepHours ?? null };
  });
  const week = between(logs, shiftIso(today, -6), today);

  const counts = new Map<FatigueLevel, number>();
  week.forEach((l) => l.fatigueLevel && counts.set(l.fatigueLevel, (counts.get(l.fatigueLevel) ?? 0) + 1));
  let usualFatigue: FatigueLevel | null = null;
  let best = 0;
  // Parcours du moins au plus fatigué : `>=` retient le plus fatigué en cas d'égalité
  FATIGUE_OPTIONS.forEach(({ id }) => {
    const n = counts.get(id) ?? 0;
    if (n > 0 && n >= best) {
      best = n;
      usualFatigue = id;
    }
  });

  const avgSleep = average(values(week, (l) => l.sleepHours));
  const prevSleep = average(values(between(logs, shiftIso(today, -13), shiftIso(today, -7)), (l) => l.sleepHours));
  const diff = avgSleep !== null && prevSleep !== null ? avgSleep - prevSleep : null;
  const sleepTrend =
    diff === null ? null : Math.abs(diff) < SLEEP_STABLE_HOURS ? 'stable' : diff > 0 ? 'up' : 'down';

  return { nights, avgSleep, usualFatigue, sleepTrend };
}

// ─── Anxiété ────────────────────────────────────────────────────────────────

/** Nombre de jours visibles sans défiler dans le suivi de l'anxiété, et base de la moyenne. */
export const ANXIETY_DAYS = 14;

export type AnxietyDay = { date: string; score: number | null };

export type AnxietyTrend = {
  /**
   * D'aujourd'hui jusqu'au premier jour noté (au moins `ANXIETY_DAYS` jours), du plus récent au plus ancien.
   * Vide si aucun score n'a jamais été noté.
   */
  days: AnxietyDay[];
  /** Score moyen sur les jours notés des `ANXIETY_DAYS` derniers jours. */
  avg: number | null;
};

export function anxietyTrend(logs: DailyLog[], today: string): AnxietyTrend {
  const first = logs.find((l) => l.anxietyScore != null && l.date <= today);
  if (!first) return { days: [], avg: null };

  const byDate = new Map(logs.map((l) => [l.date, l]));
  const count = Math.max(ANXIETY_DAYS, daysBetween(first.date, today) + 1);
  const days = Array.from({ length: count }, (_, i) => {
    const date = shiftIso(today, -i);
    return { date, score: byDate.get(date)?.anxietyScore ?? null };
  });
  const recent = between(logs, shiftIso(today, 1 - ANXIETY_DAYS), today);
  return { days, avg: average(values(recent, (l) => l.anxietyScore)) };
}

// ─── Rendez-vous planifiés ──────────────────────────────────────────────────

export type PlannedAgenda = {
  /** Rendez-vous non faits, en retard ou dans l'horizon, du plus proche au plus lointain. */
  planned: PlannedCheckup[];
  /** Date du premier rendez-vous au-delà de l'horizon, null s'il n'y en a pas. */
  nextLater: string | null;
};

export function plannedAgenda(checkups: PlannedCheckup[], today: string, horizon = HOME_HORIZON_DAYS): PlannedAgenda {
  const pending = checkups.filter((c) => !c.done).sort((a, b) => a.date.localeCompare(b.date));
  const inHorizon = (c: PlannedCheckup) => daysBetween(today, c.date) <= horizon;
  return {
    planned: pending.filter(inHorizon),
    nextLater: pending.find((c) => !inHorizon(c))?.date ?? null,
  };
}

// ─── Molécules à contrôler ──────────────────────────────────────────────────

export type MarkerToCheck = {
  reminder: RecheckReminder;
  /** Déjà couverte par une prise de sang planifiée non faite. */
  planned: boolean;
};

/**
 * Molécules suivies à contrôler dans l'horizon, en retard ou jamais dosées,
 * de la plus urgente à la moins urgente (ordre de `computeRecheckReminders`).
 */
export function markersToCheck(
  reminders: RecheckReminder[],
  checkups: PlannedCheckup[],
  horizon = HOME_HORIZON_DAYS
): MarkerToCheck[] {
  const plannedCodes = new Set(
    checkups.filter((c) => !c.done && c.kind === 'blood').flatMap((c) => c.markerCodes.map((code) => code.toLowerCase()))
  );
  return reminders
    .filter((r) => r.due || r.daysLeft === null || r.daysLeft <= horizon)
    .map((reminder) => ({ reminder, planned: plannedCodes.has(reminder.marker.code.toLowerCase()) }));
}
