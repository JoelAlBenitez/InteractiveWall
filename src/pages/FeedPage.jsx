import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthDialog from '../components/AuthDialog'
import CommentsPanel from '../components/CommentsPanel'
import CreatePostDialog from '../components/CreatePostDialog'
import { EmptyFeed, FeedFootnote, FeedHeading, FeedPreviews } from '../components/FeedColumn'
import NavigationRail from '../components/NavigationRail'
import { EmptySpotlight, SpotlightPost } from '../components/SpotlightPost'
import TopBar from '../components/TopBar'
import TextDialog from '../components/TextDialog'
import { useAuth } from '../contexts/useAuth'
import { useFeed } from '../hooks/useFeed'
import { subscribeToPostEngagement, toggleReaction } from '../services/interactionService'
import { navigate } from '../app/navigation'

function messageFor(error) {
  if (error?.code === 'permission-denied') return 'No tienes permiso para realizar esa acción.'
  return 'No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo.'
}

export default function FeedPage() {
  const { user, profile } = useAuth()
  const [type, setType] = useState('post')
  const { posts, hasMore, loading, error, loadMore, refresh } = useFeed(type)
  const [activeId, setActiveId] = useState(() => new URLSearchParams(window.location.search).get('post'))
  const [search, setSearch] = useState('')
  const [authMode, setAuthMode] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [fullText, setFullText] = useState('')
  const [engagementState, setEngagementState] = useState({ postId: null, value: { likes: 0, dislikes: 0, comments: 0, reaction: null } })
  const [notice, setNotice] = useState('')
  const visiblePosts = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? posts.filter((post) => `${post.text || ''} ${post.author?.username || ''}`.toLowerCase().includes(term)) : posts
  }, [posts, search])
  const activeIndex = Math.max(0, visiblePosts.findIndex((post) => post.id === activeId))
  const current = visiblePosts.find((post) => post.id === activeId) || visiblePosts[0] || null
  const currentPostId = current?.id
  const previews = visiblePosts.slice(activeIndex, activeIndex + 3)
  const emptyEngagement = { likes: 0, dislikes: 0, comments: 0, reaction: null }
  const engagement = engagementState.postId === current?.id ? engagementState.value : emptyEngagement

  useEffect(() => {
    if (!currentPostId) return undefined
    return subscribeToPostEngagement(currentPostId, user?.uid, (result) => setEngagementState({ postId: currentPostId, value: result }), () => {})
  }, [currentPostId, user?.uid])

  const move = useCallback(async (direction) => {
    const index = visiblePosts.findIndex((post) => post.id === current?.id)
    if (direction < 0 && index <= 0) {
      await refresh()
      setNotice('Revisamos las publicaciones más recientes.')
      window.setTimeout(() => setNotice(''), 2400)
      return
    }
    const nextIndex = index + direction
    if (nextIndex >= 0 && nextIndex < visiblePosts.length) { setActiveId(visiblePosts[nextIndex].id); return }
    if (direction > 0 && hasMore) {
      const additions = await loadMore()
      if (additions[0]) setActiveId(additions[0].id)
    }
  }, [visiblePosts, current?.id, refresh, hasMore, loadMore])

  useEffect(() => {
    function handleKey(event) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || authMode || commentsOpen || createOpen) return
      if (event.key === 'ArrowRight') move(1)
      if (event.key === 'ArrowLeft') move(-1)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [move, authMode, commentsOpen, createOpen])

  function requireAuth() { if (!user) { setAuthMode('login'); return false } return true }
  async function react(typeOfReaction) {
    if (!requireAuth()) return
    if (!profile) { setNotice('Estamos cargando tu perfil. Inténtalo de nuevo en un momento.'); return }
    try { await toggleReaction({ postId: current.id, user, profile, type: typeOfReaction }) }
    catch (cause) { setNotice(messageFor(cause)) }
  }
  function changeType(nextType) { if (nextType === type) return; setActiveId(null); setType(nextType) }

  return <div className="app-shell">
    <TopBar search={search} onSearch={setSearch} onLogin={() => setAuthMode('login')} onCreate={() => setCreateOpen(true)} onSettings={() => navigate('/settings')}/>
    <main className="workspace" id="home"><NavigationRail filter={type} onFilter={changeType}/>
      <section className="feed-column"><FeedHeading type={type} count={visiblePosts.length} onFilter={changeType} onRefresh={refresh}/>
        {loading && <div className="feed-state"><span className="spinner"/> Cargando el feed…</div>}
        {!loading && error && <div className="feed-state error-state"><b>No pudimos cargar el feed</b><span>{error}</span><button className="text-button" onClick={refresh}>Reintentar</button></div>}
        {!loading && !error && !visiblePosts.length && <EmptyFeed search={search} authenticated={Boolean(user)} onRegister={() => setAuthMode('register')}/>}
        {!loading && visiblePosts.length > 0 && <><FeedPreviews posts={previews} activeId={current?.id} type={type} onSelect={setActiveId}/>{hasMore && <button className="load-more" onClick={loadMore}>Cargar más publicaciones <span>↓</span></button>}</>}
        <FeedFootnote/>
      </section>
      <section className="spotlight-column" aria-label="Publicación seleccionada">
        {current ? <><SpotlightPost key={current.id} post={current} type={type} reaction={engagement.reaction} likes={engagement.likes} dislikes={engagement.dislikes} comments={engagement.comments} onMove={move} onComments={() => setCommentsOpen(true)} onReaction={react} onProfile={(username) => username && navigate(`/profile/${encodeURIComponent(username)}`)} onReadText={setFullText}/><div className="keyboard-hint"><kbd>←</kbd><kbd>→</kbd><span>para explorar</span><span className="keyboard-divider"/><span>o desliza</span></div></> : !loading && <EmptySpotlight onMove={refresh}/>}
        <div className="spotlight-bottom"><span>ITLA · SANTO DOMINGO</span><span>UNA COMUNIDAD EN MOVIMIENTO</span></div>
      </section>
    </main>
    {notice && <div className="toast" role="status">{notice.length > 130 ? `${notice.slice(0, 130)}…` : notice}<button onClick={() => setNotice('')}>×</button></div>}
    {commentsOpen && current && <CommentsPanel post={current} onClose={() => setCommentsOpen(false)} onRequestAuth={() => setAuthMode('login')}/>}
    {fullText && <TextDialog text={fullText} onClose={() => setFullText('')}/>}
    {authMode && <AuthDialog mode={authMode} onClose={() => setAuthMode('')} onMode={setAuthMode}/>}
    {createOpen && user && <CreatePostDialog onClose={() => setCreateOpen(false)}/>}
  </div>
}
