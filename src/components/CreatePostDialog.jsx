import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { createMediaPost } from '../services/postService'
import { DEFAULT_AVATAR } from '../services/authService'
import { MAX_IMAGE_BYTES, MAX_REEL_BYTES, MAX_REEL_SECONDS, readVideoDuration, uploadMediaFiles, validateMediaSelection } from '../services/mediaService'

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif'
const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime'

export default function CreatePostDialog({ onClose }) {
  const { user, profile } = useAuth()
  const [type, setType] = useState('post')
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const uploadRef = useRef(null)
  const previewUrls = useRef([])
  useEffect(() => () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  function replaceFiles(nextFiles) {
    const nextUrls = nextFiles.map((file) => file.preview).filter(Boolean)
    previewUrls.current.filter((url) => !nextUrls.includes(url)).forEach((url) => URL.revokeObjectURL(url))
    previewUrls.current = nextUrls
    setFiles(nextFiles)
  }

  function chooseType(nextType) { if (busy) return; setType(nextType); replaceFiles([]); setError('') }
  async function selectFiles(event) {
    const selected = [...event.target.files]
    event.target.value = ''
    const issue = validateMediaSelection(type, selected)
    if (issue) { replaceFiles([]); setError(issue); return }
    setError('')
    if (type === 'reel') {
      try {
        const duration = await readVideoDuration(selected[0])
        if (duration > MAX_REEL_SECONDS) { replaceFiles([]); setError('El reel no puede durar más de 3 minutos.'); return }
        Object.assign(selected[0], { duration })
      } catch (cause) { setError(cause.message); return }
    }
    replaceFiles(selected.map((file) => Object.assign(file, { preview: URL.createObjectURL(file) })))
  }
  function removeFile(index) { replaceFiles(files.filter((_, currentIndex) => currentIndex !== index)) }

  async function submit(event) {
    event.preventDefault(); setError('')
    if (type === 'reel' && !files.length) { setError('Selecciona un video para el reel.'); return }
    if (type === 'post' && !files.length && !text.trim()) { setError('Escribe algo o adjunta una imagen.'); return }
    if (type === 'reel' && files[0]?.size > MAX_REEL_BYTES) { setError('El video no puede superar 15 MB.'); return }
    setBusy(true)
    try {
      let media = []
      if (files.length) {
        uploadRef.current = uploadMediaFiles(files, user.uid, setProgress)
        media = await uploadRef.current.promise
      }
      await createMediaPost({ text, type, media })
      onClose()
    } catch (cause) { setError(cause.code === 'permission-denied' ? 'Firebase rechazó la publicación. Revisa las reglas.' : cause.message || 'No se pudo publicar.') }
    finally { uploadRef.current = null; setBusy(false) }
  }

  return <div className="overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}><section className="create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-title"><div className="comments-header"><div><span className="eyebrow">COMPARTE CON LA COMUNIDAD</span><h2 id="create-title">{type === 'post' ? 'Una idea para el muro' : 'Un momento en movimiento'}</h2></div><button className="icon-button" onClick={onClose} disabled={busy} aria-label="Cerrar">×</button></div>
    <div className="creation-tabs"><button className={type === 'post' ? 'selected' : ''} onClick={() => chooseType('post')}>▤ Post</button><button className={type === 'reel' ? 'selected' : ''} onClick={() => chooseType('reel')}>▷ Reel</button></div>
    <div className="create-author"><img src={profile?.photoProfile || DEFAULT_AVATAR} alt=""/><span><b>@{profile?.username}</b><small>Publicación pública</small></span></div>
    <form onSubmit={submit}><textarea value={text} onChange={(event) => setText(event.target.value)} maxLength="2000" placeholder={type === 'post' ? '¿Qué está pasando en el campus?' : 'Escribe una descripción para tu reel…'} aria-label="Texto de la publicación"/>
      <label className="media-picker">{type === 'post' ? '▧ Añadir imágenes' : '▷ Seleccionar video'}<input type="file" accept={type === 'post' ? IMAGE_ACCEPT : VIDEO_ACCEPT} multiple={type === 'post'} onChange={selectFiles} disabled={busy}/></label>
      <small className="media-help">{type === 'reel' ? 'MP4, WEBM o MOV · Máximo 15 MB y 3 minutos' : `Hasta 10 imágenes · Máximo ${MAX_IMAGE_BYTES / 1024 / 1024} MB por imagen`}</small>
      {!!files.length && <div className="media-previews">{files.map((file, index) => <div className="media-preview" key={`${file.name}-${index}`}>{type === 'reel' ? <video src={file.preview} muted/> : <img src={file.preview} alt={`Vista previa ${index + 1}`}/>}<button type="button" onClick={() => removeFile(index)} disabled={busy} aria-label="Retirar archivo">×</button><small>{file.name}{file.duration ? ` · ${Math.round(file.duration)} s` : ''}</small></div>)}</div>}
      {busy && <div className="upload-progress"><span style={{ width: `${progress}%` }}/><small>{progress < 100 ? `Subiendo ${progress}%` : 'Guardando publicación…'} <button type="button" onClick={() => uploadRef.current?.cancel()}>Cancelar subida</button></small></div>}
      <div className="create-footer">{error ? <span className="form-error">{error}</span> : <span className="character-count">{text.length} / 2,000</span>}<button className="primary-button" disabled={busy}>{busy ? 'Publicando…' : 'Publicar ↗'}</button></div>
    </form></section></div>
}
