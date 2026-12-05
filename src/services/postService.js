import { addDoc, collection, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, startAfter, where } from 'firebase/firestore'
import { db } from '../config/firebase'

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
  if (!['post', 'reel'].includes(type)) throw new Error('El tipo de publicación no es válido.')
  if (content.length > 2000) throw new Error('La publicación puede tener hasta 2,000 caracteres.')
  if (!content && !media.length) throw new Error('Escribe algo o adjunta una imagen.')
  if (type === 'reel' && (media.length !== 1 || !media[0].type?.startsWith('video/'))) throw new Error('Selecciona un video para el reel.')
  if (type === 'post' && media.some((item) => !item.type?.startsWith('image/'))) throw new Error('Los posts solo admiten imágenes.')
  if (media.length > (type === 'reel' ? 1 : 10) || media.some((item) => {
    const resourceType = item.type?.startsWith('video/') ? 'video' : 'image'
    return !item.url?.startsWith(`https://res.cloudinary.com/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/${resourceType}/upload/`) || item.url.length > 2048
  })) {
    throw new Error('El archivo debe estar almacenado en Cloudinary y tener una URL válida.')
  }
  return addDoc(collection(db, 'posts'), {
    authorId: user.uid,
    author: { username: profile.username, photoProfile: profile.photoProfile || '', name: [profile.name, profile.lastName].filter(Boolean).join(' ') },
    type,
    text: content,
    media: media.map((item) => item.url),
    createdAt: serverTimestamp(),
  })
}
