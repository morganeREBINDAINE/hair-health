import { X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { markerName } from '../../lib/analysisGroups';
import { LabMarkerDefinition } from '../../types';
import { Chip } from '../ui';
import { MarkerSearch } from './MarkerSearch';
import { Field } from './shared';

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
  const toggle = (code: string) => {
    onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code]);
  };

  return (
    <Field label={label} error={error}>
      {value.length > 0 && (
        <View style={styles.chips}>
          {value.map((code) => (
            <Chip key={code} label={markerName(code, markers)} icon={X} selected onPress={() => toggle(code)} />
          ))}
        </View>
      )}
      <MarkerSearch
        markers={markers}
        isSelected={(m) => value.includes(m.code)}
        onPick={(m) => toggle(m.code)}
        onMarkersChange={onMarkersChange}
      />
    </Field>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
