import { collection, doc, onSnapshot, query, where, updateDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from './firebase';

export type ChatNotification = {
  id: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  conversationId: string;
  text: string;
  read: boolean;
  createdAt?: unknown;
};

export function subscribeToNotifications(uid: string, callback: (items: ChatNotification[]) => void, onError?: (error: Error) => void): Unsubscribe {
  return onSnapshot(query(collection(db, 'notifications'), where('recipientId', '==', uid)), snapshot => {
    callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as ChatNotification)).sort((a,b) => {
      const ta = (a.createdAt as {seconds?:number})?.seconds ?? 0;
      const tb = (b.createdAt as {seconds?:number})?.seconds ?? 0;
      return tb-ta;
    }));
  }, error => onError?.(error));
}

export async function markNotificationRead(id: string): Promise<void> {
  await updateDoc(doc(db, 'notifications', id), { read: true });
}
