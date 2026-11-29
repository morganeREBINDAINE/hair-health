import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { normalizeSearch } from '../../lib/labStatus';
import { LabMarkerDefinition } from '../../types';
import { SearchField } from '../SearchField';
import { AppText, Card, Chip, PillButton } from '../ui';
import { MarkerForm } from './MarkerForm';

/** Nombre minimal de caractères avant de lancer la recherche. */
export const MIN_MARKER_QUERY = 2;

/**
 * Recherche de molécule : rien n'est affiché avant 2 caractères ; sans résultat,
 * propose de créer la molécule sur place (elle est alors choisie).
 */
export function MarkerSearch({
  markers,
  isSelected,
  onPick,
  onMarkersChange,
}: {
  markers: LabMarkerDefinition[];
  isSelected: (m: LabMarkerDefinition) => boolean;
  onPick: (m: LabMarkerDefinition) => void;
  /** Appelé avec la liste à jour après la création d'une molécule. */
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
}) {
  const [query, setQuery] = useState('');
  // `session` sert de key au formulaire de création pour repartir d'un état vierge
  const [creating, setCreating] = useState<{ session: number; name: string } | null>(null);

  const q = normalizeSearch(query);
  const searching = q.length >= MIN_MARKER_QUERY;
  // Les molécules masquées restent trouvables, comme dans l'onglet Molécules
  const results = searching
    ? markers
        .filter((m) => normalizeSearch(m.name).includes(q) || normalizeSearch(m.code).includes(q))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }))
    : [];

  const pick = (m: LabMarkerDefinition) => {
    onPick(m);
    setQuery('');
  };

  const startCreating = () => setCreating((c) => ({ session: (c?.session ?? 0) + 1, name: query.trim() }));

  if (creating) {
    return (
      <Card style={styles.createCard}>
        <AppText variant="labelMd">Nouvelle molécule</AppText>
        <MarkerForm
          key={creating.session}
          markers={markers}
          initialName={creating.name}
          onCancel={() => setCreating(null)}
          onSaved={(updated, created) => {
            onMarkersChange(updated);
            setCreating(null);
            pick(created);
          }}
        />
      </Card>
    );
  }

  return (
    <>
      <SearchField value={query} onChange={setQuery} placeholder="Rechercher une molécule" />
      {!searching ? (
        <AppText variant="bodySm" color={Palette.textMuted} style={styles.hint}>
          Tape au moins {MIN_MARKER_QUERY} lettres pour trouver une molécule.
        </AppText>
      ) : results.length > 0 ? (
        <View style={styles.chips}>
          {results.map((m) => {
            const selected = isSelected(m);
            return (
              <Chip key={m.id} label={m.name} icon={selected ? undefined : Plus} selected={selected} onPress={() => pick(m)} />
            );
          })}
        </View>
      ) : (
        <View style={styles.empty}>
          <AppText variant="bodySm" color={Palette.textMuted} style={styles.hint}>
            Aucune molécule ne correspond à « {query.trim()} ».
          </AppText>
          <PillButton label={`Créer « ${query.trim()} »`} icon={Plus} variant="lime" compact onPress={startCreating} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { paddingLeft: 8 },
  empty: { gap: 8 },
  createCard: { gap: 12, borderWidth: 1, borderColor: Palette.lime },
});
