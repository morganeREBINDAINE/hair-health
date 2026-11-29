import React, { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { MapPin, Pencil, ScanLine, Trash2 } from 'lucide-react-native';
import { MedicalExam } from '../../types';
import { StorageService } from '../../services/storageService';
import { Palette } from '../../constants/theme';
import { AppText, Badge, Card, IconCircle } from '../ui';
import { frDate } from '../../lib/dates';
import { Toast } from '../../lib/toast';
import { actionError } from '../../lib/errors';
import { sharedStyles } from './shared';
import { ExamPhoto } from './ExamPhoto';

/** Suppression d'examen (confirmation + loader) et visionneuse de photo, partagées par les listes d'examens. */
export function useExamActions(onExamsChange: (exams: MedicalExam[]) => void) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);

  const confirmDelete = (exam: MedicalExam) => {
    if (deletingId) return;
    Alert.alert('Supprimer cet examen ?', 'La photo associée sera aussi supprimée.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          setDeletingId(exam.id);
          try {
            onExamsChange(await StorageService.deleteMedicalExam(exam.id));
          } catch (e) {
            console.error('[analyses] suppression examen', e);
            Toast.error(actionError(e, 'supprimer'));
          } finally {
            setDeletingId(null);
          }
        },
      },
    ]);
  };

  const viewer = (
    <Modal visible={viewerUrl !== null} transparent animationType="fade" onRequestClose={() => setViewerUrl(null)}>
      <Pressable style={styles.viewer} onPress={() => setViewerUrl(null)}>
        {viewerUrl && <Image source={{ uri: viewerUrl }} style={{ width: '100%', height: '80%' }} contentFit="contain" />}
      </Pressable>
    </Modal>
  );

  return { deletingId, confirmDelete, openPhoto: setViewerUrl, viewer };
}

/** Carte d'un passage d'examen : date, titre, lieu, résultat, photo, actions modifier / supprimer. */
export function ExamCard({
  exam,
  categoryName,
  deletingId,
  onEdit,
  onDelete,
  onPhotoPress,
  footer,
}: {
  exam: MedicalExam;
  categoryName?: string;
  deletingId: string | null;
  onEdit: (exam: MedicalExam) => void;
  onDelete: (exam: MedicalExam) => void;
  onPhotoPress: (url: string) => void;
  footer?: React.ReactNode;
}) {
  return (
    <Card style={{ gap: 12, opacity: deletingId === exam.id ? 0.5 : 1 }}>
      <View style={sharedStyles.rowBetweenTop}>
        <View style={sharedStyles.inlineLg}>
          <IconCircle icon={ScanLine} size={40} bg={Palette.limeSoft} color={Palette.primary} />
          <View style={{ flexShrink: 1 }}>
            <AppText variant="labelSm" color={Palette.textMuted}>
              {frDate(exam.date)}
            </AppText>
            <AppText variant="headlineSm" style={{ fontSize: 17 }}>
              {exam.title}
            </AppText>
          </View>
        </View>
        <View style={sharedStyles.actions}>
          <Pressable
            onPress={() => onEdit(exam)}
            disabled={deletingId !== null}
            style={sharedStyles.roundBtn}
            hitSlop={6}
            accessibilityLabel="Modifier cet examen">
            <Pencil size={16} color={Palette.text} />
          </Pressable>
          <Pressable
            onPress={() => onDelete(exam)}
            disabled={deletingId !== null}
            style={sharedStyles.deleteBtn}
            hitSlop={6}
            accessibilityLabel="Supprimer cet examen">
            {deletingId === exam.id ? (
              <ActivityIndicator size="small" color={Palette.coralDeep} />
            ) : (
              <Trash2 size={17} color={Palette.coralDeep} />
            )}
          </Pressable>
        </View>
      </View>
      {(categoryName || exam.location) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {categoryName ? <Badge label={categoryName} tone="neutral" /> : null}
          {exam.location ? <Badge label={exam.location} tone="light" icon={MapPin} /> : null}
        </View>
      )}
      {exam.result ? (
        <AppText variant="bodyMd" color={Palette.textVariant}>
          {exam.result}
        </AppText>
      ) : null}
      {exam.photoPath ? <ExamPhoto key={exam.photoPath} path={exam.photoPath} onPress={onPhotoPress} /> : null}
      {footer}
    </Card>
  );
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', alignItems: 'center', justifyContent: 'center' },
});
