export type GoogleSignInResult = { type: 'success'; idToken: string } | { type: 'cancelled' };

// Implémentation par défaut (web, iOS) : pas de pop-up native, la connexion passe par le navigateur.
// La version Android est dans googleSignIn.android.ts.

export const isNativeGoogleSignInAvailable = (): boolean => false;

export const requestGoogleIdToken = async (): Promise<GoogleSignInResult> => {
  throw new Error('La connexion Google native est indisponible sur cette plateforme.');
};

export const signOutFromGoogle = async (): Promise<void> => {};
