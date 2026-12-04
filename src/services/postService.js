import { addDoc, collection, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, startAfter, where } from 'firebase/firestore'
import { db } from '../config/firebase'
import { DEFAULT_AVATAR } from './authService'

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

export async function createTextPost({ user, profile, text }) {
  const content = text.trim()
  if (!content) throw new Error('Escribe algo antes de publicar.')
  if (content.length > 2000) throw new Error('La publicación puede tener hasta 2,000 caracteres.')
  return addDoc(collection(db, 'posts'), {
    authorId: user.uid,
    author: {
      username: profile?.username || user.email?.split('@')[0],
      name: [profile?.name, profile?.lastName].filter(Boolean).join(' '),
      photoProfile: profile?.photoProfile || DEFAULT_AVATAR,
    },
    type: 'post', text: content, media: [], likeCount: 0, dislikeCount: 0, commentCount: 0,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  })
}

export async function createMediaPost({ user, profile, text, type, media }) {
  const content = text.trim()
  if (type === 'post' && !content && !media.length) throw new Error('Escribe algo o adjunta una imagen.')
  if (content.length > 2000) throw new Error('La publicación puede tener hasta 2,000 caracteres.')
  return addDoc(collection(db, 'posts'), {
    authorId: user.uid,
    author: { username: profile?.username || user.email?.split('@')[0], name: [profile?.name, profile?.lastName].filter(Boolean).join(' '), photoProfile: profile?.photoProfile || DEFAULT_AVATAR },
    type, text: content, media, likeCount: 0, dislikeCount: 0, commentCount: 0,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  })
}
