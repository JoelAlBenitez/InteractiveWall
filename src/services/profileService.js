import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, startAfter, updateDoc, where } from 'firebase/firestore'
import { db } from '../config/firebase'
import { normalizeUsername } from './authService'
import { compressImage, MAX_PROFILE_DATA_URL_CHARS } from './mediaService'

export async function fetchPublicProfile(inputUsername) {
  const username = normalizeUsername(inputUsername)
  const mapping = await getDoc(doc(db, 'usernames', username))
  if (!mapping.exists()) return null
  const profile = await getDoc(doc(db, 'users', mapping.data().uid))
  return profile.exists() ? profile.data() : null
}

export function subscribeToProfile(uid, next, error) {
  return onSnapshot(doc(db, 'users', uid), (snapshot) => next(snapshot.exists() ? snapshot.data() : null), error)
}

export function subscribeToProfilePosts(uid, type, next, error) {
  const postsQuery = query(collection(db, 'posts'), where('authorId', '==', uid), where('type', '==', type), orderBy('createdAt', 'desc'), limit(25))
  return onSnapshot(postsQuery, (snapshot) => next(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })), snapshot.docs.at(-1) || null), error)
}

export async function fetchMoreProfilePosts(uid, type, cursor) {
  const postsQuery = query(collection(db, 'posts'), where('authorId', '==', uid), where('type', '==', type), orderBy('createdAt', 'desc'), startAfter(cursor), limit(25))
  const snapshot = await getDocs(postsQuery)
  return { posts: snapshot.docs.map((item) => ({ id: item.id, ...item.data() })), cursor: snapshot.docs.at(-1) || cursor }
}

export function saveProfile(uid, values) {
  const updates = { name: values.name.trim(), lastName: values.lastName.trim(), updatedAt: serverTimestamp() }
  if (values.photoProfile) updates.photoProfile = values.photoProfile
  return updateDoc(doc(db, 'users', uid), updates)
}

export async function compressProfilePhoto(file) {
  const accepted = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  if (!accepted.includes(file.type)) throw new Error('Usa una imagen JPG, PNG, WEBP o AVIF.')
  if (file.size >= 20 * 1024 * 1024) throw new Error('La foto original debe pesar menos de 20 MB para comprimirla.')
  return (await compressImage(file, MAX_PROFILE_DATA_URL_CHARS)).url
}
