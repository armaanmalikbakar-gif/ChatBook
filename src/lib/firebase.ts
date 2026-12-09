import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase web configuration for the ChatBook project.
// These values are public client configuration, not admin credentials.
const config = {
  apiKey: 'AIzaSyByiYsakljdJ_IdKIUawu-XuKrA4AhL9wg',
  authDomain: 'chatbook-794f3.firebaseapp.com',
  projectId: 'chatbook-794f3',
  storageBucket: 'chatbook-794f3.firebasestorage.app',
  messagingSenderId: '939420365382',
  appId: '1:939420365382:web:26fae0a1340faa78275047',
  measurementId: 'G-EK4PR75W53',
};

const app = getApps()[0] ?? initializeApp(config);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const isFirebaseConfigured = true;
