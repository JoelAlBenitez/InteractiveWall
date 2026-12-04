import { addDoc, collection, doc, getDoc, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from '../config/firebase'

export function subscribeToComments(postId, next, error) {
  const commentsQuery = query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(50))
  return onSnapshot(commentsQuery, (snapshot) => next(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))), error)
}

export async function addComment({ postId, user, profile, text, parentCommentId = null }) {
  const content = text.trim()
  if (!content) throw new Error('Escribe un comentario antes de enviarlo.')
  if (content.length > 1000) throw new Error('El comentario puede tener hasta 1,000 caracteres.')
  return addDoc(collection(db, 'posts', postId, 'comments'), {
    authorId: user.uid,
    author: { username: profile?.username || user.email?.split('@')[0], photoProfile: profile?.photoProfile || '', name: [profile?.name, profile?.lastName].filter(Boolean).join(' ') },
    text: content, parentCommentId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  })
}

export async function toggleReaction({ postId, userId, type }) {
  return toggleReactionAt(doc(db, 'posts', postId, 'reactions', userId), type)
}

export async function toggleCommentReaction({ postId, commentId, userId, type }) {
  return toggleReactionAt(doc(db, 'posts', postId, 'comments', commentId, 'reactions', userId), type)
}

async function toggleReactionAt(reactionRef, type) {
  await runTransaction(db, async (transaction) => {
    const previous = await transaction.get(reactionRef)
    if (previous.exists() && previous.data().type === type) transaction.delete(reactionRef)
    else transaction.set(reactionRef, { type, updatedAt: serverTimestamp() })
  })
}

export async function getCommentReaction(postId, commentId, userId) {
  if (!userId) return null
  const snapshot = await getDoc(doc(db, 'posts', postId, 'comments', commentId, 'reactions', userId))
  return snapshot.exists() ? snapshot.data().type : null
}

export function subscribeToPostEngagement(postId, userId, next, error) {
  let counts = { likes: 0, dislikes: 0, comments: 0 }
  let reaction = null
  const publish = () => next({ ...counts, reaction })
  const unsubscribePost = onSnapshot(doc(db, 'posts', postId), (snapshot) => {
    const data = snapshot.data() || {}
    counts = { likes: data.likeCount || 0, dislikes: data.dislikeCount || 0, comments: data.commentCount || 0 }
    publish()
  }, error)
  const unsubscribeReaction = userId ? onSnapshot(doc(db, 'posts', postId, 'reactions', userId), (snapshot) => {
    reaction = snapshot.exists() ? snapshot.data().type : null
    publish()
  }, error) : () => {}
  return () => { unsubscribePost(); unsubscribeReaction() }
}
