import { addDoc, collection, doc, getDoc, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from '../config/firebase'
import { createInteractionNotification } from './notificationService'

const actorFor = (user, profile) => ({ username: profile?.username || user.email?.split('@')[0] || 'usuario', photoProfile: profile?.photoProfile || '' })

export function subscribeToComments(postId, next, error) {
  const commentsQuery = query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(50))
  return onSnapshot(commentsQuery, (snapshot) => next(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))), error)
}

export async function addComment({ postId, user, profile, text, parentCommentId = null }) {
  const content = text.trim()
  if (!content) throw new Error('Escribe un comentario antes de enviarlo.')
  if (content.length > 1000) throw new Error('El comentario puede tener hasta 1,000 caracteres.')
  const postRef = doc(db, 'posts', postId)
  const post = await getDoc(postRef)
  if (!post.exists()) throw new Error('Esta publicación ya no existe.')
  const parent = parentCommentId ? await getDoc(doc(db, 'posts', postId, 'comments', parentCommentId)) : null
  if (parentCommentId && (!parent?.exists() || parent.data().parentCommentId != null)) throw new Error('No se encontró el comentario al que quieres responder.')
  const commentData = {
    authorId: user.uid,
    author: { ...actorFor(user, profile), name: [profile?.name, profile?.lastName].filter(Boolean).join(' ') },
    text: content, parentCommentId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }
  const commentRef = await addDoc(collection(db, 'posts', postId, 'comments'), commentData)
  const recipientId = parent?.data()?.authorId || post.data().authorId
  void createInteractionNotification({ recipientId, user, profile, type: parentCommentId ? 'reply' : 'comment', postId, commentId: commentRef.id, parentCommentId })
  return commentRef
}

export function toggleReaction({ postId, user, profile, type }) {
  return toggleReactionAt({ postId, user, profile, type, parentCommentId: null })
}

export function toggleCommentReaction({ postId, commentId, user, profile, type }) {
  return toggleReactionAt({ postId, commentId, user, profile, type, parentCommentId: commentId })
}

async function toggleReactionAt({ postId, commentId, user, profile, type, parentCommentId }) {
  const reactionRef = commentId
    ? doc(db, 'posts', postId, 'comments', commentId, 'reactions', user.uid)
    : doc(db, 'posts', postId, 'reactions', user.uid)
  const postRef = doc(db, 'posts', postId)
  const targetRef = commentId ? doc(db, 'posts', postId, 'comments', commentId) : postRef
  const recipientId = await runTransaction(db, async (transaction) => {
    const [previous, post, target] = await Promise.all([transaction.get(reactionRef), transaction.get(postRef), transaction.get(targetRef)])
    if (!post.exists() || !target.exists()) throw new Error('El contenido ya no existe.')
    if (previous.exists() && previous.data().type === type) {
      transaction.delete(reactionRef)
      return null
    }
    transaction.set(reactionRef, { type, updatedAt: serverTimestamp() })
    return target.data().authorId
  })
  if (recipientId && recipientId !== user.uid) void createInteractionNotification({
    recipientId, user, profile, type: parentCommentId ? `comment_${type}` : type, postId,
    commentId: parentCommentId, parentCommentId,
  })
}

export function subscribeToCommentEngagement(postId, commentId, userId, next, error) {
  const reactionsRef = collection(db, 'posts', postId, 'comments', commentId, 'reactions')
  return onSnapshot(reactionsRef, (snapshot) => {
    const reactions = snapshot.docs.map((item) => item.data())
    const own = userId ? snapshot.docs.find((item) => item.id === userId)?.data()?.type || null : null
    next({ likes: reactions.filter((item) => item.type === 'like').length, dislikes: reactions.filter((item) => item.type === 'dislike').length, reaction: own })
  }, error)
}

export function subscribeToPostEngagement(postId, userId, next, error) {
  let counts = { likes: 0, dislikes: 0, comments: 0 }
  let reaction = null
  const publish = () => next({ ...counts, reaction })
  const unsubscribeReactions = onSnapshot(collection(db, 'posts', postId, 'reactions'), (snapshot) => {
    const types = snapshot.docs.map((item) => item.data().type)
    counts = { ...counts, likes: types.filter((type) => type === 'like').length, dislikes: types.filter((type) => type === 'dislike').length }
    reaction = userId ? snapshot.docs.find((item) => item.id === userId)?.data()?.type || null : null
    publish()
  }, error)
  const unsubscribeComments = onSnapshot(query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc')), (snapshot) => {
    counts = { ...counts, comments: snapshot.size }
    publish()
  }, error)
  return () => { unsubscribeReactions(); unsubscribeComments() }
}
