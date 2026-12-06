import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  startAt,
  endAt,
  updateDoc,
  where,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

export type PublicProfile = {
  uid: string;
  displayName: string;
  photoURL?: string;
};

export type FriendRequest = {
  id: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  recipientName: string;
  status: 'pending' | 'accepted' | 'rejected';
};

function requireDatabase() {
  if (!db) throw new Error('Firebase is not configured.');
  return db;
}

export async function searchPeople(searchText: string, currentUserId: string): Promise<PublicProfile[]> {
  const term = searchText.trim();
  if (term.length < 2) return [];
  const database = requireDatabase();
  const peopleQuery = query(
    collection(database, 'users'),
    orderBy('searchName'),
    startAt(term.toLowerCase()),
    endAt(term.toLowerCase() + '\uf8ff'),
    limit(20),
  );
  const snapshot = await getDocs(peopleQuery);
  return snapshot.docs
    .map((item) => item.data() as PublicProfile)
    .filter((person) => person.uid !== currentUserId);
}

export async function sendFriendRequest(input: {
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
}): Promise<void> {
  const database = requireDatabase();
  if (!input.senderId || !input.recipientId || input.senderId === input.recipientId) {
    throw new Error('Choose another ChatBook user.');
  }
  const requestId = input.senderId + '_' + input.recipientId;
  await setDoc(doc(database, 'friendRequests', requestId), {
    senderId: input.senderId,
    recipientId: input.recipientId,
    senderName: input.senderName,
    recipientName: input.recipientName,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

export function subscribeToIncomingRequests(
  userId: string,
  onRequests: (requests: FriendRequest[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const database = requireDatabase();
  return onSnapshot(
    query(collection(database, 'friendRequests'), where('recipientId', '==', userId), where('status', '==', 'pending')),
    (snapshot) => onRequests(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as FriendRequest))),
    (error) => onError?.(error),
  );
}

export async function respondToFriendRequest(
  requestId: string,
  response: 'accepted' | 'rejected',
  currentUserId: string,
): Promise<void> {
  const database = requireDatabase();
  const requestRef = doc(database, 'friendRequests', requestId);
  await runTransaction(database, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    if (!requestSnapshot.exists()) throw new Error('This friend request is no longer available.');
    const requestData = requestSnapshot.data() as FriendRequest;
    if (requestData.recipientId !== currentUserId || requestData.status !== 'pending') {
      throw new Error('You cannot respond to this friend request.');
    }
    transaction.update(requestRef, { status: response });
    if (response === 'accepted') {
      const memberIds = [requestData.senderId, requestData.recipientId].sort();
      const conversationId = 'dm_' + memberIds.join('_');
      const conversationRef = doc(database, 'conversations', conversationId);
      const conversationSnapshot = await transaction.get(conversationRef);
      if (!conversationSnapshot.exists()) {
        transaction.set(conversationRef, {
          memberIds,
          type: 'direct',
          createdBy: currentUserId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lastMessage: '',
        });
      }
    }
  });
}

export type ConversationSummary = {
  id: string;
  memberIds: string[];
  type: 'direct' | 'group';
  lastMessage?: string;
  updatedAt?: unknown;
};

export function subscribeToConversations(
  userId: string,
  onConversations: (conversations: ConversationSummary[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const database = requireDatabase();
  return onSnapshot(
    query(collection(database, 'conversations'), where('memberIds', 'array-contains', userId)),
    (snapshot) => onConversations(snapshot.docs.map((item) => ({
      id: item.id,
      ...(item.data() as Omit<ConversationSummary, 'id'>),
    }))),
    (error) => onError?.(error),
  );
}

