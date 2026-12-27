import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { sharedStyles } from '../../components/analyses/shared';
import { HairPhoto } from '../../components/hairPhotos/HairPhoto';
import { HairPhotosSheet } from '../../components/hairPhotos/HairPhotosSheet';
import { AppText, Card, PillButton, ScreenHeader, SkeletonCard } from '../../components/ui';
import { Palette, Radius } from '../../constants/theme';
import { frDate, monthTitle } from '../../lib/dates';
import { actionError } from '../../lib/errors';
import { HAIR_PHOTO_ANGLES } from '../../lib/hairPhotos';
import { SyncEvent } from '../../lib/syncEvent';
import { Toast } from '../../lib/toast';
import { StorageService } from '../../services/storageService';
import { HairPhotoSet } from '../../types';

/** Photos d'un mois en grand, avec modification et suppression de la série. */
export default function HairPhotosScreen() {
  const { month } = useLocalSearchParams<{ month: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [sets, setSets] = useState<HairPhotoSet[]>([]);
  const [deleting, setDeleting] = useState(false);
  // Ouverture du formulaire de modification ; le numéro sert de key
  const [editSession, setEditSession] = useState(0);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      setSets(await StorageService.getHairPhotoSets());
    } catch (e) {
      console.error('[photos] chargement', e);
      Toast.error('Impossible de charger les photos');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useEffect(() => SyncEvent.subscribe(() => load()), [load]);

  const set = sets.find((s) => s.month === month) ?? null;
  const goHome = () => router.navigate('/');

  const deleteSet = async () => {
    setDeleting(true);
    try {
      await StorageService.deleteHairPhotoSet(month);
      goHome();
    } catch (e) {
      console.error('[photos] suppression', e);
      Toast.error(actionError(e, 'supprimer les photos'));
    } finally {
      setDeleting(false);
    }
  };

  const confirmDelete = () => {
    if (deleting) return;
    Alert.alert('Supprimer ces photos ?', 'Toutes les photos de ce mois seront définitivement supprimées.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: deleteSet },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={set ? monthTitle(set.month) : 'Photos'}
        eyebrow="Évolution photo"
        onBack={goHome}
        backLabel="Retour à l'accueil"
      />
      <ScrollView contentContainerStyle={sharedStyles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <SkeletonCard height={320} />
        ) : !set ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <AppText variant="bodyMd" color={Palette.textMuted}>
              Photos introuvables.
            </AppText>
          </Card>
        ) : (
          <>
            <AppText variant="bodyMd" color={Palette.textMuted}>
              Photos du {frDate(set.takenOn)}
            </AppText>
            {HAIR_PHOTO_ANGLES.map(({ key, label }) => {
              const path = set.photos[key];
              return (
                <View key={key} style={{ gap: 8 }}>
                  <AppText variant="headlineSm" accessibilityRole="header">
                    {label}
                  </AppText>
                  {path ? (
                    <HairPhoto key={path} path={path} label={label} contentFit="contain" style={styles.photo} />
                  ) : (
                    <AppText variant="bodySm" color={Palette.textMuted}>
                      Pas de photo
                    </AppText>
                  )}
                </View>
              );
            })}
            <View style={sharedStyles.rowFields}>
              <PillButton
                label="Modifier"
                icon={Pencil}
                variant="ghost"
                compact
                disabled={deleting}
                onPress={() => {
                  setEditSession((n) => n + 1);
                  setEditing(true);
                }}
                style={{ flex: 1 }}
              />
              <PillButton
                label="Supprimer"
                icon={Trash2}
                variant="coral"
                compact
                loading={deleting}
                onPress={confirmDelete}
                style={{ flex: 1 }}
              />
            </View>
          </>
        )}
      </ScrollView>

      {editing && set && (
        <HairPhotosSheet
          key={editSession}
          month={set.month}
          existing={set}
          onClose={() => setEditing(false)}
          onSetsChange={setSets}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.canvas },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: Radius.lg },
});
