import * as Crypto from 'expo-crypto';
import { LabMarkerDefinition, LinkedAnalyses, MedicalExam, PlannedCheckup } from '../types';
import { normalizeSearch } from './labStatus';

/** Nom lisible d'une molécule à partir de son code (le code sert de repli si la molécule a été supprimée). */
export function markerName(code: string, markers: LabMarkerDefinition[]): string {
  return markers.find((m) => m.code.toLowerCase() === code.toLowerCase())?.name ?? code;
}

/** Ajoute un libellé à une liste sans doublon (comparaison insensible à la casse et aux accents). */
export function addUniqueLabel(list: string[], label: string): string[] {
  const key = normalizeSearch(label);
  return list.some((l) => normalizeSearch(l) === key) ? list : [...list, label];
}

/** Examens déjà réalisés (onglet Examens), sans doublon, triés par ordre alphabétique. */
export function realizedExamLabels(exams: MedicalExam[]): string[] {
  return exams
    .reduce<string[]>((acc, e) => (e.title.trim() ? addUniqueLabel(acc, e.title.trim()) : acc), [])
    .sort((a, b) => a.localeCompare(b, 'fr'));
}

/** Vrai si l'un des textes contient la recherche (insensible à la casse et aux accents). */
export function matchesSearch(texts: string[], query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  return texts.some((t) => normalizeSearch(t).includes(q));
}

/** Textes interrogés par la recherche : champs libres + noms des molécules + examens. */
export function searchableTexts(
  fields: string[],
  linked: LinkedAnalyses,
  markers: LabMarkerDefinition[],
): string[] {
  return [...fields, ...linked.markerCodes.map((c) => markerName(c, markers)), ...linked.examLabels];
}

/**
 * Planifications créées en un clic depuis une pathologie ou un bilan :
 * une prise de sang regroupant toutes les molécules, puis un examen planifié par examen lié.
 */
export function buildCheckups(linked: LinkedAnalyses, date: string, note: string): PlannedCheckup[] {
  const items: PlannedCheckup[] = [];
  if (linked.markerCodes.length > 0) {
    items.push({
      id: Crypto.randomUUID(),
      kind: 'blood',
      date,
      markerCodes: [...linked.markerCodes],
      examLabel: '',
      note,
      done: false,
    });
  }
  for (const label of linked.examLabels) {
    items.push({ id: Crypto.randomUUID(), kind: 'exam', date, markerCodes: [], examLabel: label, note, done: false });
  }
  return items;
}

/** Consignes proposées tant qu'aucune n'a été enregistrée. */
export const DEFAULT_MARKER_ALERTS = ['À jeun', 'À distance de la biotine', 'Le matin'];

/** Consignes de prélèvement des molécules d'un bilan, sans doublon, dans l'ordre des molécules. */
export function checkupAlerts(codes: string[], markers: LabMarkerDefinition[]): string[] {
  const wanted = new Set(codes.map((c) => c.toLowerCase()));
  return markers
    .filter((m) => wanted.has(m.code.toLowerCase()))
    .flatMap((m) => m.alerts ?? [])
    .reduce<string[]>((acc, a) => (a.trim() ? addUniqueLabel(acc, a.trim()) : acc), []);
}

/** Consignes déjà enregistrées sur une molécule (et suggestions par défaut), triées, pour être reproposées. */
export function knownMarkerAlerts(markers: LabMarkerDefinition[]): string[] {
  return [...DEFAULT_MARKER_ALERTS, ...markers.flatMap((m) => m.alerts ?? [])]
    .reduce<string[]>((acc, a) => (a.trim() ? addUniqueLabel(acc, a.trim()) : acc), [])
    .sort((a, b) => a.localeCompare(b, 'fr'));
}
