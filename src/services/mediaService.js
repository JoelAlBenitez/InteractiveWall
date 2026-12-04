import { ref, uploadBytesResumable } from 'firebase/storage'
import { storage } from '../config/firebase'

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])
export const MAX_REEL_BYTES = 15 * 1024 * 1024
export const MAX_REEL_SECONDS = 180
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024

export function validateMediaSelection(type, files) {
  if (type === 'post') {
    if (!files.length) return 'Selecciona al menos una imagen o escribe texto.'
    if (files.length > 10) return 'Puedes adjuntar hasta 10 imágenes en un post.'
    if (files.some((file) => !IMAGE_TYPES.has(file.type))) return 'Usa imágenes JPG, PNG, WEBP o AVIF.'
    if (files.some((file) => file.size >= MAX_IMAGE_BYTES)) return 'Cada imagen debe pesar menos de 25 MB.'
    return ''
  }
  if (files.length !== 1) return 'Selecciona un solo video para el reel.'
  if (!VIDEO_TYPES.has(files[0].type)) return 'Usa un video MP4, WEBM o QuickTime.'
  if (files[0].size > MAX_REEL_BYTES) return 'El video no puede superar 15 MB.'
  return ''
}

export function readVideoDuration(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    video.preload = 'metadata'
    video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(video.duration) }
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la duración del video.')) }
    video.src = url
  })
}

export function uploadMediaFiles(files, uid, onProgress) {
  const tasks = files.map((file) => {
    const path = `posts/${uid}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    return { file, path, task: uploadBytesResumable(ref(storage, path), file, { contentType: file.type }) }
  })
  const promise = Promise.all(tasks.map(({ file, path, task }) => new Promise((resolve, reject) => {
    task.on('state_changed', (snapshot) => {
      const total = tasks.reduce((sum, item) => sum + item.file.size, 0)
      const completed = tasks.reduce((sum, item) => sum + (item.task === task ? snapshot.bytesTransferred : item.task.snapshot.bytesTransferred), 0)
      onProgress(Math.round(completed / total * 100))
    }, reject, async () => {
      try { resolve({ path, type: file.type, size: file.size, name: file.name, ...(file.duration ? { duration: file.duration } : {}) }) }
      catch (error) { reject(error) }
    })
  })))
  return { promise, cancel: () => tasks.forEach(({ task }) => task.cancel()) }
}
