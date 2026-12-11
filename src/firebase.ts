import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  clampCareerProfile,
  type CareerProfile,
} from './game/fpsRules';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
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
  path: string | null,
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

// Validate Firestore connectivity on app boot
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface CloudPlayerProfile extends CareerProfile {
  nameConfirmed: boolean;
}

export async function signInWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function loadCloudPlayerProfile(uid: string): Promise<CloudPlayerProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Partial<CloudPlayerProfile>;
    const clamped = clampCareerProfile(raw);
    return {
      ...clamped,
      nameConfirmed: raw.nameConfirmed === true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCloudPlayerProfile(
  uid: string,
  profile: CloudPlayerProfile,
): Promise<void> {
  const path = `users/${uid}`;
  const clean = clampCareerProfile(profile);
  try {
    await setDoc(doc(db, 'users', uid), {
      ownerId: uid,
      callsign: clean.callsign,
      nameConfirmed: Boolean(profile.nameConfirmed),
      totalKills: clean.totalKills,
      totalHeadshots: clean.totalHeadshots,
      bestWave: clean.bestWave,
      matchesPlayed: clean.matchesPlayed,
      characterId: clean.characterId,
      outfitId: clean.outfitId,
      primaryWeapon: clean.primaryWeapon === 'lr9_marksman' ? 'kriss' : clean.primaryWeapon,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPlayerLoadout(
  uid: string,
  patch: Partial<Pick<CloudPlayerProfile, 'callsign' | 'nameConfirmed' | 'characterId' | 'outfitId' | 'primaryWeapon'>>,
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.callsign !== undefined) {
    payload.callsign = clampCareerProfile({ callsign: patch.callsign }).callsign;
  }
  if (patch.nameConfirmed !== undefined) {
    payload.nameConfirmed = Boolean(patch.nameConfirmed);
  }
  if (patch.characterId !== undefined) {
    payload.characterId = clampCareerProfile({ characterId: patch.characterId }).characterId;
  }
  if (patch.outfitId !== undefined) {
    payload.outfitId = clampCareerProfile({ outfitId: patch.outfitId }).outfitId;
  }
  if (patch.primaryWeapon !== undefined) {
    const cleanW = clampCareerProfile({ primaryWeapon: patch.primaryWeapon }).primaryWeapon;
    payload.primaryWeapon = cleanW === 'lr9_marksman' ? 'kriss' : cleanW;
  }
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudPlayerStats(
  uid: string,
  stats: Pick<CareerProfile, 'totalKills' | 'totalHeadshots' | 'bestWave' | 'matchesPlayed'>,
): Promise<void> {
  const path = `users/${uid}`;
  const clean = clampCareerProfile(stats);
  try {
    await updateDoc(doc(db, 'users', uid), {
      totalKills: clean.totalKills,
      totalHeadshots: clean.totalHeadshots,
      bestWave: clean.bestWave,
      matchesPlayed: clean.matchesPlayed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
