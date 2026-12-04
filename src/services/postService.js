import { collection, getDocs, limit, onSnapshot, orderBy, query, startAfter, where } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../config/firebase'

export const FEED_PAGE_SIZE = 25

export function subscribeToRecentPosts(type, onPosts, onError) {
  const feedQuery = query(collection(db, 'posts'), where('type', '==', type), orderBy('createdAt', 'desc'), limit(FEED_PAGE_SIZE))
  return onSnapshot(feedQuery, (snapshot) => onPosts(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })), snapshot.docs.at(-1) || null), onError)
}

export async function fetchPostsAfter(type, cursor) {
  const nextQuery = query(collection(db, 'posts'), where('type', '==', type), orderBy('createdAt', 'desc'), startAfter(cursor), limit(FEED_PAGE_SIZE))
  const snapshot = await getDocs(nextQuery)
  return { posts: snapshot.docs.map((item) => ({ id: item.id, ...item.data() })), cursor: snapshot.docs.at(-1) || cursor }
}

export async function fetchRecentPosts(type) {
  const snapshot = await getDocs(query(collection(db, 'posts'), where('type', '==', type), orderBy('createdAt', 'desc'), limit(FEED_PAGE_SIZE)))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

export async function createMediaPost({ text, type, media }) {
  const content = text.trim()
  if (type === 'post' && !content && !media.length) throw new Error('Escribe algo o adjunta una imagen.')
  if (content.length > 2000) throw new Error('La publicación puede tener hasta 2,000 caracteres.')
  const publish = httpsCallable(functions, 'createPost')
  return publish({ type, text: content, uploads: media.map(({ path }) => ({ path })) })
}
