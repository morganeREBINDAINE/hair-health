import { ScrollView, StyleSheet } from 'react-native';
import { Spacing } from '../../constants/theme';
import { Chip } from '../ui';

/** Filtre par année, défilant horizontalement : « Toutes » puis les années, la plus récente en premier. */
export function YearChips({
  years,
  value,
  onChange,
}: {
  years: number[];
  /** Année choisie, null = toutes. */
  value: number | null;
  onChange: (year: number | null) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.content}>
      <Chip label="Toutes" selected={value === null} onPress={() => onChange(null)} style={styles.chip} />
      {years.map((y) => (
        <Chip key={y} label={String(y)} selected={value === y} onPress={() => onChange(y)} style={styles.chip} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Défilement bord à bord : on annule la marge latérale de la barre fixe
  scroll: { marginHorizontal: -Spacing.margin, flexGrow: 0 },
  content: { gap: 8, paddingHorizontal: Spacing.margin },
  chip: { height: 34, paddingHorizontal: 14 },
});
