import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { addUniqueLabel } from '../../lib/analysisGroups';
import { normalizeSearch } from '../../lib/labStatus';
import { LabMarkerDefinition, LinkedAnalyses } from '../../types';
import { AppText, Chip, inputStyle } from '../ui';
import { Field } from './shared';

/**
 * Sélection des analyses liées : molécules existantes (prise de sang) et examens.
 * Les examens se choisissent parmi ceux déjà réalisés ou se créent de zéro.
 */
export function LinkedAnalysesPicker({
  markers,
  realizedExams,
  value,
  onChange,
  error,
}: {
  markers: LabMarkerDefinition[];
  /** Libellés des examens déjà réalisés (onglet Examens). */
  realizedExams: string[];
  value: LinkedAnalyses;
  onChange: (v: LinkedAnalyses) => void;
  error?: string | null;
}) {
  const [newExam, setNewExam] = useState('');
  const [examError, setExamError] = useState<string | null>(null);

  const toggleMarker = (code: string) => {
    const has = value.markerCodes.includes(code);
    onChange({ ...value, markerCodes: has ? value.markerCodes.filter((c) => c !== code) : [...value.markerCodes, code] });
  };

  const toggleExam = (label: string) => {
    const has = value.examLabels.includes(label);
    onChange({ ...value, examLabels: has ? value.examLabels.filter((l) => l !== label) : [...value.examLabels, label] });
  };

  // Examens proposés : déjà réalisés + ceux créés pour cette fiche
  const examOptions = value.examLabels.reduce(addUniqueLabel, realizedExams);

  const addExam = () => {
    const label = newExam.trim();
    if (!label) {
      setExamError("Indique le nom de l'examen à ajouter.");
      return;
    }
    // Un examen déjà proposé est simplement sélectionné, sans créer de doublon
    const existing = examOptions.find((l) => normalizeSearch(l) === normalizeSearch(label)) ?? label;
    if (!value.examLabels.includes(existing)) onChange({ ...value, examLabels: [...value.examLabels, existing] });
    setNewExam('');
    setExamError(null);
  };

  return (
    <>
      <Field label="Prise de sang : molécules à doser">
        {markers.length === 0 ? (
          <AppText variant="bodySm" color={Palette.textMuted} style={styles.hint}>
            {"Aucune molécule enregistrée : ajoute-en dans l'onglet Molécules."}
          </AppText>
        ) : (
          <View style={styles.chips}>
            {markers.map((m) => (
              <Chip
                key={m.id}
                label={m.name}
                selected={value.markerCodes.includes(m.code)}
                onPress={() => toggleMarker(m.code)}
              />
            ))}
          </View>
        )}
      </Field>

      <Field label="Examens" error={examError}>
        {examOptions.length > 0 ? (
          <View style={styles.chips}>
            {examOptions.map((label) => (
              <Chip key={label} label={label} selected={value.examLabels.includes(label)} onPress={() => toggleExam(label)} />
            ))}
          </View>
        ) : (
          <AppText variant="bodySm" color={Palette.textMuted} style={styles.hint}>
            Aucun examen réalisé pour le moment : crée-en un ci-dessous.
          </AppText>
        )}
        <View style={styles.addRow}>
          <TextInput
            style={[inputStyle, { flex: 1 }]}
            value={newExam}
            onChangeText={(t) => {
              setNewExam(t);
              setExamError(null);
            }}
            onSubmitEditing={addExam}
            returnKeyType="done"
            placeholder="Nouvel examen (ex : IRM hypophysaire)"
            placeholderTextColor={Palette.textMuted}
          />
          <Pressable onPress={addExam} style={styles.addBtn} hitSlop={6} accessibilityLabel="Ajouter cet examen">
            <Plus size={20} color={Palette.obsidian} />
          </Pressable>
        </View>
      </Field>

      {error ? (
        <AppText variant="bodySm" color={Palette.coralDeep} style={styles.hint}>
          {error}
        </AppText>
      ) : null}
    </>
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
