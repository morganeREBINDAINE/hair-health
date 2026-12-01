import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ArrowUp, ClipboardList, Stethoscope, TriangleAlert } from 'lucide-react-native';
import { View, StyleSheet, ScrollView, Alert, Pressable, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CheckupKind, CheckupPanel, ExamCatalog, LabMarkerDefinition, LabTest, MedicalExam, Pathology, PlannedCheckup } from '../types';
import { StorageService } from '../services/storageService';
import { Toast } from '../lib/toast';
import { actionError } from '../lib/errors';
import { SyncEvent, useInitialSyncing } from '../lib/syncEvent';
import { matchesSearch, realizedExamLabels, searchableTexts } from '../lib/analysisGroups';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DockClearance, Elevation, Palette, Spacing } from '../constants/theme';
import { ImageTabBar, PillButton, ScreenHeader, Segmented, SkeletonCard } from '../components/ui';
import { sharedStyles } from '../components/analyses/shared';
import { MoleculesTab } from '../components/analyses/MoleculesTab';
import { BloodTestsTab } from '../components/analyses/BloodTestsTab';
import { ExamsTab } from '../components/analyses/ExamsTab';
import { PlannedTab } from '../components/analyses/PlannedTab';
import { BloodTestSheet } from '../components/analyses/BloodTestSheet';
import { ExamSheet } from '../components/analyses/ExamSheet';
import { MarkerSheet } from '../components/analyses/MarkerSheet';
import { PlanningSheet, checkupLabel } from '../components/analyses/Planning';
import { AnalysisGroupList } from '../components/analyses/AnalysisGroupList';
import { PathologySheet } from '../components/analyses/PathologySheet';
import { CheckupPanelSheet } from '../components/analyses/CheckupPanelSheet';
import { SearchField } from '../components/SearchField';
import { YearChips } from '../components/analyses/YearChips';
import { yearsOf } from '../lib/dates';

type AnalysesTab = 'molecules' | 'tests' | 'exams' | 'pathologies' | 'panels';
/** Onglets listant des fiches (pathologies, bilans) avec recherche. */
type GroupTab = 'pathologies' | 'panels';
/** Onglets avec champ de recherche fixe. */
type SearchTab = 'molecules' | GroupTab;
/** Vue des onglets Prises de sang et Examens : résultats enregistrés ou rendez-vous planifiés. */
type SubView = 'done' | 'planned';

const TAB_OPTIONS: { id: AnalysesTab; label: string; image: number }[] = [
  { id: 'molecules', label: 'Molécules', image: require('../../assets/images/analyses/molecules.jpg') },
  { id: 'tests', label: 'Prises de sang', image: require('../../assets/images/analyses/blood.jpg') },
  { id: 'exams', label: 'Examens', image: require('../../assets/images/analyses/exams.jpg') },
  { id: 'pathologies', label: 'Traitements', image: require('../../assets/images/analyses/treatments.jpg') },
  { id: 'panels', label: 'Bilans', image: require('../../assets/images/analyses/panels.jpg') },
];
const TABS = TAB_OPTIONS.map((t) => t.id);

const VIEW_OPTIONS: Record<'tests' | 'exams', { id: SubView; label: string }[]> = {
  tests: [
    { id: 'done', label: 'Mes analyses' },
    { id: 'planned', label: 'À planifier' },
  ],
  exams: [
    { id: 'done', label: 'Mes examens' },
    { id: 'planned', label: 'À planifier' },
  ],
};
const VIEWS: SubView[] = ['done', 'planned'];

const GROUP_TAB: Record<GroupTab, { fab: string; search: string }> = {
  pathologies: { fab: 'Ajouter une pathologie', search: 'Rechercher une pathologie, une molécule…' },
  panels: { fab: 'Ajouter un bilan', search: 'Rechercher un bilan, une molécule…' },
};

const FAB_LABEL: Record<'tests' | 'exams', Record<SubView, string>> = {
  tests: { done: 'Ajouter une prise de sang', planned: 'Planifier une prise de sang' },
  exams: { done: 'Ajouter un examen', planned: 'Planifier un examen' },
};

/** Hauteur du dock de navigation flottant (bouton 48 + padding 2 × 5), voir `_layout.tsx`. */
const DOCK_HEIGHT = 58;
/** Espace entre le dock et le bouton flottant d'ajout. */
const FAB_GAP = 24;

/** Hauteur du bouton flottant d'ajout. */
const FAB_HEIGHT = 62;
/** Bouton « Retour en haut » : diamètre et défilement à partir duquel il apparaît. */
const TOP_BTN_SIZE = 52;
const TOP_BTN_THRESHOLD = 600;

/** Formulaire ouvert : `session` sert de `key` pour repartir d'un état vierge à chaque ouverture. */
type SheetState<T> = { session: number; editing: T | null; fromPlan: PlannedCheckup | null };

export default function AnalysesScreen() {
  const params = useLocalSearchParams<{ tab?: string; view?: string }>();
  const insets = useSafeAreaInsets();
  const initialSyncing = useInitialSyncing();
  const [activeTab, setActiveTab] = useState<AnalysesTab>('molecules');
  const [views, setViews] = useState<Record<'tests' | 'exams', SubView>>({ tests: 'done', exams: 'done' });
  const [markers, setMarkers] = useState<LabMarkerDefinition[]>([]);
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [exams, setExams] = useState<MedicalExam[]>([]);
  const [examCatalog, setExamCatalog] = useState<ExamCatalog>({ categories: [], definitions: [] });
  const [checkups, setCheckups] = useState<PlannedCheckup[]>([]);
  const [pathologies, setPathologies] = useState<Pathology[]>([]);
  const [panels, setPanels] = useState<CheckupPanel[]>([]);
  const [queries, setQueries] = useState<Record<SearchTab, string>>({ molecules: '', pathologies: '', panels: '' });
  const [outOfRangeOnly, setOutOfRangeOnly] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const [scrolledFar, setScrolledFar] = useState(false);
  // Année filtrée des résultats réalisés (null = toutes)
  const [years, setYears] = useState<Record<'tests' | 'exams', number | null>>({ tests: null, exams: null });
  const [cacheLoading, setCacheLoading] = useState(true);
  const loading = cacheLoading || initialSyncing;

  const [session, setSession] = useState(0);
  const [bloodSheet, setBloodSheet] = useState<SheetState<LabTest> | null>(null);
  const [examSheet, setExamSheet] = useState<SheetState<MedicalExam> | null>(null);
  const [markerSheet, setMarkerSheet] = useState<number | null>(null);
  const [pathologySheet, setPathologySheet] = useState<number | null>(null);
  const [panelSheet, setPanelSheet] = useState<number | null>(null);
  const [planSheet, setPlanSheet] = useState<{ session: number; kind: CheckupKind; editing: PlannedCheckup | null } | null>(
    null,
  );

  const loadAll = useCallback(async () => {
    try {
      const [m, t, e, c, p, b, cat] = await Promise.all([
        StorageService.getLabMarkers(),
        StorageService.getLabTests(),
        StorageService.getMedicalExams(),
        StorageService.getPlannedCheckups(),
        StorageService.getPathologies(),
        StorageService.getCheckupPanels(),
        StorageService.getExamCatalog(),
      ]);
      setMarkers(m);
      setLabTests(t);
      setExams(e);
      setCheckups(c);
      setPathologies(p);
      setPanels(b);
      setExamCatalog(cat);
    } catch (e) {
      console.error('[analyses] chargement', e);
      Toast.error('Impossible de charger les analyses');
    } finally {
      setCacheLoading(false);
    }
  }, []);

  // Écran monté dès la connexion (lazy: false) : on se rafraîchit à chaque synchro cloud
  useEffect(() => SyncEvent.subscribe(() => loadAll()), [loadAll]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
      // Ouverture directe d'un onglet depuis l'accueil (/analyses?tab=tests&view=planned), puis on consomme les paramètres
      if (params.tab && (TABS as string[]).includes(params.tab)) {
        const tab = params.tab as AnalysesTab;
        setActiveTab(tab);
        if (tab === 'tests' || tab === 'exams') {
          const view: SubView = params.view && (VIEWS as string[]).includes(params.view) ? (params.view as SubView) : 'done';
          setViews((v) => ({ ...v, [tab]: view }));
        }
        router.setParams({ tab: undefined, view: undefined });
      }
    }, [loadAll, params.tab, params.view]),
  );

  const nextSession = () => {
    const n = session + 1;
    setSession(n);
    return n;
  };

  const openBlood = (editing: LabTest | null, fromPlan: PlannedCheckup | null = null) =>
    setBloodSheet({ session: nextSession(), editing, fromPlan });
  const openExam = (editing: MedicalExam | null, fromPlan: PlannedCheckup | null = null) =>
    setExamSheet({ session: nextSession(), editing, fromPlan });
  const openPlan = (kind: CheckupKind, editing: PlannedCheckup | null = null) =>
    setPlanSheet({ session: nextSession(), kind, editing });

  const completePlan = (item: PlannedCheckup) => (item.kind === 'blood' ? openBlood(null, item) : openExam(null, item));

  const savePlan = async (item: PlannedCheckup) => {
    try {
      setCheckups(await StorageService.savePlannedCheckup(item));
    } catch (e) {
      console.error('[analyses] enregistrement planification', e);
      Toast.error(actionError(e, 'planifier'));
      throw e;
    }
  };

  const deletePlan = (item: PlannedCheckup) => {
    Alert.alert('Supprimer la planification ?', checkupLabel(item, markers), [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            setCheckups(await StorageService.deletePlannedCheckup(item.id));
          } catch (e) {
            console.error('[analyses] suppression planification', e);
            Toast.error(actionError(e, 'supprimer'));
          }
        },
      },
    ]);
  };

  const pending = checkups.filter((c) => !c.done);
  const subTab = activeTab === 'tests' || activeTab === 'exams' ? activeTab : null;
  const view = subTab ? views[subTab] : null;
  const groupTab = activeTab === 'pathologies' || activeTab === 'panels' ? activeTab : null;
  const realizedExams = realizedExamLabels(exams);
  const searchTab: SearchTab | null = activeTab === 'molecules' ? 'molecules' : groupTab;

  // Filtre par année : une année disparue (dernier résultat supprimé) revient à « Toutes »
  const testYears = yearsOf(labTests.map((t) => t.date));
  const examYears = yearsOf(exams.map((e) => e.date));
  const testYear = years.tests !== null && testYears.includes(years.tests) ? years.tests : null;
  const examYear = years.exams !== null && examYears.includes(years.exams) ? years.exams : null;
  const inYear = (date: string, year: number | null) => year === null || date.startsWith(String(year));
  const shownTests = labTests.filter((t) => inYear(t.date, testYear));
  const shownExams = exams.filter((e) => inYear(e.date, examYear));
  const yearFilter =
    subTab && view === 'done' && !loading
      ? subTab === 'tests'
        ? { years: testYears, value: testYear }
        : { years: examYears, value: examYear }
      : null;

  const pathologyItems = pathologies
    .filter((p) => matchesSearch(searchableTexts([p.title, ...p.cause, ...p.treatment], p, markers), queries.pathologies))
    .map((p) => ({ ...p, excerpt: p.cause[0] ?? p.treatment[0] ?? '' }));
  const panelItems = panels
    .filter((p) => matchesSearch(searchableTexts([p.title, ...p.info], p, markers), queries.panels))
    .map((p) => ({ ...p, excerpt: p.info[0] ?? '' }));

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const far = e.nativeEvent.contentOffset.y > TOP_BTN_THRESHOLD;
    if (far !== scrolledFar) setScrolledFar(far);
  };
  const showTopButton = activeTab === 'molecules' && scrolledFar;
  const fabBottom = Math.max(insets.bottom, 12) + DOCK_HEIGHT + FAB_GAP;

  const fabLabel = groupTab
    ? GROUP_TAB[groupTab].fab
    : subTab && view
      ? FAB_LABEL[subTab][view]
      : 'Ajouter une molécule';
  const onFabPress = () => {
    if (groupTab === 'pathologies') return setPathologySheet(nextSession());
    if (groupTab === 'panels') return setPanelSheet(nextSession());
    if (!subTab) return setMarkerSheet(nextSession());
    if (subTab === 'tests') return view === 'planned' ? openPlan('blood') : openBlood(null);
    if (subTab === 'exams') return view === 'planned' ? openPlan('exam') : openExam(null);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Analyses" />
      {/* Onglets et actions fixes : seule la liste défile */}
      <View style={styles.fixedBar}>
        {/* Défilement bord à bord : on annule la marge latérale de la barre */}
        <ImageTabBar
          options={TAB_OPTIONS}
          value={activeTab}
          onChange={setActiveTab}
          style={styles.tabsBleed}
          contentContainerStyle={styles.tabsContent}
        />
        {subTab && view && (
          <Segmented
            variant="outline"
            options={VIEW_OPTIONS[subTab]}
            value={view}
            onChange={(v) => setViews((prev) => ({ ...prev, [subTab]: v }))}
          />
        )}
        {subTab && yearFilter && yearFilter.years.length > 0 && (
          <YearChips
            years={yearFilter.years}
            value={yearFilter.value}
            onChange={(y) => setYears((prev) => ({ ...prev, [subTab]: y }))}
          />
        )}
        {searchTab && (
          <View style={styles.searchRow}>
            <View style={{ flex: 1 }}>
              <SearchField
                key={searchTab}
                value={queries[searchTab]}
                onChange={(q) => setQueries((prev) => ({ ...prev, [searchTab]: q }))}
                placeholder={searchTab === 'molecules' ? 'Rechercher une molécule…' : GROUP_TAB[searchTab].search}
              />
            </View>
            {searchTab === 'molecules' && (
              <Pressable
                onPress={() => setOutOfRangeOnly((v) => !v)}
                disabled={loading}
                hitSlop={4}
                accessibilityRole="togglebutton"
                accessibilityState={{ checked: outOfRangeOnly }}
                accessibilityLabel="Afficher seulement les molécules hors norme"
                style={({ pressed }) => [
                  styles.filterBtn,
                  outOfRangeOnly && styles.filterBtnOn,
                  pressed && { transform: [{ scale: 0.94 }] },
                ]}>
                <TriangleAlert size={20} color={outOfRangeOnly ? Palette.card : Palette.coralDeep} />
              </Pressable>
            )}
          </View>
        )}
      </View>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={64}
        contentContainerStyle={[sharedStyles.content, styles.contentWithFab]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {activeTab === 'molecules' &&
          (loading ? (
            <>
              <SkeletonCard lines={3} height={190} />
              <SkeletonCard lines={3} height={190} />
            </>
          ) : (
            <MoleculesTab
              markers={markers}
              labTests={labTests}
              query={queries.molecules}
              outOfRangeOnly={outOfRangeOnly}
              onMarkersChange={setMarkers}
            />
          ))}
        {activeTab === 'tests' && view === 'done' && (
          <BloodTestsTab
            loading={loading}
            markers={markers}
            labTests={shownTests}
            onLabTestsChange={setLabTests}
            onEditTest={(t) => openBlood(t)}
          />
        )}
        {activeTab === 'exams' && view === 'done' && (
          <ExamsTab
            loading={loading}
            exams={shownExams}
            catalog={examCatalog}
            onExamsChange={setExams}
            onEditExam={(e) => openExam(e)}
          />
        )}
        {subTab && view === 'planned' && (
          <PlannedTab
            loading={loading}
            kind={subTab === 'tests' ? 'blood' : 'exam'}
            planned={pending}
            markers={markers}
            onComplete={completePlan}
            onEdit={(item) => openPlan(item.kind, item)}
            onDelete={deletePlan}
          />
        )}
        {activeTab === 'pathologies' && (
          <AnalysisGroupList
            loading={loading}
            items={pathologyItems}
            searching={queries.pathologies.trim() !== ''}
            icon={Stethoscope}
            emptyTitle="Aucune pathologie"
            emptyText="Appuie sur « Ajouter une pathologie » pour noter sa cause, son traitement et les analyses de suivi."
            onOpen={(id) => router.push({ pathname: '/pathology/[id]', params: { id } })}
          />
        )}
        {activeTab === 'panels' && (
          <AnalysisGroupList
            loading={loading}
            items={panelItems}
            searching={queries.panels.trim() !== ''}
            icon={ClipboardList}
            emptyTitle="Aucun bilan"
            emptyText="Appuie sur « Ajouter un bilan » pour regrouper les molécules et examens à faire ensemble (ex : bilan hormonal)."
            onOpen={(id) => router.push({ pathname: '/checkup-panel/[id]', params: { id } })}
          />
        )}
      </ScrollView>

      <PillButton
        label={fabLabel}
        variant="lime"
        disabled={loading}
        onPress={onFabPress}
        style={[styles.fab, { bottom: fabBottom }]}
      />

      {showTopButton && (
        <Pressable
          onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
          accessibilityRole="button"
          accessibilityLabel="Retour en haut"
          style={({ pressed }) => [
            styles.topBtn,
            { bottom: fabBottom + (FAB_HEIGHT - TOP_BTN_SIZE) / 2 },
            pressed && { transform: [{ scale: 0.94 }] },
          ]}>
          <ArrowUp size={22} color={Palette.obsidianText} />
        </Pressable>
      )}

      {markerSheet !== null && (
        <MarkerSheet
          key={markerSheet}
          visible
          onClose={() => setMarkerSheet(null)}
          markers={markers}
          onMarkersChange={setMarkers}
        />
      )}

      {pathologySheet !== null && (
        <PathologySheet
          key={pathologySheet}
          visible
          onClose={() => setPathologySheet(null)}
          editing={null}
          markers={markers}
          onMarkersChange={setMarkers}
          realizedExams={realizedExams}
          onSaved={setPathologies}
        />
      )}
      {panelSheet !== null && (
        <CheckupPanelSheet
          key={panelSheet}
          visible
          onClose={() => setPanelSheet(null)}
          editing={null}
          markers={markers}
          onMarkersChange={setMarkers}
          realizedExams={realizedExams}
          onSaved={setPanels}
        />
      )}

      {bloodSheet && (
        <BloodTestSheet
          key={bloodSheet.session}
          visible
          onClose={() => setBloodSheet(null)}
          markers={markers}
          editing={bloodSheet.editing}
          fromPlan={bloodSheet.fromPlan}
          onTestsChange={setLabTests}
          onCheckupsChange={setCheckups}
          onMarkersChange={setMarkers}
        />
      )}
      {examSheet && (
        <ExamSheet
          key={examSheet.session}
          visible
          onClose={() => setExamSheet(null)}
          editing={examSheet.editing}
          fromPlan={examSheet.fromPlan}
          exams={exams}
          catalog={examCatalog}
          onCatalogChange={setExamCatalog}
          onExamsChange={setExams}
          onCheckupsChange={setCheckups}
        />
      )}
      {planSheet && (
        <PlanningSheet
          key={planSheet.session}
          visible
          onClose={() => setPlanSheet(null)}
          initialKind={planSheet.kind}
          editing={planSheet.editing}
          markers={markers}
          onMarkersChange={setMarkers}
          examSuggestions={realizedExams}
          onSave={savePlan}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.canvas },
  fixedBar: {
    paddingHorizontal: Spacing.margin,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 12,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  tabsBleed: { marginHorizontal: -Spacing.margin },
  tabsContent: { paddingHorizontal: Spacing.margin },
  // Le bouton flottant ne doit pas masquer la dernière carte
  contentWithFab: { paddingBottom: DockClearance + 64 + FAB_GAP },
  fab: { position: 'absolute', right: Spacing.margin, height: FAB_HEIGHT, paddingHorizontal: 28, ...Elevation.floating },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  filterBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.container,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnOn: { backgroundColor: Palette.coralDeep, borderColor: Palette.coralDeep },
  topBtn: {
    position: 'absolute',
    left: Spacing.margin,
    width: TOP_BTN_SIZE,
    height: TOP_BTN_SIZE,
    borderRadius: TOP_BTN_SIZE / 2,
    backgroundColor: Palette.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    ...Elevation.floating,
  },
});
