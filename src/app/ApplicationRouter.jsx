import FeedPage from '../pages/FeedPage'
import ProfilePage from '../pages/ProfilePage'
import SettingsPage from '../pages/SettingsPage'
import { navigate, usePathname } from './navigation'
import { useAuth } from '../contexts/useAuth'
import AuthDialog from '../components/AuthDialog'

export default function ApplicationRouter() {
  const location = usePathname()
  const pathname = location.split(/[?#]/)[0]
  const { user } = useAuth()
  if (pathname === '/login' || pathname === '/register' || pathname === '/forgot-password') {
    const mode = pathname === '/register' ? 'register' : pathname === '/forgot-password' ? 'forgot' : 'login'
    return <><FeedPage key={location}/><AuthDialog mode={mode} onClose={() => navigate('/')} onMode={(nextMode) => navigate(nextMode === 'register' ? '/register' : nextMode === 'forgot' ? '/forgot-password' : '/login')}/></>
  }
  if (pathname === '/settings') return user ? <SettingsPage key={location}/> : <><FeedPage key={location}/><AuthDialog mode="login" onClose={() => navigate('/')} onMode={(mode) => mode === 'register' && navigate('/register')}/></>
  if (pathname.startsWith('/profile/')) return <ProfilePage key={location} username={decodeURIComponent(pathname.slice('/profile/'.length))}/>
  return <FeedPage key={location}/>
}
