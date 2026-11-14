import { ChevronRight, Droplets, ScanLine, SearchX, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { LinkedAnalyses } from '../../types';
import { AppText, Badge, Card, IconCircle, SkeletonCard } from '../ui';
import { sharedStyles } from './shared';

export type AnalysisGroupItem = LinkedAnalyses & { id: string; title: string; excerpt: string };

/** Liste des pathologies ou des bilans : une carte par fiche, ouverte en page de consultation. */
export function AnalysisGroupList({
  loading,
  items,
  searching,
  icon,
  emptyTitle,
  emptyText,
  onOpen,
}: {
  loading: boolean;
  /** Fiches déjà filtrées par la recherche. */
  items: AnalysisGroupItem[];
  /** Vrai si une recherche est saisie (pour distinguer « aucune fiche » de « aucun résultat »). */
  searching: boolean;
  icon: LucideIcon;
  emptyTitle: string;
  emptyText: string;
  onOpen: (id: string) => void;
}) {
  if (loading) {
    return (
      <>
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </>
    );
  }

  if (items.length === 0) {
    return (
      <Card style={styles.empty}>
        <IconCircle icon={searching ? SearchX : icon} size={52} />
        <AppText variant="headlineSm">{searching ? 'Aucun résultat' : emptyTitle}</AppText>
        <AppText variant="bodySm" color={Palette.textMuted} style={{ textAlign: 'center' }}>
          {searching ? 'Essaie un autre mot-clé : titre, molécule ou examen.' : emptyText}
        </AppText>
      </Card>
    );
  }

  return (
    <>
      {items.map((item) => (
        <Pressable
          key={item.id}
          onPress={() => onOpen(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir ${item.title}`}
          style={({ pressed }) => pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }}>
          <Card style={{ gap: 10 }}>
            <View style={sharedStyles.rowBetween}>
              <View style={sharedStyles.inlineLg}>
                <IconCircle icon={icon} size={40} bg={Palette.limeSoft} color={Palette.primary} />
                <AppText variant="headlineSm" style={{ fontSize: 17, flexShrink: 1 }} numberOfLines={2}>
                  {item.title}
                </AppText>
              </View>
              <ChevronRight size={18} color={Palette.textMuted} />
            </View>
            {item.excerpt ? (
              <AppText variant="bodySm" color={Palette.textVariant} numberOfLines={2}>
                {item.excerpt}
              </AppText>
            ) : null}
            {item.markerCodes.length + item.examLabels.length > 0 && (
              <View style={styles.badges}>
                {item.markerCodes.length > 0 && (
                  <Badge
                    label={`${item.markerCodes.length} molécule${item.markerCodes.length > 1 ? 's' : ''}`}
                    tone="neutral"
                    icon={Droplets}
                  />
                )}
                {item.examLabels.length > 0 && (
                  <Badge
                    label={`${item.examLabels.length} examen${item.examLabels.length > 1 ? 's' : ''}`}
                    tone="neutral"
                    icon={ScanLine}
                  />
                )}
              </View>
            )}
          </Card>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 10, paddingVertical: 32 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
