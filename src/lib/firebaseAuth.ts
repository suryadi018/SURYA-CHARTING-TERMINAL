import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

export const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
// Strictly in-memory token cache (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthCleared?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        try {
          const idToken = await user.getIdToken();
          cachedAccessToken = idToken;
          onAuthSuccess?.(user, idToken);
        } catch {
          cachedAccessToken = null;
          onAuthCleared?.();
        }
      }
    } else {
      cachedAccessToken = null;
      onAuthCleared?.();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; token: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const token = await result.user.getIdToken();
    if (!token) {
      throw new Error('Unable to retrieve Google authentication token.');
    }
    cachedAccessToken = token;
    return { user: result.user, token };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  if (auth.currentUser) {
    try {
      const fresh = await auth.currentUser.getIdToken();
      cachedAccessToken = fresh;
      return fresh;
    } catch {
      return cachedAccessToken;
    }
  }
  return cachedAccessToken;
};

export const logoutGoogle = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};
