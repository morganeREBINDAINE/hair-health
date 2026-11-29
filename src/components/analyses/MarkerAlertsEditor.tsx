import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { addUniqueLabel } from '../../lib/analysisGroups';
import { normalizeSearch } from '../../lib/labStatus';
import { AppText, Chip, inputStyle } from '../ui';
import { Field } from './shared';

/**
 * Consignes de prélèvement d'une molécule, en texte libre.
 * Les consignes déjà enregistrées (sur n'importe quelle molécule) sont reproposées en un appui.
 */
export function MarkerAlertsEditor({
  value,
  onChange,
  known,
}: {
  value: string[];
  onChange: (alerts: string[]) => void;
  /** Consignes déjà connues, proposées si elles ne sont pas encore sélectionnées. */
  known: string[];
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedKeys = new Set(value.map(normalizeSearch));
  const suggestions = known.filter((a) => !selectedKeys.has(normalizeSearch(a)));

  const add = (text: string) => {
    const label = text.trim();
    if (!label) {
      setError('Écris la consigne à ajouter.');
      return;
    }
    // Une consigne déjà connue est reprise telle quelle pour éviter les variantes d'écriture
    const existing = known.find((a) => normalizeSearch(a) === normalizeSearch(label)) ?? label;
    onChange(addUniqueLabel(value, existing));
    setDraft('');
    setError(null);
  };

  const remove = (label: string) => onChange(value.filter((a) => a !== label));

  return (
    <Field label="Alertes de prélèvement" error={error}>
      {value.length > 0 ? (
        <View style={styles.chips}>
          {value.map((a) => (
            <Chip key={a} label={a} icon={X} selected onPress={() => remove(a)} />
          ))}
        </View>
      ) : (
        <AppText variant="bodySm" color={Palette.textMuted} style={styles.hint}>
          Aucune alerte : rien de particulier à prévoir pour cette molécule.
        </AppText>
      )}

      {suggestions.length > 0 && (
        <>
          <AppText variant="labelSm" color={Palette.textMuted} style={[styles.hint, { marginTop: 4 }]}>
            Déjà utilisées
          </AppText>
          <View style={styles.chips}>
            {suggestions.map((a) => (
              <Chip key={a} label={a} icon={Plus} onPress={() => add(a)} />
            ))}
          </View>
        </>
      )}

      <View style={styles.addRow}>
        <TextInput
          style={[inputStyle, { flex: 1 }]}
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            setError(null);
          }}
          onSubmitEditing={() => add(draft)}
          returnKeyType="done"
          placeholder="Ex : arrêter la biotine 3 jours avant"
          placeholderTextColor={Palette.textMuted}
        />
        <Pressable onPress={() => add(draft)} style={styles.addBtn} hitSlop={6} accessibilityLabel="Ajouter cette alerte">
          <Plus size={20} color={Palette.obsidian} />
        </Pressable>
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { paddingLeft: 8 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  addBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Palette.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
