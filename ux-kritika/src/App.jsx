import { Navigate, Route, Routes } from 'react-router-dom'
import AppHeader from './components/AppHeader.jsx'
import { useAuth } from './context/useAuth.js'
import AuthPage from './pages/AuthPage.jsx'
import NewPrototypePage from './pages/NewPrototypePage.jsx'
import PrototypeListPage from './pages/PrototypeListPage.jsx'
import './App.css'

function RequireAuth({ children }) {
  const { isLoading, user } = useAuth()

  if (isLoading) {
    return <p className="route-status" role="status">Učitavanje...</p>
  }

  return user ? children : <Navigate to="/prijava" replace />
}

function PageTitle({ children }) {
  return (
    <main className="placeholder-page">
      <h1>{children}</h1>
    </main>
  )
}

function App() {
  return (
    <div className="app-shell">
      <AppHeader />
      <Routes>
        <Route path="/" element={<PrototypeListPage />} />
        <Route path="/prijava" element={<AuthPage />} />
        <Route path="/prototip/:id" element={<PageTitle>Prototip</PageTitle>} />
        <Route
          path="/novi"
          element={
            <RequireAuth>
              <NewPrototypePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App
