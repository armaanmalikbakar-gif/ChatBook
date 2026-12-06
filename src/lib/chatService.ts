import {
  addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp,
  updateDoc, where, type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: unknown;
  type: 'text' | 'image' | 'audio' | 'video';
};

function database() {
  if (!db) throw new Error('Firebase is not configured. Add the VITE_FIREBASE_* values to .env.local.');
  return db;
}

export async function sendTextMessage(conversationId: string, senderId: string, text: string) {
  const cleanText = text.trim();
  if (!cleanText) throw new Error('Message cannot be empty.');
  return addDoc(collection(database(), 'conversations', conversationId, 'messages'), {
    conversationId, senderId, text: cleanText, type: 'text', createdAt: serverTimestamp(),
  });
}

export function subscribeToMessages(conversationId: string, onMessages: (messages: ChatMessage[]) => void, onError?: (error: Error) => void): Unsubscribe {
  const messagesQuery = query(
    collection(database(), 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
  );
  return onSnapshot(messagesQuery, (snapshot) => {
    onMessages(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as ChatMessage));
  }, (error) => onError?.(error));
}

export async function createDirectConversation(memberIds: string[]) {
  if (memberIds.length !== 2 || new Set(memberIds).size !== 2) {
    throw new Error('A direct conversation requires exactly two different members.');
  }
  return addDoc(collection(database(), 'conversations'), {
    type: 'direct', memberIds, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
}

export async function createGroupConversation(name: string, memberIds: string[], createdBy: string) {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Group name is required.');
  if (!memberIds.includes(createdBy)) throw new Error('The group creator must be a member.');
  return addDoc(collection(database(), 'conversations'), {
    type: 'group', name: cleanName, memberIds: [...new Set(memberIds)], createdBy,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
}

export async function markConversationRead(conversationId: string, userId: string) {
  await updateDoc(doc(database(), 'conversations', conversationId), {
    [`readAt.${userId}`]: serverTimestamp(),
  });
}

export function subscribeToMyConversations(userId: string, onChange: (items: unknown[]) => void, onError?: (error: Error) => void): Unsubscribe {
  const conversationsQuery = query(
    collection(database(), 'conversations'),
    where('memberIds', 'array-contains', userId),
  );
  return onSnapshot(conversationsQuery, (snapshot) => {
    onChange(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
  }, (error) => onError?.(error));
}
