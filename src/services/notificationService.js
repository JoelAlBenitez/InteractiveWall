import { collection, doc, limit, onSnapshot, orderBy, query, updateDoc, where } from 'firebase/firestore'
import { db } from '../config/firebase'

export function subscribeToNotifications(uid, next, error) {
  const notificationQuery = query(collection(db, 'notifications'), where('recipientId', '==', uid), orderBy('createdAt', 'desc'), limit(30))
  return onSnapshot(notificationQuery, (snapshot) => next(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))), error)
}

export function markNotificationRead(id) {
  return updateDoc(doc(db, 'notifications', id), { read: true })
}
