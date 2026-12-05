import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { db } from '../config/firebase'

export async function createInteractionNotification({ recipientId, user, profile, type, postId, commentId = null, parentCommentId = null }) {
  if (!recipientId || recipientId === user.uid) return false
  const actor = { username: profile?.username || 'usuario', photoProfile: profile?.photoProfile || '' }
  const id = type === 'like' || type === 'dislike'
    ? `postReaction_${postId}_${user.uid}_${type}`
    : type === 'comment_like' || type === 'comment_dislike'
      ? `commentReaction_${commentId}_${user.uid}_${type}`
      : type === 'reply' ? `reply_${commentId}` : `comment_${commentId}`
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientId,
      actorId: user.uid,
      actor,
      type,
      postId,
      commentId,
      parentCommentId,
      read: false,
      createdAt: serverTimestamp(),
    })
    return true
  } catch (error) {
    // Notifications are an add-on; their failure must not roll back an interaction.
    console.warn('No se pudo crear la notificación de la interacción:', error)
    return false
  }
}

export function subscribeToNotifications(uid, next, error) {
  const notificationQuery = query(collection(db, 'notifications'), where('recipientId', '==', uid), orderBy('createdAt', 'desc'), limit(30))
  return onSnapshot(notificationQuery, (snapshot) => next(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))), error)
}

export function markNotificationRead(id) {
  return updateDoc(doc(db, 'notifications', id), { read: true })
}
