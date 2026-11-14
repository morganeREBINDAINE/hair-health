import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { markerName } from '../../lib/analysisGroups';
import { normalizeSearch } from '../../lib/labStatus';
import { LabMarkerDefinition } from '../../types';
import { SearchField } from '../SearchField';
import { AppText, Card, Chip, PillButton } from '../ui';
import { MarkerForm } from './MarkerForm';
import { Field } from './shared';

/** Nombre minimal de caractères avant de lancer la recherche. */
const MIN_QUERY = 2;

/**
 * Sélection de molécules par recherche : les molécules choisies s'affichent en chips
 * (appui = retrait), la recherche démarre à 2 caractères et, sans résultat,
 * propose de créer la molécule directement (elle est alors sélectionnée).
 */
export function MarkerPicker({
  label,
  markers,
  value,
  onChange,
  onMarkersChange,
  error,
}: {
  label: string;
  markers: LabMarkerDefinition[];
  /** Codes des molécules sélectionnées. */
  value: string[];
  onChange: (codes: string[]) => void;
  /** Appelé avec la liste à jour après la création d'une molécule. */
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
  error?: string | null;
}) {
  const [query, setQuery] = useState('');
  // `session` sert de key au formulaire de création pour repartir d'un état vierge
  const [creating, setCreating] = useState<{ session: number; name: string } | null>(null);

  const q = normalizeSearch(query);
  const searching = q.length >= MIN_QUERY;
  // Les molécules masquées restent trouvables, comme dans l'onglet Molécules
  const results = searching
    ? markers.filter((m) => normalizeSearch(m.name).includes(q) || normalizeSearch(m.code).includes(q))
    : [];

  const toggle = (code: string) => {
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code]);
  };

  const pick = (code: string) => {
    toggle(code);
    setQuery('');
  };

  const startCreating = () => setCreating((c) => ({ session: (c?.session ?? 0) + 1, name: query.trim() }));

  return (
    <Field label={label} error={error}>
      {value.length > 0 && (
        <View style={styles.chips}>
          {value.map((code) => (
            <Chip
              key={code}
              label={markerName(code, markers)}
              icon={X}
              selected
              onPress={() => toggle(code)}
            />
          ))}
        </View>
      )}

      {creating ? (
        <Card style={styles.createCard}>
          <AppText variant="labelMd">Nouvelle molécule</AppText>
          <MarkerForm
            key={creating.session}
            markers={markers}
            initialName={creating.name}
            onCancel={() => setCreating(null)}
            onSaved={(updated, created) => {
              onMarkersChange(updated);
              if (!value.includes(created.code)) onChange([...value, created.code]);
              setCreating(null);
              setQuery('');
            }}
          />
        </Card>
      ) : (
        <>
          <SearchField value={query} onChange={setQuery} placeholder="Rechercher une molécule" />
          {!searching ? (
            <AppText variant="bodySm" color={Palette.textMuted} style={styles.hint}>
              Tape au moins {MIN_QUERY} lettres pour trouver une molécule.
            </AppText>
          ) : results.length > 0 ? (
            <View style={styles.chips}>
              {results.map((m) => (
                <Chip
                  key={m.id}
                  label={m.name}
                  icon={value.includes(m.code) ? undefined : Plus}
                  selected={value.includes(m.code)}
                  onPress={() => pick(m.code)}
                />
              ))}
            </View>
          ) : (
            <View style={styles.empty}>
              <AppText variant="bodySm" color={Palette.textMuted} style={styles.hint}>
                Aucune molécule ne correspond à « {query.trim()} ».
              </AppText>
              <PillButton
                label={`Créer « ${query.trim()} »`}
                icon={Plus}
                variant="lime"
                compact
                onPress={startCreating}
              />
            </View>
          )}
        </>
      )}
    </Field>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { paddingLeft: 8 },
  empty: { gap: 8 },
  createCard: { gap: 12, borderWidth: 1, borderColor: Palette.lime },
});
