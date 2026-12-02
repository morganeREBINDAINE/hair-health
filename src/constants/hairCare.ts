import { ItchAfterDelay, ItchMoment, ShampooType } from '../types';

/** Types de shampoing proposés dans le journal, dans l'ordre d'affichage. */
export const SHAMPOO_OPTIONS: { id: ShampooType; label: string }[] = [
  { id: 'bebe', label: 'Shampoing bébé' },
  { id: 'sans_sulfate', label: 'Sans sulfate' },
  { id: 'avec_sulfate', label: 'Avec sulfate' },
  { id: 'traitant', label: 'Traitant' },
];

export const shampooLabel = (type: ShampooType | null) => SHAMPOO_OPTIONS.find((o) => o.id === type)?.label ?? null;

/** Moments des démangeaisons proposés dans le journal, dans l'ordre d'affichage. */
export const ITCH_MOMENT_OPTIONS: { id: ItchMoment; label: string }[] = [
  { id: 'avant', label: 'Avant' },
  { id: 'pendant', label: 'Pendant' },
  { id: 'apres', label: 'Après' },
];

/** Délais proposés quand les démangeaisons surviennent après le lavage. */
export const ITCH_AFTER_DELAY_OPTIONS: { id: ItchAfterDelay; label: string }[] = [
  { id: 'moins_1h', label: '< 1h après' },
  { id: 'plus_1h', label: '+1h après' },
];

/** Résumé lisible des démangeaisons, ex : « Avant, Après (< 1h après) ». Null si aucune. */
export const itchSummary = (moments: ItchMoment[] | undefined, delay: ItchAfterDelay | null | undefined) => {
  if (!moments?.length) return null;
  return ITCH_MOMENT_OPTIONS.filter((o) => moments.includes(o.id))
    .map((o) => {
      if (o.id !== 'apres' || !delay) return o.label;
      const d = ITCH_AFTER_DELAY_OPTIONS.find((x) => x.id === delay)?.label;
      return d ? `${o.label} (${d})` : o.label;
    })
    .join(', ');
};
