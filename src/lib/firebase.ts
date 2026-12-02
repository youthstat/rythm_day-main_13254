import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { APP_CONFIG } from '../config/appConfig.ts';

const { firebase: fb, firebaseEnabled } = APP_CONFIG;

// Якщо Firebase вимкнено в config.json, ініціалізуємо «заглушку»: мережевих викликів
// не буде (вхід пропускається в ownerAuth.ts), застосунок працює лише локально.
const app = initializeApp(
  firebaseEnabled
    ? {
        apiKey: fb.apiKey,
        authDomain: fb.authDomain,
        projectId: fb.projectId,
        storageBucket: fb.storageBucket,
        messagingSenderId: fb.messagingSenderId,
        appId: fb.appId,
        measurementId: fb.measurementId,
      }
    : { apiKey: 'firebase-disabled', projectId: 'firebase-disabled', appId: 'firebase-disabled' }
);

if (firebaseEnabled && fb.measurementId && typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) getAnalytics(app);
    })
    .catch(() => {
      // Analytics is optional and may be blocked in restricted environments
    });
}

const databaseId = fb.firestoreDatabaseId || '(default)';
export const db =
  databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);

export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
