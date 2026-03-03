import { useState, useEffect } from 'react'
import api from '../utils/api'

export default function ApiKeysPage() {
  const [keys, setKeys] = useState([])
  const [loading, setLoading] = useState(true)
  const [newKeyName, setNewKeyName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [copiedId, setCopiedId] = useState(null)

  useEffect(() => {
    fetchKeys()
  }, [])

  const fetchKeys = async () => {
    try {
      const res = await api.get('/apikeys')
      setKeys(res.data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const createKey = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      const res = await api.post('/apikeys', { name: newKeyName || 'Default' })
      setKeys(prev => [...prev, res.data])
      setNewKeyName('')
      setSuccess('מפתח חדש נוצר בהצלחה')
    } catch (err) {
      setError(err.message)
    }
  }

  const toggleKey = async (id) => {
    try {
      const res = await api.put(`/apikeys/${id}/toggle`)
      setKeys(prev => prev.map(k => k.id === id ? res.data : k))
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteKey = async (id) => {
    if (!confirm('האם למחוק את המפתח?')) return
    try {
      await api.delete(`/apikeys/${id}`)
      setKeys(prev => prev.filter(k => k.id !== id))
    } catch (err) {
      setError(err.message)
    }
  }

  const copyKey = (key, id) => {
    navigator.clipboard.writeText(key)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  if (loading) {
    return <div className="loading-page"><div className="spinner"></div></div>
  }

  return (
    <div>
      <div className="page-header">
        <h1>מפתחות API</h1>
      </div>

      <div className="card">
        <p style={{ marginBottom: 16, color: 'var(--text-secondary)', fontSize: 14 }}>
          מפתחות API מאפשרים לך לדווח רשומות דרך כלים חיצוניים או AI.
          שלח את המפתח בהדר <code dir="ltr">X-API-Key</code> בכל בקשת API.
        </p>

        <div className="card" style={{ background: 'var(--bg)', marginBottom: 16 }}>
          <h4 style={{ marginBottom: 8 }}>דוגמת שימוש (cURL)</h4>
          <pre dir="ltr" style={{ fontSize: 12, overflow: 'auto', padding: 12, background: '#1e293b', color: '#e2e8f0', borderRadius: 'var(--radius)' }}>
{`curl -X POST /api/records \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -d '{
    "record_date": "2024-01-15",
    "client_name": "שם הלקוח",
    "work_type": "maintenance",
    "work_description": "תיאור העבודה",
    "equipment_type": "מזגן"
  }'`}
          </pre>
        </div>

        <div className="card" style={{ background: 'var(--bg)', marginBottom: 16 }}>
          <h4 style={{ marginBottom: 8 }}>נקודות קצה זמינות (API Endpoints)</h4>
          <table style={{ fontSize: 13 }}>
            <thead>
              <tr>
                <th dir="ltr">Method</th>
                <th dir="ltr">Endpoint</th>
                <th>תיאור</th>
              </tr>
            </thead>
            <tbody>
              <tr><td dir="ltr">GET</td><td dir="ltr">/api/records</td><td>שליפת רשומות (עם חיפוש וסינון)</td></tr>
              <tr><td dir="ltr">GET</td><td dir="ltr">/api/records/:id</td><td>שליפת רשומה בודדת</td></tr>
              <tr><td dir="ltr">POST</td><td dir="ltr">/api/records</td><td>יצירת רשומה חדשה</td></tr>
              <tr><td dir="ltr">PUT</td><td dir="ltr">/api/records/:id</td><td>עדכון רשומה</td></tr>
              <tr><td dir="ltr">DELETE</td><td dir="ltr">/api/records/:id</td><td>מחיקת רשומה</td></tr>
              <tr><td dir="ltr">POST</td><td dir="ltr">/api/export/pdf</td><td>ייצוא PDF</td></tr>
              <tr><td dir="ltr">POST</td><td dir="ltr">/api/export/word</td><td>ייצוא Word</td></tr>
            </tbody>
          </table>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={createKey} style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
          <input
            type="text"
            placeholder="שם המפתח (לזיהוי)"
            value={newKeyName}
            onChange={e => setNewKeyName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
            צור מפתח חדש
          </button>
        </form>

        {keys.length === 0 ? (
          <div className="empty-state">
            <p>אין מפתחות API. צור מפתח חדש כדי להתחיל.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>שם</th>
                  <th>מפתח</th>
                  <th>סטטוס</th>
                  <th>תאריך יצירה</th>
                  <th>פעולות</th>
                </tr>
              </thead>
              <tbody>
                {keys.map(k => (
                  <tr key={k.id}>
                    <td>{k.name}</td>
                    <td>
                      <code dir="ltr" style={{ fontSize: 12 }}>
                        {k.key.substring(0, 12)}...
                      </code>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: 8 }}
                        onClick={() => copyKey(k.key, k.id)}
                      >
                        {copiedId === k.id ? 'הועתק!' : 'העתק'}
                      </button>
                    </td>
                    <td>
                      <span className={`badge ${k.active ? 'badge-success' : 'badge-danger'}`}>
                        {k.active ? 'פעיל' : 'מושבת'}
                      </span>
                    </td>
                    <td>{new Date(k.created_at).toLocaleDateString('he-IL')}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => toggleKey(k.id)}>
                          {k.active ? 'השבת' : 'הפעל'}
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => deleteKey(k.id)}>
                          מחק
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
