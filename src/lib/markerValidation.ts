import { LabMarkerDefinition } from '../types';
import { normalizeSearch } from './labStatus';

export type MarkerFieldErrors = Partial<Record<'name' | 'min' | 'max' | 'unit', string>>;

/** Nombre saisi au clavier, virgule décimale acceptée. NaN si invalide. */
export function parseDecimal(text: string): number {
  const t = text.trim().replace(',', '.');
  return t ? Number(t) : NaN;
}

/**
 * Valide les champs communs d'une molécule (nom, cibles, unité).
 * `selfId` exclut la molécule éditée du contrôle de doublon de nom.
 */
export function validateMarkerFields(
  fields: { name: string; min: string; max: string; unit: string },
  markers: LabMarkerDefinition[],
  selfId?: string,
): { errors: MarkerFieldErrors; min: number; max: number } {
  const errors: MarkerFieldErrors = {};
  const name = fields.name.trim();
  const min = parseDecimal(fields.min);
  const max = parseDecimal(fields.max);

  if (!name) errors.name = 'Nom requis.';
  else if (markers.some((m) => m.id !== selfId && normalizeSearch(m.name) === normalizeSearch(name)))
    errors.name = selfId ? 'Une autre molécule porte déjà ce nom.' : 'Cette molécule existe déjà.';
  if (isNaN(min)) errors.min = 'Nombre requis.';
  if (isNaN(max)) errors.max = 'Nombre requis.';
  if (!errors.min && !errors.max && min > max) errors.max = 'Doit être ≥ au min.';
  if (!fields.unit.trim()) errors.unit = 'Unité requise.';

  return { errors, min, max };
}
