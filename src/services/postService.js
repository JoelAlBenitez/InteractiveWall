import { addDoc, collection, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, startAfter, where } from 'firebase/firestore'
import { db } from '../config/firebase'
import { MAX_IMAGE_DATA_URL_CHARS } from './mediaService'

export const FEED_PAGE_SIZE = 25

function normalizePost(item) { return { id: item.id, ...item.data() } }

export function subscribeToRecentPosts(type, onPosts, onError) {
  const feedQuery = query(collection(db, 'posts'), where('type', '==', type), orderBy('createdAt', 'desc'), limit(FEED_PAGE_SIZE))
  return onSnapshot(feedQuery, (snapshot) => onPosts(snapshot.docs.map(normalizePost), snapshot.docs.at(-1) || null), onError)
}

export async function fetchPostsAfter(type, cursor) {
  const nextQuery = query(collection(db, 'posts'), where('type', '==', type), orderBy('createdAt', 'desc'), startAfter(cursor), limit(FEED_PAGE_SIZE))
  const snapshot = await getDocs(nextQuery)
  return { posts: snapshot.docs.map(normalizePost), cursor: snapshot.docs.at(-1) || cursor }
}

export async function fetchRecentPosts(type) {
  const snapshot = await getDocs(query(collection(db, 'posts'), where('type', '==', type), orderBy('createdAt', 'desc'), limit(FEED_PAGE_SIZE)))
  return snapshot.docs.map(normalizePost)
}

export async function createMediaPost({ text, type, media, user, profile }) {
  const content = text.trim()
  if (type !== 'post') throw new Error('Los reels están pendientes de una opción de almacenamiento compatible con Spark.')
  if (content.length > 2000) throw new Error('La publicación puede tener hasta 2,000 caracteres.')
  if (!content && !media.length) throw new Error('Escribe algo o adjunta una imagen.')
  if (media.length > 10 || media.some((item) => !item.url?.startsWith('data:image/webp;base64,') || item.url.length > MAX_IMAGE_DATA_URL_CHARS)) {
    throw new Error('Las imágenes deben ser WebP comprimidas para Firestore y no superar el límite permitido.')
  }
  return addDoc(collection(db, 'posts'), {
    authorId: user.uid,
    author: { username: profile.username, photoProfile: profile.photoProfile || '', name: [profile.name, profile.lastName].filter(Boolean).join(' ') },
    type: 'post',
    text: content,
    media,
    createdAt: serverTimestamp(),
  })
}
