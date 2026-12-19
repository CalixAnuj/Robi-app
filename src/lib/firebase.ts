import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { initializeApp, getApps, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithCustomToken,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Firestore,
} from 'firebase/firestore';
import bundledConfig from '../../firebase-applet-config.json';
import { SCHEMA_VERSION } from './constants';
import type {
  AdminGrant,
  AdminGrantType,
  AdminRoleRecord,
  AppState,
  DirectoryUserProfile,
} from './types';

declare global {
  interface Window {
    __firebase_config?: Record<string, unknown>;
    __initial_auth_token?: string;
  }
}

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

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let usingExternalConfig = false;

function resolveConfig(): { config: Record<string, unknown>; databaseId?: string } | null {
  if (typeof window !== 'undefined' && window.__firebase_config && typeof window.__firebase_config === 'object') {
    usingExternalConfig = true;
    const dbId = typeof window.__firebase_config.firestoreDatabaseId === 'string'
      ? window.__firebase_config.firestoreDatabaseId
      : undefined;
    return { config: window.__firebase_config, databaseId: dbId };
  }
  if (bundledConfig && typeof bundledConfig.projectId === 'string' && bundledConfig.projectId.length > 0) {
    return { config: bundledConfig as Record<string, unknown>, databaseId: bundledConfig.firestoreDatabaseId };
  }
  return null;
}

export function initFirebase() {
  if (appInstance && dbInstance && authInstance) {
    return { app: appInstance, db: dbInstance, auth: authInstance, usingExternalConfig };
  }
  const resolved = resolveConfig();
  if (!resolved) return null;

  try {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(resolved.config as FirebaseOptions);
    dbInstance = resolved.databaseId ? getFirestore(appInstance, resolved.databaseId) : getFirestore(appInstance);
    authInstance = getAuth(appInstance);
    return { app: appInstance, db: dbInstance, auth: authInstance, usingExternalConfig };
  } catch (err) {
    console.error('Firebase initialization failed:', err);
    return null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const user = authInstance?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) ?? [],
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  const ctx = initFirebase();
  if (!ctx) return false;
  try {
    await getDocFromServer(doc(ctx.db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied on test/connection still confirms Firestore endpoint responded
    return true;
  }
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  const ctx = initFirebase();
  if (!ctx) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(ctx.auth, cb);
}

export async function signInCustomTokenIfPresent(): Promise<User | null> {
  const ctx = initFirebase();
  if (!ctx) return null;
  if (typeof window !== 'undefined' && window.__initial_auth_token) {
    try {
      const cred = await signInWithCustomToken(ctx.auth, window.__initial_auth_token);
      return cred.user;
    } catch (err) {
      console.error('Custom token sign-in failed:', err);
      return null;
    }
  }
  return ctx.auth.currentUser;
}

export async function signInWithGoogle(): Promise<User> {
  const ctx = initFirebase();
  if (!ctx) throw new Error('Firebase is not configured.');

  // Native Android/iOS (Capacitor): use native Google Sign-In instead of popup
  // so the WebView never gets stuck on a white screen after account selection.
  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    const accessToken = result.credential?.accessToken;
    if (!idToken && !accessToken) {
      throw new Error('Google Sign-In did not return a valid credential.');
    }
    const credential = GoogleAuthProvider.credential(idToken ?? null, accessToken);
    const cred = await signInWithCredential(ctx.auth, credential);
    return cred.user;
  }

  // Web browsers / PWA: use standard Firebase popup flow.
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(ctx.auth, provider);
  return cred.user;
}

export async function signOutCloud(): Promise<void> {
  const ctx = initFirebase();
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  if (!ctx) return;
  await signOut(ctx.auth);
}

function getStateDocRef(db: Firestore, uid: string) {
  return doc(db, 'users', uid, 'lifeos', 'main');
}

export function subscribeCloudState(
  uid: string,
  onData: (remote: AppState | null) => void,
  onError: (err: Error) => void
): () => void {
  const ctx = initFirebase();
  if (!ctx) return () => {};
  const path = `users/${uid}/lifeos/main`;
  const ref = getStateDocRef(ctx.db, uid);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      if (data && data.state && typeof data.state === 'object') {
        onData(data.state as AppState);
      } else {
        onData(null);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// Track whether document exists for strict createdAt/updatedAt rule compliance
const knownExistingUids = new Set<string>();

export async function saveCloudState(uid: string, state: AppState): Promise<void> {
  const ctx = initFirebase();
  if (!ctx) return;
  const path = `users/${uid}/lifeos/main`;
  const ref = getStateDocRef(ctx.db, uid);

  // Strip undefined values cleanly so Firestore accepts the native map
  const sanitize = <T,>(val: T): T => {
    if (Array.isArray(val)) return val.map((v) => sanitize(v)) as unknown as T;
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (v !== undefined) out[k] = sanitize(v);
      }
      return out as T;
    }
    return val;
  };

  const cleanState = sanitize(state);

  try {
    if (knownExistingUids.has(uid)) {
      await setDoc(
        ref,
        {
          schemaVersion: SCHEMA_VERSION,
          state: cleanState,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      const snap = await getDocFromServer(ref).catch(() => null);
      if (snap && snap.exists()) {
        knownExistingUids.add(uid);
        await setDoc(
          ref,
          {
            schemaVersion: SCHEMA_VERSION,
            state: cleanState,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        await setDoc(ref, {
          ownerId: uid,
          schemaVersion: SCHEMA_VERSION,
          state: cleanState,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        knownExistingUids.add(uid);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function markCloudDocExists(uid: string) {
  knownExistingUids.add(uid);
}

export const SUPER_ADMIN_EMAIL = 'yogitasvarpe@gmail.com';
export const ADMIN_EMAIL = SUPER_ADMIN_EMAIL;

function sanitizeForFirestore<T>(val: T): T {
  if (Array.isArray(val)) return val.map((v) => sanitizeForFirestore(v)) as unknown as T;
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) out[k] = sanitizeForFirestore(v);
    }
    return out as T;
  }
  return val;
}

function toMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number') return value;
  return 0;
}

export function isVerifiedSuperAdminUser(user: User | null): boolean {
  if (!user || user.isAnonymous || !user.emailVerified) return false;
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  return isGoogle && (user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());
}

export async function checkIsServerAdmin(uid: string): Promise<boolean> {
  const ctx = initFirebase();
  if (!ctx) return false;
  try {
    const snap = await getDocFromServer(doc(ctx.db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function upsertUserProfile(user: User, hasWorkspace: boolean): Promise<void> {
  const ctx = initFirebase();
  if (!ctx || user.isAnonymous) return;
  const path = `users/${user.uid}`;
  const ref = doc(ctx.db, 'users', user.uid);
  const providerId = user.providerData[0]?.providerId ?? 'google.com';
  const safeEmail = (user.email ?? '').slice(0, 254);
  const safeName = (user.displayName ?? safeEmail.split('@')[0] ?? 'User').slice(0, 120);
  const safePhoto = user.photoURL ? user.photoURL.slice(0, 1024) : null;

  try {
    const snap = await getDocFromServer(ref).catch(() => null);
    if (snap && snap.exists()) {
      const existingData = snap.data();
      await setDoc(
        ref,
        {
          email: safeEmail,
          displayName: safeName,
          photoURL: safePhoto,
          providerId: providerId.slice(0, 64),
          hasWorkspace: hasWorkspace || Boolean(existingData?.hasWorkspace),
          lastSeenAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(ref, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        providerId: providerId.slice(0, 64),
        hasWorkspace,
        createdAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn(`Profile upsert skipped at ${path}:`, error);
  }
}

export function subscribePendingGrants(
  uid: string,
  onGrants: (grants: AdminGrant[]) => void
): () => void {
  const ctx = initFirebase();
  if (!ctx) return () => {};
  const colRef = collection(ctx.db, 'users', uid, 'grants');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: AdminGrant[] = [];
      snap.forEach((d) => {
        const data = d.data();
        if (!data || typeof data.type !== 'string') return;
        list.push({
          id: d.id,
          targetUserId: String(data.targetUserId ?? uid),
          type: data.type as AdminGrantType,
          amount: typeof data.amount === 'number' ? data.amount : 0,
          label: typeof data.label === 'string' ? data.label : '',
          grantedBy: String(data.grantedBy ?? ''),
          createdAtMs: toMs(data.createdAt),
        });
      });
      list.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onGrants(list);
    },
    (error) => {
      console.warn('Pending grants listener notice:', error);
    }
  );
}

export async function deletePendingGrant(uid: string, grantId: string): Promise<void> {
  const ctx = initFirebase();
  if (!ctx) return;
  const path = `users/${uid}/grants/${grantId}`;
  try {
    await deleteDoc(doc(ctx.db, 'users', uid, 'grants', grantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ─── Super-Admin-Only Directory & Management Helpers ─── */

export function subscribeUserDirectory(
  onUsers: (users: DirectoryUserProfile[]) => void,
  onError: (err: Error) => void
): () => void {
  const ctx = initFirebase();
  if (!ctx) return () => {};
  const colRef = collection(ctx.db, 'users');
  return onSnapshot(
    colRef,
    (snap) => {
      const users: DirectoryUserProfile[] = [];
      snap.forEach((d) => {
        const data = d.data();
        users.push({
          uid: String(data.uid ?? d.id),
          email: String(data.email ?? ''),
          displayName: String(data.displayName ?? 'Unnamed User'),
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
          providerId: String(data.providerId ?? 'google.com'),
          hasWorkspace: Boolean(data.hasWorkspace),
          createdAtMs: toMs(data.createdAt),
          lastSeenAtMs: toMs(data.lastSeenAt),
        });
      });
      onUsers(users);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAdminsRegistry(
  onAdmins: (admins: AdminRoleRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const ctx = initFirebase();
  if (!ctx) return () => {};
  const colRef = collection(ctx.db, 'admins');
  return onSnapshot(
    colRef,
    (snap) => {
      const admins: AdminRoleRecord[] = [];
      snap.forEach((d) => {
        const data = d.data();
        admins.push({
          uid: String(data.uid ?? d.id),
          email: String(data.email ?? ''),
          displayName: String(data.displayName ?? ''),
          grantedBy: String(data.grantedBy ?? ''),
          grantedAtMs: toMs(data.grantedAt),
        });
      });
      onAdmins(admins);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'admins');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchAllDirectoryUsers(): Promise<DirectoryUserProfile[]> {
  const ctx = initFirebase();
  if (!ctx) return [];
  try {
    const snap = await getDocsFromServer(collection(ctx.db, 'users'));
    const users: DirectoryUserProfile[] = [];
    snap.forEach((d) => {
      const data = d.data();
      users.push({
        uid: String(data.uid ?? d.id),
        email: String(data.email ?? ''),
        displayName: String(data.displayName ?? 'Unnamed User'),
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
        providerId: String(data.providerId ?? 'google.com'),
        hasWorkspace: Boolean(data.hasWorkspace),
        createdAtMs: toMs(data.createdAt),
        lastSeenAtMs: toMs(data.lastSeenAt),
      });
    });
    return users;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchUserWorkspace(uid: string): Promise<AppState | null> {
  const ctx = initFirebase();
  if (!ctx) return null;
  const path = `users/${uid}/lifeos/main`;
  try {
    const snap = await getDocFromServer(doc(ctx.db, 'users', uid, 'lifeos', 'main'));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data && data.state && typeof data.state === 'object') {
      return data.state as AppState;
    }
    return null;
  } catch (error) {
    console.warn(`Could not read workspace at ${path}:`, error);
    return null;
  }
}

export async function updateUserWorkspaceAsSuperAdmin(uid: string, state: AppState): Promise<void> {
  const ctx = initFirebase();
  if (!ctx) throw new Error('Firebase is not configured.');
  const path = `users/${uid}/lifeos/main`;
  const ref = getStateDocRef(ctx.db, uid);
  const cleanState = sanitizeForFirestore(state);
  try {
    await setDoc(
      ref,
      {
        schemaVersion: SCHEMA_VERSION,
        state: cleanState,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function queueAdminGrantForUser(
  targetUserId: string,
  grantedByUid: string,
  type: AdminGrantType,
  amount: number,
  label: string
): Promise<void> {
  const ctx = initFirebase();
  if (!ctx) throw new Error('Firebase is not configured.');
  const path = `users/${targetUserId}/grants`;
  try {
    await addDoc(collection(ctx.db, 'users', targetUserId, 'grants'), {
      targetUserId,
      type,
      amount: Math.max(0, Math.min(1_000_000, Math.floor(amount))),
      label: label.slice(0, 140),
      grantedBy: grantedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserPendingGrants(uid: string): Promise<AdminGrant[]> {
  const ctx = initFirebase();
  if (!ctx) return [];
  try {
    const snap = await getDocsFromServer(collection(ctx.db, 'users', uid, 'grants'));
    const list: AdminGrant[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (!data || typeof data.type !== 'string') return;
      list.push({
        id: d.id,
        targetUserId: String(data.targetUserId ?? uid),
        type: data.type as AdminGrantType,
        amount: typeof data.amount === 'number' ? data.amount : 0,
        label: typeof data.label === 'string' ? data.label : '',
        grantedBy: String(data.grantedBy ?? ''),
        createdAtMs: toMs(data.createdAt),
      });
    });
    return list;
  } catch {
    return [];
  }
}

export async function grantAdminRole(target: DirectoryUserProfile, grantedByUid: string): Promise<void> {
  const ctx = initFirebase();
  if (!ctx) throw new Error('Firebase is not configured.');
  const path = `admins/${target.uid}`;
  try {
    await setDoc(doc(ctx.db, 'admins', target.uid), {
      uid: target.uid,
      email: target.email.slice(0, 254),
      displayName: target.displayName.slice(0, 120),
      grantedBy: grantedByUid,
      grantedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeAdminRole(targetUid: string): Promise<void> {
  const ctx = initFirebase();
  if (!ctx) throw new Error('Firebase is not configured.');
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(ctx.db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
