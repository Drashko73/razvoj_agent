import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import { getAuthErrorMessage } from '../lib/authError.js'
import { supabase } from '../lib/supabase.js'
import chatIcon from '../assets/chat.svg'

function AppHeader() {
  const { sessionError, user } = useAuth()
  const [logoutError, setLogoutError] = useState('')
  const username = user?.user_metadata?.username || user?.email || 'Korisnik'

  async function handleSignOut() {
    setLogoutError('')

    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setLogoutError(getAuthErrorMessage(error))
      }
    } catch (error) {
      setLogoutError(getAuthErrorMessage(error))
    }
  }

  return (
    <header className="app-header">
      <Link className="header-brand" to="/" aria-label="UX kritika — lista prototipova">
        <span className="header-brand-icon" aria-hidden="true">
          <img src={chatIcon} alt="" />
        </span>
        <span>UX kritika</span>
      </Link>
      <nav className="header-actions" aria-label="Korisnički nalog">
        {user ? (
          <>
            <span className="header-username">{username}</span>
            <button className="header-link" type="button" onClick={handleSignOut}>
              Odjavi se
            </button>
          </>
        ) : (
          <Link className="header-link" to="/prijava">
            Prijavi se
          </Link>
        )}
      </nav>
      {(sessionError || logoutError) && (
        <p className="header-error" role="alert">{logoutError || sessionError}</p>
      )}
    </header>
  )
}

export default AppHeader
