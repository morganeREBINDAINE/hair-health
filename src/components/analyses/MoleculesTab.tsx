import React, { useState } from 'react';
import { View, Pressable, Alert } from 'react-native';
import { router } from 'expo-router';
import { Eye, EyeOff, FlaskConical } from 'lucide-react-native';
import { LabMarkerDefinition, LabTest } from '../../types';
import { StorageService } from '../../services/storageService';
import { Palette } from '../../constants/theme';
import { AppText, Card, IconCircle } from '../ui';
import { frDateShort } from '../../lib/dates';
import { Toast } from '../../lib/toast';
import { actionError } from '../../lib/errors';
import { latestValues, normalizeSearch, statusOf } from '../../lib/labStatus';
import { formatDecimal } from '../../lib/numbers';
import { RangeTrack, sharedStyles } from './shared';

export function MoleculesTab({
  markers,
  labTests,
  query,
  outOfRangeOnly,
  onMarkersChange,
}: {
  markers: LabMarkerDefinition[];
  labTests: LabTest[];
  /** Recherche saisie dans le champ fixe de l'écran Analyses. */
  query: string;
  /** Filtre « hors norme » : seules les molécules dont la dernière valeur est trop basse ou trop haute. */
  outOfRangeOnly: boolean;
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
}) {
  const [showHidden, setShowHidden] = useState(false);
  const [busyMarkerId, setBusyMarkerId] = useState<string | null>(null);

  const latest = latestValues(labTests);
  const q = normalizeSearch(query);
  const isOutOfRange = (m: LabMarkerDefinition) => {
    const status = statusOf(latest.get(m.id)?.value, m);
    return status === 'low' || status === 'high';
  };
  const matches = (m: LabMarkerDefinition) =>
    (!q || normalizeSearch(m.name).includes(q) || normalizeSearch(m.code).includes(q)) &&
    (!outOfRangeOnly || isOutOfRange(m));
  // Ordre alphabétique croissant, insensible aux accents et à la casse
  const sorted = [...markers].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
  const visible = sorted.filter((m) => !m.hidden && matches(m));
  const hidden = sorted.filter((m) => m.hidden && matches(m));
  // Pendant une recherche ou un filtre, les molécules masquées qui correspondent sont affichées aussi
  const filtering = q !== '' || outOfRangeOnly;
  const showHiddenList = showHidden || (filtering && hidden.length > 0);

  const toggleHidden = async (m: LabMarkerDefinition) => {
    if (busyMarkerId) return;
    setBusyMarkerId(m.id);
    try {
      onMarkersChange(await StorageService.saveLabMarker({ ...m, hidden: !m.hidden }));
    } catch (e) {
      console.error('[analyses] masquage molécule', e);
      Toast.error(actionError(e, 'modifier'));
    } finally {
      setBusyMarkerId(null);
    }
  };

  const confirmHide = (m: LabMarkerDefinition) => {
    if (busyMarkerId) return;
    Alert.alert(
      'Masquer cette molécule ?',
      `« ${m.name} » n'apparaîtra plus dans la liste. Tu pourras la ré-afficher à tout moment, ses résultats sont conservés.`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Masquer', onPress: () => toggleHidden(m) },
      ],
    );
  };

  const openMarker = (m: LabMarkerDefinition) => router.push({ pathname: '/marker/[id]', params: { id: m.id } });

  return (
    <>
      {visible.length === 0 && !showHiddenList && (
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
          <IconCircle icon={FlaskConical} size={48} />
          <AppText variant="bodyMd" color={Palette.textMuted} style={{ textAlign: 'center' }}>
            {q
              ? `Aucune molécule${outOfRangeOnly ? ' hors norme' : ''} ne correspond à « ${query.trim()} ».`
              : outOfRangeOnly
                ? 'Aucune molécule hors norme : toutes tes dernières valeurs sont dans la cible.'
                : 'Aucune molécule.'}
          </AppText>
        </Card>
      )}

      {visible.map((m) => {
        const last = latest.get(m.id);
        const status = statusOf(last?.value, m);
        const alert = status === 'low' || status === 'high';
        return (
          <Card
            key={m.id}
            onPress={() => openMarker(m)}
            accessibilityLabel={`${m.name}, ${last ? `${formatDecimal(last.value)} ${m.unit} le ${frDateShort(last.date)}` : 'pas encore mesurée'}`}
            accessibilityHint="Ouvre l'évolution de cette molécule"
            style={[{ gap: 14 }, alert && { borderWidth: 1, borderColor: Palette.coralSoft }]}>
            <View style={sharedStyles.rowBetween}>
              <View style={{ flexShrink: 1 }}>
                <AppText variant="headlineSm" style={{ fontSize: 17 }}>
                  {m.name}
                </AppText>
                {last ? (
                  <AppText variant="bodySm" color={Palette.textMuted}>
                    <AppText variant="labelMd" color={alert ? Palette.coralDeep : Palette.text}>
                      {formatDecimal(last.value)} {m.unit}
                    </AppText>
                    {` · ${frDateShort(last.date)}`}
                  </AppText>
                ) : (
                  <AppText variant="bodySm" color={Palette.textMuted}>
                    Pas encore mesuré
                  </AppText>
                )}
              </View>
              <Pressable
                onPress={() => confirmHide(m)}
                disabled={busyMarkerId !== null}
                hitSlop={6}
                accessibilityLabel={`Masquer ${m.name}`}
                style={[sharedStyles.roundBtn, busyMarkerId === m.id && { opacity: 0.4 }]}>
                <EyeOff size={16} color={Palette.textMuted} />
              </Pressable>
            </View>

            <RangeTrack value={last?.value} m={m} />
          </Card>
        );
      })}

      {!filtering && markers.some((m) => m.hidden) && (
        <Pressable
          onPress={() => setShowHidden((v) => !v)}
          style={({ pressed }) => [sharedStyles.addRow, pressed && { transform: [{ scale: 0.98 }] }]}>
          <View style={[sharedStyles.addIcon, { backgroundColor: Palette.container }]}>
            {showHidden ? <Eye size={18} color={Palette.text} /> : <EyeOff size={18} color={Palette.textMuted} />}
          </View>
          <AppText variant="labelMd" color={Palette.textMuted}>
            {showHidden
              ? 'Masquer'
              : `Afficher ${hidden.length} molécule${hidden.length > 1 ? 's masquées' : ' masquée'}`}
          </AppText>
        </Pressable>
      )}

      {showHiddenList &&
        hidden.map((m) => (
          <Card key={m.id} onPress={() => openMarker(m)} style={{ opacity: 0.6 }}>
            <View style={sharedStyles.rowBetween}>
              <AppText variant="headlineSm" style={{ fontSize: 17, flexShrink: 1 }}>
                {m.name}
              </AppText>
              <Pressable
                onPress={() => toggleHidden(m)}
                disabled={busyMarkerId !== null}
                hitSlop={6}
                accessibilityLabel={`Ré-afficher ${m.name}`}
                style={[sharedStyles.roundBtn, busyMarkerId === m.id && { opacity: 0.4 }]}>
                <Eye size={18} color={Palette.textMuted} />
              </Pressable>
            </View>
          </Card>
        ))}

    </>
  );
}

