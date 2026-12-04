import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { auth, db, functions } from '../config/firebase'
import { AuthContext } from './authContextInstance'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => onAuthStateChanged(auth, (nextUser) => {
    setUser(nextUser)
    if (!nextUser) {
      setProfile(null)
      setLoading(false)
    }
  }), [])

  useEffect(() => {
    if (!user) return undefined
    return onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      setProfile(snapshot.exists() ? snapshot.data() : null)
      setLoading(false)
    }, () => setLoading(false))
  }, [user])

  useEffect(() => {
    if (!user) return undefined
    let lastActivity = Date.now()
    let lastServerTouch = lastActivity
    let idleTimer
    let touching = false
    const touchSession = httpsCallable(functions, 'touchSession')
    const resetIdleTimer = () => {
      lastActivity = Date.now()
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => signOut(auth), 60 * 60 * 1000)
      if (lastActivity - lastServerTouch > 5 * 60 * 1000 && !touching) {
        touching = true
        touchSession().then(() => { lastServerTouch = Date.now() }).catch((error) => {
          if (error.code === 'functions/unauthenticated') signOut(auth)
        }).finally(() => { touching = false })
      }
    }
    const activityEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll']
    activityEvents.forEach((name) => window.addEventListener(name, resetIdleTimer, { passive: true }))
    idleTimer = window.setTimeout(() => signOut(auth), 60 * 60 * 1000)
    return () => {
      window.clearTimeout(idleTimer)
      activityEvents.forEach((name) => window.removeEventListener(name, resetIdleTimer))
    }
  }, [user])

  async function logout() {
    try { await httpsCallable(functions, 'revokeSession')() } catch { /* Local logout still removes the browser session. */ }
    await signOut(auth)
  }

  return <AuthContext.Provider value={{ user, profile, loading, logout }}>{children}</AuthContext.Provider>
}
