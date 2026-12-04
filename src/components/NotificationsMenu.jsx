import { useEffect, useState } from 'react'
import { subscribeToNotifications, markNotificationRead } from '../services/notificationService'
import { DEFAULT_AVATAR } from '../services/authService'

const labels = { like: 'le gustó tu publicación', dislike: 'reaccionó a tu publicación', comment: 'comentó tu publicación', reply: 'respondió a un comentario', comment_like: 'le gustó tu comentario', comment_dislike: 'reaccionó a tu comentario' }

export default function NotificationsMenu({ uid, onClose }) {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => subscribeToNotifications(uid, setItems, () => setError('No se pudieron cargar las notificaciones.')), [uid])
  async function mark(item) { if (item.read) return; try { await markNotificationRead(item.id) } catch { setError('No se pudo marcar como leída.') } }
  return <section className="notifications-menu" aria-label="Notificaciones"><div className="notifications-heading"><b>Notificaciones</b><button onClick={onClose} aria-label="Cerrar">×</button></div>{error && <p className="form-error">{error}</p>}
    {!items.length && !error && <div className="notifications-empty">Todavía no tienes notificaciones.</div>}
    {items.map((item) => <button key={item.id} className={`notification-item ${item.read ? '' : 'unread'}`} onClick={() => mark(item)}><img src={item.actor?.photoProfile || DEFAULT_AVATAR} alt=""/><span><b>@{item.actor?.username || 'usuario'}</b> {labels[item.type] || 'interactuó contigo'}<small>{item.createdAt?.toDate?.().toLocaleString('es-DO') || 'Ahora'}</small></span><i/></button>)}
  </section>
}
