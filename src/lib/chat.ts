import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: unknown;
};

function requireDatabase() {
  if (!db) throw new Error('Firebase is not configured. Add the VITE_FIREBASE_* values to .env.local.');
  return db;
}

/**
 * Subscribe to messages in a conversation.
 * The caller must pass the signed-in user's conversation ID.
 * Firestore security rules remain the source of access control.
 */
export function subscribeToMessages(
  conversationId: string,
  onMessages: (messages: ChatMessage[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  if (!conversationId.trim()) throw new Error('A conversation ID is required.');

  const database = requireDatabase();
  const messagesRef = collection(database, 'conversations', conversationId, 'messages');
  const messagesQuery = query(messagesRef, orderBy('createdAt', 'asc'));

  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      onMessages(snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<ChatMessage, 'id'>),
      })));
    },
    (error) => onError?.(error),
  );
}

/**
 * Send a text message. Authentication must be enabled before this is used.
 * Firestore rules verify that senderId matches the authenticated UID and
 * that the user belongs to the conversation.
 */
export async function sendTextMessage(input: {
  conversationId: string;
  senderId: string;
  text: string;
}): Promise<string> {
  const conversationId = input.conversationId.trim();
  const senderId = input.senderId.trim();
  const text = input.text.trim();

  if (!conversationId || !senderId || !text) {
    throw new Error('Conversation, sender, and message text are required.');
  }
  if (text.length > 5000) {
    throw new Error('Messages must be 5,000 characters or fewer.');
  }

  const database = requireDatabase();
  const messagesRef = collection(database, 'conversations', conversationId, 'messages');
  const result = await addDoc(messagesRef, {
    conversationId,
    senderId,
    text,
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(database, 'conversations', conversationId), {
    lastMessage: text,
    updatedAt: serverTimestamp(),
  });

  return result.id;
}
