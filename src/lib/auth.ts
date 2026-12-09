import {
  browserLocalPersistence, createUserWithEmailAndPassword, onAuthStateChanged, setPersistence, signInWithEmailAndPassword,
  signOut, updateProfile, type Unsubscribe, type User,
} from 'firebase/auth';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

function requireAuth() {
  if (!auth) throw new Error('Firebase is not configured. Add the VITE_FIREBASE_* values to your local environment.');
  return auth;
}
async function saveUserProfile(user: User, name?: string): Promise<void> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const displayName = (name || user.displayName || user.email?.split('@')[0] || 'ChatBook user').trim();
  const profileRef = doc(db, 'users', user.uid);
  const existingProfile = await getDoc(profileRef);
  await setDoc(profileRef, {
    uid: user.uid, displayName, searchName: displayName.toLowerCase(),
    photoURL: user.photoURL || (existingProfile.exists() ? existingProfile.data().photoURL || '' : ''),
    profileVisibility: existingProfile.exists() ? (existingProfile.data().profileVisibility || 'public') : 'public',
    allowFriendRequests: existingProfile.exists() ? existingProfile.data().allowFriendRequests !== false : true,
    blockedUids: existingProfile.exists() && Array.isArray(existingProfile.data().blockedUids) ? existingProfile.data().blockedUids : [],
    updatedAt: serverTimestamp(), ...(existingProfile.exists() ? {} : { createdAt: serverTimestamp() }),
  }, { merge: true });
  await setDoc(doc(db, 'peopleDirectory', user.uid), {
    uid: user.uid, displayName, searchName: displayName.toLowerCase(),
    photoURL: user.photoURL || (existingProfile.exists() ? existingProfile.data().photoURL || '' : ''),
    allowFriendRequests: existingProfile.exists() ? existingProfile.data().allowFriendRequests !== false : true,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}
export function subscribeToAuth(onUser: (user: User | null) => void, onError?: (error: Error) => void): Unsubscribe {
  return onAuthStateChanged(requireAuth(), user => {
    if (user) void saveUserProfile(user).then(() => onUser(user)).catch((error: unknown) => {
      onError?.(error instanceof Error ? error : new Error('Could not load your profile.')); onUser(user);
    });
    else onUser(null);
  }, error => onError?.(error));
}
export async function registerWithEmail(input: { name: string; email: string; password: string }): Promise<User> {
  const name = input.name.trim(), email = input.email.trim().toLowerCase();
  if (!name || !email || !input.password) throw new Error('Name, email, and password are required.');
  if (name.length > 60) throw new Error('Name must be 60 characters or fewer.');
  await setPersistence(requireAuth(), browserLocalPersistence);
  const credential = await createUserWithEmailAndPassword(requireAuth(), email, input.password);
  await updateProfile(credential.user, { displayName: name }); await saveUserProfile(credential.user, name);
  return credential.user;
}
export async function signInWithEmail(input: { email: string; password: string }): Promise<User> {
  const email = input.email.trim().toLowerCase();
  if (!email || !input.password) throw new Error('Email and password are required.');
  await setPersistence(requireAuth(), browserLocalPersistence);
  const credential = await signInWithEmailAndPassword(requireAuth(), email, input.password);
  await saveUserProfile(credential.user); return credential.user;
}
export async function signOutCurrentUser(): Promise<void> { await signOut(requireAuth()); }
export async function updateCurrentProfile(user: User, name: string): Promise<void> {
  const displayName = name.trim();
  if (!displayName || displayName.length > 60) throw new Error('Name must be between 1 and 60 characters.');
  if (!db) throw new Error('Firebase Firestore is not configured.');
  await updateProfile(user, { displayName });
  await updateDoc(doc(db, 'users', user.uid), { displayName, searchName: displayName.toLowerCase(), updatedAt: serverTimestamp() });
  await setDoc(doc(db, 'peopleDirectory', user.uid), { uid: user.uid, displayName, searchName: displayName.toLowerCase(), updatedAt: serverTimestamp() }, { merge: true });
}
export type ProfileMediaKind = 'avatar' | 'cover' | 'gallery';
async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Only image files are supported.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Choose an image smaller than 15 MB.');
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not prepare the image.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height); image.close();
  let quality = 0.78, dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > 430000 && quality > 0.35) { quality -= 0.1; dataUrl = canvas.toDataURL('image/jpeg', quality); }
  if (dataUrl.length > 480000) throw new Error('This image is too detailed. Please choose a smaller image.');
  return dataUrl;
}
export async function uploadProfileMedia(user: User, kind: ProfileMediaKind, file: File): Promise<string> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const dataUrl = await compressImage(file), mediaCollection = collection(db, 'users', user.uid, 'media');
  const mediaId = kind === 'avatar' || kind === 'cover' ? kind : doc(mediaCollection).id;
  await setDoc(doc(mediaCollection, mediaId), { kind, dataUrl, createdAt: serverTimestamp() });
  if (kind === 'gallery') {
    const snapshot = await getDocs(mediaCollection);
    const gallery = snapshot.docs.filter(item => item.data().kind === 'gallery')
      .sort((a, b) => (b.data().createdAt?.toMillis?.() ?? 0) - (a.data().createdAt?.toMillis?.() ?? 0));
    await Promise.all(gallery.slice(12).map(item => deleteDoc(item.ref)));
  }
  if (kind === 'avatar') {
    await updateDoc(doc(db, 'users', user.uid), { photoURL: dataUrl, updatedAt: serverTimestamp() });
    await setDoc(doc(db, 'peopleDirectory', user.uid), { photoURL: dataUrl, updatedAt: serverTimestamp() }, { merge: true });
  }
  return dataUrl;
}
export async function removeProfileMedia(user: User, kind: 'avatar' | 'cover'): Promise<void> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  await deleteDoc(doc(db, 'users', user.uid, 'media', kind));
  if (kind === 'avatar') {
    await updateDoc(doc(db, 'users', user.uid), { photoURL: '', updatedAt: serverTimestamp() });
    await updateProfile(user, { photoURL: null });
    await setDoc(doc(db, 'peopleDirectory', user.uid), { photoURL: '', updatedAt: serverTimestamp() }, { merge: true });
  } else {
    await updateDoc(doc(db, 'users', user.uid), { coverURL: '', updatedAt: serverTimestamp() });
  }
}
export async function getProfileMedia(userId: string): Promise<{ photoURL: string; coverURL: string; galleryURLs: string[] }> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const snapshot = await getDocs(collection(db, 'users', userId, 'media'));
  let photoURL = '', coverURL = '';
  const gallery: { url: string; createdAt: number }[] = [];
  snapshot.docs.forEach(item => {
    const data = item.data(); if (typeof data.dataUrl !== 'string') return;
    if (data.kind === 'avatar') photoURL = data.dataUrl;
    else if (data.kind === 'cover') coverURL = data.dataUrl;
    else if (data.kind === 'gallery') gallery.push({ url: data.dataUrl, createdAt: data.createdAt?.toMillis?.() ?? 0 });
  });
  gallery.sort((a, b) => b.createdAt - a.createdAt);
  return { photoURL, coverURL, galleryURLs: gallery.map(item => item.url) };
}
