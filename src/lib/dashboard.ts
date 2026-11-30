// Calculs de l'accueil : fonctions pures, sans affichage, à partir des données déjà chargées.

import { FATIGUE_OPTIONS } from '../constants/fatigue';
import { DailyLog, FatigueLevel, PlannedCheckup } from '../types';
import { hasFlow } from './cycle';
import { dayShort, daysBetween, shiftIso } from './dates';
import type { RecheckReminder } from './labStatus';

/** Horizon des rendez-vous planifiés et des molécules à contrôler affichés sur l'accueil. */
export const HOME_HORIZON_DAYS = 30;

/** Nombre de saisies de chute affichées dans le graphique. */
export const HAIR_CHART_POINTS = 8;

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

export type HairChartPoint = { value: number; label: string; menstrual: boolean };

/** Dernières estimations de chute (journaux triés par date croissante). */
export function hairChartPoints(logs: DailyLog[], count = HAIR_CHART_POINTS): HairChartPoint[] {
  return logs
    .filter((l) => l.hairLossAmount != null)
    .slice(-count)
    .map((l) => ({
      value: l.hairLossAmount as number,
      label: `${l.date.slice(8)}/${l.date.slice(5, 7)}`,
      menstrual: hasFlow(l),
    }));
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

/** Nombre de jours affichés dans le suivi de l'anxiété de l'accueil. */
export const ANXIETY_DAYS = 14;

export type AnxietyDay = { date: string; label: string; score: number | null };

export type AnxietyTrend = {
  /** Les `ANXIETY_DAYS` derniers jours, aujourd'hui compris (score noté dans le journal, 0 à 10). */
  days: AnxietyDay[];
  /** Score moyen sur les jours notés de la période. */
  avg: number | null;
};

export function anxietyTrend(logs: DailyLog[], today: string, count = ANXIETY_DAYS): AnxietyTrend {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const days = Array.from({ length: count }, (_, i) => {
    const date = shiftIso(today, i - (count - 1));
    return { date, label: date.slice(8), score: byDate.get(date)?.anxietyScore ?? null };
  });
  return { days, avg: average(days.flatMap((d) => (d.score === null ? [] : [d.score]))) };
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
