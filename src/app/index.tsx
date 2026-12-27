import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { BloodTestSheet } from '../components/analyses/BloodTestSheet';
import { ExamSheet } from '../components/analyses/ExamSheet';
import { PlanningSheet } from '../components/analyses/Planning';
import { CycleRow } from '../components/home/CycleRow';
import { DashboardSkeleton } from '../components/home/DashboardSkeleton';
import { EndPeriodSheet } from '../components/home/EndPeriodSheet';
import { HairPhotosSheet } from '../components/hairPhotos/HairPhotosSheet';
import { HairPhotosSection } from '../components/home/HairPhotosSection';
import { HairLossCard } from '../components/home/HairLossCard';
import { KeyMetrics } from '../components/home/KeyMetrics';
import { MarkersToCheckSection } from '../components/home/MarkersToCheckSection';
import { PlannedSection } from '../components/home/PlannedSection';
import { SleepCard } from '../components/home/SleepCard';
import { AnxietyCard } from '../components/home/AnxietyCard';
import { AppText, ScreenHeader } from '../components/ui';
import { DockClearance, MaxContentWidth, Palette, Spacing } from '../constants/theme';
import { getCycleStatus, getPeriods, predictNextPeriod } from '../lib/cycle';
import { anxietyTrend, findLastConflict, hairLossSummary, markersToCheck, plannedAgenda, sleepWeek } from '../lib/dashboard';
import { longDay, todayIso } from '../lib/dates';
import { actionError } from '../lib/errors';
import { monthOf } from '../lib/hairPhotos';
import { computeRecheckReminders } from '../lib/labStatus';
import { SyncEvent, useInitialSyncing } from '../lib/syncEvent';
import { SyncBanner } from '../components/home/SyncBanner';
import { Toast } from '../lib/toast';
import { StorageService } from '../services/storageService';
import { CheckupKind, DailyLog, ExamCatalog, HairPhotoSet, LabMarkerDefinition, LabTest, MedicalExam, PlannedCheckup } from '../types';

export default function DashboardScreen() {
  const router = useRouter();
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [labMarkers, setLabMarkers] = useState<LabMarkerDefinition[]>([]);
  const [checkups, setCheckups] = useState<PlannedCheckup[]>([]);
  const [exams, setExams] = useState<MedicalExam[]>([]);
  const [examCatalog, setExamCatalog] = useState<ExamCatalog>({ categories: [], definitions: [] });
  const [photoSets, setPhotoSets] = useState<HairPhotoSet[]>([]);
  // Fenêtre d'ajout des photos du mois ; `session` sert de key au formulaire
  const [addingPhotos, setAddingPhotos] = useState<{ month: string; session: number } | null>(null);
  const initialSyncing = useInitialSyncing();
  // Rendez-vous en cours de saisie (« C'est fait ») ; `session` sert de key au formulaire
  const [completing, setCompleting] = useState<{ item: PlannedCheckup; session: number } | null>(null);
  const [completeSession, setCompleteSession] = useState(0);
  // Fenêtre « Règles arrêtées » ; la valeur sert de key pour repartir des valeurs par défaut
  const [endPeriodSession, setEndPeriodSession] = useState<number | null>(null);
  // Fenêtre « Planifier » d'une molécule à contrôler ; `session` sert de key au formulaire
  const [planning, setPlanning] = useState<{ session: number; codes: string[] } | null>(null);

  const loadData = useCallback(async () => {
    try {
      // Tout est lu avant la mise à jour de l'état : le dashboard s'affiche en une seule fois, déjà rempli
      const [all, tests, markers, planned, examList, catalog, hairPhotos] = await Promise.all([
        StorageService.getAllDailyLogs(),
        StorageService.getLabTests(),
        StorageService.getLabMarkers(),
        StorageService.getPlannedCheckups(),
        StorageService.getMedicalExams(),
        StorageService.getExamCatalog(),
        StorageService.getHairPhotoSets(),
      ]);
      setLogs(Object.values(all).sort((a, b) => a.date.localeCompare(b.date)));
      setLabTests(tests);
      setLabMarkers(markers);
      setCheckups(planned);
      setExams(examList);
      setExamCatalog(catalog);
      setPhotoSets(hairPhotos);
    } catch (e) {
      console.error('Erreur chargement dashboard:', e);
      Toast.error("Impossible de charger l'accueil");
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    return SyncEvent.subscribe(() => {
      loadData();
    });
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  if (initialLoading || initialSyncing) {
    return (
      <View style={styles.screen}>
        <DashboardSkeleton contentStyle={styles.content} />
      </View>
    );
  }

  const openCompletion = (item: PlannedCheckup) => {
    setCompleteSession((n) => n + 1);
    setCompleting({ item, session: completeSession + 1 });
  };
  const openEntry = (date?: string) => router.push(date ? { pathname: '/entry', params: { date } } : '/entry');
  const openPlanned = (kind: CheckupKind = 'blood') =>
    router.push({ pathname: '/analyses', params: { tab: kind === 'blood' ? 'tests' : 'exams', view: 'planned' } });

  const saveEndPeriod = async (date: string, time: string) => {
    try {
      const all = await StorageService.setPeriodEnd(date, time);
      setLogs(Object.values(all).sort((a, b) => a.date.localeCompare(b.date)));
    } catch (e) {
      console.error('[accueil] enregistrement fin des règles', e);
      Toast.error(actionError(e, 'enregistrer la fin des règles'));
      throw e;
    }
  };

  const savePlan = async (item: PlannedCheckup) => {
    try {
      setCheckups(await StorageService.savePlannedCheckup(item));
    } catch (e) {
      console.error('[accueil] enregistrement planification', e);
      Toast.error(actionError(e, 'planifier'));
      throw e;
    }
  };

  const today = todayIso();
  const logsRecord = Object.fromEntries(logs.map((l) => [l.date, l]));
  const cycleStatus = getCycleStatus(logsRecord, today, { includeDate: true });
  const cyclePrediction = predictNextPeriod(getPeriods(logsRecord));

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Accueil" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Palette.obsidian} />}>
        <SyncBanner />

        <AppText variant="labelMd" color={Palette.textVariant} accessibilityRole="header">
          {longDay(today)}
        </AppText>

        <KeyMetrics
          hairLoss={hairLossSummary(logs, today)}
          lastConflict={findLastConflict(logs, today)}
          today={today}
          onOpenConflict={openEntry}
        />

        <CycleRow
          status={cycleStatus}
          prediction={cyclePrediction}
          onPress={() => openEntry()}
          onEndPeriod={() => setEndPeriodSession((n) => (n ?? 0) + 1)}
        />

        <HairLossCard logs={logs} today={today} />

        <AnxietyCard trend={anxietyTrend(logs, today)} today={today} />

        <SleepCard sleep={sleepWeek(logs, today)} today={today} />

        <PlannedSection
          agenda={plannedAgenda(checkups, today)}
          markers={labMarkers}
          today={today}
          onSeeAll={() => openPlanned('blood')}
          onOpen={(item) => openPlanned(item.kind)}
          onDone={openCompletion}
        />

        <MarkersToCheckSection
          items={markersToCheck(computeRecheckReminders(labTests, labMarkers, today), checkups)}
          onSeeAll={() => router.push({ pathname: '/analyses', params: { tab: 'tests' } })}
          onOpenMarker={(id) => router.push({ pathname: '/marker/[id]', params: { id } })}
          onPlan={(marker) => setPlanning((p) => ({ session: (p?.session ?? 0) + 1, codes: [marker.code] }))}
        />

        <HairPhotosSection
          sets={photoSets}
          today={today}
          onAdd={() => setAddingPhotos((p) => ({ month: monthOf(today), session: (p?.session ?? 0) + 1 }))}
          onOpen={(set) => router.push({ pathname: '/hair-photos/[month]', params: { month: set.month } })}
        />
      </ScrollView>

      {endPeriodSession !== null && cycleStatus.kind === 'ongoing' && (
        <EndPeriodSheet
          key={endPeriodSession}
          visible
          onClose={() => setEndPeriodSession(null)}
          period={cycleStatus.period}
          onSave={saveEndPeriod}
        />
      )}
      {addingPhotos && (
        <HairPhotosSheet
          key={addingPhotos.session}
          month={addingPhotos.month}
          existing={photoSets.find((s) => s.month === addingPhotos.month) ?? null}
          onClose={() => setAddingPhotos(null)}
          onSetsChange={setPhotoSets}
        />
      )}
      {planning && (
        <PlanningSheet
          key={planning.session}
          visible
          onClose={() => setPlanning(null)}
          initialKind="blood"
          initialCodes={planning.codes}
          editing={null}
          markers={labMarkers}
          onMarkersChange={setLabMarkers}
          onSave={savePlan}
        />
      )}
      {completing?.item.kind === 'blood' && (
        <BloodTestSheet
          key={completing.session}
          visible
          onClose={() => setCompleting(null)}
          markers={labMarkers}
          editing={null}
          fromPlan={completing.item}
          onTestsChange={setLabTests}
          onCheckupsChange={setCheckups}
          onMarkersChange={setLabMarkers}
        />
      )}
      {completing?.item.kind === 'exam' && (
        <ExamSheet
          key={completing.session}
          visible
          onClose={() => setCompleting(null)}
          editing={null}
          fromPlan={completing.item}
          exams={exams}
          catalog={examCatalog}
          onCatalogChange={setExamCatalog}
          onExamsChange={setExams}
          onCheckupsChange={setCheckups}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.canvas },
  content: {
    paddingHorizontal: Spacing.margin,
    paddingTop: 8,
    paddingBottom: DockClearance,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
