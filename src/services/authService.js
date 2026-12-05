import { createUserWithEmailAndPassword, deleteUser, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../config/firebase'

export const DEFAULT_AVATAR = '/avatar-default.svg'

export function normalizeUsername(value) {
  return value.trim().toLowerCase().replace(/^@/, '')
}

export async function isUsernameAvailable(value) {
  const username = normalizeUsername(value)
  if (!/^[a-z0-9._]{3,24}$/.test(username)) return false
  const result = await getDoc(doc(db, 'usernames', username))
  return !result.exists()
}

export async function registerWithEmail({ email, password, username: inputUsername, name, lastName }) {
  const username = normalizeUsername(inputUsername)
  if (!/^[a-z0-9._]{3,24}$/.test(username)) throw new Error('El username debe tener entre 3 y 24 caracteres: letras, números, puntos o guiones bajos.')
  if (!name.trim() || !lastName.trim()) throw new Error('Completa tu nombre y apellido.')

  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password)
  try {
    await runTransaction(db, async (transaction) => {
      const usernameRef = doc(db, 'usernames', username)
      const existing = await transaction.get(usernameRef)
      if (existing.exists()) throw new Error('Ese username ya está en uso.')
      transaction.set(doc(db, 'users', credential.user.uid), {
        uid: credential.user.uid,
        username,
        name: name.trim(),
        lastName: lastName.trim(),
        photoProfile: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      transaction.set(usernameRef, { uid: credential.user.uid })
    })
    return credential.user
  } catch (error) {
    try { await deleteUser(credential.user) } catch { /* Keep the original registration error. */ }
    throw error
  }
}

export function loginWithEmail(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password)
}

export function requestPasswordReset(email) {
  return sendPasswordResetEmail(auth, email.trim())
}
