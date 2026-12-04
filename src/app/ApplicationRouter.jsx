import FeedPage from '../pages/FeedPage'
import ProfilePage from '../pages/ProfilePage'
import SettingsPage from '../pages/SettingsPage'
import { navigate, usePathname } from './navigation'
import { useAuth } from '../contexts/useAuth'
import AuthDialog from '../components/AuthDialog'
import { useState } from 'react'

export default function ApplicationRouter() {
  const pathname = usePathname()
  const { user } = useAuth()
  if (pathname === '/settings') return user ? <SettingsPage/> : <><FeedPage/><AuthDialog mode="login" onClose={() => navigate('/')} onMode={(mode) => mode === 'register' && navigate('/register')}/></>
  if (pathname.startsWith('/profile/')) return <ProfilePage username={decodeURIComponent(pathname.slice('/profile/'.length))}/>
  return <FeedPage/>
}
