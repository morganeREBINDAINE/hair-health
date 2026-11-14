import * as Crypto from 'expo-crypto';
import { Check, ClipboardList } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { Palette } from '../../constants/theme';
import { actionError } from '../../lib/errors';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { CheckupPanel, LabMarkerDefinition, LinkedAnalyses } from '../../types';
import { PillButton, inputStyle } from '../ui';
import { LinkedAnalysesPicker } from './LinkedAnalysesPicker';
import { MultiTextField, cleanTextList, initialTextList } from './MultiTextField';
import { BottomSheet, Field } from './shared';

/** Création / modification d'un bilan type. À monter avec une `key` propre à chaque ouverture. */
export function CheckupPanelSheet({
  visible,
  onClose,
  editing,
  markers,
  realizedExams,
  onMarkersChange,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  editing: CheckupPanel | null;
  markers: LabMarkerDefinition[];
  realizedExams: string[];
  /** Appelé avec la liste à jour après la création d'une molécule depuis la fiche. */
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
  onSaved: (items: CheckupPanel[]) => void;
}) {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [info, setInfo] = useState(() => initialTextList(editing?.info));
  const [linked, setLinked] = useState<LinkedAnalyses>({
    markerCodes: editing?.markerCodes ?? [],
    examLabels: editing?.examLabels ?? [],
  });
  const [errors, setErrors] = useState<{ title?: string; linked?: string }>({});
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const next: typeof errors = {};
    if (!title.trim()) next.title = 'Indique le nom du bilan.';
    if (linked.markerCodes.length === 0 && linked.examLabels.length === 0)
      next.linked = 'Sélectionne au moins une molécule ou un examen.';
    setErrors(next);
    if (next.title || next.linked) return;

    setSaving(true);
    try {
      const items = await StorageService.saveCheckupPanel({
        id: editing?.id ?? Crypto.randomUUID(),
        title: title.trim(),
        info: cleanTextList(info),
        markerCodes: linked.markerCodes,
        examLabels: linked.examLabels,
      });
      onSaved(items);
      onClose();
    } catch (e) {
      console.error('[analyses] enregistrement bilan', e);
      Toast.error(actionError(e, 'enregistrer le bilan'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      icon={ClipboardList}
      title={editing ? 'Modifier le bilan' : 'Nouveau bilan'}
      subtitle="Prise de sang et examens à réaliser ensemble">
      <Field label="Titre" error={errors.title}>
        <TextInput
          style={inputStyle}
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setErrors((e) => ({ ...e, title: undefined }));
          }}
          placeholder="Ex : Bilan hormonal"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <MultiTextField
        label="Infos (optionnel)"
        values={info}
        onChange={setInfo}
        placeholder="Ex : à faire entre J3 et J5 du cycle, à jeun"
        addLabel="Ajouter une info"
      />
      <LinkedAnalysesPicker
        markers={markers}
        realizedExams={realizedExams}
        onMarkersChange={onMarkersChange}
        value={linked}
        onChange={(v) => {
          setLinked(v);
          setErrors((e) => ({ ...e, linked: undefined }));
        }}
        error={errors.linked}
      />
      <PillButton label="Enregistrer" icon={Check} onPress={handleSave} loading={saving} disabled={saving} />
    </BottomSheet>
  );
}
