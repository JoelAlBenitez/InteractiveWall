import { useRef, useState } from 'react'
import { DEFAULT_AVATAR } from '../services/authService'

export function SpotlightPost({ post, type, reaction, likes = 0, dislikes = 0, comments = 0, onMove, onComments, onReaction, onProfile, onReadText }) {
  const videoRef = useRef(null)
  const touchStart = useRef(null)
  const [mediaIndex, setMediaIndex] = useState(0)
  const media = post.media?.[mediaIndex]
  const mediaUrl = typeof media === 'string' ? media : media?.url
  const isVideo = typeof media === 'string' ? media.includes('/video/upload/') : media?.type?.startsWith('video/')
  function openComments() { videoRef.current?.pause(); onComments() }
  function onTouchEnd(event) {
    if (touchStart.current == null) return
    const distance = event.changedTouches[0].clientX - touchStart.current
    if (Math.abs(distance) > 50) {
      if (post.media?.length > 1 && type === 'post') setMediaIndex((index) => (index + (distance < 0 ? 1 : -1) + post.media.length) % post.media.length)
      else onMove(distance < 0 ? 1 : -1)
    }
    touchStart.current = null
  }
  return <><div className="spotlight-topline"><div><span className="eyebrow">EN EL MURO</span><span className="spotlight-index">#01</span></div><div className="arrows"><button onClick={() => onMove(-1)} aria-label="Publicación anterior">←</button><button onClick={() => onMove(1)} aria-label="Publicación siguiente">→</button></div></div>
    <article className={`post-card ${type === 'reel' ? 'reel-card' : ''}`} key={post.id}><div className="post-visual" onTouchStart={(event) => { touchStart.current = event.touches[0].clientX }} onTouchEnd={onTouchEnd}>
      {mediaUrl ? isVideo ? <video ref={videoRef} src={mediaUrl} controls playsInline/> : <img src={mediaUrl} alt={post.text || 'Imagen de la publicación'}/> : <div className="text-visual"><span className="text-visual-shape shape-a"/><span className="text-visual-shape shape-b"/><span className="text-visual-eyebrow">UNA VOZ DEL CAMPUS</span><p>{post.text || 'Una nueva historia está empezando.'}</p><span className="text-visual-flower">✳</span></div>}
      {post.media?.length > 1 && <><button className="carousel-button carousel-prev" onClick={() => setMediaIndex((index) => (index - 1 + post.media.length) % post.media.length)} aria-label="Imagen anterior">‹</button><button className="carousel-button carousel-next" onClick={() => setMediaIndex((index) => (index + 1) % post.media.length)} aria-label="Imagen siguiente">›</button><span className="media-count">{mediaIndex + 1} / {post.media.length}</span></>}{post.text && post.media?.length > 0 && <button className="caption-peek" onClick={() => onReadText(post.text)}>{post.text}</button>}
    </div><div className="post-meta"><button className="author-block" onClick={() => onProfile(post.author?.username)}><img src={post.author?.photoProfile || DEFAULT_AVATAR} alt=""/><span><b>@{post.author?.username || 'usuario'}</b><small>{post.author?.name || 'Comunidad ITLA'}{post.createdAt?.toDate ? ` · ${post.createdAt.toDate().toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })}` : ''}</small></span></button><button className="more-button" aria-label="Más opciones">···</button></div>
    <div className="post-actions"><button className={reaction === 'like' ? 'reaction-selected' : ''} onClick={() => onReaction('like')} aria-label="Me gusta" aria-pressed={reaction === 'like'}><span>👍</span><small>{likes}</small></button><button className={reaction === 'dislike' ? 'reaction-selected' : ''} onClick={() => onReaction('dislike')} aria-label="No me gusta" aria-pressed={reaction === 'dislike'}><span>👎</span><small>{dislikes}</small></button><button onClick={openComments} aria-label="Ver comentarios"><span>▢</span><small>{comments}</small></button><span className="action-spacer"/><button className="share-action" aria-label="Compartir" onClick={() => navigator.clipboard?.writeText(window.location.href)}>↗</button></div>
    <button className="comments-link" onClick={openComments}>Ver conversación <span>→</span></button></article>
  </>
}

export function EmptySpotlight({ onMove }) {
  return <div className="spotlight-empty"><div className="spotlight-orb">✳</div><span className="eyebrow">TU SIGUIENTE DESCUBRIMIENTO</span><h2>Las historias<br/>comienzan aquí.</h2><p>Selecciona un post de la comunidad o explora este espacio cuando llegue la primera publicación.</p><button className="text-button" onClick={onMove}>Actualizar publicaciones</button><span className="empty-counter">01 — ∞</span></div>
}
