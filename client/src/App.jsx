import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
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
  const navigate = useNavigate()

  if (!user) return null

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <nav className="navbar no-print">
      <div className="navbar-inner">
        <div className="navbar-brand">לוגבוק טכנאים</div>
        <div className="navbar-links">
          <NavLink to="/records">רשומות</NavLink>
          <NavLink to="/records/new">רשומה חדשה</NavLink>
          <NavLink to="/export">ייצוא</NavLink>
          <NavLink to="/profile">אזור אישי</NavLink>
          <NavLink to="/api-keys">API</NavLink>
          <button onClick={handleLogout}>התנתק</button>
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
