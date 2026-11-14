import { Search, X } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { FontFamily, Palette, Radius } from '../constants/theme';

/** Champ de recherche arrondi avec loupe et bouton d'effacement. */
export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.field}>
      <Search size={18} color={Palette.textMuted} />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={Palette.textMuted}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={placeholder}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={8} style={styles.clear} accessibilityLabel="Effacer la recherche">
          <X size={14} color={Palette.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Palette.card,
    borderWidth: 1,
    borderColor: Palette.container,
    paddingLeft: 18,
    paddingRight: 10,
  },
  input: { flex: 1, height: '100%', fontFamily: FontFamily.body, fontSize: 15, color: Palette.text },
  clear: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Palette.container,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
