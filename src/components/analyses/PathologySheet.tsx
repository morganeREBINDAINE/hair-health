import * as Crypto from 'expo-crypto';
import { Check, Stethoscope } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { Palette } from '../../constants/theme';
import { actionError } from '../../lib/errors';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { LabMarkerDefinition, LinkedAnalyses, Pathology } from '../../types';
import { PillButton, inputStyle } from '../ui';
import { LinkedAnalysesPicker } from './LinkedAnalysesPicker';
import { MultiTextField, cleanTextList, initialTextList } from './MultiTextField';
import { BottomSheet, Field } from './shared';

/** Création / modification d'une pathologie. À monter avec une `key` propre à chaque ouverture. */
export function PathologySheet({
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
  editing: Pathology | null;
  markers: LabMarkerDefinition[];
  realizedExams: string[];
  /** Appelé avec la liste à jour après la création d'une molécule depuis la fiche. */
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
  onSaved: (items: Pathology[]) => void;
}) {
  const [title, setTitle] = useState(editing?.title ?? '');
  const [cause, setCause] = useState(() => initialTextList(editing?.cause));
  const [treatment, setTreatment] = useState(() => initialTextList(editing?.treatment));
  const [linked, setLinked] = useState<LinkedAnalyses>({
    markerCodes: editing?.markerCodes ?? [],
    examLabels: editing?.examLabels ?? [],
  });
  const [titleError, setTitleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Analyses liées facultatives : une pathologie peut être suivie sans bilan associé
  const handleSave = async () => {
    if (!title.trim()) {
      setTitleError('Indique le nom de la pathologie.');
      return;
    }

    setSaving(true);
    try {
      const items = await StorageService.savePathology({
        id: editing?.id ?? Crypto.randomUUID(),
        title: title.trim(),
        cause: cleanTextList(cause),
        treatment: cleanTextList(treatment),
        markerCodes: linked.markerCodes,
        examLabels: linked.examLabels,
      });
      onSaved(items);
      onClose();
    } catch (e) {
      console.error('[analyses] enregistrement pathologie', e);
      Toast.error(actionError(e, 'enregistrer la pathologie'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      icon={Stethoscope}
      title={editing ? 'Modifier la pathologie' : 'Nouvelle pathologie'}
      subtitle="Cause, traitement et analyses de suivi">
      <Field label="Titre" error={titleError}>
        <TextInput
          style={inputStyle}
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            setTitleError(null);
          }}
          placeholder="Ex : Hypothyroïdie"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <MultiTextField
        label="Cause"
        values={cause}
        onChange={setCause}
        placeholder="Ex : thyroïdite d'Hashimoto"
        addLabel="Ajouter une cause"
      />
      <MultiTextField
        label="Comment traiter"
        values={treatment}
        onChange={setTreatment}
        placeholder="Ex : Lévothyrox 50 µg le matin à jeun"
        addLabel="Ajouter un traitement"
      />
      <LinkedAnalysesPicker
        markers={markers}
        realizedExams={realizedExams}
        value={linked}
        onChange={setLinked}
        onMarkersChange={onMarkersChange}
      />
      <PillButton label="Enregistrer" icon={Check} onPress={handleSave} loading={saving} disabled={saving} />
    </BottomSheet>
  );
}
