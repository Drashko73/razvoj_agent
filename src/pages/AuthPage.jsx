import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import chatIcon from '../assets/chat.svg'
import { useAuth } from '../context/useAuth.js'
import { getAuthErrorMessage } from '../lib/authError.js'
import { supabase } from '../lib/supabase.js'

function AuthPage() {
  const { isLoading, user } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ email: '', password: '', username: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isRegistration = mode === 'register'

  if (isLoading) {
    return <p className="route-status" role="status">Učitavanje...</p>
  }

  if (user) {
    return <Navigate to="/" replace />
  }

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => {
      const nextErrors = { ...current }
      delete nextErrors[name]
      delete nextErrors.form
      return nextErrors
    })
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    setErrors({})
    setMessage('')
  }

  function handleTabKeyDown(event) {
    const tabs = [...event.currentTarget.parentElement.querySelectorAll('[role="tab"]')]
    const currentIndex = tabs.indexOf(event.target)
    let nextIndex

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1
    } else {
      return
    }

    event.preventDefault()
    tabs[nextIndex].focus()
    tabs[nextIndex].click()
  }

  function validateForm() {
    const nextErrors = {}
    const trimmedEmail = form.email.trim()
    const usernameLength = [...form.username.trim()].length

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Unesite ispravnu imejl adresu.'
    }

    if (isRegistration && (usernameLength < 2 || usernameLength > 40)) {
      nextErrors.username = 'Korisničko ime mora imati od 2 do 40 znakova.'
    }

    if (form.password.length < 8) {
      nextErrors.password = 'Lozinka mora imati najmanje 8 znakova.'
    }

    return nextErrors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')
    const nextErrors = validateForm()
    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    setIsSubmitting(true)

    try {
      if (isRegistration) {
        const { data, error } = await supabase.auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: {
            data: { username: form.username.trim() },
          },
        })

        if (error) {
          const errorMessage = getAuthErrorMessage(error)
          if (errorMessage.startsWith('Ovaj imejl')) {
            setErrors({ email: errorMessage })
          } else if (errorMessage.startsWith('Lozinka')) {
            setErrors({ password: errorMessage })
          } else {
            setErrors({ form: errorMessage })
          }
          return
        }

        if (data.session) {
          navigate('/', { replace: true })
        } else {
          setMessage('Registracija je uspešna. Proverite imejl da biste potvrdili nalog.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: form.email.trim(),
          password: form.password,
        })

        if (error) {
          const errorMessage = getAuthErrorMessage(error)
          setErrors({ form: errorMessage })
          return
        }

        navigate('/', { replace: true })
      }
    } catch (error) {
      setErrors({ form: getAuthErrorMessage(error) })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-intro" aria-labelledby="auth-title">
        <div className="brand-icon" aria-hidden="true">
          <img src={chatIcon} alt="" />
        </div>
        <h1 id="auth-title">UX kritika</h1>
        <p>
          Objavi svoj prototip i razmeni povratne informacije s kolegama
          prema Nilsenovim heuristikama.
        </p>
      </section>

      <section className="auth-card" aria-label={isRegistration ? 'Registracija' : 'Prijava'}>
        <div className="auth-tabs" role="tablist" aria-label="Prijava ili registracija">
          <button
            id="login-tab"
            className={`auth-tab${!isRegistration ? ' is-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={!isRegistration}
            aria-controls="auth-panel"
            tabIndex={!isRegistration ? 0 : -1}
            disabled={isSubmitting}
            onKeyDown={handleTabKeyDown}
            onClick={() => changeMode('login')}
          >
            Prijava
          </button>
          <button
            id="register-tab"
            className={`auth-tab${isRegistration ? ' is-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={isRegistration}
            aria-controls="auth-panel"
            tabIndex={isRegistration ? 0 : -1}
            disabled={isSubmitting}
            onKeyDown={handleTabKeyDown}
            onClick={() => changeMode('register')}
          >
            Registracija
          </button>
        </div>

        <form
          id="auth-panel"
          className="auth-form"
          role="tabpanel"
          aria-labelledby={isRegistration ? 'register-tab' : 'login-tab'}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="form-fields">
            <div className="form-field">
              <label htmlFor="email">Imejl</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                value={form.email}
                onChange={updateField}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
                required
              />
              {errors.email && <p className="field-error" id="email-error">{errors.email}</p>}
            </div>

            {isRegistration && (
              <div className="form-field">
                <label htmlFor="username">Korisničko ime</label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  minLength={2}
                  maxLength={40}
                  value={form.username}
                  onChange={updateField}
                  aria-invalid={Boolean(errors.username)}
                  aria-describedby={errors.username ? 'username-error' : undefined}
                  required
                />
                {errors.username && (
                  <p className="field-error" id="username-error">{errors.username}</p>
                )}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="password">Lozinka</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={isRegistration ? 'new-password' : 'current-password'}
                minLength={8}
                value={form.password}
                onChange={updateField}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'password-error' : undefined}
                required
              />
              {errors.password && (
                <p className="field-error" id="password-error">{errors.password}</p>
              )}
            </div>
          </div>

          {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
          {message && <p className="form-success" role="status">{message}</p>}

          <button className="submit-button" type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? (isRegistration ? 'Registracija...' : 'Prijava...')
              : (isRegistration ? 'Registruj se' : 'Prijavi se')}
          </button>
        </form>
      </section>
    </main>
  )
}

export default AuthPage
