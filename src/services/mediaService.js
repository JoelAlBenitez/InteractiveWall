const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'])
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])
export const MAX_IMAGE_COUNT = 10
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function validateMediaSelection(type, files) {
  if (type === 'reel') {
    if (files.length > 1) return 'Cada reel debe contener un solo video.'
    if (files.some((file) => !VIDEO_TYPES.has(file.type))) return 'Usa un video MP4, WEBM o MOV.'
    return ''
  }
  if (!files.length) return ''
  if (files.length > MAX_IMAGE_COUNT) return `Puedes adjuntar hasta ${MAX_IMAGE_COUNT} imágenes.`
  if (files.some((file) => !IMAGE_TYPES.has(file.type))) return 'Usa imágenes JPG, JPEG, PNG, WEBP, AVIF o GIF.'
  if (files.some((file) => file.size > MAX_IMAGE_BYTES)) return 'Cada imagen debe pesar como máximo 5 MB.'
  return ''
}

async function uploadFile(file, type) {
  const issue = validateMediaSelection(type, [file])
  if (issue) throw new Error(issue)
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = type === 'reel' ? import.meta.env.VITE_CLOUDINARY_VIDEO_PRESET : import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
  if (!cloudName || !uploadPreset) throw new Error(type === 'reel'
    ? 'Configura VITE_CLOUDINARY_CLOUD_NAME y VITE_CLOUDINARY_VIDEO_PRESET para subir reels.'
    : 'Configura VITE_CLOUDINARY_CLOUD_NAME y VITE_CLOUDINARY_UPLOAD_PRESET para subir imágenes.')

  const form = new FormData()
  form.append('file', file)
  form.append('upload_preset', uploadPreset)
  const resourceType = type === 'reel' ? 'video' : 'image'
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`, { method: 'POST', body: form })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error?.message || 'Cloudinary no pudo subir el archivo.')
  if (typeof result.secure_url !== 'string' || !result.secure_url.startsWith(`https://res.cloudinary.com/${cloudName}/${resourceType}/upload/`)) throw new Error('Cloudinary devolvió una URL de archivo no válida.')
  return { url: result.secure_url, type: file.type, name: file.name, size: file.size }
}

export const uploadImage = (file) => uploadFile(file, 'post')
export const uploadVideo = (file) => uploadFile(file, 'reel')
