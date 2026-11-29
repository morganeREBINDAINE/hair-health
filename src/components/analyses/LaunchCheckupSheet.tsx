import { router } from 'expo-router';
import { CalendarPlus, Droplets, ScanLine } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Palette } from '../../constants/theme';
import { buildCheckups, checkupAlerts, markerName } from '../../lib/analysisGroups';
import { todayIso } from '../../lib/dates';
import { actionError } from '../../lib/errors';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { LabMarkerDefinition, LinkedAnalyses } from '../../types';
import { AppText, PillButton } from '../ui';
import { CheckupAlerts } from './CheckupAlerts';
import { BottomSheet, DateField, sharedStyles } from './shared';

/**
 * Lancement en un clic : planifie la prise de sang (toutes les molécules) et chaque examen lié à la même date.
 * Les planifications sont créées en une seule requête puis l'onglet « À planifier » correspondant s'ouvre.
 * À monter avec une `key` propre à chaque ouverture.
 */
export function LaunchCheckupSheet({
  visible,
  onClose,
  title,
  source,
  linked,
  markers,
}: {
  visible: boolean;
  onClose: () => void;
  /** Nom de la pathologie ou du bilan, repris dans la note des planifications. */
  title: string;
  source: 'Pathologie' | 'Bilan';
  linked: LinkedAnalyses;
  markers: LabMarkerDefinition[];
}) {
  const [date, setDate] = useState(todayIso());
  const [saving, setSaving] = useState(false);

  const hasBlood = linked.markerCodes.length > 0;
  const count = (hasBlood ? 1 : 0) + linked.examLabels.length;

  const launch = async () => {
    setSaving(true);
    try {
      await StorageService.savePlannedCheckups(buildCheckups(linked, date, `${source} : ${title}`));
      onClose();
      router.navigate({ pathname: '/analyses', params: { tab: hasBlood ? 'tests' : 'exams', view: 'planned' } });
    } catch (e) {
      console.error('[analyses] lancement des analyses', e);
      Toast.error(actionError(e, 'planifier les analyses'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      // Fermeture bloquée pendant l'enregistrement : on attend la réponse du cloud
      onClose={saving ? () => {} : onClose}
      icon={CalendarPlus}
      title="Lancer les analyses"
      subtitle={title}>
      <DateField label="Date prévue" value={date} onChange={setDate} mode="future" />
      {hasBlood && (
        <View style={sharedStyles.resultRow}>
          <View style={[sharedStyles.inlineLg, { gap: 10 }]}>
            <Droplets size={18} color={Palette.primary} />
            <View style={{ flexShrink: 1 }}>
              <AppText variant="labelMd">Prise de sang</AppText>
              <AppText variant="bodySm" color={Palette.textMuted}>
                {linked.markerCodes.map((c) => markerName(c, markers)).join(', ')}
              </AppText>
            </View>
          </View>
        </View>
      )}
      {hasBlood && <CheckupAlerts alerts={checkupAlerts(linked.markerCodes, markers)} />}
      {linked.examLabels.map((label) => (
        <View key={label} style={sharedStyles.resultRow}>
          <View style={[sharedStyles.inlineLg, { gap: 10 }]}>
            <ScanLine size={18} color={Palette.primary} />
            <AppText variant="labelMd" style={{ flexShrink: 1 }}>
              {label}
            </AppText>
          </View>
        </View>
      ))}
      <PillButton
        label={count > 1 ? `Planifier les ${count} analyses` : "Planifier l'analyse"}
        icon={CalendarPlus}
        onPress={launch}
        loading={saving}
        disabled={saving}
      />
    </BottomSheet>
  );
}
