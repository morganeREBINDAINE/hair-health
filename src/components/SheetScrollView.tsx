import React from 'react';
import { KeyboardAwareScrollView, useKeyboardState } from 'react-native-keyboard-controller';

type Props = React.ComponentProps<typeof KeyboardAwareScrollView>;

/**
 * Liste défilante d'une fiche (bottom sheet) déjà remontée au-dessus du clavier par un
 * `KeyboardAvoidingView` parent.
 *
 * `KeyboardAwareScrollView` suppose qu'il occupe tout l'écran : il ajoute en bas une marge
 * de la hauteur du clavier. Dans une fiche déjà remontée, cette marge est en double et
 * laisse défiler une zone vide sous le dernier bouton. On l'annule avec
 * `extraKeyboardSpace`, en gardant le défilement automatique vers le champ actif.
 */
export function SheetScrollView({ children, ...rest }: Props) {
  const keyboardHeight = useKeyboardState((s) => s.height);
  return (
    <KeyboardAwareScrollView
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
      {...rest}
      extraKeyboardSpace={-keyboardHeight}>
      {children}
    </KeyboardAwareScrollView>
  );
}
