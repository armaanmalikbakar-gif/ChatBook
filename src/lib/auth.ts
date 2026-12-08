import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { arrayUnion, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, storage } from './firebase';

function requireAuth() {
  if (!auth) {
    throw new Error('Firebase is not configured. Add the VITE_FIREBASE_* values to your local environment.');
  }
  return auth;
}

async function saveUserProfile(user: User, name?: string): Promise<void> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const displayName = (name || user.displayName || user.email?.split('@')[0] || 'ChatBook user').trim();
  const profileRef = doc(db, 'users', user.uid);
  const existingProfile = await getDoc(profileRef);
  await setDoc(profileRef, {
    uid: user.uid,
    displayName,
    searchName: displayName.toLowerCase(),
    photoURL: user.photoURL ?? '',
    updatedAt: serverTimestamp(),
    ...(existingProfile.exists() ? {} : { createdAt: serverTimestamp() }),
  }, { merge: true });
}

export function subscribeToAuth(
  onUser: (user: User | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onAuthStateChanged(
    requireAuth(),
    (user) => {
      if (user) {
        void saveUserProfile(user).then(() => onUser(user)).catch((error: unknown) => {
          onError?.(error instanceof Error ? error : new Error('Could not load your profile.'));
          onUser(user);
        });
      } else {
        onUser(null);
      }
    },
    (error) => onError?.(error),
  );
}

export async function registerWithEmail(input: {
  name: string;
  email: string;
  password: string;
}): Promise<User> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name || !email || !input.password) {
    throw new Error('Name, email, and password are required.');
  }
  if (name.length > 60) {
    throw new Error('Name must be 60 characters or fewer.');
  }

  const credential = await createUserWithEmailAndPassword(requireAuth(), email, input.password);
  await updateProfile(credential.user, { displayName: name });
  await saveUserProfile(credential.user, name);
  return credential.user;
}

export async function signInWithEmail(input: {
  email: string;
  password: string;
}): Promise<User> {
  const email = input.email.trim().toLowerCase();
  if (!email || !input.password) {
    throw new Error('Email and password are required.');
  }

  const credential = await signInWithEmailAndPassword(requireAuth(), email, input.password);
  await saveUserProfile(credential.user);
  return credential.user;
}

export async function signOutCurrentUser(): Promise<void> {
  await signOut(requireAuth());
}

export async function updateCurrentProfile(user: User, name: string): Promise<void> {
  const displayName = name.trim();
  if (!displayName || displayName.length > 60) throw new Error('Name must be between 1 and 60 characters.');
  if (!db) throw new Error('Firebase Firestore is not configured.');
  await updateProfile(user, { displayName });
  await updateDoc(doc(db, 'users', user.uid), {
    displayName,
    searchName: displayName.toLowerCase(),
    updatedAt: serverTimestamp(),
  });
}

export type ProfileMediaKind = 'avatar' | 'cover' | 'gallery';

export async function uploadProfileMedia(user: User, kind: ProfileMediaKind, file: File): Promise<string> {
  if (!db || !storage) throw new Error('Firebase Storage is not ready yet. Complete Storage setup in Firebase Console before uploading photos.');
  if (!file.type.startsWith('image/')) throw new Error('Only image files are supported.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Image must be 8 MB or smaller.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'photo';
  const fileRef = ref(storage, `user-media/${user.uid}/${kind}/${Date.now()}_${safeName}`);
  await uploadBytes(fileRef, file, { contentType: file.type });
  const url = await getDownloadURL(fileRef);
  const profileRef = doc(db, 'users', user.uid);
  if (kind === 'avatar') {
    await updateProfile(user, { photoURL: url });
    await updateDoc(profileRef, { photoURL: url, updatedAt: serverTimestamp() });
  } else if (kind === 'cover') {
    await updateDoc(profileRef, { coverURL: url, updatedAt: serverTimestamp() });
  } else {
    await updateDoc(profileRef, { galleryURLs: arrayUnion(url), updatedAt: serverTimestamp() });
  }
  return url;
}

export async function getProfileMedia(userId: string): Promise<{ photoURL: string; coverURL: string; galleryURLs: string[] }> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const snapshot = await getDoc(doc(db, 'users', userId));
  const data = snapshot.exists() ? snapshot.data() : {};
  return {
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
    coverURL: typeof data.coverURL === 'string' ? data.coverURL : '',
    galleryURLs: Array.isArray(data.galleryURLs) ? data.galleryURLs.filter((url): url is string => typeof url === 'string') : [],
  };
}
