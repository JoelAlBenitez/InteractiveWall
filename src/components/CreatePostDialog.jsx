import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { createMediaPost } from '../services/postService'
import { DEFAULT_AVATAR } from '../services/authService'
import { MAX_IMAGE_COUNT, MAX_IMAGE_DATA_URL_CHARS, compressImage, validateMediaSelection } from '../services/mediaService'

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif'

export default function CreatePostDialog({ onClose }) {
  const { user, profile } = useAuth()
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const previewUrls = useRef([])
  useEffect(() => () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  function replaceFiles(nextFiles) {
    const nextUrls = nextFiles.map((file) => file.preview).filter(Boolean)
    previewUrls.current.filter((url) => !nextUrls.includes(url)).forEach((url) => URL.revokeObjectURL(url))
    previewUrls.current = nextUrls
    setFiles(nextFiles)
  }

  function selectFiles(event) {
    const selected = [...event.target.files]
    event.target.value = ''
    const issue = validateMediaSelection('post', selected)
    if (issue) { replaceFiles([]); setError(issue); return }
    setError('')
    replaceFiles(selected.map((file) => Object.assign(file, { preview: URL.createObjectURL(file) })))
  }

  function removeFile(index) { replaceFiles(files.filter((_, currentIndex) => currentIndex !== index)) }

  async function submit(event) {
    event.preventDefault(); setError('')
    if (!files.length && !text.trim()) { setError('Escribe algo o adjunta una imagen.'); return }
    setBusy(true)
    try {
      const media = await Promise.all(files.map((file) => compressImage(file, MAX_IMAGE_DATA_URL_CHARS)))
      await createMediaPost({ text, type: 'post', media, user, profile })
      onClose()
    } catch (cause) {
      console.error('Error al crear publicación:', cause)
      setError(cause.code ? 'No se pudo publicar en este momento. Inténtalo de nuevo más tarde.' : cause.message || 'No se pudo publicar.')
    }
    finally { setBusy(false) }
  }

  return <div className="overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-title"><div className="comments-header"><div><span className="eyebrow">COMPARTE CON LA COMUNIDAD</span><h2 id="create-title">Una idea para el muro</h2></div><button className="icon-button" onClick={onClose} disabled={busy} aria-label="Cerrar">×</button></div>
    <div className="creation-tabs"><button className="selected" type="button">▤ Post</button><button type="button" disabled title="Los reels requieren almacenamiento externo o Cloud Storage">▷ Reel · pendiente</button></div>
    <div className="create-author"><img src={profile?.photoProfile || DEFAULT_AVATAR} alt=""/><span><b>@{profile?.username}</b><small>Publicación pública</small></span></div>
    <form onSubmit={submit}><textarea value={text} onChange={(event) => setText(event.target.value)} maxLength="2000" placeholder="¿Qué está pasando en el campus?" aria-label="Texto de la publicación"/>
      <label className="media-picker">▧ Añadir imágenes<input type="file" accept={IMAGE_ACCEPT} multiple onChange={selectFiles} disabled={busy}/></label>
      <small className="media-help">Hasta {MAX_IMAGE_COUNT} imágenes, comprimidas a un máximo de {Math.round(MAX_IMAGE_DATA_URL_CHARS / 1000)} KB cada una para guardarlas en Firestore.</small>
      {!!files.length && <div className="media-previews">{files.map((file, index) => <div className="media-preview" key={`${file.name}-${index}`}><img src={file.preview} alt={`Vista previa ${index + 1}`}/><button type="button" onClick={() => removeFile(index)} disabled={busy} aria-label="Retirar archivo">×</button><small>{file.name}</small></div>)}</div>}
      <div className="create-footer">{error ? <span className="form-error">{error}</span> : <span className="character-count">{text.length} / 2,000</span>}<button className="primary-button" disabled={busy}>{busy ? 'Comprimiendo y guardando…' : 'Publicar ↗'}</button></div>
    </form></section></div>
}
