import { Check, Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { Palette } from '../../constants/theme';
import { actionError } from '../../lib/errors';
import { normalizeSearch } from '../../lib/labStatus';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { LabMarkerDefinition } from '../../types';
import { AppText, PillButton, inputStyle } from '../ui';
import { BottomSheet, Field } from './shared';

/**
 * Renommage d'une molécule. Le code technique est conservé : planifications,
 * bilans et pathologies qui la référencent restent liés.
 * À monter avec une `key` propre à chaque ouverture.
 */
export function MarkerRenameSheet({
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
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Nom requis.');
      return;
    }
    if (markers.some((m) => m.id !== marker.id && normalizeSearch(m.name) === normalizeSearch(trimmed))) {
      setError('Une autre molécule porte déjà ce nom.');
      return;
    }
    if (trimmed === marker.name) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      onMarkersChange(await StorageService.saveLabMarker({ ...marker, name: trimmed }));
      onClose();
    } catch (e) {
      console.error('[marker] renommage', e);
      Toast.error(actionError(e, 'renommer la molécule'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={saving ? () => {} : onClose}
      icon={Pencil}
      title="Renommer la molécule"
      subtitle={marker.name}>
      <Field label="Nom de la molécule" error={error}>
        <TextInput
          style={inputStyle}
          value={name}
          onChangeText={(t) => {
            setName(t);
            setError(null);
          }}
          onSubmitEditing={save}
          returnKeyType="done"
          autoFocus
          placeholder="Ex : Ferritine"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <AppText variant="bodySm" color={Palette.textMuted} style={{ paddingLeft: 8 }}>
        Les résultats et planifications existants restent associés à cette molécule.
      </AppText>
      <PillButton label="Enregistrer" icon={Check} onPress={save} loading={saving} disabled={saving} />
    </BottomSheet>
  );
}
