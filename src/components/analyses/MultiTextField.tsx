import { Plus, X } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Palette } from '../../constants/theme';
import { AppText, inputStyle } from '../ui';
import { Field, sharedStyles } from './shared';

/** Entrées à enregistrer : textes nettoyés, champs vides ignorés. */
export function cleanTextList(list: string[]): string[] {
  return list.map((t) => t.trim()).filter(Boolean);
}

/** Valeur initiale du formulaire : au moins un champ affiché. */
export function initialTextList(list: string[] | undefined): string[] {
  return list && list.length > 0 ? list : [''];
}

/**
 * Plusieurs zones de texte pour un même champ (ex. plusieurs causes).
 * Le « + » sous la dernière zone en ajoute une ; les zones supplémentaires peuvent être retirées.
 */
export function MultiTextField({
  label,
  values,
  onChange,
  placeholder,
  addLabel,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  /** Libellé du bouton d'ajout, ex. « Ajouter une cause ». */
  addLabel: string;
}) {
  const update = (index: number, text: string) => onChange(values.map((v, i) => (i === index ? text : v)));
  const remove = (index: number) => onChange(values.filter((_, i) => i !== index));

  return (
    <Field label={label}>
      <View style={{ gap: 8 }}>
        {values.map((value, index) => (
          <View key={index} style={styles.row}>
            <TextInput
              style={[inputStyle, sharedStyles.multiline, { flex: 1 }]}
              multiline
              value={value}
              onChangeText={(t) => update(index, t)}
              placeholder={index === 0 ? placeholder : 'Nouvelle entrée'}
              placeholderTextColor={Palette.textMuted}
            />
            {values.length > 1 && (
              <Pressable
                onPress={() => remove(index)}
                style={sharedStyles.roundBtn}
                hitSlop={6}
                accessibilityLabel={`Retirer l'entrée ${index + 1}`}>
                <X size={16} color={Palette.text} />
              </Pressable>
            )}
          </View>
        ))}
        <Pressable
          onPress={() => onChange([...values, ''])}
          style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
          accessibilityLabel={addLabel}>
          <View style={styles.addIcon}>
            <Plus size={16} color={Palette.obsidian} />
          </View>
          <AppText variant="labelMd" color={Palette.textVariant}>
            {addLabel}
          </AppText>
        </Pressable>
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingLeft: 4 },
  addIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Palette.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
