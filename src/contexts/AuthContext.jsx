import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../config/firebase'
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
    } else setLoading(true)
  }), [])

  useEffect(() => {
    if (!user) return undefined
    return onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      setProfile(snapshot.exists() ? snapshot.data() : null)
      setLoading(false)
    }, () => setLoading(false))
  }, [user])

  async function logout() { await signOut(auth) }

  return <AuthContext.Provider value={{ user, profile, loading, logout }}>{children}</AuthContext.Provider>
}
