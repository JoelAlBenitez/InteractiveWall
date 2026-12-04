import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { createHash, randomUUID } from 'node:crypto'
import { defineString } from 'firebase-functions/params'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore'

initializeApp()
const db = getFirestore()
const firebaseWebApiKey = defineString('FIREBASE_WEB_API_KEY')
const genericResetResponse = { message: 'Si la cuenta existe, recibirás un correo con instrucciones para recuperar el acceso.' }
const validUsername = /^[a-z0-9._]{3,24}$/
const IDLE_WINDOW_MS = 60 * 60 * 1000
const SESSION_WINDOW_MS = 24 * 60 * 60 * 1000

async function issueSession(uid) {
  const sid = randomUUID()
  const now = Date.now()
  await db.doc(`sessions/${sid}`).set({
    uid, lastActiveAt: Timestamp.fromMillis(now), expiresAt: Timestamp.fromMillis(now + SESSION_WINDOW_MS),
  })
  return getAuth().createCustomToken(uid, { sid })
}

async function recordFailedLogin(username, ip, uid = null) {
  const key = createHash('sha256').update(`${ip || 'unknown'}:${username}`).digest('hex')
  const ref = db.doc(`loginRateLimits/${key}`)
  const now = Date.now()
  const snapshot = await ref.get()
  const old = snapshot.exists ? snapshot.data() : {}
  if (old.lockedUntil?.toMillis?.() > now) return true
  const attempts = old.windowStartedAt?.toMillis?.() > now - 15 * 60 * 1000 ? (old.attempts || 0) + 1 : 1
  const locked = attempts >= 3
  await ref.set({ attempts, windowStartedAt: attempts === 1 ? Timestamp.fromMillis(now) : old.windowStartedAt, lockedUntil: locked ? Timestamp.fromMillis(now + 15 * 60 * 1000) : null, updatedAt: FieldValue.serverTimestamp() })
  if (locked) {
    await db.collection('securityEvents').add({ uid, username, event: 'repeated_failed_login', occurredAt: FieldValue.serverTimestamp() })
  }
  return locked
}

async function clearFailedLogins(username, ip) {
  const key = createHash('sha256').update(`${ip || 'unknown'}:${username}`).digest('hex')
  await db.doc(`loginRateLimits/${key}`).delete()
}

async function lookupUser(username) {
  const normalized = String(username || '').trim().toLowerCase().replace(/^@/, '')
  if (!validUsername.test(normalized)) return null
  const mapping = await db.doc(`usernames/${normalized}`).get()
  if (!mapping.exists) return null
  try { return await getAuth().getUser(mapping.get('uid')) }
  catch { return null }
}

export const signInWithUsername = onCall({ enforceAppCheck: true, maxInstances: 20 }, async (request) => {
  const username = String(request.data?.username || '').trim().toLowerCase().replace(/^@/, '')
  const password = String(request.data?.password || '')
  if (!validUsername.test(username) || !password || password.length > 4096) {
    throw new HttpsError('unauthenticated', 'Username o contraseña incorrectos.')
  }
  const ip = request.rawRequest.ip
  const rateKey = createHash('sha256').update(`${ip || 'unknown'}:${username}`).digest('hex')
  const limitSnapshot = await db.doc(`loginRateLimits/${rateKey}`).get()
  if (limitSnapshot.get('lockedUntil')?.toMillis?.() > Date.now()) throw new HttpsError('resource-exhausted', 'No se pudo iniciar sesión. Espera 15 minutos e inténtalo de nuevo.')
  const account = await lookupUser(username)
  if (!account?.email) {
    const locked = await recordFailedLogin(username, ip)
    throw new HttpsError(locked ? 'resource-exhausted' : 'unauthenticated', locked ? 'No se pudo iniciar sesión. Espera 15 minutos e inténtalo de nuevo.' : 'Username o contraseña incorrectos.')
  }

  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${firebaseWebApiKey.value()}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: account.email, password, returnSecureToken: true }),
  })
  if (!response.ok) {
    const locked = await recordFailedLogin(username, ip, account.uid)
    throw new HttpsError(locked ? 'resource-exhausted' : 'unauthenticated', locked ? 'No se pudo iniciar sesión. Espera 15 minutos e inténtalo de nuevo.' : 'Username o contraseña incorrectos.')
  }
  await clearFailedLogins(username, ip)
  return { customToken: await issueSession(account.uid) }
})

export const completeRegistration = onCall({ enforceAppCheck: true, maxInstances: 20 }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Inicia sesión para completar el registro.')
  const username = String(request.data?.username || '').trim().toLowerCase().replace(/^@/, '')
  const name = String(request.data?.name || '').trim()
  const lastName = String(request.data?.lastName || '').trim()
  if (!validUsername.test(username) || !name || !lastName || name.length > 80 || lastName.length > 80) {
    throw new HttpsError('invalid-argument', 'Revisa los datos del registro.')
  }
  const profileRef = db.doc(`users/${request.auth.uid}`)
  const usernameRef = db.doc(`usernames/${username}`)
  await db.runTransaction(async (transaction) => {
    if ((await transaction.get(usernameRef)).exists) throw new HttpsError('already-exists', 'Ese username ya está en uso.')
    transaction.create(usernameRef, { uid: request.auth.uid, createdAt: FieldValue.serverTimestamp() })
    transaction.create(profileRef, {
      uid: request.auth.uid, username, name, lastName,
      photoProfile: 'https://ui-avatars.com/api/?name=IW&background=e8eaff&color=5255a5',
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    })
  })
  return { customToken: await issueSession(request.auth.uid) }
})

export const touchSession = onCall({ enforceAppCheck: true, maxInstances: 20 }, async (request) => {
  const uid = request.auth?.uid
  const sid = request.auth?.token?.sid
  if (!uid || typeof sid !== 'string') throw new HttpsError('unauthenticated', 'La sesión no es válida.')
  const sessionRef = db.doc(`sessions/${sid}`)
  const snapshot = await sessionRef.get()
  const now = Date.now()
  if (!snapshot.exists || snapshot.get('uid') !== uid || snapshot.get('expiresAt').toMillis() <= now || snapshot.get('lastActiveAt').toMillis() + IDLE_WINDOW_MS <= now) {
    throw new HttpsError('unauthenticated', 'La sesión expiró. Inicia sesión nuevamente.')
  }
  await sessionRef.update({ lastActiveAt: Timestamp.fromMillis(now), expiresAt: Timestamp.fromMillis(now + SESSION_WINDOW_MS) })
  return { ok: true }
})

export const sendPasswordResetByUsername = onCall({ enforceAppCheck: true, maxInstances: 20 }, async (request) => {
  const account = await lookupUser(request.data?.username)
  if (account?.email) {
    try {
      await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${firebaseWebApiKey.value()}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: account.email }),
      })
    } catch (error) { console.error('Could not request password reset email', error) }
  }
  return genericResetResponse
})

async function publicUser(uid) {
  const snapshot = await db.doc(`users/${uid}`).get()
  return snapshot.exists ? snapshot.data() : { username: 'usuario', photoProfile: '' }
}

async function notify(recipientId, actorId, type, postId, commentId = null) {
  if (!recipientId || recipientId === actorId) return
  const actor = await publicUser(actorId)
  await db.collection('notifications').add({
    recipientId, actorId,
    actor: { username: actor.username, photoProfile: actor.photoProfile || '' },
    type, postId, ...(commentId ? { commentId } : {}),
    read: false, createdAt: FieldValue.serverTimestamp(),
  })
}

export const notifyPostReaction = onDocumentWritten('posts/{postId}/reactions/{uid}', async (event) => {
  const reaction = event.data?.after.data()
  const previous = event.data?.before.data()
  if (!reaction || (previous && previous.type === reaction.type)) return
  const post = await db.doc(`posts/${event.params.postId}`).get()
  if (!post.exists) return
  await notify(post.get('authorId'), event.params.uid, reaction.type, event.params.postId)
})

export const notifyComment = onDocumentCreated('posts/{postId}/comments/{commentId}', async (event) => {
  const comment = event.data?.data()
  if (!comment) return
  const post = await db.doc(`posts/${event.params.postId}`).get()
  if (!post.exists) return
  const recipients = new Set([post.get('authorId')])
  if (comment.parentCommentId) {
    const parent = await db.doc(`posts/${event.params.postId}/comments/${comment.parentCommentId}`).get()
    if (parent.exists) recipients.add(parent.get('authorId'))
  }
  await Promise.all([...recipients].map((recipientId) => notify(recipientId, comment.authorId, comment.parentCommentId ? 'reply' : 'comment', event.params.postId, event.params.commentId)))
})

export const notifyCommentReaction = onDocumentWritten('posts/{postId}/comments/{commentId}/reactions/{uid}', async (event) => {
  const reaction = event.data?.after.data()
  const previous = event.data?.before.data()
  if (!reaction || (previous && previous.type === reaction.type)) return
  const comment = await db.doc(`posts/${event.params.postId}/comments/${event.params.commentId}`).get()
  if (!comment.exists) return
  await notify(comment.get('authorId'), event.params.uid, `comment_${reaction.type}`, event.params.postId, event.params.commentId)
})
