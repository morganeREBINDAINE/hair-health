import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { actionError } from '../../lib/errors';
import { validateMarkerFields } from '../../lib/markerValidation';
import { toCommaInput } from '../../lib/numbers';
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
    const { errors: fieldErrors, min: minVal, max: maxVal } = validateMarkerFields({ name, min, max, unit }, markers);
    const next: Record<string, string> = { ...fieldErrors };
    const code = markerCodeFromName(name);
    if (!next.name && markers.some((m) => m.code === code)) next.name = 'Cette molécule existe déjà.';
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
            keyboardType="decimal-pad"
            value={min}
            onChangeText={(t) => {
              setMin(toCommaInput(t));
              clearError('min');
            }}
            placeholder="70"
            placeholderTextColor={Palette.textMuted}
          />
        </Field>
        <Field label="Cible max." error={errors.max} style={{ flex: 1 }}>
          <TextInput
            style={inputStyle}
            keyboardType="decimal-pad"
            value={max}
            onChangeText={(t) => {
              setMax(toCommaInput(t));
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
