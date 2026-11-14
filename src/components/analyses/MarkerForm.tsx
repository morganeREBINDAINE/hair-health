import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { actionError } from '../../lib/errors';
import { normalizeSearch } from '../../lib/labStatus';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { LabMarkerDefinition } from '../../types';
import { PillButton, inputStyle } from '../ui';
import { Field, sharedStyles } from './shared';

/** Code technique d'une molécule, dérivé de son nom. */
export function markerCodeFromName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, '_');
}

/**
 * Formulaire de création d'une molécule (nom, cibles fonctionnelles, unité, note).
 * Enregistre dans le cloud puis renvoie la liste à jour et la molécule créée.
 * À monter avec une `key` propre à chaque ouverture pour repartir d'un formulaire vierge.
 */
export function MarkerForm({
  markers,
  initialName = '',
  onSaved,
  onCancel,
}: {
  markers: LabMarkerDefinition[];
  initialName?: string;
  onSaved: (markers: LabMarkerDefinition[], created: LabMarkerDefinition) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [unit, setUnit] = useState('µg/L');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) return;
    const next: Record<string, string> = {};
    const minVal = parseFloat(min.replace(',', '.'));
    const maxVal = parseFloat(max.replace(',', '.'));
    const code = markerCodeFromName(name);
    if (!name.trim()) next.name = 'Nom requis.';
    else if (markers.some((m) => m.code === code || normalizeSearch(m.name) === normalizeSearch(name)))
      next.name = 'Cette molécule existe déjà.';
    if (!min.trim() || isNaN(minVal)) next.min = 'Nombre requis.';
    if (!max.trim() || isNaN(maxVal)) next.max = 'Nombre requis.';
    if (!next.min && !next.max && minVal > maxVal) next.max = 'Doit être ≥ au min.';
    if (!unit.trim()) next.unit = 'Unité requise.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const updated = await StorageService.saveLabMarker({
        id: `marker-${Date.now()}`,
        code,
        name: name.trim(),
        minFunctional: minVal,
        maxFunctional: maxVal,
        unit: unit.trim(),
        description: note.trim(),
        displayOrder: markers.length + 1,
      });
      const created = updated.find((m) => m.code === code);
      if (!created) throw new Error('Molécule introuvable après enregistrement');
      onSaved(updated, created);
    } catch (e) {
      console.error('[analyses] enregistrement molécule', e);
      Toast.error(actionError(e, 'enregistrer la molécule'));
    } finally {
      setSaving(false);
    }
  };

  const clearError = (key: string) => setErrors((e) => (e[key] ? { ...e, [key]: '' } : e));

  return (
    <>
      <Field label="Nom de la molécule / analyse" error={errors.name}>
        <TextInput
          style={inputStyle}
          value={name}
          onChangeText={(t) => {
            setName(t);
            clearError('name');
          }}
          placeholder="Ex : Ferritine, Zinc, TSH…"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <View style={sharedStyles.rowFields}>
        <Field label="Cible min." error={errors.min} style={{ flex: 1 }}>
          <TextInput
            style={inputStyle}
            keyboardType="numeric"
            value={min}
            onChangeText={(t) => {
              setMin(t);
              clearError('min');
            }}
            placeholder="70"
            placeholderTextColor={Palette.textMuted}
          />
        </Field>
        <Field label="Cible max." error={errors.max} style={{ flex: 1 }}>
          <TextInput
            style={inputStyle}
            keyboardType="numeric"
            value={max}
            onChangeText={(t) => {
              setMax(t);
              clearError('max');
            }}
            placeholder="120"
            placeholderTextColor={Palette.textMuted}
          />
        </Field>
      </View>
      <Field label="Unité de mesure" error={errors.unit}>
        <TextInput
          style={inputStyle}
          value={unit}
          onChangeText={(t) => {
            setUnit(t);
            clearError('unit');
          }}
          placeholder="µg/L, mUI/L, pg/mL…"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <Field label="Note (optionnel)">
        <TextInput
          style={[inputStyle, sharedStyles.multiline]}
          multiline
          value={note}
          onChangeText={setNote}
          placeholder="Ex : à doser à jeun…"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <View style={sharedStyles.rowFields}>
        <PillButton label="Annuler" variant="ghost" onPress={onCancel} disabled={saving} style={{ flex: 1 }} />
        <PillButton
          label="Enregistrer"
          icon={Check}
          onPress={handleSave}
          loading={saving}
          disabled={saving}
          style={{ flex: 1.4 }}
        />
      </View>
    </>
  );
}
