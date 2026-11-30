import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Palette, Radius } from '../../constants/theme';
import { actionError } from '../../lib/errors';
import { SyncEvent } from '../../lib/syncEvent';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { MedicationDefinition } from '../../types';
import { BottomSheet } from '../analyses/shared';
import { AppText, Toggle } from '../ui';

/**
 * Affichage des traitements dans le calendrier, un par un.
 * Un traitement désactivé n'a pas de sous-filtre dédié : ses prises sont regroupées sous « Autre ».
 */
export function MedicationCalendarSheet({
  visible,
  onClose,
  medications,
  onMedicationsChange,
}: {
  visible: boolean;
  onClose: () => void;
  medications: MedicationDefinition[];
  onMedicationsChange: (meds: MedicationDefinition[]) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const toggle = async (med: MedicationDefinition, next: boolean) => {
    if (busyId) return;
    setBusyId(med.id);
    try {
      onMedicationsChange(await StorageService.setMedicationShowInCalendar(med.id, next));
      // Le calendrier déjà monté ne repasse pas par le focus : on lui demande de relire le cache
      SyncEvent.emit();
    } catch (e) {
      console.error('[paramètres] affichage calendrier', e);
      Toast.error(actionError(e, 'modifier le calendrier'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={busyId ? () => {} : onClose}
      icon={CalendarDays}
      title="Affichage dans le calendrier"
      subtitle="Les traitements désactivés sont regroupés sous « Autre »">
      {medications.length === 0 ? (
        <AppText variant="bodySm" color={Palette.textMuted}>
          Aucun traitement par défaut.
        </AppText>
      ) : (
        <View style={{ gap: 8 }}>
          {medications.map((med) => (
            <View key={med.id} style={styles.row}>
              <AppText variant="labelMd" style={{ flex: 1 }} numberOfLines={1}>
                {med.name}
              </AppText>
              {busyId === med.id ? (
                <ActivityIndicator size="small" color={Palette.text} style={styles.loader} />
              ) : (
                <View style={busyId ? { opacity: 0.4 } : undefined} pointerEvents={busyId ? 'none' : 'auto'}>
                  <Toggle value={med.showInCalendar !== false} onValueChange={(v) => toggle(med, v)} />
                </View>
              )}
            </View>
          ))}
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: Radius.lg,
    backgroundColor: Palette.containerLow,
  },
  loader: { width: 48 },
});
