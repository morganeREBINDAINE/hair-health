import { Check, Settings2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Palette } from '../../constants/theme';
import { knownMarkerAlerts } from '../../lib/analysisGroups';
import { actionError } from '../../lib/errors';
import { OUT_OF_RANGE_RECHECK_MONTHS } from '../../lib/labStatus';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { LabMarkerDefinition } from '../../types';
import { AppText, PillButton, Segmented } from '../ui';
import { MarkerAlertsEditor } from './MarkerAlertsEditor';
import { BottomSheet, Field } from './shared';

type Frequency = 'none' | '6' | '12';

/**
 * Réglages d'une molécule : fréquence des rappels de contrôle et alertes de prélèvement.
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
  const [frequency, setFrequency] = useState<Frequency>(
    marker.recheckMonths ? (String(marker.recheckMonths) as Frequency) : 'none',
  );
  const [alerts, setAlerts] = useState<string[]>(marker.alerts ?? []);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const recheckMonths = frequency === 'none' ? null : (Number(frequency) as 6 | 12);
      onMarkersChange(await StorageService.saveLabMarker({ ...marker, recheckMonths, alerts }));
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
      <Field label="Rappel de contrôle">
        <View style={{ gap: 8 }}>
          <Segmented
            options={[
              { id: 'none', label: 'Aucun suivi' },
              { id: '6', label: '6 mois' },
              { id: '12', label: '1 an' },
            ]}
            value={frequency}
            onChange={setFrequency}
          />
          <AppText variant="bodySm" color={Palette.textMuted} style={{ paddingLeft: 8 }}>
            {frequency === 'none'
              ? "Pas de rappel sur l'accueil pour cette molécule."
              : `Dans la norme : contrôle tous les ${frequency === '12' ? 'ans' : '6 mois'}. Hors norme : tous les ${OUT_OF_RANGE_RECHECK_MONTHS} mois.`}
          </AppText>
        </View>
      </Field>
      <MarkerAlertsEditor value={alerts} onChange={setAlerts} known={knownMarkerAlerts(markers)} />
      <AppText variant="bodySm" color={Palette.textMuted} style={{ paddingLeft: 8 }}>
        Les alertes s&apos;affichent quand tu planifies une prise de sang avec cette molécule.
      </AppText>
      <PillButton label="Enregistrer" icon={Check} onPress={save} loading={saving} disabled={saving} />
    </BottomSheet>
  );
}
