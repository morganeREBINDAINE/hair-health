import { Plus } from 'lucide-react-native';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Palette, Spacing } from '../../constants/theme';
import { frDate, monthTitle } from '../../lib/dates';
import { HAIR_PHOTO_ANGLES, isCompleteSet, monthOf, ofMonth } from '../../lib/hairPhotos';
import { HairPhotoSet } from '../../types';
import { sharedStyles } from '../analyses/shared';
import { HairPhoto } from '../hairPhotos/HairPhoto';
import { AppText, Card } from '../ui';
import { EmptyHint, HomeSection } from './shared';

/**
 * Évolution photo : une carte par mois et, dès le 1er, un bouton d'ajout
 * qui reste affiché tant que la série du mois n'est pas complète.
 */
export function HairPhotosSection({
  sets,
  today,
  onAdd,
  onOpen,
}: {
  /** Séries triées de la plus récente à la plus ancienne. */
  sets: HairPhotoSet[];
  today: string;
  onAdd: () => void;
  onOpen: (set: HairPhotoSet) => void;
}) {
  const month = monthOf(today);
  const current = sets.find((s) => s.month === month);
  const addLabel = `${current ? 'Compléter' : 'Ajouter'} les photos ${ofMonth(month)}`;

  return (
    <HomeSection title="Évolution photo">
      {!(current && isCompleteSet(current)) && (
        <Pressable
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          style={({ pressed }) => [sharedStyles.addRow, pressed && { opacity: 0.7 }]}>
          <View style={sharedStyles.addIcon}>
            <Plus size={20} color={Palette.obsidian} />
          </View>
          <AppText variant="labelMd" style={{ flexShrink: 1 }}>
            {addLabel}
          </AppText>
        </Pressable>
      )}

      {sets.length === 0 ? (
        <EmptyHint text="Prends les mêmes photos chaque mois pour suivre l'évolution de tes cheveux." />
      ) : (
        <FlatList
          horizontal
          data={sets}
          keyExtractor={(s) => s.month}
          renderItem={({ item }) => <SetCard set={item} onPress={() => onOpen(item)} />}
          initialNumToRender={3}
          showsHorizontalScrollIndicator={false}
          style={styles.carouselBleed}
          contentContainerStyle={styles.carousel}
        />
      )}
    </HomeSection>
  );
}

function SetCard({ set, onPress }: { set: HairPhotoSet; onPress: () => void }) {
  return (
    <Card
      onPress={onPress}
      style={styles.card}
      accessibilityLabel={`Photos ${ofMonth(set.month)} ${set.month.slice(0, 4)}, prises le ${frDate(set.takenOn)}`}
      accessibilityHint="Ouvre les photos en grand">
      <View>
        <AppText variant="labelMd">{monthTitle(set.month)}</AppText>
        <AppText variant="bodySm" color={Palette.textMuted}>
          {frDate(set.takenOn)}
        </AppText>
      </View>
      <View style={styles.thumbs}>
        {HAIR_PHOTO_ANGLES.map(({ key, label }) => {
          const path = set.photos[key];
          return path ? <HairPhoto key={path} path={path} label={label} style={styles.thumb} /> : null;
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  // Le carrousel déborde jusqu'aux bords de l'écran tout en restant aligné sur la marge
  carouselBleed: { marginHorizontal: -Spacing.margin },
  carousel: { paddingHorizontal: Spacing.margin, paddingVertical: 4, gap: 12 },
  card: { padding: 14, gap: 10, borderRadius: 24 },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: 204 },
  thumb: { width: 64, height: 64, borderRadius: 12 },
});
