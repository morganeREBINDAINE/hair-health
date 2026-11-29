import * as Crypto from 'expo-crypto';
import { CalendarClock, Check, ClipboardCheck, Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { daysBetween, frDate, todayIso } from '../../lib/dates';
import { CheckupKind, LabMarkerDefinition, PlannedCheckup } from '../../types';
import { AppText, Card, Chip, IconCircle, PillButton, inputStyle } from '../ui';
import { checkupAlerts } from '../../lib/analysisGroups';
import { CheckupAlerts } from './CheckupAlerts';
import { MarkerPicker } from './MarkerPicker';
import { BottomSheet, DateField, Field, sharedStyles } from './shared';

/** Libellé lisible d'une planification (molécules ou examen). */
export function checkupLabel(item: PlannedCheckup, markers: LabMarkerDefinition[]): string {
  if (item.kind === 'exam') return item.examLabel || 'Examen';
  const names = item.markerCodes.map(
    (code) => markers.find((m) => m.code.toLowerCase() === code.toLowerCase())?.name ?? code,
  );
  return names.length ? names.join(', ') : 'Prise de sang';
}

/** À monter avec une `key` propre à chaque ouverture : l'état initial vient des props.
 * Le type est fixé à l'ouverture (`initialKind`, ou celui de la planification modifiée). */
export function PlanningSheet({
  visible,
  onClose,
  initialKind,
  initialCodes,
  editing,
  markers,
  onMarkersChange,
  examSuggestions = [],
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  initialKind: CheckupKind;
  /** Molécules pré-cochées pour une nouvelle prise de sang (ex. depuis l'accueil). */
  initialCodes?: string[];
  editing: PlannedCheckup | null;
  markers: LabMarkerDefinition[];
  /** Appelé avec la liste à jour après la création d'une molécule depuis la fiche. */
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
  /** Examens déjà passés, reproposés en un appui pour planifier un examen. */
  examSuggestions?: string[];
  /** Doit lever une erreur si l'enregistrement échoue. */
  onSave: (item: PlannedCheckup) => Promise<void>;
}) {
  const kind = editing?.kind ?? initialKind;
  const [date, setDate] = useState(editing?.date ?? todayIso());
  const [codes, setCodes] = useState<string[]>(editing?.markerCodes ?? initialCodes ?? []);
  const [examLabel, setExamLabel] = useState(editing?.examLabel ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const changeCodes = (next: string[]) => {
    setError(null);
    setCodes(next);
  };

  const handleSave = async () => {
    if (kind === 'blood' && codes.length === 0) {
      setError('Sélectionne au moins une molécule à doser.');
      return;
    }
    if (kind === 'exam' && !examLabel.trim()) {
      setError("Indique l'examen à réaliser.");
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: editing?.id ?? Crypto.randomUUID(),
        kind,
        date,
        markerCodes: kind === 'blood' ? codes : [],
        examLabel: kind === 'exam' ? examLabel.trim() : '',
        note: note.trim(),
        done: editing?.done ?? false,
      });
      onClose();
    } catch {
      // Le toast d'erreur est affiché par l'écran parent ; on garde la saisie
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      icon={CalendarClock}
      title={
        editing ? 'Modifier la planification' : kind === 'blood' ? 'Planifier une prise de sang' : 'Planifier un examen'
      }
      subtitle={kind === 'blood' ? 'Prise de sang à venir' : 'Examen médical à venir'}>
      <DateField label="Date prévue" value={date} onChange={setDate} mode="future" />
      {kind === 'blood' ? (
        <MarkerPicker
          label="Molécules à doser"
          markers={markers}
          value={codes}
          onChange={changeCodes}
          onMarkersChange={onMarkersChange}
          error={error}
        />
      ) : (
        <Field label="Examens à réaliser" error={error}>
          {examSuggestions.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {examSuggestions.map((label) => (
                <Chip
                  key={label}
                  label={label}
                  selected={examLabel.trim() === label}
                  onPress={() => {
                    setExamLabel(label);
                    setError(null);
                  }}
                />
              ))}
            </View>
          )}
          <TextInput
            style={inputStyle}
            value={examLabel}
            onChangeText={(t) => {
              setExamLabel(t);
              setError(null);
            }}
            placeholder="Ex : échographie thyroïdienne"
            placeholderTextColor={Palette.textMuted}
          />
        </Field>
      )}
      {kind === 'blood' && <CheckupAlerts alerts={checkupAlerts(codes, markers)} />}
      <Field label="Note (optionnel)">
        <TextInput
          style={[inputStyle, sharedStyles.multiline]}
          multiline
          value={note}
          onChangeText={setNote}
          placeholder="Ex : à jeun, ordonnance du Dr …"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <PillButton label="Enregistrer" icon={Check} onPress={handleSave} loading={saving} disabled={saving} />
    </BottomSheet>
  );
}

/** Rendez-vous planifiés non réalisés pour un type donné. */
export function PlannedSection({
  items,
  markers,
  onComplete,
  onEdit,
  onDelete,
}: {
  items: PlannedCheckup[];
  markers: LabMarkerDefinition[];
  onComplete: (item: PlannedCheckup) => void;
  onEdit: (item: PlannedCheckup) => void;
  onDelete: (item: PlannedCheckup) => void;
}) {
  if (items.length === 0) return null;
  const today = todayIso();
  return (
    <View style={{ gap: 10 }}>
      {items.map((item) => {
        const days = daysBetween(today, item.date);
        const when = days < 0 ? `En retard de ${-days} j` : days === 0 ? "Aujourd'hui" : `Dans ${days} j`;
        return (
          <Card key={item.id} style={{ gap: 12, borderWidth: 1, borderColor: Palette.lime }}>
            <View style={sharedStyles.rowBetweenTop}>
              <View style={sharedStyles.inlineLg}>
                <IconCircle icon={CalendarClock} size={40} bg={Palette.limeSoft} color={Palette.primary} />
                <View style={{ flexShrink: 1 }}>
                  <AppText variant="labelSm" color={days < 0 ? Palette.coralDeep : Palette.textMuted}>
                    {frDate(item.date)} · {when}
                  </AppText>
                  <AppText variant="labelMd" style={{ fontSize: 15 }}>
                    {checkupLabel(item, markers)}
                  </AppText>
                </View>
              </View>
              <View style={sharedStyles.actions}>
                <Pressable onPress={() => onEdit(item)} style={sharedStyles.roundBtn} hitSlop={6} accessibilityLabel="Modifier">
                  <Pencil size={16} color={Palette.text} />
                </Pressable>
                <Pressable onPress={() => onDelete(item)} style={sharedStyles.deleteBtn} hitSlop={6} accessibilityLabel="Supprimer">
                  <Trash2 size={17} color={Palette.coralDeep} />
                </Pressable>
              </View>
            </View>
            {item.kind === 'blood' && <CheckupAlerts alerts={checkupAlerts(item.markerCodes, markers)} />}
            {item.note ? (
              <AppText variant="bodySm" color={Palette.textVariant} style={{ fontStyle: 'italic' }}>
                « {item.note} »
              </AppText>
            ) : null}
            <PillButton label="Saisir le résultat" icon={ClipboardCheck} variant="lime" compact onPress={() => onComplete(item)} />
          </Card>
        );
      })}
    </View>
  );
}
