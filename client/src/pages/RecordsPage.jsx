import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../utils/api'

const WORK_TYPES = {
  '': 'הכל',
  'installation': 'התקנה',
  'maintenance': 'תחזוקה',
  'repair': 'תיקון',
  'inspection': 'בדיקה',
  'consultation': 'ייעוץ',
  'emergency': 'חירום',
  'other': 'אחר'
}

export default function RecordsPage() {
  const navigate = useNavigate()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [workType, setWorkType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 })

  const fetchRecords = async (page = 1) => {
    setLoading(true)
    try {
      const params = { page, limit: 50 }
      if (search) params.search = search
      if (workType) params.work_type = workType
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo

      const res = await api.get('/records', params)
      setRecords(res.data.records)
      setPagination(res.data.pagination)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRecords()
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    setSelectedIds(new Set())
    fetchRecords()
  }

  const handleDelete = async (id) => {
    if (!confirm('האם למחוק את הרשומה?')) return
    try {
      await api.delete(`/records/${id}`)
      fetchRecords(pagination.page)
    } catch (err) {
      alert(err.message)
    }
  }

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(`האם למחוק ${selectedIds.size} רשומות?`)) return
    try {
      await api.post('/records/batch-delete', { ids: [...selectedIds] })
      setSelectedIds(new Set())
      fetchRecords()
    } catch (err) {
      alert(err.message)
    }
  }

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === records.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(records.map(r => r.id)))
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '-'
    return new Date(dateStr).toLocaleDateString('he-IL')
  }

  return (
    <div>
      <div className="page-header">
        <h1>רשומות עבודה</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          {selectedIds.size > 0 && (
            <>
              <button className="btn btn-danger btn-sm" onClick={handleBatchDelete}>
                מחק ({selectedIds.size})
              </button>
              <Link
                to={`/export?ids=${[...selectedIds].join(',')}`}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                ייצוא נבחרים
              </Link>
            </>
          )}
          <Link to="/records/new" className="btn btn-primary">
            + רשומה חדשה
          </Link>
        </div>
      </div>

      <div className="card">
        <form onSubmit={handleSearch} className="search-bar">
          <input
            type="text"
            placeholder="חיפוש לפי שם לקוח, כתובת, ציוד..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select value={workType} onChange={e => setWorkType(e.target.value)}>
            {Object.entries(WORK_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            placeholder="מתאריך"
          />
          <input
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            placeholder="עד תאריך"
          />
          <button type="submit" className="btn btn-primary">חפש</button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSearch('')
              setWorkType('')
              setDateFrom('')
              setDateTo('')
              setTimeout(() => fetchRecords(), 0)
            }}
          >
            נקה
          </button>
        </form>
      </div>

      {loading ? (
        <div className="loading-page"><div className="spinner"></div></div>
      ) : records.length === 0 ? (
        <div className="card empty-state">
          <h3>אין רשומות</h3>
          <p>צור רשומה חדשה כדי להתחיל</p>
          <Link to="/records/new" className="btn btn-primary" style={{ marginTop: 16 }}>
            + רשומה חדשה
          </Link>
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: 0 }}>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th className="checkbox-cell">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === records.length && records.length > 0}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th>#</th>
                    <th>תאריך</th>
                    <th>לקוח</th>
                    <th>אתר</th>
                    <th>סוג עבודה</th>
                    <th>ציוד</th>
                    <th>סטטוס</th>
                    <th>חתימה</th>
                    <th>פעולות</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map(record => (
                    <tr key={record.id}>
                      <td className="checkbox-cell">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(record.id)}
                          onChange={() => toggleSelect(record.id)}
                        />
                      </td>
                      <td>{record.id}</td>
                      <td>{formatDate(record.record_date)}</td>
                      <td>{record.client_name || '-'}</td>
                      <td>{record.site_name || '-'}</td>
                      <td>
                        <span className="badge badge-info">
                          {WORK_TYPES[record.work_type] || record.work_type || '-'}
                        </span>
                      </td>
                      <td>{record.equipment_type || '-'}</td>
                      <td>
                        <span className={`badge ${record.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                          {record.status === 'completed' ? 'הושלם' : record.status === 'pending' ? 'ממתין' : record.status}
                        </span>
                      </td>
                      <td>
                        {record.signed ? (
                          <span className="badge badge-success">חתום</span>
                        ) : (
                          <span className="badge badge-warning">לא חתום</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => navigate(`/records/${record.id}/edit`)}
                          >
                            עריכה
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(record.id)}
                          >
                            מחק
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {pagination.pages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchRecords(pagination.page - 1)}
              >
                הקודם
              </button>
              <span style={{ padding: '6px 12px', fontSize: 14 }}>
                עמוד {pagination.page} מתוך {pagination.pages} ({pagination.total} רשומות)
              </span>
              <button
                className="btn btn-secondary btn-sm"
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchRecords(pagination.page + 1)}
              >
                הבא
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
