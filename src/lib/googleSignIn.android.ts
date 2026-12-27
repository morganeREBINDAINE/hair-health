import { TurboModuleRegistry } from 'react-native';
import type { GoogleSignInResult } from './googleSignIn';

type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

// Codes Google Play Services (CommonStatusCodes) non exposés par la librairie
const NETWORK_ERROR = '7';
const DEVELOPER_ERROR = '10';

/** Faux dans Expo Go, qui n'embarque pas le module natif. */
export const isNativeGoogleSignInAvailable = (): boolean => TurboModuleRegistry.get('RNGoogleSignin') != null;

// Chargement différé : importer la librairie sans son module natif lève une erreur
const loadModule = (): GoogleSignInModule => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const google = require('@react-native-google-signin/google-signin') as GoogleSignInModule;
  google.GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  return google;
};

/** Ouvre la pop-up Google de choix du compte et renvoie le jeton à transmettre à Supabase. */
export const requestGoogleIdToken = async (): Promise<GoogleSignInResult> => {
  if (!WEB_CLIENT_ID) {
    throw new Error('Connexion Google non configurée : EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID est manquant.');
  }

  const { GoogleSignin, isErrorWithCode, statusCodes } = loadModule();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') return { type: 'cancelled' };
    if (!response.data.idToken) throw new Error("Google n'a pas renvoyé de jeton de connexion, réessaie.");
    return { type: 'success', idToken: response.data.idToken };
  } catch (err) {
    if (!isErrorWithCode(err)) throw err;
    console.error('[Google] code', err.code, err.message);
    switch (err.code) {
      case NETWORK_ERROR:
        throw new Error('Pas de connexion internet. Vérifie ton réseau et réessaie.');
      case DEVELOPER_ERROR:
        throw new Error("Connexion Google mal configurée : vérifie le package, le SHA-1 et l'ID client Web.");
      case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        throw new Error('Les services Google Play sont indisponibles ou à mettre à jour sur cet appareil.');
      case statusCodes.IN_PROGRESS:
        throw new Error('Une connexion Google est déjà en cours.');
      default:
        throw new Error('La connexion Google a échoué, réessaie.');
    }
  }
};

/** Oublie le compte Google choisi, pour que la pop-up le redemande à la prochaine connexion. */
export const signOutFromGoogle = async (): Promise<void> => {
  if (!isNativeGoogleSignInAvailable()) return;
  await loadModule().GoogleSignin.signOut();
};
