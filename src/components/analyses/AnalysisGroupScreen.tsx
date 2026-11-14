import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, CalendarPlus, ClipboardList, Droplets, Pencil, ScanLine, Stethoscope, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { markerName, realizedExamLabels } from '../../lib/analysisGroups';
import { actionError } from '../../lib/errors';
import { SyncEvent } from '../../lib/syncEvent';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { CheckupPanel, LabMarkerDefinition, Pathology } from '../../types';
import { AppText, Card, IconCircle, PillButton, ScreenHeader, SkeletonCard } from '../ui';
import { CheckupPanelSheet } from './CheckupPanelSheet';
import { LaunchCheckupSheet } from './LaunchCheckupSheet';
import { PathologySheet } from './PathologySheet';
import { sharedStyles } from './shared';

export type AnalysisGroupKind = 'pathology' | 'panel';

type Entry = { kind: 'pathology'; data: Pathology } | { kind: 'panel'; data: CheckupPanel };

const CONFIG = {
  pathology: { label: 'Pathologie', icon: Stethoscope, tab: 'pathologies', back: 'Retour aux traitements' },
  panel: { label: 'Bilan', icon: ClipboardList, tab: 'panels', back: 'Retour aux bilans' },
} as const;

/** Page de consultation d'une pathologie ou d'un bilan, avec lancement des analyses en un clic. */
export function AnalysisGroupScreen({ kind }: { kind: AnalysisGroupKind }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const config = CONFIG[kind];
  const [entry, setEntry] = useState<Entry | null>(null);
  const [markers, setMarkers] = useState<LabMarkerDefinition[]>([]);
  const [realizedExams, setRealizedExams] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [session, setSession] = useState(0);
  const [sheet, setSheet] = useState<{ session: number; type: 'edit' | 'launch' } | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, exams] = await Promise.all([StorageService.getLabMarkers(), StorageService.getMedicalExams()]);
      setMarkers(m);
      setRealizedExams(realizedExamLabels(exams));
      if (kind === 'pathology') {
        const found = (await StorageService.getPathologies()).find((p) => p.id === id);
        setEntry(found ? { kind, data: found } : null);
      } else {
        const found = (await StorageService.getCheckupPanels()).find((p) => p.id === id);
        setEntry(found ? { kind, data: found } : null);
      }
    } catch (e) {
      console.error(`[analyses] chargement ${kind}`, e);
      Toast.error(`Impossible de charger ${kind === 'pathology' ? 'la pathologie' : 'le bilan'}`);
    } finally {
      setLoaded(true);
    }
  }, [id, kind]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Rafraîchi à la fin de chaque synchro cloud
  useEffect(() => SyncEvent.subscribe(() => load()), [load]);

  const goBack = () => router.navigate({ pathname: '/analyses', params: { tab: config.tab } });

  const openSheet = (type: 'edit' | 'launch') => {
    const n = session + 1;
    setSession(n);
    setSheet({ session: n, type });
  };

  const confirmDelete = () => {
    if (!entry || deleting) return;
    Alert.alert(
      kind === 'pathology' ? 'Supprimer cette pathologie ?' : 'Supprimer ce bilan ?',
      `${entry.data.title}\nLes analyses déjà planifiées ne sont pas supprimées.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              if (entry.kind === 'pathology') await StorageService.deletePathology(entry.data.id);
              else await StorageService.deleteCheckupPanel(entry.data.id);
              goBack();
            } catch (e) {
              console.error(`[analyses] suppression ${kind}`, e);
              Toast.error(actionError(e, 'supprimer'));
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  const data = entry?.data;
  const linkedCount = data ? data.markerCodes.length + data.examLabels.length : 0;
  const sections: { label: string; texts: string[]; fallback?: string }[] = !entry
    ? []
    : entry.kind === 'pathology'
      ? [
          { label: 'Cause', texts: entry.data.cause, fallback: 'Non renseignée' },
          { label: 'Comment traiter', texts: entry.data.treatment, fallback: 'Non renseigné' },
        ]
      : entry.data.info.length > 0
        ? [{ label: 'Infos', texts: entry.data.info }]
        : [];

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={data?.title ?? config.label}
        eyebrow={config.label}
        right={
          <Pressable onPress={goBack} style={sharedStyles.roundBtn} hitSlop={6} accessibilityLabel={config.back}>
            <ArrowLeft size={18} color={Palette.text} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={sharedStyles.content} showsVerticalScrollIndicator={false}>
        {!loaded ? (
          <>
            <SkeletonCard lines={2} />
            <SkeletonCard lines={3} />
          </>
        ) : !data ? (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            <AppText variant="bodyMd" color={Palette.textMuted}>
              {kind === 'pathology' ? 'Pathologie introuvable.' : 'Bilan introuvable.'}
            </AppText>
          </Card>
        ) : (
          <>
            <View style={sharedStyles.inlineLg}>
              <IconCircle icon={config.icon} size={44} bg={Palette.limeSoft} color={Palette.primary} />
              <AppText variant="headlineLg" style={{ flexShrink: 1 }}>
                {data.title}
              </AppText>
            </View>

            {sections.map((s) => (
              <Card key={s.label} style={{ gap: 8 }}>
                <AppText variant="labelMd">{s.label}</AppText>
                {s.texts.length === 0 ? (
                  <AppText variant="bodyMd" color={Palette.textMuted}>
                    {s.fallback}
                  </AppText>
                ) : (
                  // Une entrée par champ saisi, séparées par un filet
                  s.texts.map((text, i) => (
                    <AppText
                      key={i}
                      variant="bodyMd"
                      color={Palette.textVariant}
                      style={i > 0 ? styles.entrySeparated : undefined}>
                      {text}
                    </AppText>
                  ))
                )}
              </Card>
            ))}

            <Card style={{ gap: 12 }}>
              <AppText variant="labelMd">Analyses associées</AppText>
              {linkedCount === 0 ? (
                <AppText variant="bodySm" color={Palette.textMuted}>
                  Aucune analyse associée. Modifie la fiche pour ajouter des molécules ou des examens.
                </AppText>
              ) : (
                <>
                  {data.markerCodes.length > 0 && (
                    <View style={sharedStyles.resultRow}>
                      <View style={[sharedStyles.inlineLg, { gap: 10 }]}>
                        <Droplets size={18} color={Palette.primary} />
                        <View style={{ flexShrink: 1 }}>
                          <AppText variant="labelMd">Prise de sang</AppText>
                          <AppText variant="bodySm" color={Palette.textMuted}>
                            {data.markerCodes.map((c) => markerName(c, markers)).join(', ')}
                          </AppText>
                        </View>
                      </View>
                    </View>
                  )}
                  {data.examLabels.map((label) => (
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
                    label="Lancer les analyses"
                    icon={CalendarPlus}
                    variant="lime"
                    disabled={deleting}
                    onPress={() => openSheet('launch')}
                  />
                </>
              )}
            </Card>

            <View style={styles.actions}>
              <PillButton
                label="Modifier"
                icon={Pencil}
                variant="ghost"
                disabled={deleting}
                onPress={() => openSheet('edit')}
                style={{ flex: 1 }}
              />
              <PillButton
                label="Supprimer"
                icon={Trash2}
                variant="coral"
                loading={deleting}
                disabled={deleting}
                onPress={confirmDelete}
                style={{ flex: 1 }}
              />
            </View>
          </>
        )}
      </ScrollView>

      {sheet?.type === 'launch' && data && (
        <LaunchCheckupSheet
          key={sheet.session}
          visible
          onClose={() => setSheet(null)}
          title={data.title}
          source={config.label}
          linked={data}
          markers={markers}
        />
      )}
      {sheet?.type === 'edit' && entry?.kind === 'pathology' && (
        <PathologySheet
          key={sheet.session}
          visible
          onClose={() => setSheet(null)}
          editing={entry.data}
          markers={markers}
          onMarkersChange={setMarkers}
          realizedExams={realizedExams}
          onSaved={(items) => {
            const found = items.find((p) => p.id === entry.data.id);
            setEntry(found ? { kind: 'pathology', data: found } : null);
          }}
        />
      )}
      {sheet?.type === 'edit' && entry?.kind === 'panel' && (
        <CheckupPanelSheet
          key={sheet.session}
          visible
          onClose={() => setSheet(null)}
          editing={entry.data}
          markers={markers}
          onMarkersChange={setMarkers}
          realizedExams={realizedExams}
          onSaved={(items) => {
            const found = items.find((p) => p.id === entry.data.id);
            setEntry(found ? { kind: 'panel', data: found } : null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.canvas },
  actions: { flexDirection: 'row', gap: 10 },
  entrySeparated: { borderTopWidth: 1, borderTopColor: Palette.container, paddingTop: 8 },
});
