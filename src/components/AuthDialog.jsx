import { useEffect, useState } from 'react'
import { isUsernameAvailable, loginWithUsername, registerWithEmail, requestPasswordReset } from '../services/authService'

function authError(error) {
  if (error?.code === 'functions/failed-precondition') return 'Esta aplicación aún requiere configurar Firebase App Check.'
  if (error?.code === 'functions/unavailable' || error?.code === 'functions/not-found') return 'El backend de autenticación no está desplegado todavía.'
  if (error?.code === 'functions/resource-exhausted') return error.message
  const messages = {
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/email-already-in-use': 'Ese correo ya tiene una cuenta.',
    'auth/weak-password': 'Usa una contraseña de al menos 6 caracteres.',
    'auth/invalid-email': 'Escribe un correo válido.',
    'permission-denied': 'No se pudo guardar el perfil. Revisa las reglas de Firestore.',
  }
  return messages[error?.code] || error.message || 'No se pudo completar la operación.'
}

export default function AuthDialog({ mode, onClose, onMode }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [usernameState, setUsernameState] = useState('idle')
  const [values, setValues] = useState({ email: '', password: '', username: '', name: '', lastName: '' })
  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }))

  useEffect(() => {
    const username = values.username.trim()
    if (mode !== 'register' || username.length < 3) return undefined
    const timer = window.setTimeout(async () => {
      try { setUsernameState(await isUsernameAvailable(username) ? 'available' : 'taken') }
      catch { setUsernameState('unavailable') }
    }, 350)
    return () => window.clearTimeout(timer)
  }, [mode, values.username])

  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true)
    try {
      if (mode === 'register') { await registerWithEmail(values); onClose() }
      else if (mode === 'forgot') { const result = await requestPasswordReset(values.username); setSuccess(result.data.message) }
      else { await loginWithUsername(values.username, values.password); onClose() }
    } catch (cause) { setError(authError(cause)) }
    finally { setBusy(false) }
  }

  return <div className="overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="icon-button close-button" onClick={onClose} aria-label="Cerrar">×</button>
      <div className="auth-art"><span className="art-orbit orbit-one"/><span className="art-orbit orbit-two"/><span className="art-spark">✳</span><div className="art-note">Un lugar para<br/> compartir lo que<br/> pasa en el ITLA.</div></div>
      <div className="auth-form-wrap"><div className="eyebrow">INTERACTIVE WALLS</div><h2 id="auth-title">{mode === 'register' ? 'Únete a la comunidad' : mode === 'forgot' ? 'Recupera tu acceso' : 'Qué bueno verte'}</h2><p className="muted">{mode === 'register' ? 'Crea tu espacio y empieza a compartir.' : mode === 'forgot' ? 'Te enviaremos instrucciones si la cuenta existe.' : 'Inicia sesión para participar.'}</p>
        <form onSubmit={submit} className="auth-form">
          {mode !== 'register' && <label>Username<input required autoComplete="username" value={values.username} onChange={set('username')} placeholder="tu_usuario" maxLength="24"/> </label>}
          {mode === 'register' && <><label>Username<input required autoComplete="username" value={values.username} onChange={set('username')} placeholder="tu_usuario" maxLength="24" aria-describedby="username-status"/>
            <small id="username-status" className={`username-status ${usernameState}`}>{({ checking: 'Comprobando disponibilidad…', available: 'Username disponible', taken: 'Ese username ya está en uso', unavailable: 'No se pudo comprobar ahora' })[usernameState] || '3–24 caracteres; letras, números, puntos o guiones bajos'}</small></label><div className="field-row"><label>Nombre<input required value={values.name} onChange={set('name')} /></label><label>Apellido<input required value={values.lastName} onChange={set('lastName')} /></label></div></>}
          {mode === 'register' && <label>Correo electrónico<input required type="email" autoComplete="email" value={values.email} onChange={set('email')} placeholder="tu@itla.edu.do" /></label>}
          {mode !== 'forgot' && <label>Contraseña<input required type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength="6" value={values.password} onChange={set('password')} placeholder="Mínimo 6 caracteres" /></label>}
          {error && <p className="form-error" role="alert">{error}</p>}{success && <p className="success-message" role="status">{success}</p>}
          <button className="primary-button full-button" disabled={busy || (mode === 'register' && (!/^[a-z0-9._]{3,24}$/i.test(values.username.trim()) || usernameState !== 'available'))}>{busy ? 'Un momento…' : mode === 'register' ? 'Crear cuenta' : mode === 'forgot' ? 'Enviar instrucciones' : 'Iniciar sesión'}</button>
        </form>
        {mode === 'login' && <p className="switch-auth"><button className="text-button" onClick={() => onMode('forgot')}>¿Olvidaste tu contraseña?</button></p>}
        <p className="switch-auth">{mode === 'register' ? '¿Ya tienes cuenta?' : '¿Primera vez por aquí?'} <button className="text-button" onClick={() => onMode(mode === 'register' ? 'login' : 'register')}>{mode === 'register' ? 'Inicia sesión' : 'Crear cuenta'}</button></p>
        <p className="auth-note">La lectura de publicaciones es pública. El correo se usa únicamente para iniciar sesión.</p>
      </div>
    </section>
  </div>
}
