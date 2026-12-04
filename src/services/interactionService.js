import { addDoc, collection, doc, getCountFromServer, getDoc, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'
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
  const reactionRef = doc(db, 'posts', postId, 'reactions', userId)
  await runTransaction(db, async (transaction) => {
    const previous = await transaction.get(reactionRef)
    if (previous.exists() && previous.data().type === type) transaction.delete(reactionRef)
    else transaction.set(reactionRef, { type, updatedAt: serverTimestamp() })
  })
}

export async function getPostEngagement(postId, userId) {
  const reactions = collection(db, 'posts', postId, 'reactions')
  const [likes, dislikes, userReaction, commentCount] = await Promise.all([
    getCountFromServer(query(reactions, where('type', '==', 'like'))),
    getCountFromServer(query(reactions, where('type', '==', 'dislike'))),
    userId ? getDoc(doc(db, 'posts', postId, 'reactions', userId)) : Promise.resolve(null),
    getCountFromServer(collection(db, 'posts', postId, 'comments')),
  ])
  return { likes: likes.data().count, dislikes: dislikes.data().count, comments: commentCount.data().count, reaction: userReaction?.exists() ? userReaction.data().type : null }
}
