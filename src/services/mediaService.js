const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
export const MAX_IMAGE_COUNT = 10
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024
export const MAX_IMAGE_DATA_URL_CHARS = 82_000
export const MAX_PROFILE_DATA_URL_CHARS = 145_000

export function validateMediaSelection(type, files) {
  if (type === 'reel') return files.length ? 'Los reels requieren almacenamiento de archivos, que no está disponible en Spark. Puedes publicar el video como enlace externo en el texto.' : ''
  if (!files.length) return ''
  if (files.length > MAX_IMAGE_COUNT) return `Puedes adjuntar hasta ${MAX_IMAGE_COUNT} imágenes.`
  if (files.some((file) => !IMAGE_TYPES.has(file.type))) return 'Usa imágenes JPG, PNG, WEBP o AVIF.'
  if (files.some((file) => file.size > MAX_IMAGE_BYTES)) return 'Cada imagen original debe pesar menos de 20 MB para poder comprimirla.'
  return ''
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('No se pudo procesar la imagen.'))
    reader.readAsDataURL(blob)
  })
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => { URL.revokeObjectURL(url); resolve(image) }
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo abrir la imagen.')) }
    image.src = url
  })
}

export async function compressImage(file, maxDataUrlChars = MAX_IMAGE_DATA_URL_CHARS) {
  const image = await loadImage(file)
  const canvas = document.createElement('canvas')
  let scale = Math.min(1, 1000 / Math.max(image.width, image.height))
  for (let dimensionsTry = 0; dimensionsTry < 4; dimensionsTry += 1) {
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.78, 0.68, 0.58, 0.48, 0.38]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
      if (!blob) throw new Error('Este navegador no pudo comprimir la imagen.')
      const dataUrl = await blobToDataUrl(blob)
      if (dataUrl.length <= maxDataUrlChars && blob.size <= 60_000) return { url: dataUrl, type: 'image/webp', name: file.name, size: blob.size }
    }
    scale *= 0.72
  }
  throw new Error('La imagen no se pudo reducir al límite gratuito de Firestore; prueba con otra imagen.')
}
