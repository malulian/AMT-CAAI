import { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '../utils/supabase'
import api from '../utils/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUserFromSession(session)
      }
      setLoading(false)
    })

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUserFromSession(session)
      } else {
        setUser(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const setUserFromSession = async (session) => {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', session.user.id)
      .single()

    setUser({
      id: session.user.id,
      username: profile?.username || session.user.user_metadata?.username || session.user.email,
      fullName: profile?.full_name || session.user.user_metadata?.full_name || ''
    })
  }

  const login = async (username, password) => {
    // Find the email associated with the username
    const { data: profileData } = await supabase
      .from('profiles')
      .select('email')
      .eq('username', username)
      .single()

    const email = profileData?.email || (username.includes('@') ? username : `${username}@logbook.local`)

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) {
      throw new Error('שם משתמש או סיסמה שגויים')
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', data.user.id)
      .single()

    const userData = {
      id: data.user.id,
      username: profile?.username || data.user.user_metadata?.username || data.user.email,
      fullName: profile?.full_name || ''
    }

    setUser(userData)
    return { user: userData }
  }

  const register = async (username, password, fullName) => {
    const res = await api.post('/auth/register', { username, password, fullName })

    // After server-side registration, sign in on the client side
    const email = username.includes('@') ? username : `${username}@logbook.local`
    await supabase.auth.signInWithPassword({ email, password })

    setUser(res.data.user)
    return res.data
  }

  const logout = async () => {
    await supabase.auth.signOut()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, supabase }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
