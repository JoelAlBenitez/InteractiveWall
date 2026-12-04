import { createUserWithEmailAndPassword, deleteUser, signInWithCustomToken } from 'firebase/auth'
import { httpsCallable } from 'firebase/functions'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, functions } from '../config/firebase'

export const DEFAULT_AVATAR = 'https://ui-avatars.com/api/?name=IW&background=e8eaff&color=5255a5'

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
  let registrationComplete = false
  try {
    const complete = httpsCallable(functions, 'completeRegistration')
    const result = await complete({ username, name: name.trim(), lastName: lastName.trim() })
    registrationComplete = true
    return (await signInWithCustomToken(auth, result.data.customToken)).user
  } catch (error) {
    if (!registrationComplete) { try { await deleteUser(credential.user) } catch { /* Auth may require reauthentication before cleanup. */ } }
    throw error
  }
}

export async function loginWithUsername(username, password) {
  const resolveLogin = httpsCallable(functions, 'signInWithUsername')
  const result = await resolveLogin({ username: normalizeUsername(username), password })
  return signInWithCustomToken(auth, result.data.customToken)
}

export async function requestPasswordReset(username) {
  const requestReset = httpsCallable(functions, 'sendPasswordResetByUsername')
  return requestReset({ username: normalizeUsername(username) })
}
