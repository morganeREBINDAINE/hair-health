import React, { useState } from 'react';
import { View, TextInput, Alert, StyleSheet, Pressable } from 'react-native';
import * as Crypto from 'expo-crypto';
import { DOT_DECIMAL_ERROR, formatDecimal, parseDecimal, toCommaInput } from '../../lib/numbers';
import { Check, Syringe, X } from 'lucide-react-native';
import { LabMarkerDefinition, LabTest, PlannedCheckup } from '../../types';
import { StorageService } from '../../services/storageService';
import { Palette, Radius } from '../../constants/theme';
import { AppText, PillButton, inputStyle } from '../ui';
import { todayIso } from '../../lib/dates';
import { Toast } from '../../lib/toast';
import { actionError } from '../../lib/errors';
import { BottomSheet, DateField, Field, sharedStyles } from './shared';
import { MarkerSearch } from './MarkerSearch';

/**
 * Saisie / modification d'une prise de sang.
 * À monter avec une `key` propre à chaque ouverture : l'état initial vient des props.
 * `fromPlan` : planification réalisée, supprimée une fois le bilan enregistré.
 */
export function BloodTestSheet({
  visible,
  onClose,
  markers,
  editing,
  fromPlan,
  onTestsChange,
  onCheckupsChange,
  onMarkersChange,
}: {
  visible: boolean;
  onClose: () => void;
  markers: LabMarkerDefinition[];
  /** Appelé avec la liste à jour après la création d'une molécule depuis la fiche. */
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
  editing: LabTest | null;
  fromPlan: PlannedCheckup | null;
  onTestsChange: (tests: LabTest[]) => void;
  onCheckupsChange?: (checkups: PlannedCheckup[]) => void;
}) {
  const today = todayIso();
  const [date, setDate] = useState(editing?.date ?? (fromPlan && fromPlan.date <= today ? fromPlan.date : today));
  const [notes, setNotes] = useState(editing?.notes ?? fromPlan?.note ?? '');
  const [values, setValues] = useState<Record<string, string>>(
    editing ? Object.fromEntries(Object.entries(editing.values).map(([id, v]) => [id, formatDecimal(v)])) : {},
  );
  // Molécules affichées dans le formulaire, dans l'ordre d'ajout :
  // celles déjà mesurées (modification) ou prévues (planification), puis celles ajoutées par recherche
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (editing) return markers.filter((m) => editing.values[m.id] !== undefined).map((m) => m.id);
    const planned = new Set((fromPlan?.markerCodes ?? []).map((c) => c.toLowerCase()));
    return markers.filter((m) => planned.has(m.code.toLowerCase())).map((m) => m.id);
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const markerMap = new Map(markers.map((m) => [m.id, m]));
  const formMarkers = selectedIds.map((id) => markerMap.get(id)).filter((m): m is LabMarkerDefinition => !!m);

  const addMarker = (m: LabMarkerDefinition) => {
    setFormError(null);
    setSelectedIds((ids) => (ids.includes(m.id) ? ids : [...ids, m.id]));
  };

  const removeMarker = (id: string) => {
    setSelectedIds((ids) => ids.filter((i) => i !== id));
    setValues(({ [id]: _removed, ...rest }) => rest);
  };

  const handleSave = async () => {
    const numeric: Record<string, number> = {};
    if (editing) {
      // Conserve les valeurs de molécules supprimées depuis
      Object.entries(editing.values).forEach(([id, v]) => {
        if (!markerMap.has(id)) numeric[id] = v;
      });
    }
    const invalid: string[] = [];
    let dotUsed = false;
    Object.entries(values).forEach(([markerId, raw]) => {
      if (raw.trim() === '' || !selectedIds.includes(markerId)) return;
      const { value, error } = parseDecimal(raw);
      if (value === null) {
        invalid.push(markerMap.get(markerId)?.name ?? markerId);
        if (error === DOT_DECIMAL_ERROR) dotUsed = true;
      } else numeric[markerId] = value;
    });
    if (invalid.length) {
      setFormError(`${dotUsed ? DOT_DECIMAL_ERROR : 'Valeur non numérique.'} À corriger : ${invalid.join(', ')}.`);
      return;
    }
    if (Object.keys(numeric).length === 0) {
      setFormError("Saisis au moins une valeur d'analyse.");
      return;
    }
    setFormError(null);

    setSaving(true);
    try {
      onTestsChange(
        await StorageService.saveLabTest({
          id: editing?.id ?? `test-${Crypto.randomUUID()}`,
          date,
          notes: notes.trim(),
          values: numeric,
        }),
      );
    } catch (e) {
      console.error('[analyses] enregistrement prise de sang', e);
      Toast.error(actionError(e, 'enregistrer le bilan'));
      setSaving(false);
      return;
    }

    if (fromPlan) {
      try {
        // Le rendez-vous est réalisé : on ne garde que le résultat
        onCheckupsChange?.(await StorageService.deletePlannedCheckup(fromPlan.id));
      } catch (e) {
        console.error('[analyses] suppression planification réalisée', e);
        Toast.error(`Bilan enregistré, mais ${actionError(e, 'retirer le rendez-vous').toLowerCase()}`);
      }
    }

    setSaving(false);
    onClose();
    Alert.alert('Succès', editing ? 'Bilan de prise de sang modifié.' : 'Bilan de prise de sang enregistré.');
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      icon={Syringe}
      title={editing ? 'Modifier la prise de sang' : 'Saisir une prise de sang'}
      subtitle="Ajoute les molécules dosées puis leur valeur">
      <DateField label="Date de la prise de sang" value={date} onChange={setDate} mode="past" />
      <Field label="Notes / contexte">
        <TextInput
          style={inputStyle}
          value={notes}
          onChangeText={setNotes}
          placeholder="Ex : contrôle après 3 mois de cure"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <Field label="Molécules dosées">
        <View style={{ gap: 8 }}>
          {formMarkers.map((m) => (
            <View key={m.id} style={styles.inputRow}>
              <View style={{ flex: 1 }}>
                <AppText variant="labelMd">{m.name}</AppText>
                <AppText variant="bodySm" color={Palette.textMuted}>
                  Cible {formatDecimal(m.minFunctional)}–{formatDecimal(m.maxFunctional)} {m.unit}
                </AppText>
              </View>
              <TextInput
                style={styles.valueInput}
                keyboardType="decimal-pad"
                placeholder={m.unit}
                placeholderTextColor={Palette.textMuted}
                value={values[m.id] || ''}
                onChangeText={(val) => {
                  setFormError(null);
                  setValues((prev) => ({ ...prev, [m.id]: toCommaInput(val) }));
                }}
              />
              <Pressable
                onPress={() => removeMarker(m.id)}
                style={sharedStyles.roundBtn}
                hitSlop={6}
                accessibilityLabel={`Retirer ${m.name}`}>
                <X size={16} color={Palette.text} />
              </Pressable>
            </View>
          ))}
          <MarkerSearch
            markers={markers}
            isSelected={(m) => selectedIds.includes(m.id)}
            onPick={addMarker}
            onMarkersChange={onMarkersChange}
          />
        </View>
      </Field>
      {formError ? (
        <AppText variant="bodySm" color={Palette.coralDeep} style={{ textAlign: 'center' }}>
          {formError}
        </AppText>
      ) : null}
      <PillButton
        label={editing ? 'Enregistrer les modifications' : 'Enregistrer le bilan'}
        icon={Check}
        onPress={handleSave}
        loading={saving}
        disabled={saving}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.card,
    borderRadius: Radius.lg,
    padding: 12,
  },
  valueInput: {
    width: 92,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: Palette.containerLow,
    paddingHorizontal: 14,
    fontSize: 14,
    color: Palette.text,
    textAlign: 'center',
  },
});
