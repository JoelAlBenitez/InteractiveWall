import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { fileTypeFromBuffer } from 'file-type'
import { createHash, randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ffmpegPath from 'ffmpeg-static'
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
  const locked = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref)
    const old = snapshot.exists ? snapshot.data() : {}
    if (old.lockedUntil?.toMillis?.() > now) return true
    const attempts = old.windowStartedAt?.toMillis?.() > now - 15 * 60 * 1000 ? (old.attempts || 0) + 1 : 1
    const blocked = attempts >= 3
    transaction.set(ref, { attempts, windowStartedAt: attempts === 1 ? Timestamp.fromMillis(now) : old.windowStartedAt, lockedUntil: blocked ? Timestamp.fromMillis(now + 15 * 60 * 1000) : null, expireAt: Timestamp.fromMillis(now + 2 * 24 * 60 * 60 * 1000), updatedAt: FieldValue.serverTimestamp() })
    return blocked
  })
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
      photoProfile: '/avatar-default.svg',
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
  if (snapshot.get('lastActiveAt').toMillis() > now - 60 * 1000) return { ok: true }
  await sessionRef.update({ lastActiveAt: Timestamp.fromMillis(now), expiresAt: Timestamp.fromMillis(now + SESSION_WINDOW_MS) })
  return { ok: true }
})

export const revokeSession = onCall({ enforceAppCheck: true, maxInstances: 20 }, async (request) => {
  const uid = request.auth?.uid
  const sid = request.auth?.token?.sid
  if (!uid || typeof sid !== 'string') return { ok: true }
  const ref = db.doc(`sessions/${sid}`)
  const snapshot = await ref.get()
  if (snapshot.exists && snapshot.get('uid') === uid) await ref.delete()
  return { ok: true }
})

async function validateSession(uid, sid) {
  if (typeof sid !== 'string') return false
  const session = await db.doc(`sessions/${sid}`).get()
  const now = Date.now()
  return session.exists && session.get('uid') === uid && session.get('expiresAt').toMillis() > now && session.get('lastActiveAt').toMillis() + IDLE_WINDOW_MS > now
}

async function verifyStorageObject(uid, item) {
  if (typeof item.path !== 'string' || !item.path.startsWith(`posts/${uid}/`)) throw new HttpsError('permission-denied', 'Archivo no autorizado.')
  const bucket = getStorage().bucket()
  const object = bucket.file(item.path)
  const [metadata] = await object.getMetadata()
  const size = Number(metadata.size)
    const [header] = await object.download({ start: 0, end: 4100 })
  const detected = await fileTypeFromBuffer(header)
  const mime = detected?.mime
  const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(mime)
  const isVideo = ['video/mp4', 'video/webm', 'video/quicktime'].includes(mime)
  const valid = (isImage && size < 25 * 1024 * 1024) || (isVideo && size <= 15 * 1024 * 1024)
  if (!valid) {
    await object.delete().catch(() => {})
    throw new HttpsError('invalid-argument', 'Uno de los archivos no cumple los formatos o límites permitidos.')
  }
  const tokens = metadata.metadata?.firebaseStorageDownloadTokens?.split(',') || []
  let token = tokens[0]
  if (!token) {
    token = randomUUID()
    await object.setMetadata({ metadata: { ...metadata.metadata, firebaseStorageDownloadTokens: token } })
  }
  return { url: `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(item.path)}?alt=media&token=${token}`, path: item.path, type: mime, size, name: metadata.name.split('/').at(-1) }
}

async function readTrustedVideoDuration(object) {
  const tempPath = join(tmpdir(), `${randomUUID()}.video`)
  try {
    await object.download({ destination: tempPath })
    return await new Promise((resolve, reject) => {
      const process = spawn(ffmpegPath, ['-hide_banner', '-i', tempPath, '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] })
      let stderr = ''
      let settled = false
      const timer = setTimeout(() => { process.kill('SIGKILL'); reject(new Error('Video metadata check timed out.')) }, 12000)
      process.stderr.on('data', (chunk) => {
        stderr += chunk.toString()
        const match = stderr.match(/Duration: (\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/)
        if (!match || settled) return
        settled = true
        clearTimeout(timer)
        process.kill('SIGKILL')
        resolve(Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]))
      })
      process.once('error', (error) => { clearTimeout(timer); if (!settled) reject(error) })
      process.once('close', (code) => {
        clearTimeout(timer)
        if (settled) return
        const match = stderr.match(/Duration: (\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/)
        if (match) resolve(Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]))
        else reject(new Error(`Could not inspect video metadata (${code}).`))
      })
    })
  } finally { await unlink(tempPath).catch(() => {}) }
}

export const createPost = onCall({ enforceAppCheck: true, maxInstances: 20, timeoutSeconds: 60, memory: '1GiB' }, async (request) => {
  const uid = request.auth?.uid
  if (!uid || !await validateSession(uid, request.auth.token.sid)) throw new HttpsError('unauthenticated', 'La sesión expiró. Inicia sesión nuevamente.')
  const type = request.data?.type
  const text = String(request.data?.text || '').trim()
  const uploads = request.data?.uploads || []
  if (!['post', 'reel'].includes(type) || text.length > 2000 || !Array.isArray(uploads) || uploads.length > 10) throw new HttpsError('invalid-argument', 'La publicación no es válida.')
  if (type === 'post' && !text && !uploads.length) throw new HttpsError('invalid-argument', 'Escribe algo o adjunta una imagen.')
  if (type === 'reel' && uploads.length !== 1) throw new HttpsError('invalid-argument', 'Selecciona un video para el reel.')
  const media = await Promise.all(uploads.map((item) => verifyStorageObject(uid, item)))
  if (type === 'post' && media.some((item) => !item.type.startsWith('image/'))) throw new HttpsError('invalid-argument', 'Los posts solo admiten imágenes.')
  if (type === 'reel' && !media[0]?.type.startsWith('video/')) throw new HttpsError('invalid-argument', 'El reel debe ser un video.')
  if (type === 'reel') {
    const duration = await readTrustedVideoDuration(getStorage().bucket().file(media[0].path))
    if (!Number.isFinite(duration) || duration <= 0 || duration > 180) throw new HttpsError('invalid-argument', 'El reel no puede durar más de 3 minutos.')
    media[0].duration = duration
  }
  const profileSnapshot = await db.doc(`users/${uid}`).get()
  if (!profileSnapshot.exists) throw new HttpsError('failed-precondition', 'No encontramos el perfil de esta cuenta.')
  const profile = profileSnapshot.data()
  const postRef = db.collection('posts').doc()
  await postRef.set({
    authorId: uid,
    author: { username: profile.username, name: `${profile.name} ${profile.lastName}`.trim(), photoProfile: profile.photoProfile || '' },
    type, text, media, likeCount: 0, dislikeCount: 0, commentCount: 0,
    createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
  })
  return { id: postRef.id }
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

async function updateReactionCounts(parentRef, reactionsRef) {
  const [likes, dislikes] = await Promise.all([
    reactionsRef.where('type', '==', 'like').count().get(),
    reactionsRef.where('type', '==', 'dislike').count().get(),
  ])
  await parentRef.update({ likeCount: likes.data().count, dislikeCount: dislikes.data().count })
}

export const notifyPostReaction = onDocumentWritten('posts/{postId}/reactions/{uid}', async (event) => {
  const reaction = event.data?.after.data()
  const previous = event.data?.before.data()
  const postRef = db.doc(`posts/${event.params.postId}`)
  const post = await postRef.get()
  if (!post.exists) return
  await updateReactionCounts(postRef, postRef.collection('reactions'))
  if (!reaction || (previous && previous.type === reaction.type)) return
  await notify(post.get('authorId'), event.params.uid, reaction.type, event.params.postId)
})

export const notifyComment = onDocumentCreated('posts/{postId}/comments/{commentId}', async (event) => {
  const comment = event.data?.data()
  if (!comment) return
  const post = await db.doc(`posts/${event.params.postId}`).get()
  if (!post.exists) return
  const commentCount = await post.ref.collection('comments').count().get()
  await post.ref.update({ commentCount: commentCount.data().count })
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
  const commentRef = db.doc(`posts/${event.params.postId}/comments/${event.params.commentId}`)
  const comment = await commentRef.get()
  if (!comment.exists) return
  await updateReactionCounts(commentRef, commentRef.collection('reactions'))
  if (!reaction || (previous && previous.type === reaction.type)) return
  await notify(comment.get('authorId'), event.params.uid, `comment_${reaction.type}`, event.params.postId, event.params.commentId)
})
