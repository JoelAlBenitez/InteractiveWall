import { useState } from 'react'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import TopBar from '../components/TopBar'
import CreatePostDialog from '../components/CreatePostDialog'
import { EmptyFeed, FeedFootnote, FeedHeading, FeedPreviews } from '../components/FeedColumn'
import { useAuth } from '../contexts/useAuth'
import { useProfilePosts } from '../hooks/useProfilePosts'
import { auth } from '../config/firebase'
import { DEFAULT_AVATAR } from '../services/authService'
import { uploadProfilePhoto, saveProfile } from '../services/profileService'
import { navigate } from '../app/navigation'

export default function SettingsPage() {
  const { user, profile } = useAuth()
  const [type, setType] = useState('post')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState(null)
  const name = draft?.name ?? profile?.name ?? ''
  const lastName = draft?.lastName ?? profile?.lastName ?? ''
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [photo, setPhoto] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const feed = useProfilePosts(user.uid, type)

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      if (newPassword) {
        if (!currentPassword) throw new Error('Escribe tu contraseña actual para cambiarla.')
        const credential = EmailAuthProvider.credential(user.email, currentPassword)
        await reauthenticateWithCredential(auth.currentUser, credential)
        await updatePassword(auth.currentUser, newPassword)
      }
      const photoProfile = photo ? (await uploadProfilePhoto(photo)).url : undefined
      await saveProfile(user.uid, { name, lastName, photoProfile })
      setPhoto(null); setCurrentPassword(''); setNewPassword(''); setMessage('Tus cambios se guardaron.')
    } catch (cause) {
      console.error('Error al guardar los cambios del perfil:', cause)
      if (cause.code === 'auth/invalid-credential') setError('La contraseña actual no es correcta.')
      else if (cause.code === 'auth/requires-recent-login') setError('Vuelve a iniciar sesión antes de cambiar la contraseña.')
      else if (cause.code) setError('No se pudieron guardar tus cambios. Inténtalo de nuevo más tarde.')
      else setError(cause.message || 'No se pudieron guardar tus cambios.')
    }
    finally { setBusy(false) }
  }

  return <div className="app-shell"><TopBar search={search} onSearch={setSearch} onLogin={() => {}} onCreate={() => setCreateOpen(true)} onSettings={() => {}}/>
    <main className="settings-page"><button className="back-link" onClick={() => navigate('/')}>← Volver al muro</button><div className="settings-title"><span className="eyebrow">TU ESPACIO</span><h1>Configuración</h1><p>Cuida los detalles de tu perfil en la comunidad.</p></div>
      <form className="settings-card" onSubmit={submit}><div className="settings-avatar"><img src={profile?.photoProfile || DEFAULT_AVATAR} alt="Foto de perfil"/><label>Cambiar foto<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" onChange={(event) => setPhoto(event.target.files?.[0] || null)}/></label>{photo && <small>Seleccionada: {photo.name}</small>}<small>JPG, JPEG, PNG, WEBP, AVIF o GIF · Máx. 5 MB</small></div>
        <div className="settings-fields"><label>Username<input value={`@${profile?.username || ''}`} disabled/></label><div className="field-row"><label>Nombre<input value={name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} required maxLength="80"/></label><label>Apellido<input value={lastName} onChange={(event) => setDraft((current) => ({ ...current, lastName: event.target.value }))} required maxLength="80"/></label></div><div className="password-section"><span className="eyebrow">CAMBIAR CONTRASEÑA</span><div className="field-row"><label>Contraseña actual<input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password"/></label><label>Nueva contraseña<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength="6" autoComplete="new-password"/></label></div></div>
          {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="success-message" role="status">{message}</p>}<button className="primary-button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button></div>
      </form>
      <section className="profile-content"><FeedHeading type={type} count={feed.posts.length} onFilter={setType} onRefresh={() => {}}/><div className="profile-post-area">{feed.loading && <div className="feed-state"><span className="spinner"/> Cargando publicaciones…</div>}{feed.error && <div className="feed-state error-state">{feed.error}</div>}{!feed.loading && !feed.error && !feed.posts.length && <EmptyFeed search="" authenticated onRegister={() => setCreateOpen(true)}/ >}{!feed.loading && !!feed.posts.length && <><FeedPreviews posts={feed.posts} activeId={null} type={type} onSelect={() => {}}/>{feed.hasMore && <button className="load-more" onClick={feed.loadMore}>Cargar más publicaciones ↓</button>}</>}</div></section><FeedFootnote/>
    </main>{createOpen && <CreatePostDialog onClose={() => setCreateOpen(false)}/>}
  </div>
}
