import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../utils/supabase'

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

const PAGE_SIZE = 50

const SORTABLE_COLUMNS = [
  { key: 'id', label: '#' },
  { key: 'record_date', label: 'תאריך' },
  { key: 'client_name', label: 'לקוח' },
  { key: 'site_name', label: 'אתר' },
  { key: 'work_type', label: 'סוג עבודה' },
  { key: 'equipment_type', label: 'ציוד' },
  { key: 'status', label: 'סטטוס' },
]

function SortIcon({ column, sortBy, sortDir }) {
  if (sortBy !== column) return <span className="sort-icon sort-icon-inactive">⇅</span>
  return <span className="sort-icon">{sortDir === 'asc' ? '▲' : '▼'}</span>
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
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState('record_date')
  const [sortDir, setSortDir] = useState('desc')

  const pages = Math.ceil(total / PAGE_SIZE)

  const fetchRecords = async (p = 1, col = sortBy, dir = sortDir) => {
    setLoading(true)
    const from = (p - 1) * PAGE_SIZE
    const to = from + PAGE_SIZE - 1

    let query = supabase
      .from('records')
      .select('*', { count: 'exact' })
      .order(col, { ascending: dir === 'asc' })
      .range(from, to)

    if (workType) query = query.eq('work_type', workType)
    if (dateFrom) query = query.gte('record_date', dateFrom)
    if (dateTo) query = query.lte('record_date', dateTo)
    if (search) {
      query = query.or(
        `client_name.ilike.%${search}%,client_address.ilike.%${search}%,client_city.ilike.%${search}%,equipment_type.ilike.%${search}%,work_description.ilike.%${search}%,site_name.ilike.%${search}%`
      )
    }

    const { data, count, error } = await query
    if (!error) {
      setRecords(data || [])
      setTotal(count || 0)
      setPage(p)
    }
    setLoading(false)
  }

  useEffect(() => { fetchRecords() }, [])

  const handleSort = (column) => {
    let newDir = 'asc'
    if (sortBy === column && sortDir === 'asc') newDir = 'desc'
    setSortBy(column)
    setSortDir(newDir)
    fetchRecords(1, column, newDir)
  }

  const handleSearch = (e) => {
    e.preventDefault()
    setSelectedIds(new Set())
    fetchRecords()
  }

  const handleDelete = async (id) => {
    if (!confirm('האם למחוק את הרשומה?')) return
    const { error } = await supabase.from('records').delete().eq('id', id)
    if (!error) fetchRecords(page)
    else alert(error.message)
  }

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(`האם למחוק ${selectedIds.size} רשומות?`)) return
    const { error } = await supabase.from('records').delete().in('id', [...selectedIds])
    if (!error) { setSelectedIds(new Set()); fetchRecords() }
    else alert(error.message)
  }

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === records.length) setSelectedIds(new Set())
    else setSelectedIds(new Set(records.map(r => r.id)))
  }

  const formatDate = (d) => d ? new Date(d).toLocaleDateString('he-IL') : '-'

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
          <Link to="/records/new" className="btn btn-primary">+ רשומה חדשה</Link>
        </div>
      </div>

      <div className="card">
        <form onSubmit={handleSearch} className="search-bar">
          <input type="text" placeholder="חיפוש לפי שם לקוח, כתובת, ציוד..." value={search} onChange={e => setSearch(e.target.value)} />
          <select value={workType} onChange={e => setWorkType(e.target.value)}>
            {Object.entries(WORK_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <button type="submit" className="btn btn-primary">חפש</button>
          <button type="button" className="btn btn-secondary" onClick={() => { setSearch(''); setWorkType(''); setDateFrom(''); setDateTo(''); setTimeout(() => fetchRecords(), 0) }}>נקה</button>
        </form>
      </div>

      {loading ? (
        <div className="loading-page"><div className="spinner"></div></div>
      ) : records.length === 0 ? (
        <div className="card empty-state">
          <h3>אין רשומות</h3>
          <p>צור רשומה חדשה כדי להתחיל</p>
          <Link to="/records/new" className="btn btn-primary" style={{ marginTop: 16 }}>+ רשומה חדשה</Link>
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: 0 }}>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th className="checkbox-cell"><input type="checkbox" checked={selectedIds.size === records.length && records.length > 0} onChange={toggleSelectAll} /></th>
                    {SORTABLE_COLUMNS.map(col => (
                      <th key={col.key} className="sortable-th" onClick={() => handleSort(col.key)}>
                        {col.label} <SortIcon column={col.key} sortBy={sortBy} sortDir={sortDir} />
                      </th>
                    ))}
                    <th>חתימה</th>
                    <th>פעולות</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map(r => (
                    <tr key={r.id}>
                      <td className="checkbox-cell"><input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelect(r.id)} /></td>
                      <td>{r.id}</td>
                      <td>{formatDate(r.record_date)}</td>
                      <td>{r.client_name || '-'}</td>
                      <td>{r.site_name || '-'}</td>
                      <td><span className="badge badge-info">{WORK_TYPES[r.work_type] || r.work_type || '-'}</span></td>
                      <td>{r.equipment_type || '-'}</td>
                      <td><span className={`badge ${r.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>{r.status === 'completed' ? 'הושלם' : r.status === 'pending' ? 'ממתין' : r.status}</span></td>
                      <td>{r.signed ? <span className="badge badge-success">חתום</span> : <span className="badge badge-warning">לא חתום</span>}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/records/${r.id}/edit`)}>עריכה</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r.id)}>מחק</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {pages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
              <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => fetchRecords(page - 1)}>הקודם</button>
              <span style={{ padding: '6px 12px', fontSize: 14 }}>עמוד {page} מתוך {pages} ({total} רשומות)</span>
              <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => fetchRecords(page + 1)}>הבא</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
