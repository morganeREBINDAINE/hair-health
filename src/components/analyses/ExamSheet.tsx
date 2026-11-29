import React, { useState } from 'react';
import { View, TextInput, Alert, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { Camera, Check, ImagePlus, Plus, ScanLine, X } from 'lucide-react-native';
import { ExamCatalog, MedicalExam, PlannedCheckup } from '../../types';
import { StorageService } from '../../services/storageService';
import { Palette } from '../../constants/theme';
import { AppText, Chip, PillButton, inputStyle } from '../ui';
import { todayIso } from '../../lib/dates';
import { Toast } from '../../lib/toast';
import { actionError } from '../../lib/errors';
import { normalizeSearch } from '../../lib/labStatus';
import { examHistory, findDefinition, findDefinitionByLabel, guessCategory } from '../../lib/examCatalog';
import { BottomSheet, DateField, Field, sharedStyles } from './shared';
import { ExamPhoto, photoStyles } from './ExamPhoto';

/**
 * Saisie / modification d'un examen avec photo facultative : on choisit la catégorie (créable sur place),
 * puis l'examen parmi ceux déjà passés dans cette catégorie (le nouveau passage leur est relié) ou un nouvel examen.
 * À monter avec une `key` propre à chaque ouverture : l'état initial vient des props.
 * `fromPlan` : planification réalisée, supprimée une fois l'examen enregistré.
 */
export function ExamSheet({
  visible,
  onClose,
  editing,
  fromPlan,
  exams,
  catalog,
  onCatalogChange,
  onExamsChange,
  onCheckupsChange,
}: {
  visible: boolean;
  onClose: () => void;
  editing: MedicalExam | null;
  fromPlan: PlannedCheckup | null;
  /** Examens déjà enregistrés, pour indiquer le nombre de passages de chaque examen. */
  exams: MedicalExam[];
  catalog: ExamCatalog;
  /** Appelé avec le catalogue à jour après la création d'une catégorie ou d'un examen. */
  onCatalogChange: (catalog: ExamCatalog) => void;
  onExamsChange: (exams: MedicalExam[]) => void;
  onCheckupsChange?: (checkups: PlannedCheckup[]) => void;
}) {
  const today = todayIso();
  // Examen type de départ : celui de l'examen modifié, ou celui qui correspond au libellé planifié
  const [initial] = useState(() => {
    const def = editing?.definitionId
      ? catalog.definitions.find((d) => d.id === editing.definitionId)
      : fromPlan
      ? findDefinitionByLabel(catalog, fromPlan.examLabel)
      : undefined;
    if (def) return { categoryId: def.categoryId as string | null, definitionId: def.id as string | null, newName: '' };
    const label = editing?.title ?? fromPlan?.examLabel ?? '';
    const hint = editing?.type === 'radio' ? 'radio' : editing?.type === 'echographie' ? 'échographie' : label;
    return { categoryId: guessCategory(catalog.categories, hint)?.id ?? null, definitionId: null, newName: label };
  });
  const [categoryId, setCategoryId] = useState<string | null>(initial.categoryId);
  const [definitionId, setDefinitionId] = useState<string | null>(initial.definitionId);
  const [newName, setNewName] = useState(initial.newName);
  // null : pas de création de catégorie en cours
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [date, setDate] = useState(editing?.date ?? (fromPlan && fromPlan.date <= today ? fromPlan.date : today));
  const [location, setLocation] = useState(editing?.location ?? '');
  const [result, setResult] = useState(editing?.result ?? fromPlan?.note ?? '');
  const [localPhotoUri, setLocalPhotoUri] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const busy = saving || addingCategory;
  const categoryDefs = catalog.definitions.filter((d) => d.categoryId === categoryId);
  const clearError = (key: string) => setErrors((e) => (e[key] ? { ...e, [key]: '' } : e));

  const chooseCategory = (id: string) => {
    if (busy) return;
    setCategoryId(id);
    clearError('category');
    // L'examen choisi appartient à une autre catégorie : son nom passe en saisie libre
    if (definitionId && !catalog.definitions.some((d) => d.id === definitionId && d.categoryId === id)) {
      setNewName(catalog.definitions.find((d) => d.id === definitionId)?.name ?? '');
      setDefinitionId(null);
    }
  };

  const chooseDefinition = (id: string) => {
    if (busy) return;
    setDefinitionId(id === definitionId ? null : id);
    setNewName('');
    clearError('title');
  };

  const createCategory = async () => {
    if (busy || newCategory === null) return;
    const name = newCategory.trim();
    if (!name) {
      setErrors((e) => ({ ...e, category: 'Indique le nom de la catégorie.' }));
      return;
    }
    // Une catégorie existante est simplement sélectionnée, sans doublon
    const existing = catalog.categories.find((c) => normalizeSearch(c.name) === normalizeSearch(name));
    if (existing) {
      setNewCategory(null);
      chooseCategory(existing.id);
      return;
    }
    setAddingCategory(true);
    try {
      const { catalog: updated, created } = await StorageService.addExamCategory(name);
      onCatalogChange(updated);
      setCategoryId(created.id);
      if (definitionId) {
        setNewName(catalog.definitions.find((d) => d.id === definitionId)?.name ?? '');
        setDefinitionId(null);
      }
      setNewCategory(null);
      clearError('category');
    } catch (e) {
      console.error('[analyses] création catégorie', e);
      Toast.error(actionError(e, 'créer la catégorie'));
    } finally {
      setAddingCategory(false);
    }
  };

  const pickPhoto = async (source: 'camera' | 'library') => {
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Toast.error(source === 'camera' ? "Accès à l'appareil photo refusé" : 'Accès aux photos refusé');
        return;
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (!res.canceled && res.assets[0]) {
        setLocalPhotoUri(res.assets[0].uri);
        setRemovePhoto(false);
      }
    } catch (e) {
      console.error('[analyses] sélection photo', e);
      Toast.error('Impossible de récupérer la photo');
    }
  };

  const choosePhoto = () => {
    Alert.alert('Ajouter une photo', undefined, [
      { text: 'Prendre une photo', onPress: () => pickPhoto('camera') },
      { text: 'Choisir dans la galerie', onPress: () => pickPhoto('library') },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const handleSave = async () => {
    if (busy) return;
    const next: Record<string, string> = {};
    if (!categoryId) next.category = 'Choisis une catégorie.';
    if (!definitionId && !newName.trim()) next.title = "Choisis l'examen ou indiques-en un nouveau.";
    if (!location.trim()) next.location = 'Indique le lieu.';
    setErrors(next);
    if (Object.keys(next).length || !categoryId) return;

    setSaving(true);
    // Un « nouvel » examen déjà connu dans la catégorie est relié à l'existant au lieu d'être recréé
    let definition =
      catalog.definitions.find((d) => d.id === definitionId && d.categoryId === categoryId) ??
      findDefinition(catalog, categoryId, newName);
    if (!definition) {
      try {
        const { catalog: updated, created } = await StorageService.addExamDefinition(categoryId, newName);
        onCatalogChange(updated);
        definition = created;
      } catch (e) {
        console.error('[analyses] création examen type', e);
        Toast.error(actionError(e, "créer l'examen"));
        setSaving(false);
        return;
      }
    }
    // L'examen type existe désormais : un nouvel essai ne le recrée pas
    setDefinitionId(definition.id);
    setNewName('');

    try {
      onExamsChange(
        await StorageService.saveMedicalExam(
          {
            id: editing?.id ?? Crypto.randomUUID(),
            definitionId: definition.id,
            type: editing?.type ?? null,
            date,
            title: definition.name,
            location: location.trim(),
            result: result.trim(),
            photoPath: editing?.photoPath ?? null,
          },
          { localPhotoUri, removePhoto },
        ),
      );
    } catch (e) {
      console.error('[analyses] enregistrement examen', e);
      Toast.error(actionError(e, "enregistrer l'examen"));
      setSaving(false);
      return;
    }
    if (fromPlan) {
      try {
        // Le rendez-vous est réalisé : on ne garde que le résultat
        onCheckupsChange?.(await StorageService.deletePlannedCheckup(fromPlan.id));
      } catch (e) {
        console.error('[analyses] suppression planification réalisée', e);
        Toast.error(`Examen enregistré, mais ${actionError(e, 'retirer le rendez-vous').toLowerCase()}`);
      }
    }
    setSaving(false);
    onClose();
  };

  const currentPhotoPath = !removePhoto && !localPhotoUri ? editing?.photoPath ?? null : null;
  const hasPhoto = Boolean(localPhotoUri || currentPhotoPath);

  return (
    <BottomSheet
      visible={visible}
      // Fermeture bloquée pendant l'enregistrement : on attend la réponse du cloud
      onClose={busy ? () => {} : onClose}
      icon={ScanLine}
      title={editing ? "Modifier l'examen" : 'Nouvel examen'}
      subtitle="Échographie, radio, scanner, IRM…">
      <Field label="Catégorie" error={errors.category}>
        <View style={styles.chips}>
          {catalog.categories.map((c) => (
            <Chip key={c.id} label={c.name} selected={c.id === categoryId} onPress={() => chooseCategory(c.id)} />
          ))}
          {newCategory === null && <Chip label="Nouvelle catégorie" icon={Plus} onPress={() => setNewCategory('')} />}
        </View>
        {newCategory !== null && (
          <View style={styles.addRow}>
            <TextInput
              style={[inputStyle, { flex: 1 }]}
              value={newCategory}
              onChangeText={(t) => {
                setNewCategory(t);
                clearError('category');
              }}
              onSubmitEditing={createCategory}
              returnKeyType="done"
              autoFocus
              editable={!addingCategory}
              placeholder="Ex : Mammographie"
              placeholderTextColor={Palette.textMuted}
            />
            <Pressable
              onPress={createCategory}
              disabled={addingCategory}
              style={styles.addBtn}
              hitSlop={6}
              accessibilityLabel="Créer cette catégorie">
              {addingCategory ? (
                <ActivityIndicator size="small" color={Palette.obsidian} />
              ) : (
                <Check size={20} color={Palette.obsidian} />
              )}
            </Pressable>
            <Pressable
              onPress={() => setNewCategory(null)}
              disabled={addingCategory}
              style={sharedStyles.roundBtn}
              hitSlop={6}
              accessibilityLabel="Annuler la nouvelle catégorie">
              <X size={16} color={Palette.text} />
            </Pressable>
          </View>
        )}
      </Field>

      {categoryId && (
        <Field label="Examen" error={errors.title}>
          {categoryDefs.length > 0 && (
            <>
              <AppText variant="labelSm" color={Palette.textMuted} style={styles.hint}>
                Déjà passés : choisis-en un pour le relier à ses antécédents
              </AppText>
              <View style={styles.chips}>
                {categoryDefs.map((d) => {
                  const count = examHistory(exams, d.id).filter((e) => e.id !== editing?.id).length;
                  return (
                    <Chip
                      key={d.id}
                      label={d.name}
                      count={count || undefined}
                      selected={d.id === definitionId}
                      onPress={() => chooseDefinition(d.id)}
                    />
                  );
                })}
              </View>
            </>
          )}
          <TextInput
            style={inputStyle}
            value={newName}
            onChangeText={(t) => {
              setNewName(t);
              setDefinitionId(null);
              clearError('title');
            }}
            placeholder={categoryDefs.length > 0 ? 'Ou un nouvel examen' : 'Ex : échographie thyroïdienne'}
            placeholderTextColor={Palette.textMuted}
          />
        </Field>
      )}

      <DateField label="Date de l'examen" value={date} onChange={setDate} mode="past" />
      <Field label="Lieu" error={errors.location}>
        <TextInput
          style={inputStyle}
          value={location}
          onChangeText={(t) => {
            setLocation(t);
            clearError('location');
          }}
          placeholder="Ex : Centre d'imagerie Paris 15"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <Field label="Résultat">
        <TextInput
          style={[inputStyle, sharedStyles.multiline]}
          multiline
          value={result}
          onChangeText={setResult}
          placeholder="Ex : nodule de 4 mm, à contrôler dans 1 an"
          placeholderTextColor={Palette.textMuted}
        />
      </Field>
      <Field label="Photo (optionnel)">
        {localPhotoUri ? (
          <Image source={{ uri: localPhotoUri }} style={photoStyles.photo} contentFit="cover" />
        ) : currentPhotoPath ? (
          <ExamPhoto key={currentPhotoPath} path={currentPhotoPath} />
        ) : null}
        <View style={sharedStyles.rowFields}>
          <PillButton
            label={hasPhoto ? 'Changer' : 'Ajouter une photo'}
            icon={hasPhoto ? Camera : ImagePlus}
            variant="ghost"
            compact
            onPress={choosePhoto}
            style={{ flex: 1 }}
          />
          {hasPhoto && (
            <PillButton
              label="Retirer"
              icon={X}
              variant="coral"
              compact
              onPress={() => {
                setLocalPhotoUri(null);
                if (editing?.photoPath) setRemovePhoto(true);
              }}
              style={{ flex: 1 }}
            />
          )}
        </View>
      </Field>
      <PillButton
        label={editing ? 'Enregistrer les modifications' : "Enregistrer l'examen"}
        icon={Check}
        onPress={handleSave}
        loading={saving}
        disabled={busy}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { paddingLeft: 8 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  addBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Palette.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
