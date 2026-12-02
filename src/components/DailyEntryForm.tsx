import {
  Brain,
  Check,
  CircleCheck,
  CirclePlus,
  Clock,
  Droplet,
  Droplets,
  HeartCrack,
  Leaf,
  Moon,
  Pill,
  Scissors,
  ShowerHead,
  Sparkles,
  Square,
  Wind,
  type LucideIcon,
} from 'lucide-react-native';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { FATIGUE_OPTIONS } from '../constants/fatigue';
import { DOT_DECIMAL_ERROR, formatDecimal, hasDotDecimal, parseDecimal, toCommaDecimals, toCommaInput } from '../lib/numbers';
import { ITCH_AFTER_DELAY_OPTIONS, ITCH_MOMENT_OPTIONS, SHAMPOO_OPTIONS } from '../constants/hairCare';
import { DockClearance, Palette, Radius, Spacing, Type } from '../constants/theme';
import {
  NOTE_MAX_LENGTH,
  flowLabel,
  getCycleStatus,
  hasMenstrualData,
  normalizeTime,
  shouldShowCycleCard,
} from '../lib/cycle';
import { currentTime, frDate, todayIso } from '../lib/dates';
import { useInitialSyncing } from '../lib/syncEvent';
import { Toast } from '../lib/toast';
import { StorageService } from '../services/storageService';
import {
  CycleStatus,
  DailyLog,
  DailyMedicationItem,
  FatigueLevel,
  ItchAfterDelay,
  ItchMoment,
  MedicationDefinition,
  ShampooType,
} from '../types';
import {
  AppText,
  Badge,
  Chip,
  CollapsibleCard,
  PillButton,
  Segmented,
  SkeletonCard,
  Toggle,
  ToggleRow,
  inputStyle,
  type BadgeTone,
} from './ui';

interface DailyEntryFormProps {
  selectedDate: string;
  onSaved?: () => void;
  /** Contenu affiché en tête du formulaire (défile avec lui). */
  header?: React.ReactNode;
}

type SectionKey = 'cycle' | 'mental' | 'sleep' | 'meds' | 'hair';

const SECTION_TITLES: Record<SectionKey, string> = {
  cycle: 'Cycle menstruel',
  mental: 'Anxiété & état mental',
  sleep: 'Sommeil & fatigue',
  meds: 'Traitements & suppléments',
  hair: 'Cheveux & soins',
};

const ALL_EXPANDED: Record<SectionKey, boolean> = { cycle: false, mental: false, sleep: false, meds: false, hair: false };

const SLEEP_QUICK: number[] = [6, 6.5, 7, 7.5, 8];
const SECTION_NOTE_MAX_LENGTH = 500;

function cycleSubtitle(status: CycleStatus | null): string | undefined {
  if (!status) return undefined;
  switch (status.kind) {
    case 'ongoing':
      return `Jour ${status.day} des règles`;
    case 'window':
      return `Règles attendues vers le ${frDate(status.prediction.nextStart)}`;
    case 'late':
      return `Retard de ${status.daysLate} jour${status.daysLate > 1 ? 's' : ''}`;
    default:
      return undefined;
  }
}

function anxietyBadge(score: number | null): { label: string; tone: BadgeTone } {
  if (score === null) return { label: 'Non renseigné', tone: 'neutral' };
  const label = `${score} / 10`;
  if (score === 0) return { label, tone: 'lime' };
  if (score <= 3) return { label, tone: 'limeSoft' };
  if (score <= 6) return { label, tone: 'lime' };
  if (score <= 8) return { label, tone: 'coralSoft' };
  return { label, tone: 'coral' };
}

/** Une carte contenant au moins une donnée enregistrée s'ouvre repliée ; sinon elle se replie à la main. */
function collapsedFromLog(log: DailyLog | null): Record<SectionKey, boolean> {
  if (!log) return ALL_EXPANDED;
  return {
    cycle: hasMenstrualData(log),
    mental:
      log.anxietyScore !== null || log.lumpInThroat || log.conflictWithHusband || !!log.mentalNote?.trim(),
    sleep: log.sleepHours != null || log.fatigueLevel != null,
    meds: true,
    hair:
      log.hairLossAmount !== null || log.hairWashDone || log.haircutDone || log.hennaDone || !!log.hairNote?.trim(),
  };
}

export const DailyEntryForm: React.FC<DailyEntryFormProps> = ({ selectedDate, onSaved, header }) => {
  const [loading, setLoading] = useState(true);
  const initialSyncing = useInitialSyncing();
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<SectionKey, boolean>>(ALL_EXPANDED);

  const [anxietyScore, setAnxietyScore] = useState<number | null>(null);
  const [lumpInThroat, setLumpInThroat] = useState(false);
  const [conflictWithHusband, setConflictWithHusband] = useState(false);
  const [conflictNote, setConflictNote] = useState('');
  const [mentalNote, setMentalNote] = useState('');

  const [hairLossAmount, setHairLossAmount] = useState<string>('');
  const [haircutDone, setHaircutDone] = useState(false);
  const [hairWashDone, setHairWashDone] = useState(false);
  const [shampooType, setShampooType] = useState<ShampooType | null>(null);
  const [itchDone, setItchDone] = useState(false);
  const [itchMoments, setItchMoments] = useState<ItchMoment[]>([]);
  const [itchAfterDelay, setItchAfterDelay] = useState<ItchAfterDelay | null>(null);
  const [hennaDone, setHennaDone] = useState(false);
  const [hairNote, setHairNote] = useState('');

  // Champs qui ne sont plus saisis : leur valeur existante est conservée telle quelle à l'enregistrement
  const [legacyNote, setLegacyNote] = useState('');
  const [legacyHaircutNotes, setLegacyHaircutNotes] = useState('');

  const [sleepHours, setSleepHours] = useState<string>('');
  const [fatigueLevel, setFatigueLevel] = useState<FatigueLevel | null>(null);

  const [, setMedDefinitions] = useState<MedicationDefinition[]>([]);
  const [medications, setMedications] = useState<DailyMedicationItem[]>([]);
  const [newMedName, setNewMedName] = useState('');
  const [newMedDosage, setNewMedDosage] = useState('');
  const [newMedNameError, setNewMedNameError] = useState<string | undefined>();
  const [newMedDosageError, setNewMedDosageError] = useState<string | undefined>();
  const [showAddMed, setShowAddMed] = useState(false);
  const [addingMed, setAddingMed] = useState(false);

  // Suivi menstruel
  const [cycleCardVisible, setCycleCardVisible] = useState(false);
  const [cycleStatus, setCycleStatus] = useState<CycleStatus | null>(null);
  const [periodToday, setPeriodToday] = useState(false);
  const [flow, setFlow] = useState<number | null>(null);
  const [pain, setPain] = useState(false);
  const [periodNote, setPeriodNote] = useState('');
  const [periodEnded, setPeriodEnded] = useState(false);
  const [endTime, setEndTime] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const rawDefs = await StorageService.getMedications();
      const seen = new Set<string>();
      const defs = rawDefs.filter((d) => {
        const key = d.name.toLowerCase().trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      const plans = await StorageService.getTreatmentPlans();
      const activePlans = StorageService.getActivePlansForDate(plans, selectedDate);
      for (const plan of activePlans) {
        const key = plan.name.toLowerCase().trim();
        if (!seen.has(key)) {
          seen.add(key);
          defs.push({
            id: `plan-${plan.id}`,
            name: plan.name,
            defaultDosage: plan.dosage,
            isPrechecked: true,
            isActive: true,
            category: 'supplement',
            displayOrder: defs.length + 1,
          });
        }
      }

      setMedDefinitions(defs);

      const allLogs = await StorageService.getAllDailyLogs();
      const existingLog = allLogs[selectedDate] ?? null;

      const status = getCycleStatus(allLogs, selectedDate);
      setCycleStatus(status);
      setCycleCardVisible(shouldShowCycleCard(allLogs, selectedDate));
      if (existingLog && hasMenstrualData(existingLog)) {
        setPeriodToday(existingLog.menstrualFlow != null);
        setFlow(existingLog.menstrualFlow ?? null);
        setPain(existingLog.menstrualPain ?? false);
        setPeriodNote(existingLog.menstrualNote ?? '');
        setPeriodEnded(existingLog.menstrualEndedAt != null);
        setEndTime(existingLog.menstrualEndedAt ?? '');
      } else {
        // Règles en cours sans fin déclarée : « Règles aujourd'hui » pré-cochée
        setPeriodToday(status.kind === 'ongoing');
        setFlow(null);
        setPain(false);
        setPeriodNote('');
        setPeriodEnded(false);
        setEndTime('');
      }

      if (existingLog) {
        setAnxietyScore(existingLog.anxietyScore);
        setLumpInThroat(existingLog.lumpInThroat);
        setConflictWithHusband(existingLog.conflictWithHusband);
        setConflictNote(existingLog.conflictNote ?? '');
        setMentalNote(existingLog.mentalNote ?? '');
        setHairLossAmount(existingLog.hairLossAmount !== null ? String(existingLog.hairLossAmount) : '');
        setHaircutDone(existingLog.haircutDone);
        setLegacyHaircutNotes(existingLog.haircutNotes || '');
        setHairWashDone(existingLog.hairWashDone);
        setShampooType(existingLog.shampooType);
        setItchDone(existingLog.itchDone ?? false);
        setItchMoments(existingLog.itchMoments ?? []);
        setItchAfterDelay(existingLog.itchAfterDelay ?? null);
        setHennaDone(existingLog.hennaDone);
        setHairNote(existingLog.hairNote ?? '');
        setSleepHours(
          existingLog.sleepHours !== null && existingLog.sleepHours !== undefined
            ? formatDecimal(existingLog.sleepHours)
            : ''
        );
        setFatigueLevel(existingLog.fatigueLevel ?? null);
        setLegacyNote(existingLog.notes ?? '');

        const medMap = new Map(existingLog.medications.map((m) => [m.name, m]));
        const mergedMeds: DailyMedicationItem[] = defs.map((def) => {
          const found = medMap.get(def.name);
          return found ?? { name: def.name, taken: def.isPrechecked, dosage: def.defaultDosage };
        });
        setMedications(mergedMeds);
      } else {
        setAnxietyScore(null);
        setLumpInThroat(false);
        setConflictWithHusband(false);
        setConflictNote('');
        setMentalNote('');
        setHairLossAmount('');
        setHaircutDone(false);
        setLegacyHaircutNotes('');
        setHairWashDone(false);
        setShampooType(null);
        setItchDone(false);
        setItchMoments([]);
        setItchAfterDelay(null);
        setHennaDone(false);
        setHairNote('');
        setSleepHours('');
        setFatigueLevel(null);
        setLegacyNote('');
        setMedications(defs.map((def) => ({ name: def.name, taken: def.isPrechecked, dosage: def.defaultDosage })));
      }
      setCollapsed(collapsedFromLog(existingLog));
    } catch (e) {
      console.error('Erreur chargement journal:', e);
      Toast.error('Impossible de charger la journée');
    } finally {
      setLoading(false);
    }
  };

  // Chargement asynchrone depuis le stockage à chaque changement de date, et à la fin de la synchro de connexion
  useEffect(() => {
    if (initialSyncing) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, initialSyncing]);

  // Retour sur la page (l'onglet reste monté) : les cartes déjà enregistrées se replient,
  // sans toucher aux champs en cours de saisie
  useFocusEffect(
    useCallback(() => {
      if (initialSyncing) return;
      StorageService.getAllDailyLogs()
        .then((all) => setCollapsed(collapsedFromLog(all[selectedDate] ?? null)))
        .catch((e) => console.error('Erreur repli des cartes:', e));
    }, [selectedDate, initialSyncing])
  );

  const handleToggleMed = (index: number) => {
    setMedications((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], taken: !next[index].taken };
      return next;
    });
  };

  const handleUpdateMedDosage = (index: number, dosage: string) => {
    setMedications((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], dosage };
      return next;
    });
  };

  const handleAddNewMed = async () => {
    if (addingMed) return;
    if (!newMedName.trim()) {
      setNewMedNameError('Indique le nom du complément.');
      return;
    }
    if (hasDotDecimal(newMedDosage)) {
      setNewMedDosageError(DOT_DECIMAL_ERROR);
      return;
    }
    setAddingMed(true);
    try {
      const updatedDefs = await StorageService.addMedication(newMedName, newMedDosage, false);
      setMedDefinitions(updatedDefs);
      setMedications((prev) => [...prev, { name: newMedName.trim(), dosage: newMedDosage.trim(), taken: true }]);
      setNewMedName('');
      setNewMedDosage('');
      setShowAddMed(false);
    } catch {
      Toast.error('Connexion requise pour ajouter un complément');
    } finally {
      setAddingMed(false);
    }
  };

  // ── Erreurs de saisie, affichées sous les champs concernés ──
  const cycleErrors: { flow?: string; note?: string; time?: string } = {};
  if (cycleCardVisible) {
    if (periodToday && flow === null) cycleErrors.flow = "Indique l'intensité du flux (1 à 10).";
    if (periodToday && periodNote.length > NOTE_MAX_LENGTH)
      cycleErrors.note = `La note ne doit pas dépasser ${NOTE_MAX_LENGTH} caractères.`;
    if (periodEnded) {
      const time = normalizeTime(endTime);
      if (!endTime.trim()) cycleErrors.time = "Indique l'heure de fin des règles.";
      else if (!time) cycleErrors.time = 'Heure invalide, format attendu : 14:30.';
      else if (selectedDate === todayIso() && time > currentTime())
        cycleErrors.time = "L'heure de fin ne peut pas être dans le futur.";
    }
  }

  const tooLong = (text: string) =>
    text.length > SECTION_NOTE_MAX_LENGTH ? `La note ne doit pas dépasser ${SECTION_NOTE_MAX_LENGTH} caractères.` : undefined;
  const conflictNoteError =
    conflictWithHusband && conflictNote.length > SECTION_NOTE_MAX_LENGTH
      ? `La description ne doit pas dépasser ${SECTION_NOTE_MAX_LENGTH} caractères.`
      : undefined;
  const mentalNoteError = tooLong(mentalNote);
  const hairNoteError = tooLong(hairNote);

  const sleepParse = parseDecimal(sleepHours);
  const sleepOutOfRange = sleepParse.value !== null && (sleepParse.value < 0 || sleepParse.value > 24);
  const sleepError =
    sleepParse.error === DOT_DECIMAL_ERROR
      ? DOT_DECIMAL_ERROR
      : sleepParse.error || sleepOutOfRange
        ? "Indique un nombre d'heures entre 0 et 24, ex : 7,5."
        : undefined;
  const sleepValue = sleepError ? null : sleepParse.value;

  const hairLossTrimmed = hairLossAmount.trim();
  const hairLossError =
    hairLossTrimmed !== '' && !/^\d+$/.test(hairLossTrimmed) ? 'Indique un nombre entier, ex : 35.' : undefined;
  const hairLossValue = hairLossTrimmed !== '' && !hairLossError ? parseInt(hairLossTrimmed, 10) : null;

  // Démangeaisons : seulement si le lavage et la case sont cochés
  const itchActive = hairWashDone && itchDone;
  const itchMomentsError =
    itchActive && itchMoments.length === 0 ? 'Indique quand les démangeaisons sont apparues.' : undefined;
  const itchDelayError =
    itchActive && itchMoments.includes('apres') && !itchAfterDelay ? 'Précise le délai après le lavage.' : undefined;

  const medsDosageError = medications.some((m) => hasDotDecimal(m.dosage)) ? DOT_DECIMAL_ERROR : undefined;

  const sectionErrors: Record<SectionKey, boolean> = {
    cycle: Object.keys(cycleErrors).length > 0,
    mental: !!conflictNoteError || !!mentalNoteError,
    sleep: !!sleepError,
    meds: !!medsDosageError,
    hair: !!hairLossError || !!hairNoteError || !!itchMomentsError || !!itchDelayError,
  };

  // ── Repli des cartes ──
  const sectionOrder: SectionKey[] = [...(cycleCardVisible ? (['cycle'] as const) : []), 'mental', 'sleep', 'meds', 'hair'];
  const erroredSections = sectionOrder.filter((k) => sectionErrors[k]);
  const hasFormErrors = erroredSections.length > 0;

  // Une carte en erreur reste ouverte pour que l'erreur soit visible
  const isExpanded = (key: SectionKey) => !collapsed[key] || sectionErrors[key];
  const toggleSection = (key: SectionKey) => setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleDeclarePeriod = () => {
    setCycleCardVisible(true);
    setPeriodToday(true);
    setPeriodEnded(false);
    setCollapsed((prev) => ({ ...prev, cycle: false }));
  };

  const handlePeriodTodayChange = (value: boolean) => {
    setPeriodToday(value);
    // « Plus de règles » n'est proposé que les jours sans règles
    if (value) setPeriodEnded(false);
  };

  const handleItchDoneChange = () => {
    // Décocher efface les moments et le délai
    if (itchDone) {
      setItchMoments([]);
      setItchAfterDelay(null);
    }
    setItchDone(!itchDone);
  };

  const handleToggleItchMoment = (moment: ItchMoment) => {
    const selected = itchMoments.includes(moment);
    setItchMoments(selected ? itchMoments.filter((m) => m !== moment) : [...itchMoments, moment]);
    // « Après » désélectionné : le délai n'a plus de sens
    if (selected && moment === 'apres') setItchAfterDelay(null);
  };

  const handleSave = async () => {
    if (hasFormErrors || saving) return;
    setSaving(true);
    try {
      const log: DailyLog = {
        date: selectedDate,
        anxietyScore,
        lumpInThroat,
        conflictWithHusband,
        // Dispute décochée : la description est effacée
        conflictNote: conflictWithHusband ? conflictNote.trim() : '',
        mentalNote: mentalNote.trim(),
        hairLossAmount: hairLossValue,
        haircutDone,
        haircutNotes: legacyHaircutNotes,
        hairWashDone,
        shampooType: hairWashDone ? shampooType : null,
        itchDone: itchActive,
        itchMoments: itchActive ? itchMoments : [],
        itchAfterDelay: itchActive && itchMoments.includes('apres') ? itchAfterDelay : null,
        hennaDone,
        hairNote: hairNote.trim(),
        sleepHours: sleepValue,
        fatigueLevel,
        notes: legacyNote,
        medications,
        menstrualFlow: cycleCardVisible && periodToday ? flow : null,
        menstrualPain: cycleCardVisible && periodToday ? pain : null,
        menstrualNote: cycleCardVisible && periodToday ? periodNote.trim() : '',
        menstrualEndedAt: cycleCardVisible && periodEnded ? normalizeTime(endTime) : null,
      };

      await StorageService.saveDailyLog(log);
      Alert.alert('Journée enregistrée ✓', `Journée du ${frDate(selectedDate)} sauvegardée.`);
      if (onSaved) onSaved();
    } catch (e) {
      console.error('Erreur enregistrement journal:', e);
      Toast.error('Connexion requise pour enregistrer');
    } finally {
      setSaving(false);
    }
  };

  const takenCount = medications.filter((m) => m.taken).length;
  const anxiety = anxietyBadge(anxietyScore);

  return (
    <KeyboardAwareScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      bottomOffset={24}>
      {header}

      {initialSyncing && (
        <View style={styles.sections}>
          <SkeletonCard lines={2} height={120} />
          <SkeletonCard lines={3} height={160} />
          <SkeletonCard lines={3} height={160} />
        </View>
      )}
      <View
        style={[styles.sections, loading && { opacity: 0.5 }, initialSyncing && { display: 'none' }]}
        pointerEvents={loading ? 'none' : 'auto'}>
        {/* ── 0. Cycle menstruel (proposé seulement au bon moment) ── */}
        {cycleCardVisible && (
          <CollapsibleCard
            icon={Droplet}
            iconBg={Palette.raspberrySoft}
            iconColor={Palette.raspberry}
            title={SECTION_TITLES.cycle}
            subtitle={cycleSubtitle(cycleStatus)}
            right={periodToday ? <Badge label="Menstrues" tone="raspberry" /> : undefined}
            expanded={isExpanded('cycle')}
            onToggle={() => toggleSection('cycle')}>
            <ToggleRow
              title="Règles aujourd'hui"
              subtitle="Flux, douleur et note du jour"
              value={periodToday}
              onValueChange={handlePeriodTodayChange}
              activeColor={Palette.raspberry}
              activeBg={Palette.raspberrySoft}
            />
            {periodToday && (
              <View style={{ gap: 16 }}>
                <View style={{ gap: 8 }}>
                  <View style={styles.rowBetween}>
                    <AppText variant="labelMd">Flux</AppText>
                    {flow !== null && <Badge label={`${flow} / 10 · ${flowLabel(flow)}`} tone="neutral" />}
                  </View>
                  <View style={styles.rowBetween}>
                    <AppText variant="bodySm" color={Palette.textMuted}>
                      1 (Très léger)
                    </AppText>
                    <AppText variant="bodySm" color={Palette.textMuted}>
                      10 (Très abondant)
                    </AppText>
                  </View>
                  <View style={styles.scale}>
                    {Array.from({ length: 10 }).map((_, i) => {
                      const value = i + 1;
                      const selected = flow === value;
                      return (
                        <Pressable
                          key={value}
                          onPress={() => setFlow(selected ? null : value)}
                          style={({ pressed }) => [
                            styles.scaleBtn,
                            selected && { backgroundColor: Palette.raspberry },
                            pressed && { transform: [{ scale: 0.9 }] },
                          ]}>
                          <AppText variant="labelMd" color={selected ? '#FFFFFF' : Palette.text}>
                            {value}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                  {cycleErrors.flow && <FieldError text={cycleErrors.flow} />}
                </View>

                <View style={styles.inlineRow}>
                  <AppText variant="labelMd">Douleur</AppText>
                  <Segmented
                    options={[
                      { id: 'absente', label: 'Absente' },
                      { id: 'presente', label: 'Présente' },
                    ]}
                    value={pain ? 'presente' : 'absente'}
                    onChange={(v) => setPain(v === 'presente')}
                  />
                </View>

                <NoteField
                  value={periodNote}
                  onChangeText={setPeriodNote}
                  placeholder="Petite note (ex : crampes le matin)"
                  maxLength={NOTE_MAX_LENGTH}
                  error={cycleErrors.note}
                />
              </View>
            )}

            {/* « Plus de règles » : seulement les jours sans règles (ou fin déjà saisie sur un ancien journal) */}
            {(!periodToday || periodEnded) && (
              <ToggleRow
                icon={Clock}
                title="Plus de règles"
                subtitle="Les règles se sont arrêtées aujourd'hui"
                value={periodEnded}
                onValueChange={setPeriodEnded}
                activeColor={Palette.raspberry}
                activeBg={Palette.raspberrySoft}
              />
            )}
            {periodEnded && (
              <View style={{ gap: 6 }}>
                <AppText variant="labelMd">Heure de fin</AppText>
                <TextInput
                  style={[inputStyle, styles.input]}
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="Ex : 14:30"
                  placeholderTextColor={Palette.textMuted}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                />
                {cycleErrors.time && <FieldError text={cycleErrors.time} />}
                {periodToday && !cycleErrors.time && (
                  <AppText variant="bodySm" color={Palette.textMuted}>
                    Règles le matin, arrêtées à {normalizeTime(endTime)}.
                  </AppText>
                )}
              </View>
            )}
          </CollapsibleCard>
        )}

        {/* ── 1. Anxiété & état mental ── */}
        <CollapsibleCard
          icon={Brain}
          iconBg={Palette.coralSoft}
          iconColor={Palette.coralDeep}
          title={SECTION_TITLES.mental}
          right={<Badge label={anxiety.label} tone={anxiety.tone} />}
          expanded={isExpanded('mental')}
          onToggle={() => toggleSection('mental')}>
          <View style={{ gap: 8 }}>
            <View style={styles.rowBetween}>
              <AppText variant="bodySm" color={Palette.textMuted}>
                0 (Paisible)
              </AppText>
              <AppText variant="bodySm" color={Palette.textMuted}>
                10 (Accablant)
              </AppText>
            </View>
            <View style={styles.scale}>
              {Array.from({ length: 11 }).map((_, score) => {
                const selected = anxietyScore === score;
                return (
                  <Pressable
                    key={score}
                    onPress={() => setAnxietyScore(selected ? null : score)}
                    style={({ pressed }) => [
                      styles.scaleBtn,
                      selected && styles.scaleBtnActive,
                      pressed && { transform: [{ scale: 0.9 }] },
                    ]}>
                    <AppText variant="labelMd" color={selected ? '#FFFFFF' : Palette.text}>
                      {score}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <ToggleRow
            icon={Wind}
            title="Boule dans la gorge"
            subtitle="Sensation d'oppression ou spasme"
            value={lumpInThroat}
            onValueChange={setLumpInThroat}
            activeColor={Palette.coralDeep}
            activeBg={Palette.coralSoft}
          />
          <ToggleRow
            icon={HeartCrack}
            title="Grosse dispute de couple"
            subtitle="Événement de stress relationnel aigu"
            value={conflictWithHusband}
            onValueChange={setConflictWithHusband}
            activeColor={Palette.coralDeep}
            activeBg={Palette.coralSoft}
          />
          {conflictWithHusband && (
            <NoteField
              value={conflictNote}
              onChangeText={setConflictNote}
              placeholder="Décris la dispute (facultatif)"
              maxLength={SECTION_NOTE_MAX_LENGTH}
              error={conflictNoteError}
            />
          )}
          <NoteField
            label="Note"
            value={mentalNote}
            onChangeText={setMentalNote}
            placeholder="Ressenti, contexte… (facultatif)"
            maxLength={SECTION_NOTE_MAX_LENGTH}
            error={mentalNoteError}
          />
        </CollapsibleCard>

        {/* ── 2. Sommeil & fatigue ── */}
        <CollapsibleCard
          icon={Moon}
          title={SECTION_TITLES.sleep}
          right={
            sleepValue !== null && !sleepError ? <Badge label={`${formatDecimal(sleepValue)} h`} tone="neutral" /> : undefined
          }
          expanded={isExpanded('sleep')}
          onToggle={() => toggleSection('sleep')}>
          <View style={{ gap: 10 }}>
            <AppText variant="labelMd">Heures de sommeil</AppText>
            <View style={styles.wrap}>
              {SLEEP_QUICK.map((h) => {
                const selected = sleepValue === h;
                return (
                  <Chip
                    key={h}
                    label={`${formatDecimal(h)} h`}
                    selected={selected}
                    onPress={() => setSleepHours(selected ? '' : formatDecimal(h))}
                    style={!selected && styles.flatChip}
                  />
                );
              })}
            </View>
            <TextInput
              style={[inputStyle, styles.input]}
              keyboardType="decimal-pad"
              value={sleepHours}
              onChangeText={(t) => setSleepHours(toCommaInput(t))}
              placeholder="Ou valeur précise, ex : 5,5"
              placeholderTextColor={Palette.textMuted}
            />
            {sleepError && <FieldError text={sleepError} />}
          </View>
          <View style={{ gap: 10 }}>
            <AppText variant="labelMd">Fatigue au réveil</AppText>
            <View style={styles.wrap}>
              {FATIGUE_OPTIONS.map((opt) => {
                const selected = fatigueLevel === opt.id;
                return (
                  <Chip
                    key={opt.id}
                    label={opt.label}
                    selected={selected}
                    onPress={() => setFatigueLevel(selected ? null : opt.id)}
                    style={!selected && styles.flatChip}
                  />
                );
              })}
            </View>
          </View>
        </CollapsibleCard>

        {/* ── 3. Traitements & suppléments ── */}
        <CollapsibleCard
          icon={Pill}
          iconBg={Palette.limeSoft}
          iconColor={Palette.primary}
          title={SECTION_TITLES.meds}
          right={<Badge label={`${takenCount} / ${medications.length} pris`} tone="limeSoft" />}
          expanded={isExpanded('meds')}
          onToggle={() => toggleSection('meds')}>
          <View style={{ gap: 8 }}>
            {medications.map((item, index) => {
              const isForcapil = item.name.toLowerCase().includes('forcapil');
              return (
                <View key={item.name} style={[styles.medRow, item.taken && styles.medRowActive]}>
                  <Pressable style={styles.medLeft} onPress={() => handleToggleMed(index)} hitSlop={4}>
                    <View style={[styles.checkbox, item.taken && styles.checkboxActive]}>
                      {item.taken && <Check size={14} color={Palette.onLime} strokeWidth={3} />}
                    </View>
                    <AppText
                      variant="bodyMd"
                      color={item.taken ? Palette.text : Palette.textMuted}
                      style={{ flexShrink: 1, fontFamily: item.taken ? Type.labelMd.fontFamily : Type.bodyMd.fontFamily }}>
                      {item.name}
                    </AppText>
                  </Pressable>
                  {isForcapil ? (
                    <Segmented
                      options={[
                        { id: '1 comprimé', label: '1 comp.' },
                        { id: '2 comprimés', label: '2 comp.' },
                      ]}
                      value={item.dosage}
                      onChange={(dose) => handleUpdateMedDosage(index, dose)}
                    />
                  ) : (
                    <TextInput
                      style={styles.dosageInput}
                      value={item.dosage}
                      onChangeText={(val) => handleUpdateMedDosage(index, toCommaDecimals(val))}
                      placeholder="Dosage"
                      placeholderTextColor={Palette.textMuted}
                    />
                  )}
                </View>
              );
            })}
          </View>
          {medsDosageError && <FieldError text={medsDosageError} />}

          {!showAddMed ? (
            <PillButton
              label="Ajouter un médicament / complément"
              icon={CirclePlus}
              variant="ghost"
              compact
              onPress={() => setShowAddMed(true)}
            />
          ) : (
            <View style={styles.addMed}>
              <AppText variant="labelMd">Nouveau complément</AppText>
              <TextInput
                style={[inputStyle, styles.input, styles.inputOnLow]}
                value={newMedName}
                onChangeText={(v) => {
                  setNewMedName(v);
                  if (newMedNameError) setNewMedNameError(undefined);
                }}
                placeholder="Nom (ex : Zinc, Huile d'onagre…)"
                placeholderTextColor={Palette.textMuted}
                editable={!addingMed}
              />
              {newMedNameError && <FieldError text={newMedNameError} />}
              <TextInput
                style={[inputStyle, styles.input, styles.inputOnLow]}
                value={newMedDosage}
                onChangeText={(v) => {
                  setNewMedDosage(toCommaDecimals(v));
                  if (newMedDosageError) setNewMedDosageError(undefined);
                }}
                placeholder="Dosage habituel (ex : 1 gélule)"
                placeholderTextColor={Palette.textMuted}
                editable={!addingMed}
              />
              {newMedDosageError && <FieldError text={newMedDosageError} />}
              <View style={styles.addMedActions}>
                <PillButton
                  label="Annuler"
                  variant="ghost"
                  compact
                  disabled={addingMed}
                  onPress={() => {
                    setShowAddMed(false);
                    setNewMedNameError(undefined);
                    setNewMedDosageError(undefined);
                  }}
                  style={{ flex: 1 }}
                />
                <PillButton
                  label="Ajouter"
                  variant="lime"
                  icon={Check}
                  compact
                  loading={addingMed}
                  onPress={handleAddNewMed}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}
        </CollapsibleCard>

        {/* ── 4. Cheveux & soins ── */}
        <CollapsibleCard
          icon={Sparkles}
          iconBg={Palette.limeSoft}
          iconColor={Palette.primary}
          title={SECTION_TITLES.hair}
          right={
            hairLossValue !== null ? (
              <Badge label={`${hairLossValue} cheveu${hairLossValue > 1 ? 'x' : ''}`} tone="neutral" />
            ) : undefined
          }
          expanded={isExpanded('hair')}
          onToggle={() => toggleSection('hair')}>
          <View style={styles.hairSections}>
            <View style={{ gap: 10 }}>
              <ToggleRow icon={ShowerHead} title="Lavage des cheveux" value={hairWashDone} onValueChange={setHairWashDone} />
              {hairWashDone && (
                <View style={styles.wrap}>
                  {SHAMPOO_OPTIONS.map((opt) => {
                    const selected = shampooType === opt.id;
                    return (
                      <Chip
                        key={opt.id}
                        label={opt.label}
                        icon={Droplets}
                        selected={selected}
                        onPress={() => setShampooType(selected ? null : opt.id)}
                        style={!selected && styles.flatChip}
                      />
                    );
                  })}
                </View>
              )}
            </View>

            {hairWashDone && (
              <View style={{ gap: 10 }}>
                <Pressable
                  style={styles.itchRow}
                  onPress={handleItchDoneChange}
                  hitSlop={4}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: itchDone }}>
                  <View style={[styles.checkbox, itchDone && styles.checkboxActive]}>
                    {itchDone && <Check size={14} color={Palette.onLime} strokeWidth={3} />}
                  </View>
                  <AppText variant="labelMd">Démangeaisons</AppText>
                </Pressable>
                {itchDone && (
                  <>
                    <View style={styles.wrap}>
                      {ITCH_MOMENT_OPTIONS.map((opt) => {
                        const selected = itchMoments.includes(opt.id);
                        return (
                          <Chip
                            key={opt.id}
                            label={opt.label}
                            icon={selected ? Check : Square}
                            selected={selected}
                            onPress={() => handleToggleItchMoment(opt.id)}
                            style={!selected && styles.flatChip}
                          />
                        );
                      })}
                    </View>
                    {itchMomentsError && <FieldError text={itchMomentsError} />}
                    {itchMoments.includes('apres') && (
                      <View style={styles.wrap}>
                        {ITCH_AFTER_DELAY_OPTIONS.map((opt) => {
                          const selected = itchAfterDelay === opt.id;
                          return (
                            <Chip
                              key={opt.id}
                              label={opt.label}
                              icon={Clock}
                              selected={selected}
                              onPress={() => setItchAfterDelay(selected ? null : opt.id)}
                              style={!selected && styles.flatChip}
                            />
                          );
                        })}
                      </View>
                    )}
                    {itchDelayError && <FieldError text={itchDelayError} />}
                  </>
                )}
              </View>
            )}

            <View style={{ gap: 10 }}>
              <AppText variant="labelMd">Chute au réveil pré-douche + brossage</AppText>
              <TextInput
                style={[inputStyle, styles.input]}
                keyboardType="number-pad"
                value={hairLossAmount}
                onChangeText={setHairLossAmount}
                placeholder="Nombre estimé, ex : 35"
                placeholderTextColor={Palette.textMuted}
              />
              {hairLossError && <FieldError text={hairLossError} />}
            </View>

            <View style={styles.tilesRow}>
              <SwitchTile icon={Leaf} label="Soin henné" value={hennaDone} onValueChange={setHennaDone} />
              <SwitchTile icon={Scissors} label="Coupe de cheveux" value={haircutDone} onValueChange={setHaircutDone} />
            </View>

            <NoteField
              label="Note"
              value={hairNote}
              onChangeText={setHairNote}
              placeholder="Observations, soins… (facultatif)"
              maxLength={SECTION_NOTE_MAX_LENGTH}
              error={hairNoteError}
            />
          </View>
        </CollapsibleCard>

        {!cycleCardVisible && (
          <PillButton
            label="Mes règles ont commencé"
            icon={Droplet}
            variant="ghost"
            compact
            onPress={handleDeclarePeriod}
          />
        )}

        <View style={{ gap: 10, marginTop: 4 }}>
          <PillButton
            label={saving ? 'Sauvegarde en cours…' : 'Enregistrer la journée'}
            icon={CircleCheck}
            loading={saving}
            disabled={hasFormErrors}
            onPress={handleSave}
          />
          {hasFormErrors && (
            <AppText variant="bodySm" color={Palette.error} style={{ textAlign: 'center' }}>
              Corrige {erroredSections.length > 1 ? 'les cartes' : 'la carte'}{' '}
              {erroredSections.map((k) => `« ${SECTION_TITLES[k]} »`).join(', ')} pour enregistrer.
            </AppText>
          )}
          <AppText variant="bodySm" color={Palette.textMuted} style={{ textAlign: 'center' }}>
            Journée du {frDate(selectedDate)}
          </AppText>
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
};

function FieldError({ text }: { text: string }) {
  return (
    <AppText variant="bodySm" color={Palette.error} style={{ flexShrink: 1 }}>
      {text}
    </AppText>
  );
}

/** Champ de note multiligne avec compteur de caractères et erreur éventuelle. */
function NoteField({
  label,
  value,
  onChangeText,
  placeholder,
  maxLength,
  error,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  maxLength: number;
  error?: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      {label && <AppText variant="labelMd">{label}</AppText>}
      <TextInput
        style={[inputStyle, styles.noteInput]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Palette.textMuted}
        multiline
      />
      <View style={styles.rowBetween}>
        {error ? <FieldError text={error} /> : <View />}
        <AppText variant="bodySm" color={value.length > maxLength ? Palette.error : Palette.textMuted}>
          {value.length} / {maxLength}
        </AppText>
      </View>
    </View>
  );
}

/** Tuile « icône + libellé + interrupteur », pensée pour être placée côte à côte avec une autre. */
function SwitchTile({
  icon: Icon,
  label,
  value,
  onValueChange,
}: {
  icon: LucideIcon;
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, value && styles.tileActive, pressed && { opacity: 0.8 }]}>
      <View style={styles.rowBetween}>
        <Icon size={18} color={value ? Palette.primary : Palette.textMuted} />
        <Toggle value={value} onValueChange={onValueChange} />
      </View>
      <AppText variant="labelMd">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.canvas },
  content: {
    paddingHorizontal: Spacing.margin,
    paddingTop: 8,
    paddingBottom: DockClearance,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  sections: { gap: Spacing.md },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  flatChip: { backgroundColor: Palette.containerLow, shadowOpacity: 0, elevation: 0 },
  scale: { flexDirection: 'row', justifyContent: 'space-between', gap: 3 },
  scaleBtn: {
    flex: 1,
    height: 42,
    maxWidth: 40,
    borderRadius: Radius.full,
    backgroundColor: Palette.containerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleBtnActive: { backgroundColor: Palette.obsidian },
  // Android ajoute une marge verticale aux champs : sans la retirer, le texte est rogné en hauteur
  input: { paddingVertical: 0 },
  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Palette.containerLow,
    borderRadius: Radius.lg,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  medRowActive: { backgroundColor: 'rgba(142,227,65,0.12)' },
  medLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Palette.outlineVariant,
    backgroundColor: Palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: Palette.lime, borderColor: Palette.lime },
  hairSections: { gap: 24 },
  itchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start' },
  dosageInput: {
    width: '42%',
    minWidth: 110,
    height: 38,
    paddingVertical: 0,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    backgroundColor: Palette.card,
    fontFamily: Type.bodySm.fontFamily,
    fontSize: 13,
    color: Palette.textVariant,
    textAlign: 'center',
  },
  addMed: { gap: 10, backgroundColor: Palette.containerLow, borderRadius: Radius.lg, padding: 14 },
  inputOnLow: { backgroundColor: Palette.card },
  addMedActions: { flexDirection: 'row', gap: 8 },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.containerLow,
    borderRadius: Radius.lg,
    padding: 14,
  },
  tilesRow: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    gap: 10,
    backgroundColor: Palette.containerLow,
    borderRadius: Radius.lg,
    padding: 14,
  },
  tileActive: { backgroundColor: 'rgba(142,227,65,0.12)' },
  noteInput: {
    height: undefined,
    minHeight: 72,
    borderRadius: Radius.lg,
    paddingTop: 14,
    paddingBottom: 14,
    textAlignVertical: 'top',
  },
});
