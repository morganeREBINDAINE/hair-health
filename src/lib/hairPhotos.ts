import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { HairPhotoAngle, HairPhotoSet } from '../types';
import { MONTHS } from './dates';

/** Angles dans l'ordre d'affichage. */
export const HAIR_PHOTO_ANGLES: { key: HairPhotoAngle; label: string }[] = [
  { key: 'right_side', label: 'Côté droit' },
  { key: 'left_side', label: 'Côté gauche' },
  { key: 'right_temple', label: 'Tempe droite' },
  { key: 'left_temple', label: 'Tempe gauche' },
  { key: 'back', label: 'Arrière de la tête' },
];

const MAX_SIDE = 1280;
const QUALITY = 0.6;

/** Réduit une photo (1280 px max sur le grand côté, WebP) et renvoie l'URI du fichier compressé. */
export async function compressHairPhoto(uri: string): Promise<string> {
  // Les dimensions sont lues après décodage : l'orientation de la photo est déjà appliquée
  let image = await ImageManipulator.manipulate(uri).renderAsync();
  if (Math.max(image.width, image.height) > MAX_SIDE) {
    const size = image.width >= image.height ? { width: MAX_SIDE } : { height: MAX_SIDE };
    image = await ImageManipulator.manipulate(image).resize(size).renderAsync();
  }
  const result = await image.saveAsync({ format: SaveFormat.WEBP, compress: QUALITY });
  return result.uri;
}

/** 1er jour du mois de `iso`. */
export const monthOf = (iso: string) => `${iso.slice(0, 7)}-01`;

/** « de janvier », « d'avril » */
export function ofMonth(iso: string): string {
  const name = MONTHS[parseInt(iso.slice(5, 7), 10) - 1].toLowerCase();
  return /^[ao]/.test(name) ? `d'${name}` : `de ${name}`;
}

export const isCompleteSet = (set: HairPhotoSet) => HAIR_PHOTO_ANGLES.every(({ key }) => set.photos[key]);
