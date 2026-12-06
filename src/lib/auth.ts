import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

function requireAuth() {
  if (!auth) {
    throw new Error('Firebase is not configured. Add the VITE_FIREBASE_* values to your local environment.');
  }
  return auth;
}

export function subscribeToAuth(
  onUser: (user: User | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onAuthStateChanged(
    requireAuth(),
    onUser,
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

  const credential = await createUserWithEmailAndPassword(
    requireAuth(),
    email,
    input.password,
  );
  await updateProfile(credential.user, { displayName: name });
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

  const credential = await signInWithEmailAndPassword(
    requireAuth(),
    email,
    input.password,
  );
  return credential.user;
}

export async function signOutCurrentUser(): Promise<void> {
  await signOut(requireAuth());
}
