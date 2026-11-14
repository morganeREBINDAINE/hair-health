import { LabMarkerDefinition } from '../../types';
import { MarkerForm } from './MarkerForm';
import { BottomSheet } from './shared';

/** Ajout d'une molécule / analyse. À monter avec une `key` propre à chaque ouverture pour repartir d'un formulaire vierge. */
export function MarkerSheet({
  visible,
  onClose,
  markers,
  onMarkersChange,
}: {
  visible: boolean;
  onClose: () => void;
  markers: LabMarkerDefinition[];
  onMarkersChange: (markers: LabMarkerDefinition[]) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Ajouter une molécule" subtitle="Personnalise tes objectifs fonctionnels">
      <MarkerForm
        markers={markers}
        onCancel={onClose}
        onSaved={(updated) => {
          onMarkersChange(updated);
          onClose();
        }}
      />
    </BottomSheet>
  );
}
