import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { useLang } from './context/LanguageContext'
import { t } from './utils/t'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import RecordsPage from './pages/RecordsPage'
import RecordFormPage from './pages/RecordFormPage'
import ProfilePage from './pages/ProfilePage'
import ApiKeysPage from './pages/ApiKeysPage'
import ExportPage from './pages/ExportPage'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <div className="loading-page"><div className="spinner"></div></div>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}

function Navbar() {
  const { user, logout } = useAuth()
  const { lang, toggleLang } = useLang()
  const navigate = useNavigate()

  if (!user) return null

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <nav className="navbar no-print">
      <div className="navbar-inner">
        <div className="navbar-brand">{t('nav.brand', lang)}</div>
        <div className="navbar-links">
          <NavLink to="/records">{t('nav.records', lang)}</NavLink>
          <NavLink to="/records/new">{t('nav.newRecord', lang)}</NavLink>
          <NavLink to="/export">{t('nav.export', lang)}</NavLink>
          <NavLink to="/profile">{t('nav.profile', lang)}</NavLink>
          <NavLink to="/api-keys">{t('nav.api', lang)}</NavLink>
          <button
            onClick={toggleLang}
            className="btn btn-secondary btn-sm"
            style={{ minWidth: 36, fontWeight: 700, fontSize: 14 }}
          >
            {lang === 'he' ? 'EN' : 'עב'}
          </button>
          <button onClick={handleLogout}>{t('nav.logout', lang)}</button>
        </div>
      </div>
    </nav>
  )
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container page-content">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/records" element={<ProtectedRoute><RecordsPage /></ProtectedRoute>} />
          <Route path="/records/new" element={<ProtectedRoute><RecordFormPage /></ProtectedRoute>} />
          <Route path="/records/:id/edit" element={<ProtectedRoute><RecordFormPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/api-keys" element={<ProtectedRoute><ApiKeysPage /></ProtectedRoute>} />
          <Route path="/export" element={<ProtectedRoute><ExportPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/records" replace />} />
        </Routes>
      </main>
    </>
  )
}
