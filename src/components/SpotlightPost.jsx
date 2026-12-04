import { DEFAULT_AVATAR } from '../services/authService'

export function SpotlightPost({ post, type, onMove, onComments, onReaction, onProfile, onReadText }) {
  return <><div className="spotlight-topline"><div><span className="eyebrow">EN EL MURO</span><span className="spotlight-index">#01</span></div><div className="arrows"><button onClick={() => onMove(-1)} aria-label="Publicación anterior">←</button><button onClick={() => onMove(1)} aria-label="Publicación siguiente">→</button></div></div>
    <article className={`post-card ${type === 'reel' ? 'reel-card' : ''}`} key={post.id}><div className="post-visual">
      {post.media?.[0]?.url ? post.media[0].type?.startsWith('video') ? <video src={post.media[0].url} controls playsInline/> : <img src={post.media[0].url} alt={post.text || 'Imagen de la publicación'}/> : <div className="text-visual"><span className="text-visual-shape shape-a"/><span className="text-visual-shape shape-b"/><span className="text-visual-eyebrow">UNA VOZ DEL CAMPUS</span><p>{post.text || 'Una nueva historia está empezando.'}</p><span className="text-visual-flower">✳</span></div>}
      {post.media?.length > 1 && <span className="media-count">1 / {post.media.length}</span>}{post.text && post.media?.length > 0 && <button className="caption-peek" onClick={() => onReadText(post.text)}>{post.text}</button>}
    </div><div className="post-meta"><button className="author-block" onClick={() => onProfile(post.author?.username)}><img src={post.author?.photoProfile || DEFAULT_AVATAR} alt=""/><span><b>@{post.author?.username || 'usuario'}</b><small>{post.author?.name || 'Comunidad ITLA'}{post.createdAt?.toDate ? ` · ${post.createdAt.toDate().toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })}` : ''}</small></span></button><button className="more-button" aria-label="Más opciones">···</button></div>
    <div className="post-actions"><button onClick={() => onReaction('like')} aria-label="Me gusta"><span>♡</span><small>{post.likeCount || 0}</small></button><button onClick={() => onReaction('dislike')} aria-label="No me gusta"><span>♡</span><small>{post.dislikeCount || 0}</small></button><button onClick={onComments}><span>▢</span><small>{post.commentCount || 0}</small></button><span className="action-spacer"/><button className="share-action" aria-label="Compartir" onClick={() => navigator.clipboard?.writeText(window.location.href)}>↗</button></div>
    <button className="comments-link" onClick={onComments}>Ver conversación <span>→</span></button></article>
  </>
}

export function EmptySpotlight({ onMove }) {
  return <div className="spotlight-empty"><div className="spotlight-orb">✳</div><span className="eyebrow">TU SIGUIENTE DESCUBRIMIENTO</span><h2>Las historias<br/>comienzan aquí.</h2><p>Selecciona un post de la comunidad o explora este espacio cuando llegue la primera publicación.</p><button className="text-button" onClick={onMove}>Actualizar publicaciones</button><span className="empty-counter">01 — ∞</span></div>
}
