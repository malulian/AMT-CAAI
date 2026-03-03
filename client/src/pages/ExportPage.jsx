import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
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

export default function ExportPage() {
  const [searchParams] = useSearchParams()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [orientation, setOrientation] = useState('portrait')
  const [pageSize, setPageSize] = useState('A4')
  const [format, setFormat] = useState('pdf')
  const [search, setSearch] = useState('')
  const [workType, setWorkType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    fetchRecords()
  }, [])

  useEffect(() => {
    const idsParam = searchParams.get('ids')
    if (idsParam) {
      setSelectedIds(new Set(idsParam.split(',').map(Number)))
    }
  }, [searchParams])

  const fetchRecords = async () => {
    try {
      const params = { limit: 500 }
      if (search) params.search = search
      if (workType) params.work_type = workType
      if (dateFrom) params.date_from = dateFrom
      if (dateTo) params.date_to = dateTo

      const res = await api.get('/records', params)
      setRecords(res.data.records)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    setLoading(true)
    fetchRecords()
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

  const handleExport = async () => {
    if (selectedIds.size === 0) {
      alert('בחר לפחות רשומה אחת')
      return
    }

    setExporting(true)
    try {
      if (format === 'csv') {
        // CSV export - client side
        const selectedRecords = records.filter(r => selectedIds.has(r.id))
        const headers = ['#', 'תאריך', 'לקוח', 'טלפון', 'כתובת', 'עיר', 'אתר', 'סוג עבודה', 'ציוד', 'יצרן', 'דגם', 'תיאור', 'ממצאים', 'המלצות', 'סטטוס']
        const csvRows = [
          headers.join(','),
          ...selectedRecords.map(r => [
            r.id, r.record_date, r.client_name, r.client_phone, r.client_address, r.client_city,
            r.site_name, WORK_TYPES[r.work_type] || r.work_type, r.equipment_type,
            r.equipment_manufacturer, r.equipment_model, r.work_description,
            r.findings, r.recommendations, r.status
          ].map(v => `"${(v || '').toString().replace(/"/g, '""')}"`).join(','))
        ]
        const bom = '\uFEFF'
        const blob = new Blob([bom + csvRows.join('\n')], { type: 'text/csv;charset=utf-8' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'logbook.csv'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.URL.revokeObjectURL(url)
      } else {
        // Print export (PDF) - opens print dialog
        await api.post('/export/pdf', {
          record_ids: [...selectedIds],
          orientation,
          page_size: pageSize
        })
      }
    } catch (err) {
      alert(err.message || 'שגיאה בייצוא')
    } finally {
      setExporting(false)
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '-'
    return new Date(dateStr).toLocaleDateString('he-IL')
  }

  return (
    <div>
      <div className="page-header">
        <h1>ייצוא רשומות</h1>
      </div>

      {/* Export Settings */}
      <div className="card">
        <h3 style={{ marginBottom: 16 }}>הגדרות ייצוא</h3>
        <div className="form-row">
          <div className="form-group">
            <label>פורמט</label>
            <select value={format} onChange={e => setFormat(e.target.value)}>
              <option value="pdf">PDF (הדפסה)</option>
              <option value="csv">CSV (אקסל)</option>
            </select>
          </div>
          <div className="form-group">
            <label>כיוון הדפסה</label>
            <select value={orientation} onChange={e => setOrientation(e.target.value)}>
              <option value="portrait">לאורך (Portrait)</option>
              <option value="landscape">לרוחב (Landscape)</option>
            </select>
          </div>
          <div className="form-group">
            <label>גודל דף</label>
            <select value={pageSize} onChange={e => setPageSize(e.target.value)}>
              <option value="A4">A4</option>
              <option value="A3">A3</option>
              <option value="Letter">Letter</option>
              <option value="Legal">Legal</option>
            </select>
          </div>
        </div>
        <button
          className="btn btn-primary btn-lg"
          onClick={handleExport}
          disabled={exporting || selectedIds.size === 0}
        >
          {exporting ? (
            <><span className="spinner"></span> מייצא...</>
          ) : (
            `ייצא ${selectedIds.size} רשומות (${format === 'pdf' ? 'PDF' : 'CSV'})`
          )}
        </button>
      </div>

      {/* Filter */}
      <div className="card">
        <form onSubmit={handleSearch} className="search-bar">
          <input
            type="text"
            placeholder="חיפוש..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select value={workType} onChange={e => setWorkType(e.target.value)}>
            {Object.entries(WORK_TYPES).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <button type="submit" className="btn btn-primary">סנן</button>
        </form>
      </div>

      {/* Records Selection */}
      {loading ? (
        <div className="loading-page"><div className="spinner"></div></div>
      ) : records.length === 0 ? (
        <div className="card empty-state">
          <h3>אין רשומות</h3>
          <p>צור רשומות כדי לייצא אותן</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              {selectedIds.size} מתוך {records.length} רשומות נבחרו
            </span>
            <button className="btn btn-secondary btn-sm" onClick={toggleSelectAll}>
              {selectedIds.size === records.length ? 'בטל הכל' : 'בחר הכל'}
            </button>
          </div>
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
                  <th>סוג עבודה</th>
                  <th>ציוד</th>
                  <th>חתימה</th>
                </tr>
              </thead>
              <tbody>
                {records.map(record => (
                  <tr key={record.id} style={{ cursor: 'pointer' }} onClick={() => toggleSelect(record.id)}>
                    <td className="checkbox-cell" onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(record.id)}
                        onChange={() => toggleSelect(record.id)}
                      />
                    </td>
                    <td>{record.id}</td>
                    <td>{formatDate(record.record_date)}</td>
                    <td>{record.client_name || '-'}</td>
                    <td>{WORK_TYPES[record.work_type] || record.work_type || '-'}</td>
                    <td>{record.equipment_type || '-'}</td>
                    <td>
                      {record.signed ? (
                        <span className="badge badge-success">חתום</span>
                      ) : (
                        <span className="badge badge-warning">לא חתום</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
