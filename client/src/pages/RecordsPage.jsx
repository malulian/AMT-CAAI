import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../utils/supabase'
import { useLang } from '../context/LanguageContext'
import { t } from '../utils/t'

const WORK_TYPES = {
  '': 'הכל',
  'scheduled_maintenance': 'Scheduled Maintenance',
  'unscheduled_maintenance': 'Unscheduled Maintenance',
  'inspection': 'Inspection',
  'repair': 'Repair',
  'modification': 'Modification / STC',
  'overhaul': 'Overhaul',
  'troubleshooting': 'Troubleshooting',
  'component_replacement': 'Component Replacement',
  'airworthiness_directive': 'Airworthiness Directive (AD)',
  'service_bulletin': 'Service Bulletin (SB)',
  'ground_run': 'Ground Run / Engine Run-up',
  'ferry_flight': 'Ferry Flight Preparation',
  'return_to_service': 'Return to Service (RTS)',
  'other': 'Other',
  // Legacy
  'installation': 'התקנה',
  'maintenance': 'תחזוקה',
  'consultation': 'ייעוץ',
  'emergency': 'חירום',
}

const PAGE_SIZE = 50

function SortIcon({ column, sortBy, sortDir }) {
  if (sortBy !== column) return <span style={{ color: '#cbd5e1', marginRight: 4 }}>⇅</span>
  return <span style={{ marginRight: 4 }}>{sortDir === 'asc' ? '▲' : '▼'}</span>
}

export default function RecordsPage() {
  const { lang } = useLang()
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

  const SORTABLE_COLUMNS = [
    { key: 'id', label: '#' },
    { key: 'record_date', label: t('records.date', lang) },
    { key: 'equipment_type', label: 'Aircraft Type' },
    { key: 'equipment_serial', label: 'Aircraft Reg.' },
    { key: 'work_type', label: 'Activity Type' },
    { key: 'site_name', label: 'Job No.' },
  ]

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
        `equipment_type.ilike.%${search}%,equipment_serial.ilike.%${search}%,equipment_manufacturer.ilike.%${search}%,equipment_model.ilike.%${search}%,site_name.ilike.%${search}%,work_description.ilike.%${search}%`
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
    const newDir = sortBy === column && sortDir === 'asc' ? 'desc' : 'asc'
    setSortBy(column)
    setSortDir(newDir)
    fetchRecords(1, column, newDir)
  }

  const handleSearch = (e) => {
    e.preventDefault()
    setSelectedIds(new Set())
    fetchRecords(1, sortBy, sortDir)
  }

  const handleDelete = async (id) => {
    if (!confirm(t('records.confirmDelete', lang))) return
    const { error } = await supabase.from('records').delete().eq('id', id)
    if (!error) fetchRecords(page)
    else alert(error.message)
  }

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(t('records.confirmBatchDelete', lang).replace('{count}', selectedIds.size))) return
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
        <h1>{t('records.title', lang)}</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          {selectedIds.size > 0 && (
            <>
              <button className="btn btn-danger btn-sm" onClick={handleBatchDelete}>
                {t('records.deleteCount', lang)} ({selectedIds.size})
              </button>
              <Link
                to={`/export?ids=${[...selectedIds].join(',')}`}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                {t('records.exportSelected', lang)}
              </Link>
            </>
          )}
          <Link to="/records/new" className="btn btn-primary">{t('records.newRecord', lang)}</Link>
        </div>
      </div>

      <div className="card">
        <form onSubmit={handleSearch} className="search-bar">
          <input type="text" placeholder={t('records.searchPlaceholder', lang)} value={search} onChange={e => setSearch(e.target.value)} />
          <select value={workType} onChange={e => setWorkType(e.target.value)}>
            {Object.entries(WORK_TYPES).map(([k, v]) => <option key={k} value={k}>{k === '' ? t('records.all', lang) : v}</option>)}
          </select>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <button type="submit" className="btn btn-primary">{t('btn.search', lang)}</button>
          <button type="button" className="btn btn-secondary" onClick={() => {
            setSearch(''); setWorkType(''); setDateFrom(''); setDateTo('')
            setTimeout(() => fetchRecords(1, sortBy, sortDir), 0)
          }}>{t('btn.clear', lang)}</button>
        </form>
      </div>

      {loading ? (
        <div className="loading-page"><div className="spinner"></div></div>
      ) : records.length === 0 ? (
        <div className="card empty-state">
          <h3>{t('records.empty', lang)}</h3>
          <p>{t('records.emptyDesc', lang)}</p>
          <Link to="/records/new" className="btn btn-primary" style={{ marginTop: 16 }}>{t('records.newRecord', lang)}</Link>
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: 0 }}>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th className="checkbox-cell">
                      <input type="checkbox" checked={selectedIds.size === records.length && records.length > 0} onChange={toggleSelectAll} />
                    </th>
                    {SORTABLE_COLUMNS.map(col => (
                      <th
                        key={col.key}
                        onClick={() => handleSort(col.key)}
                        style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
                      >
                        {col.label}
                        <SortIcon column={col.key} sortBy={sortBy} sortDir={sortDir} />
                      </th>
                    ))}
                    <th>{t('records.signature', lang)}</th>
                    <th>{t('records.actions', lang)}</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map(r => (
                    <tr key={r.id}>
                      <td className="checkbox-cell">
                        <input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelect(r.id)} />
                      </td>
                      <td>{r.id}</td>
                      <td>{formatDate(r.record_date)}</td>
                      <td>{r.equipment_type || [r.equipment_manufacturer, r.equipment_model].filter(Boolean).join(' ') || '-'}</td>
                      <td>{r.equipment_serial || '-'}</td>
                      <td><span className="badge badge-info">{WORK_TYPES[r.work_type] || r.work_type || '-'}</span></td>
                      <td>{r.site_name || '-'}</td>
                      <td>{r.signed ? <span className="badge badge-success">{t('records.signed', lang)}</span> : <span className="badge badge-warning">{t('records.unsigned', lang)}</span>}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/records/${r.id}/edit`)}>{t('btn.edit', lang)}</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r.id)}>{t('btn.delete', lang)}</button>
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
              <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => fetchRecords(page - 1)}>{t('btn.previous', lang)}</button>
              <span style={{ padding: '6px 12px', fontSize: 14 }}>{t('records.page', lang)} {page} {t('records.of', lang)} {pages} ({total} {t('records.recordsCount', lang)})</span>
              <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => fetchRecords(page + 1)}>{t('btn.next', lang)}</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
