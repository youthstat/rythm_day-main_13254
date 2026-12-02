import { createUserWithEmailAndPassword, signInWithEmailAndPassword, type User } from 'firebase/auth';
import { auth } from './firebase.ts';
import { APP_CONFIG } from '../config/appConfig.ts';

const owner = APP_CONFIG.owner;

/**
 * Єдиний акаунт власника у Firebase Auth (Email/Password).
 * Застосунок входить у нього непомітно після введення пароля входу,
 * тому дані синхронізуються між пристроями без Google-входу.
 */
export async function signInOwner(): Promise<User | null> {
  if (!APP_CONFIG.firebaseEnabled) return null; // Firebase вимкнено в config.json → лише локально
  if (auth.currentUser) return auth.currentUser;
  try {
    const cred = await signInWithEmailAndPassword(auth, owner.email, owner.password);
    return cred.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/invalid-login-credentials') {
      try {
        const cred = await createUserWithEmailAndPassword(auth, owner.email, owner.password);
        return cred.user;
      } catch (createErr) {
        console.error('Owner sign-up failed:', createErr);
        return null;
      }
    }
    console.error('Owner sign-in failed:', err);
    return null;
  }
}
