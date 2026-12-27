import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Palette, Radius } from '../../constants/theme';
import { todayIso } from '../../lib/dates';
import { actionError } from '../../lib/errors';
import { HAIR_PHOTO_ANGLES, compressHairPhoto, ofMonth } from '../../lib/hairPhotos';
import { StorageService } from '../../services/storageService';
import { HairPhotoAngle, HairPhotoChanges, HairPhotoSet } from '../../types';
import { Toast } from '../../lib/toast';
import { BottomSheet } from '../analyses/shared';
import { AppText, PillButton } from '../ui';
import { HairPhoto } from './HairPhoto';

/**
 * Ajout ou modification des photos d'un mois. Chaque photo est compressée dès sa sélection,
 * puis tout est envoyé à l'enregistrement.
 * À monter avec une `key` propre à chaque ouverture.
 */
export function HairPhotosSheet({
  month,
  existing,
  onClose,
  onSetsChange,
}: {
  month: string;
  existing: HairPhotoSet | null;
  onClose: () => void;
  onSetsChange: (sets: HairPhotoSet[]) => void;
}) {
  const [changes, setChanges] = useState<HairPhotoChanges>({});
  // Angle dont la photo est en cours de sélection ou de compression
  const [processing, setProcessing] = useState<HairPhotoAngle | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = saving || processing !== null;
  const hasPhoto = (angle: HairPhotoAngle) =>
    Boolean(changes[angle] === undefined ? existing?.photos[angle] : changes[angle]);

  // Le toast s'affiche derrière la fiche (Modal) : l'erreur est aussi écrite dedans
  const showError = (message: string) => {
    setError(message);
    Toast.error(message);
  };

  const pickPhoto = async (angle: HairPhotoAngle, source: 'camera' | 'library') => {
    setProcessing(angle);
    setError(null);
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showError(source === 'camera' ? "Accès à l'appareil photo refusé" : 'Accès aux photos refusé');
      } else {
        // Qualité maximale ici : la compression est faite une seule fois, ensuite
        const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
        const res =
          source === 'camera'
            ? await ImagePicker.launchCameraAsync(options)
            : await ImagePicker.launchImageLibraryAsync(options);
        if (!res.canceled && res.assets[0]) {
          const uri = await compressHairPhoto(res.assets[0].uri);
          setChanges((c) => ({ ...c, [angle]: uri }));
        }
      }
    } catch (e) {
      console.error('[photos] sélection ou compression', e);
      showError('Impossible de récupérer la photo');
    }
    setProcessing(null);
  };

  const choosePhoto = (angle: HairPhotoAngle, label: string) => {
    if (busy) return;
    Alert.alert(label, undefined, [
      { text: 'Prendre une photo', onPress: () => pickPhoto(angle, 'camera') },
      { text: 'Choisir dans la galerie', onPress: () => pickPhoto(angle, 'library') },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const removePhoto = (angle: HairPhotoAngle) => {
    setError(null);
    setChanges((c) => {
      const next = { ...c };
      // Une photo déjà enregistrée est à retirer du cloud ; une nouvelle est simplement oubliée
      if (existing?.photos[angle]) next[angle] = null;
      else delete next[angle];
      return next;
    });
  };

  const handleSave = async () => {
    if (busy) return;
    if (!HAIR_PHOTO_ANGLES.some(({ key }) => hasPhoto(key))) {
      setError('Ajoute au moins une photo.');
      return;
    }
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onSetsChange(await StorageService.saveHairPhotoSet(month, todayIso(), changes));
    } catch (e) {
      console.error('[photos] enregistrement', e);
      showError(actionError(e, 'enregistrer les photos'));
      setSaving(false);
      return;
    }
    setSaving(false);
    onClose();
  };

  return (
    <BottomSheet
      visible
      // Fermeture bloquée pendant l'enregistrement : on attend la réponse du cloud
      onClose={busy ? () => {} : onClose}
      icon={Camera}
      title={`Photos ${ofMonth(month)}`}
      subtitle="Même lumière et même distance chaque mois">
      <View style={styles.grid}>
        {HAIR_PHOTO_ANGLES.map(({ key, label }) => {
          const localUri = changes[key];
          const savedPath = localUri === undefined ? existing?.photos[key] : null;
          const filled = hasPhoto(key);
          return (
            <View key={key} style={styles.slot}>
              <Pressable
                onPress={() => choosePhoto(key, label)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={filled ? `Changer la photo : ${label}` : `Ajouter la photo : ${label}`}
                style={({ pressed }) => [styles.frame, !filled && styles.frameEmpty, pressed && { opacity: 0.8 }]}>
                {processing === key ? (
                  <ActivityIndicator color={Palette.primary} />
                ) : localUri ? (
                  <Image source={{ uri: localUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                ) : savedPath ? (
                  <HairPhoto key={savedPath} path={savedPath} label={label} style={StyleSheet.absoluteFill} />
                ) : (
                  <Camera size={26} color={Palette.primary} />
                )}
              </Pressable>
              {filled && processing !== key && (
                <Pressable
                  onPress={() => removePhoto(key)}
                  disabled={busy}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Retirer la photo : ${label}`}
                  style={styles.removeBtn}>
                  <X size={16} color="#FFFFFF" />
                </Pressable>
              )}
              <AppText variant="labelMd" style={{ textAlign: 'center' }}>
                {label}
              </AppText>
            </View>
          );
        })}
      </View>
      {error && (
        <AppText variant="bodySm" color={Palette.coralDeep} style={{ paddingLeft: 8 }}>
          {error}
        </AppText>
      )}
      <PillButton label="Enregistrer les photos" icon={Check} onPress={handleSave} loading={saving} disabled={busy} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  slot: { width: '47%', gap: 6 },
  frame: {
    aspectRatio: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Palette.containerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameEmpty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: Palette.outlineVariant },
  removeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(18,22,20,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
