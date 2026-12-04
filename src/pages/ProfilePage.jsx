import { useEffect, useState } from 'react'
import AuthDialog from '../components/AuthDialog'
import { EmptyFeed, FeedFootnote, FeedHeading, FeedPreviews } from '../components/FeedColumn'
import TopBar from '../components/TopBar'
import { useAuth } from '../contexts/useAuth'
import { useProfilePosts } from '../hooks/useProfilePosts'
import { fetchPublicProfile } from '../services/profileService'
import { DEFAULT_AVATAR } from '../services/authService'
import { navigate } from '../app/navigation'
import CreatePostDialog from '../components/CreatePostDialog'

export default function ProfilePage({ username }) {
  const { user } = useAuth()
  const [profileState, setProfileState] = useState({ username, profile: null, loading: true, error: '' })
  const profileMatchesRoute = profileState.username === username
  const profile = profileMatchesRoute ? profileState.profile : null
  const loading = !profileMatchesRoute || profileState.loading
  const error = profileMatchesRoute ? profileState.error : ''
  const [type, setType] = useState('post')
  const [authMode, setAuthMode] = useState('')
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  useEffect(() => {
    let active = true
    fetchPublicProfile(username).then((result) => { if (active) setProfileState({ username, profile: result, loading: false, error: '' }) }).catch(() => { if (active) setProfileState({ username, profile: null, loading: false, error: 'No se pudo cargar este perfil.' }) })
    return () => { active = false }
  }, [username])
  const feed = useProfilePosts(profile?.uid, type)
  return <div className="app-shell"><TopBar search={search} onSearch={setSearch} onLogin={() => setAuthMode('login')} onCreate={() => user ? setCreateOpen(true) : setAuthMode('login')} onSettings={() => navigate('/settings')}/>
    <main className="profile-page"><button className="back-link" onClick={() => navigate('/')}>← Volver al muro</button>
      {loading && <div className="feed-state"><span className="spinner"/> Cargando perfil…</div>}
      {!loading && error && <div className="feed-state error-state">{error}</div>}
      {!loading && !error && !profile && <div className="feed-state">No encontramos este perfil.</div>}
      {profile && <><section className="public-profile-card"><img src={profile.photoProfile || DEFAULT_AVATAR} alt={`Foto de @${profile.username}`}/><div><span className="eyebrow">COMUNIDAD ITLA</span><h1>{profile.name} {profile.lastName}</h1><p>@{profile.username}</p></div></section>
        <section className="profile-content"><FeedHeading type={type} count={feed.posts.length} onFilter={setType} onRefresh={() => {}}/><div className="profile-post-area">{feed.loading && <div className="feed-state"><span className="spinner"/> Cargando publicaciones…</div>}{feed.error && <div className="feed-state error-state">{feed.error}</div>}{!feed.loading && !feed.error && !feed.posts.length && <EmptyFeed search="" authenticated={Boolean(user)} onRegister={() => setAuthMode('register')}/ >}{!feed.loading && !!feed.posts.length && <><FeedPreviews posts={feed.posts} activeId={null} type={type} onSelect={(id) => navigate(`/?post=${encodeURIComponent(id)}`)}/>{feed.hasMore && <button className="load-more" onClick={feed.loadMore}>Cargar más publicaciones ↓</button>}</>}</div></section>
      </>}
      <FeedFootnote/>
    </main>
    {authMode && <AuthDialog mode={authMode} onClose={() => setAuthMode('')} onMode={setAuthMode}/>}{createOpen && <CreatePostDialog onClose={() => setCreateOpen(false)}/>}
  </div>
}
