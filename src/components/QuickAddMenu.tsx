import { router } from 'expo-router';
import { ChevronRight, Droplet, NotebookPen, Stethoscope, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Palette } from '../constants/theme';
import { todayIso } from '../lib/dates';
import { SyncEvent, useInitialSyncing } from '../lib/syncEvent';
import { Toast } from '../lib/toast';
import { StorageService } from '../services/storageService';
import { CheckupKind, ExamCatalog, LabMarkerDefinition, MedicalExam } from '../types';
import { BloodTestSheet } from './analyses/BloodTestSheet';
import { ExamSheet } from './analyses/ExamSheet';
import { BottomSheet } from './analyses/shared';
import { AppText, IconCircle } from './ui';

/** Formulaire de saisie ouvert : `session` sert de `key` pour repartir d'un formulaire vierge. */
type AddState =
  | { session: number; kind: 'blood'; markers: LabMarkerDefinition[] }
  | { session: number; kind: 'exam'; exams: MedicalExam[]; catalog: ExamCatalog };

/** Les écrans déjà montés ne repassent pas par le focus : on leur demande de relire le cache. */
const refreshScreens = () => SyncEvent.emit();

/**
 * Menu du bouton + du dock : saisie du jour, ajout d'une prise de sang ou d'un examen.
 * Les formulaires s'ouvrent par-dessus l'écran courant ; après enregistrement,
 * `SyncEvent` fait recharger le cache à tous les écrans (accueil, analyses…).
 */
export function QuickAddMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const initialSyncing = useInitialSyncing();
  const [opening, setOpening] = useState<CheckupKind | null>(null);
  const [form, setForm] = useState<AddState | null>(null);
  const [session, setSession] = useState(0);

  const openDailyEntry = () => {
    onClose();
    router.push({ pathname: '/entry', params: { date: todayIso() } });
  };

  const openForm = async (kind: CheckupKind) => {
    setOpening(kind);
    try {
      const next = session + 1;
      if (kind === 'blood') {
        const markers = await StorageService.getLabMarkers();
        setForm({ session: next, kind, markers });
      } else {
        const [exams, catalog] = await Promise.all([StorageService.getMedicalExams(), StorageService.getExamCatalog()]);
        setForm({ session: next, kind, exams, catalog });
      }
      setSession(next);
      onClose();
    } catch (e) {
      console.error('[quick-add] chargement du formulaire', e);
      Toast.error(kind === 'blood' ? 'Impossible de charger les molécules' : 'Impossible de charger les examens');
    } finally {
      setOpening(null);
    }
  };

  const busy = opening !== null;
  // Pendant la synchro de connexion, les données ne sont pas encore en cache
  const addDisabled = busy || initialSyncing;

  return (
    <>
      {visible && (
        <BottomSheet
          visible
          // Fermeture bloquée pendant le chargement, sinon le formulaire s'ouvrirait après coup
          onClose={busy ? () => {} : onClose}
          icon={null}
          title="Ajouter"
          subtitle="Que veux-tu enregistrer ?">
          <MenuRow
            icon={NotebookPen}
            title="Données du jour"
            subtitle="Journal d'aujourd'hui"
            disabled={busy}
            onPress={openDailyEntry}
          />
          <MenuRow
            icon={Droplet}
            title="Ajouter prise de sang"
            subtitle={initialSyncing ? 'Synchronisation en cours…' : 'Résultats de tes analyses'}
            loading={opening === 'blood'}
            disabled={addDisabled}
            onPress={() => openForm('blood')}
          />
          <MenuRow
            icon={Stethoscope}
            title="Ajouter examen"
            subtitle={initialSyncing ? 'Synchronisation en cours…' : 'Échographie, radio, IRM…'}
            loading={opening === 'exam'}
            disabled={addDisabled}
            onPress={() => openForm('exam')}
          />
        </BottomSheet>
      )}
      {form?.kind === 'blood' && (
        <BloodTestSheet
          key={form.session}
          visible
          onClose={() => setForm(null)}
          markers={form.markers}
          editing={null}
          fromPlan={null}
          onTestsChange={refreshScreens}
          onMarkersChange={(markers) => {
            setForm((f) => (f?.kind === 'blood' ? { ...f, markers } : f));
            refreshScreens();
          }}
        />
      )}
      {form?.kind === 'exam' && (
        <ExamSheet
          key={form.session}
          visible
          onClose={() => setForm(null)}
          editing={null}
          fromPlan={null}
          exams={form.exams}
          catalog={form.catalog}
          onCatalogChange={(catalog) => {
            setForm((f) => (f?.kind === 'exam' ? { ...f, catalog } : f));
            refreshScreens();
          }}
          onExamsChange={refreshScreens}
        />
      )}
    </>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  loading,
  disabled,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.row,
        disabled && !loading && styles.rowDisabled,
        pressed && { transform: [{ scale: 0.98 }] },
      ]}>
      <IconCircle icon={icon} size={44} bg={Palette.limeSoft} color={Palette.primary} />
      <View style={styles.rowText}>
        <AppText variant="labelMd" style={{ fontSize: 15 }}>
          {title}
        </AppText>
        <AppText variant="bodySm" color={Palette.textMuted}>
          {subtitle}
        </AppText>
      </View>
      {loading ? (
        <ActivityIndicator size="small" color={Palette.text} />
      ) : (
        <ChevronRight size={18} color={Palette.textMuted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 24,
    backgroundColor: Palette.containerLow,
  },
  rowDisabled: { opacity: 0.5 },
  rowText: { flex: 1, gap: 2 },
});
