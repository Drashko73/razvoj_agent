import { useEffect, useState } from 'react'
import { AuthContext } from './AuthContext.js'
import { getAuthErrorMessage } from '../lib/authError.js'
import { supabase } from '../lib/supabase.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let isMounted = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setIsLoading(false)
    })

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!isMounted) return

        if (error) {
          setSessionError(getAuthErrorMessage(error))
        }
        setUser(data.session?.user ?? null)
        setIsLoading(false)
      })
      .catch((error) => {
        if (!isMounted) return

        setSessionError(getAuthErrorMessage(error))
        setIsLoading(false)
      })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ isLoading, sessionError, user }}>
      {children}
    </AuthContext.Provider>
  )
}
