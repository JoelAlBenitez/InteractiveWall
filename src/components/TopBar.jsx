import { useState } from 'react'
import { useAuth } from '../contexts/useAuth'
import { DEFAULT_AVATAR } from '../services/authService'
import NotificationsMenu from './NotificationsMenu'

export default function TopBar({ search, onSearch, onLogin, onCreate, onSettings }) {
  const { user, profile, logout } = useAuth()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  return <header className="topbar"><a className="brand" href="#home" aria-label="Interactive Walls inicio"><span className="brand-mark">iw</span><span>interactive<span className="brand-light">walls</span><small>ITLA COMMUNITY</small></span></a>
    <label className="search-box"><span>⌕</span><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Buscar publicaciones o personas" aria-label="Buscar publicaciones o personas"/>{search && <button onClick={() => onSearch('')} aria-label="Limpiar búsqueda">×</button>}<kbd>⌘ K</kbd></label>
    <div className="header-actions">{user ? <><button className="icon-button create-button" onClick={onCreate} aria-label="Crear publicación">＋</button><div className="header-popover-anchor"><button className="icon-button" onClick={() => { setNotificationsOpen((open) => !open); setProfileMenuOpen(false) }} aria-label="Notificaciones">♧</button>{notificationsOpen && <NotificationsMenu uid={user.uid} onClose={() => setNotificationsOpen(false)}/>}</div><div className="header-popover-anchor"><button className="profile-chip" onClick={() => { setProfileMenuOpen((open) => !open); setNotificationsOpen(false) }} aria-expanded={profileMenuOpen}><img src={profile?.photoProfile || DEFAULT_AVATAR} alt=""/><span>@{profile?.username || user.email?.split('@')[0]}</span><span className="chevron">⌄</span></button>{profileMenuOpen && <div className="profile-menu"><button onClick={() => { setProfileMenuOpen(false); onSettings() }}>Settings</button><button onClick={logout}>Cerrar sesión</button></div>}</div></> : <button className="primary-button login-button" onClick={onLogin}>Iniciar sesión <span>↗</span></button>}</div>
  </header>
}
