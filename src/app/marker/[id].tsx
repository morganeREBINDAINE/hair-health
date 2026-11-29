import React, { useState, useCallback } from 'react';
import { View, StyleSheet, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, CircleCheck, Droplet, TriangleAlert, ChartLine, BellRing, Pencil, Settings2 } from 'lucide-react-native';
import { LabMarkerDefinition, LabTest } from '../../types';
import { StorageService } from '../../services/storageService';
import { Palette, Spacing, DockClearance, Radius } from '../../constants/theme';
import { AppText, Badge, Card, IconCircle, ScreenHeader, Segmented } from '../../components/ui';
import { TimeSeriesChart } from '../../components/charts';
import { frDate, todayIso } from '../../lib/dates';
import { Toast } from '../../lib/toast';
import { computeRecheckReminders } from '../../lib/labStatus';
import { CheckupAlerts } from '../../components/analyses/CheckupAlerts';
import { MarkerSettingsSheet } from '../../components/analyses/MarkerSettingsSheet';
import { MarkerRenameSheet } from '../../components/analyses/MarkerRenameSheet';
import { markerChartSeries } from '../../lib/markerChart';

type Period = '6m' | '1y' | '3y' | '5y' | 'all';

const PERIOD_MONTHS: Record<Exclude<Period, 'all'>, number> = { '6m': 6, '1y': 12, '3y': 36, '5y': 60 };

function monthsAgoIso(months: number): string {
  const d = new Date(`${todayIso()}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

export default function MarkerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [period, setPeriod] = useState<Period>('1y');
  const [markers, setMarkers] = useState<LabMarkerDefinition[]>([]);
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  // Fiche « Réglages » ; la valeur sert de key pour repartir de l'état enregistré
  const [settingsSession, setSettingsSession] = useState<number | null>(null);
  const [renameSession, setRenameSession] = useState<number | null>(null);
  const marker = markers.find((m) => m.id === id) ?? null;

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          setMarkers(await StorageService.getLabMarkers());
          setLabTests(await StorageService.getLabTests());
        } catch (e) {
          console.error('Erreur chargement analyse:', e);
          Toast.error("Impossible de charger l'analyse");
        }
      })();
    }, [id])
  );

  // Toutes les mesures de cette analyse, de la plus récente à la plus ancienne
  const history = labTests
    .filter((t) => t.values[id] !== undefined)
    .map((t) => ({ date: t.date, value: t.values[id] }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const toIso = todayIso();
  // « Depuis le début » : de la première mesure à aujourd'hui
  const oldest = history.length ? history[history.length - 1].date : null;
  const fromIso = period === 'all' ? (oldest && oldest < toIso ? oldest : monthsAgoIso(12)) : monthsAgoIso(PERIOD_MONTHS[period]);
  const { points: inPeriod, estimatedStart, lastBefore } = markerChartSeries(history, fromIso, toIso);
  const chartWidth = Math.min(width, 640) - Spacing.margin * 2 - 40;

  const goBack = () => router.navigate('/analyses');

  const reminder = marker?.recheckMonths ? computeRecheckReminders(labTests, [marker], todayIso())[0] : null;
  const openSettings = () => setSettingsSession((n) => (n ?? 0) + 1);
  const openRename = () => setRenameSession((n) => (n ?? 0) + 1);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={marker?.name ?? 'Analyse'}
        eyebrow="Évolution"
        right={
          <View style={styles.inline}>
            {marker && (
              <Pressable onPress={openSettings} style={styles.backBtn} hitSlop={6} accessibilityLabel="Réglages de la molécule">
                <Settings2 size={18} color={Palette.text} />
              </Pressable>
            )}
            <Pressable onPress={goBack} style={styles.backBtn} hitSlop={6} accessibilityLabel="Retour aux analyses">
              <ArrowLeft size={18} color={Palette.text} />
            </Pressable>
          </View>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!marker ? (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            <AppText variant="bodyMd" color={Palette.textMuted}>
              Analyse introuvable.
            </AppText>
          </Card>
        ) : (
          <>
            <View style={styles.inlineLg}>
              <IconCircle icon={Droplet} size={44} bg={Palette.limeSoft} color={Palette.primary} />
              <View style={{ flexShrink: 1 }}>
                <Pressable
                  onPress={openRename}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Renommer ${marker.name}`}
                  style={styles.nameRow}>
                  <AppText variant="headlineLg" style={{ flexShrink: 1 }}>
                    {marker.name}
                  </AppText>
                  <Pencil size={16} color={Palette.textMuted} />
                </Pressable>
                <AppText variant="bodySm" color={Palette.textMuted}>
                  Cible fonctionnelle : {marker.minFunctional} – {marker.maxFunctional} {marker.unit}
                </AppText>
              </View>
            </View>

            <Card style={{ gap: 10 }} onPress={openSettings} accessibilityHint="Ouvre les réglages de la molécule">
              <View style={styles.inline}>
                <BellRing size={18} color={Palette.primary} />
                <AppText variant="labelMd" style={{ flexShrink: 1 }}>
                  {marker.recheckMonths
                    ? `Contrôle tous les ${marker.recheckMonths === 12 ? 'ans' : '6 mois'} si dans la norme`
                    : 'Aucun rappel de contrôle'}
                </AppText>
              </View>
              {reminder && (
                <AppText variant="labelMd" color={reminder.due ? Palette.coralDeep : Palette.text}>
                  {!reminder.dueDate
                    ? 'Aucune valeur : contrôle à faire'
                    : reminder.due
                    ? `Contrôle à faire depuis le ${frDate(reminder.dueDate)}`
                    : `Prochain contrôle le ${frDate(reminder.dueDate)}`}
                </AppText>
              )}
              <CheckupAlerts alerts={marker.alerts ?? []} />
            </Card>

            <Segmented
              options={[
                { id: '6m', label: '6 mois' },
                { id: '1y', label: '1 an' },
                { id: '3y', label: '3 ans' },
                { id: '5y', label: '5 ans' },
                { id: 'all', label: 'Tout' },
              ]}
              value={period}
              onChange={setPeriod}
              style={{ alignSelf: 'flex-start' }}
            />

            <Card style={{ gap: 12 }}>
              <View style={styles.rowBetween}>
                <AppText variant="labelMd">Évolution ({marker.unit})</AppText>
                <Badge label={`${inPeriod.length} mesure${inPeriod.length > 1 ? 's' : ''}`} tone="limeSoft" dot />
              </View>
              {inPeriod.length === 0 ? (
                <View style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
                  <IconCircle icon={ChartLine} size={48} />
                  <AppText variant="bodyMd" color={Palette.textMuted} style={{ textAlign: 'center' }}>
                    Aucune prise de sang sur cette période.
                  </AppText>
                  {lastBefore && (
                    <AppText variant="bodySm" color={Palette.textMuted} style={{ textAlign: 'center' }}>
                      Dernière valeur : {lastBefore.value} {marker.unit} le {frDate(lastBefore.date)}
                    </AppText>
                  )}
                </View>
              ) : (
                <TimeSeriesChart
                  points={inPeriod}
                  estimatedStart={estimatedStart}
                  width={chartWidth}
                  min={marker.minFunctional}
                  max={marker.maxFunctional}
                  fromIso={fromIso}
                  toIso={toIso}
                />
              )}
              <View style={styles.inline}>
                <View style={styles.legendBand} />
                <AppText variant="labelSm" color={Palette.textMuted}>
                  Zone optimale : {marker.minFunctional} – {marker.maxFunctional} {marker.unit}
                </AppText>
              </View>
              {estimatedStart && inPeriod.length > 0 && (
                <View style={styles.inline}>
                  <View style={styles.legendDashed} />
                  <AppText variant="labelSm" color={Palette.textMuted} style={{ flexShrink: 1 }}>
                    Valeur estimée au début de la période (≈ {estimatedStart.value} {marker.unit}), d&apos;après la mesure
                    du {frDate(lastBefore?.date ?? estimatedStart.date)}
                  </AppText>
                </View>
              )}
            </Card>

            <AppText variant="headlineSm" style={{ marginTop: 4 }}>
              Prises de sang
            </AppText>

            {history.length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
                <AppText variant="bodyMd" color={Palette.textMuted}>
                  Aucune valeur enregistrée pour cette analyse.
                </AppText>
              </Card>
            ) : (
              <Card style={{ gap: 6 }}>
                {history.map((p, i) => {
                  const ok = p.value >= marker.minFunctional && p.value <= marker.maxFunctional;
                  const Icon = ok ? CircleCheck : TriangleAlert;
                  return (
                    <View key={`${p.date}-${i}`} style={styles.resultRow}>
                      <AppText variant="bodyMd" color={Palette.textVariant}>
                        {frDate(p.date)}
                      </AppText>
                      <View style={styles.inline}>
                        <AppText variant="labelMd" style={{ fontSize: 15 }}>
                          {p.value} {marker.unit}
                        </AppText>
                        <Icon size={16} color={ok ? Palette.primary : Palette.coralDeep} />
                      </View>
                    </View>
                  );
                })}
              </Card>
            )}
          </>
        )}
      </ScrollView>

      {marker && settingsSession !== null && (
        <MarkerSettingsSheet
          key={settingsSession}
          visible
          onClose={() => setSettingsSession(null)}
          marker={marker}
          markers={markers}
          onMarkersChange={setMarkers}
        />
      )}

      {marker && renameSession !== null && (
        <MarkerRenameSheet
          key={renameSession}
          visible
          onClose={() => setRenameSession(null)}
          marker={marker}
          markers={markers}
          onMarkersChange={setMarkers}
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
    gap: Spacing.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  inlineLg: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDashed: { width: 22, height: 0, borderTopWidth: 2, borderColor: Palette.primary, borderStyle: 'dashed' },
  legendBand: {
    width: 22,
    height: 10,
    borderRadius: 3,
    backgroundColor: Palette.limeSoft,
    borderWidth: 1,
    borderColor: Palette.limeDim,
    borderStyle: 'dashed',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.container,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: Palette.containerLow,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
