import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export type ChatBookSettings = {
  profileVisibility: 'public' | 'private';
  allowFriendRequests: boolean;
  blockedUids: string[];
};

export const defaultSettings: ChatBookSettings = {
  profileVisibility: 'public',
  allowFriendRequests: true,
  blockedUids: [],
};

export async function loadChatBookSettings(userId: string): Promise<ChatBookSettings> {
  if (!db) throw new Error('Firebase is not configured.');
  const snapshot = await getDoc(doc(db, 'users', userId));
  const data = snapshot.data() ?? {};
  return {
    profileVisibility: data.profileVisibility === 'private' ? 'private' : 'public',
    allowFriendRequests: data.allowFriendRequests !== false,
    blockedUids: Array.isArray(data.blockedUids) ? data.blockedUids.filter((id: unknown): id is string => typeof id === 'string') : [],
  };
}

export async function saveChatBookSettings(userId: string, settings: ChatBookSettings): Promise<void> {
  if (!db) throw new Error('Firebase is not configured.');
  await updateDoc(doc(db, 'users', userId), {
    profileVisibility: settings.profileVisibility,
    allowFriendRequests: settings.allowFriendRequests,
    blockedUids: settings.blockedUids,
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'peopleDirectory', userId), {
    allowFriendRequests: settings.allowFriendRequests,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}
