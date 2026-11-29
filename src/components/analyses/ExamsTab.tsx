import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, History, ScanLine } from 'lucide-react-native';
import { ExamCatalog, MedicalExam } from '../../types';
import { Palette } from '../../constants/theme';
import { AppText, Card, IconCircle, SkeletonCard } from '../ui';
import { frDate } from '../../lib/dates';
import { groupExams } from '../../lib/examCatalog';
import { sharedStyles } from './shared';
import { ExamCard, useExamActions } from './ExamCard';

/**
 * Examens regroupés par catégorie : pour chaque examen, le dernier passage est affiché en entier
 * et un lien ouvre ses antécédents.
 */
export function ExamsTab({
  loading,
  exams,
  catalog,
  onExamsChange,
  onEditExam,
}: {
  loading: boolean;
  exams: MedicalExam[];
  catalog: ExamCatalog;
  onExamsChange: (exams: MedicalExam[]) => void;
  onEditExam: (exam: MedicalExam) => void;
}) {
  const { deletingId, confirmDelete, openPhoto, viewer } = useExamActions(onExamsChange);

  if (loading) {
    return (
      <>
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </>
    );
  }

  if (exams.length === 0) {
    return (
      <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 32 }}>
        <IconCircle icon={ScanLine} size={52} />
        <AppText variant="headlineSm">Aucun examen</AppText>
        <AppText variant="bodySm" color={Palette.textMuted} style={{ textAlign: 'center' }}>
          Appuie sur « + » pour enregistrer tes échographies, radios, scanners ou IRM avec leur résultat et une photo.
        </AppText>
      </Card>
    );
  }

  const { categories, orphans } = groupExams(exams, catalog);
  const openHistory = (definitionId: string) => router.push({ pathname: '/exam/[id]', params: { id: definitionId } });

  return (
    <>
      {categories.map(({ category, groups }) => (
        <View key={category.id} style={{ gap: 10 }}>
          <AppText variant="labelMd" color={Palette.textVariant} style={styles.section}>
            {category.name}
          </AppText>
          {groups.map(({ definition, exams: passages }) => {
            const [latest, ...previous] = passages;
            return (
              <ExamCard
                key={definition.id}
                exam={latest}
                deletingId={deletingId}
                onEdit={onEditExam}
                onDelete={confirmDelete}
                onPhotoPress={openPhoto}
                footer={
                  <Pressable
                    onPress={() => openHistory(definition.id)}
                    style={({ pressed }) => [sharedStyles.cardFooter, styles.footer, pressed && { opacity: 0.7 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Voir les antécédents de ${definition.name}`}>
                    <History size={16} color={Palette.primary} />
                    <AppText variant="labelMd" color={Palette.primary} style={{ flex: 1 }}>
                      {previous.length === 0
                        ? 'Aucun antécédent'
                        : `${previous.length} antécédent${previous.length > 1 ? 's' : ''} · dernier le ${frDate(previous[0].date)}`}
                    </AppText>
                    <ChevronRight size={16} color={Palette.primary} />
                  </Pressable>
                }
              />
            );
          })}
        </View>
      ))}

      {orphans.length > 0 && (
        <View style={{ gap: 10 }}>
          <AppText variant="labelMd" color={Palette.textVariant} style={styles.section}>
            Sans catégorie
          </AppText>
          {orphans.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              deletingId={deletingId}
              onEdit={onEditExam}
              onDelete={confirmDelete}
              onPhotoPress={openPhoto}
            />
          ))}
        </View>
      )}

      {viewer}
    </>
  );
}

const styles = StyleSheet.create({
  section: { paddingLeft: 8, marginTop: 4 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
