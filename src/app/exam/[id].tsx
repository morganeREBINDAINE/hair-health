import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ScanLine } from 'lucide-react-native';
import { ExamCatalog, MedicalExam } from '../../types';
import { StorageService } from '../../services/storageService';
import { DockClearance, Palette, Spacing } from '../../constants/theme';
import { AppText, Badge, Card, IconCircle, ScreenHeader, SkeletonCard } from '../../components/ui';
import { ExamCard, useExamActions } from '../../components/analyses/ExamCard';
import { ExamSheet } from '../../components/analyses/ExamSheet';
import { examHistory } from '../../lib/examCatalog';
import { frDate } from '../../lib/dates';
import { SyncEvent } from '../../lib/syncEvent';
import { Toast } from '../../lib/toast';

/** Antécédents d'un examen type : tous ses passages, du plus récent au plus ancien. */
export default function ExamHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [exams, setExams] = useState<MedicalExam[]>([]);
  const [catalog, setCatalog] = useState<ExamCatalog>({ categories: [], definitions: [] });
  // Passage en cours de modification ; `session` sert de key au formulaire
  const [editing, setEditing] = useState<{ exam: MedicalExam; session: number } | null>(null);
  const { deletingId, confirmDelete, openPhoto, viewer } = useExamActions(setExams);

  const load = useCallback(async () => {
    try {
      const [e, c] = await Promise.all([StorageService.getMedicalExams(), StorageService.getExamCatalog()]);
      setExams(e);
      setCatalog(c);
    } catch (e) {
      console.error('[exam] chargement', e);
      Toast.error("Impossible de charger l'examen");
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

  const definition = catalog.definitions.find((d) => d.id === id) ?? null;
  const category = definition ? catalog.categories.find((c) => c.id === definition.categoryId) : undefined;
  const passages = examHistory(exams, id);

  const goBack = () => router.navigate({ pathname: '/analyses', params: { tab: 'exams' } });

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={definition?.name ?? 'Examen'}
        eyebrow="Antécédents"
        right={
          <Pressable onPress={goBack} style={styles.backBtn} hitSlop={6} accessibilityLabel="Retour aux examens">
            <ArrowLeft size={18} color={Palette.text} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {loading ? (
          <>
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </>
        ) : !definition ? (
          <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
            <AppText variant="bodyMd" color={Palette.textMuted}>
              Examen introuvable.
            </AppText>
          </Card>
        ) : (
          <>
            <View style={styles.inlineLg}>
              <IconCircle icon={ScanLine} size={44} bg={Palette.limeSoft} color={Palette.primary} />
              <View style={{ flexShrink: 1, gap: 4 }}>
                <AppText variant="headlineLg">{definition.name}</AppText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {category ? <Badge label={category.name} tone="neutral" /> : null}
                  <Badge
                    label={`${passages.length} passage${passages.length > 1 ? 's' : ''}`}
                    tone="limeSoft"
                    dot
                  />
                </View>
                {passages.length > 1 && (
                  <AppText variant="bodySm" color={Palette.textMuted}>
                    Du {frDate(passages[passages.length - 1].date)} au {frDate(passages[0].date)}
                  </AppText>
                )}
              </View>
            </View>

            {passages.length === 0 ? (
              <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
                <AppText variant="bodyMd" color={Palette.textMuted}>
                  Aucun passage enregistré pour cet examen.
                </AppText>
              </Card>
            ) : (
              passages.map((exam, i) => (
                <View key={exam.id} style={{ gap: 6 }}>
                  <AppText variant="labelSm" color={Palette.textMuted} style={{ paddingLeft: 8 }}>
                    {i === 0 ? 'Dernier passage' : `Antécédent ${i}`}
                  </AppText>
                  <ExamCard
                    exam={exam}
                    deletingId={deletingId}
                    onEdit={(e) => setEditing((prev) => ({ exam: e, session: (prev?.session ?? 0) + 1 }))}
                    onDelete={confirmDelete}
                    onPhotoPress={openPhoto}
                  />
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      {editing && (
        <ExamSheet
          key={editing.session}
          visible
          onClose={() => setEditing(null)}
          editing={editing.exam}
          fromPlan={null}
          exams={exams}
          catalog={catalog}
          onCatalogChange={setCatalog}
          onExamsChange={setExams}
        />
      )}
      {viewer}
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
  inlineLg: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.container,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
