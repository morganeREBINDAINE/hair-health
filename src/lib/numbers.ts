/**
 * Nombres décimaux à la française : la virgule est le seul séparateur décimal accepté
 * à la saisie et utilisé à l'affichage.
 */

/** Message affiché quand une saisie contient un point décimal. */
export const DOT_DECIMAL_ERROR = 'Utilise une virgule (ex : 9,10).';

/** Saisie décimale valide : chiffres, virgule optionnelle suivie de chiffres, signe moins accepté. */
const DECIMAL_RE = /^-?\d+(,\d+)?$/;

/** Un nombre écrit avec un point décimal (« 1.5 ») dans un texte libre. */
const DOT_NUMBER_RE = /\d\.\d/;

/**
 * À brancher sur `onChangeText` des champs numériques : remplace le point par une virgule
 * pendant la frappe (certains claviers Android n'affichent que le point).
 */
export function toCommaInput(text: string): string {
  return text.replace(/\./g, ',');
}

export type DecimalParse = { value: number | null; error?: string };

/**
 * Lit un nombre saisi. Refuse le point décimal et tout format autre que « 12 » ou « 9,10 ».
 * `emptyError` : message si le champ est vide (sinon valeur null sans erreur).
 */
export function parseDecimal(text: string, emptyError?: string): DecimalParse {
  const t = text.trim();
  if (!t) return emptyError ? { value: null, error: emptyError } : { value: null };
  if (t.includes('.')) return { value: null, error: DOT_DECIMAL_ERROR };
  if (!DECIMAL_RE.test(t)) return { value: null, error: 'Nombre invalide.' };
  return { value: Number(t.replace(',', '.')) };
}

/** Affiche un nombre avec une virgule décimale (« 9.1 » → « 9,1 »). */
export function formatDecimal(n: number): string {
  return String(n).replace('.', ',');
}

/**
 * À brancher sur `onChangeText` des champs texte libres (dosages) : « 1.5 mg » devient
 * « 1,5 mg » pendant la frappe. Les autres points (abréviations…) sont conservés.
 */
export function toCommaDecimals(text: string): string {
  return text.replace(/(\d)\.(?=\d)/g, '$1,');
}

/** Vrai si un texte libre (ex. dosage) contient un nombre écrit avec un point décimal. */
export function hasDotDecimal(text: string): boolean {
  return DOT_NUMBER_RE.test(text);
}
