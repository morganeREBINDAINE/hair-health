import { Check, Settings2 } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { knownMarkerAlerts } from '../../lib/analysisGroups';
import { actionError } from '../../lib/errors';
import { OUT_OF_RANGE_RECHECK_MONTHS } from '../../lib/labStatus';
import { MarkerFieldErrors, validateMarkerFields } from '../../lib/markerValidation';
import { formatDecimal, toCommaInput } from '../../lib/numbers';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { LabMarkerDefinition } from '../../types';
import { AppText, Chip, PillButton, inputStyle } from '../ui';
import { MarkerAlertsEditor } from './MarkerAlertsEditor';
import { BottomSheet, Field, sharedStyles } from './shared';

type Frequency = 'none' | '6' | '12';

const FREQUENCIES: { id: Frequency; label: string }[] = [
  { id: 'none', label: 'Aucun suivi' },
  { id: '6', label: '6 mois' },
  { id: '12', label: '1 an' },
];

/**
 * Réglages d'une molécule : nom, cibles fonctionnelles, unité, note, alertes de prélèvement
 * et fréquence des rappels de contrôle. Le code technique est conservé : planifications,
 * bilans et pathologies qui la référencent restent liés.
 * À monter avec une `key` propre à chaque ouverture : l'état initial vient des props.
 */
export function MarkerSettingsSheet({
  visible,
  onClose,
  marker,
  markers,
  onMarkersChange,
}: {
  visible: boolean;
  onClose: () => void;
  marker: LabMarkerDefinition;
  markers: LabMarkerDefinition[];
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
}) {
  const [name, setName] = useState(marker.name);
  const [min, setMin] = useState(formatDecimal(marker.minFunctional));
  const [max, setMax] = useState(formatDecimal(marker.maxFunctional));
  const [unit, setUnit] = useState(marker.unit);
  const [note, setNote] = useState(marker.description ?? '');
  const [frequency, setFrequency] = useState<Frequency>(
    marker.recheckMonths ? (String(marker.recheckMonths) as Frequency) : 'none',
  );
  const [alerts, setAlerts] = useState<string[]>(marker.alerts ?? []);
  const [errors, setErrors] = useState<MarkerFieldErrors>({});
  const [saving, setSaving] = useState(false);

  const clearError = (key: keyof MarkerFieldErrors) => setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));

  const save = async () => {
    if (saving) return;
    const { errors: next, min: minVal, max: maxVal } = validateMarkerFields({ name, min, max, unit }, markers, marker.id);
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const recheckMonths = frequency === 'none' ? null : (Number(frequency) as 6 | 12);
      onMarkersChange(
        await StorageService.saveLabMarker({
          ...marker,
          name: name.trim(),
          minFunctional: minVal,
          maxFunctional: maxVal,
          unit: unit.trim(),
          description: note.trim(),
          recheckMonths,
          alerts,
        }),
      );
      onClose();
    } catch (e) {
      console.error('[marker] réglages', e);
      Toast.error(actionError(e, 'enregistrer les réglages'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      // Fermeture bloquée pendant l'enregistrement : on attend la réponse du cloud
      onClose={saving ? () => {} : onClose}
      icon={Settings2}
      title="Réglages"
      subtitle={marker.name}>
      <Field label="Nom de la molécule" error={errors.name}>
        <TextInput
          style={inputStyle}
          value={name}
          onChangeText={(t) => {
            setName(t);
            clearError('name');
          }}
          placeholder="Ex : Ferritine"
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

      <View style={{ gap: 6 }}>
        <MarkerAlertsEditor value={alerts} onChange={setAlerts} known={knownMarkerAlerts(markers)} />
        <AppText variant="bodySm" color={Palette.textMuted} style={{ paddingLeft: 8 }}>
          Les alertes s&apos;affichent quand tu planifies une prise de sang avec cette molécule.
        </AppText>
      </View>

      <Field label="Rappel de contrôle">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
          {FREQUENCIES.map((f) => (
            <Chip key={f.id} label={f.label} selected={frequency === f.id} onPress={() => setFrequency(f.id)} />
          ))}
        </View>
        <AppText variant="bodySm" color={Palette.textMuted} style={{ paddingLeft: 8 }}>
          {frequency === 'none'
            ? "Pas de rappel sur l'accueil pour cette molécule."
            : `Dans la norme : contrôle tous les ${frequency === '12' ? 'ans' : '6 mois'}. Hors norme : tous les ${OUT_OF_RANGE_RECHECK_MONTHS} mois.`}
        </AppText>
      </Field>

      <PillButton label="Enregistrer" icon={Check} onPress={save} loading={saving} disabled={saving} />
    </BottomSheet>
  );
}
