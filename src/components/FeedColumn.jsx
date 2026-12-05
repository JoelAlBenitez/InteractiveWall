import { DEFAULT_AVATAR } from '../services/authService'

const previewPalettes = ['#e8eaff', '#fce7e7', '#e2f4ef', '#fff0d9', '#e3efff']

export function FeedHeading({ type, count, onRefresh, onFilter }) {
  return <><div className="page-heading"><div><div className="eyebrow">EL PULSO DEL CAMPUS</div><h1>Un mundo de ideas<span className="title-period">.</span></h1><p>Lo que vive, crea y comparte nuestra comunidad.</p></div><div className="live-indicator"><i/> EN VIVO</div></div>
    <div className="filter-row"><div className="segmented"><button className={type === 'post' ? 'active' : ''} onClick={() => onFilter('post')}>▤ <span>Posts</span></button><button className={type === 'reel' ? 'active' : ''} onClick={() => onFilter('reel')}>▷ <span>Reels</span></button></div><button className="refresh-button" onClick={onRefresh}>↻ <span>Actualizar</span></button></div>
    <div className="recent-heading"><div><span className="eyebrow">DESCUBRE</span><h2>{type === 'reel' ? 'Recent reels' : 'Recent posts'}</h2></div><span className="count-label">{count ? `01 / ${String(count).padStart(2, '0')}` : '— / —'}</span></div>
  </>
}

export function FeedPreviews({ posts, activeId, onSelect }) {
  return <div className="preview-grid">{posts.slice(0, 3).map((post, index) => <button key={post.id} className={`preview-card ${post.id === activeId ? 'preview-active' : ''}`} onClick={() => onSelect(post.id)} aria-label={`Ver publicación de @${post.author?.username || 'usuario'}`}>
    {typeof post.media?.[0] === 'string' && post.media[0].includes('/video/upload/') || post.media?.[0]?.type?.startsWith('video/') ? <video src={typeof post.media[0] === 'string' ? post.media[0] : post.media[0].url} muted playsInline preload="metadata"/> : (typeof post.media?.[0] === 'string' || post.media?.[0]?.url) ? <img src={typeof post.media[0] === 'string' ? post.media[0] : post.media[0].url} alt="" loading="lazy"/> : <div className="preview-art" style={{ '--card-tint': previewPalettes[index % previewPalettes.length] }}><span className="preview-glyph">✳</span><p>{post.text || 'Una nueva historia de la comunidad.'}</p></div>}
    <span className="preview-gradient"/><span className="preview-type">{post.type === 'reel' ? 'REEL' : 'POST'}</span><span className="preview-author"><img src={post.author?.photoProfile || DEFAULT_AVATAR} alt=""/>@{post.author?.username || 'usuario'}</span>
  </button>)}</div>
}

export function EmptyFeed({ search, authenticated, onRegister }) {
  return <div className="empty-state"><div className="empty-illustration"><span>✳</span><i>＋</i></div><h3>{search ? 'No encontramos resultados' : 'El muro está listo para ti'}</h3><p>{search ? 'Prueba con otras palabras.' : 'Todavía no hay publicaciones. Cuando la comunidad comparta algo, aparecerá aquí.'}</p>{!authenticated && !search && <button className="secondary-button" onClick={onRegister}>Sé la primera persona en publicar ↗</button>}</div>
}

export function FeedFootnote() {
  return <div className="feed-footnote"><span className="footnote-mark">iw</span><span>Un campus. Muchas historias.<br/><b>Hecho para encontrarnos.</b></span></div>
}
