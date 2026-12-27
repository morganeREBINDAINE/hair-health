import { Image } from 'expo-image';
import { ImageOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Palette, Radius } from '../../constants/theme';
import { StorageService } from '../../services/storageService';

/** Photo déjà téléchargée sur l'appareil (lisible hors ligne), sinon URL signée du bucket privé. */
async function resolveUri(path: string): Promise<string> {
  const cached = await Image.getCachePathAsync(path).catch(() => null);
  if (cached) return cached.startsWith('file://') ? cached : `file://${cached}`;
  return StorageService.getHairPhotoUrl(path);
}

/**
 * Photo du bucket « hair-photos », conservée dans le cache de l'appareil sous son chemin.
 * À monter avec `key={path}` pour repartir d'un état vierge quand la photo change.
 */
export function HairPhoto({
  path,
  label,
  contentFit = 'cover',
  style,
}: {
  path: string;
  label: string;
  contentFit?: 'cover' | 'contain';
  style?: StyleProp<ViewStyle>;
}) {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    resolveUri(path)
      .then((u) => !cancelled && setUri(u))
      .catch((e) => {
        console.error('[photos] URL photo', e);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  return (
    <View style={[styles.frame, style]}>
      {failed ? (
        <View accessible accessibilityLabel={`${label} : photo indisponible`}>
          <ImageOff size={20} color={Palette.textMuted} />
        </View>
      ) : uri ? (
        <Image
          source={uri.startsWith('file://') ? { uri } : { uri, cacheKey: path }}
          cachePolicy="disk"
          style={StyleSheet.absoluteFill}
          contentFit={contentFit}
          accessibilityLabel={label}
          onError={(e) => {
            console.error('[photos] affichage photo', e.error);
            setFailed(true);
          }}
        />
      ) : (
        <ActivityIndicator color={Palette.textMuted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderRadius: Radius.md,
    backgroundColor: Palette.containerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
