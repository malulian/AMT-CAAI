import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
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

const workTypeLabels = {
  installation: 'התקנה', maintenance: 'תחזוקה', repair: 'תיקון',
  inspection: 'בדיקה', consultation: 'ייעוץ', emergency: 'חירום', other: 'אחר',
}

export default function ExportPage() {
  const [searchParams] = useSearchParams()
  const [records, setRecords] = useState([])
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [orientation, setOrientation] = useState('portrait')
  const [pageSize, setPageSize] = useState('A4')
  const [search, setSearch] = useState('')
  const [workType, setWorkType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    fetchRecords()
    supabase.from('profiles').select('*').single().then(({ data }) => setProfile(data))
  }, [])

  useEffect(() => {
    const idsParam = searchParams.get('ids')
    if (idsParam) setSelectedIds(new Set(idsParam.split(',').map(Number)))
  }, [searchParams])

  const fetchRecords = async () => {
    let query = supabase.from('records').select('*').order('record_date', { ascending: false }).limit(500)
    if (workType) query = query.eq('work_type', workType)
    if (dateFrom) query = query.gte('record_date', dateFrom)
    if (dateTo) query = query.lte('record_date', dateTo)
    if (search) {
      query = query.or(`client_name.ilike.%${search}%,client_address.ilike.%${search}%,equipment_type.ilike.%${search}%,site_name.ilike.%${search}%`)
    }
    const { data } = await query
    setRecords(data || [])
    setLoading(false)
  }

  const handleSearch = (e) => { e.preventDefault(); setLoading(true); fetchRecords() }

  const toggleSelect = (id) => {
    setSelectedIds(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }
  const toggleSelectAll = () => {
    if (selectedIds.size === records.length) setSelectedIds(new Set())
    else setSelectedIds(new Set(records.map(r => r.id)))
  }

  const formatDate = (d) => {
    if (!d) return '-'
    return new Date(d).toLocaleDateString('he-IL')
  }

  // Generate print-ready HTML locally and trigger print
  const handleExport = () => {
    if (selectedIds.size === 0) { alert('בחר לפחות רשומה אחת'); return }
    setExporting(true)

    const selected = records.filter(r => selectedIds.has(r.id))
    const isLandscape = orientation === 'landscape'

    const html = `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="UTF-8">
<title>לוגבוק טכנאים</title>
<style>
  @page { size: ${pageSize} ${orientation}; margin: 15mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, 'Heebo', sans-serif; font-size: 11pt; direction: rtl; color: #1e293b; }
  .page { page-break-after: always; padding: 10mm 0; }
  .page:last-child { page-break-after: auto; }
  h1 { font-size: 22pt; text-align: center; margin-bottom: 8px; color: #2563eb; }
  h2 { font-size: 14pt; text-align: center; margin-bottom: 16px; color: #475569; }
  h3 { font-size: 12pt; margin-bottom: 8px; color: #2563eb; border-bottom: 2px solid #2563eb; padding-bottom: 4px; }
  .profile-info { text-align: center; font-size: 11pt; color: #475569; margin-bottom: 4px; }
  .record-header { text-align: center; margin-bottom: 16px; }
  .record-header .id { font-size: 16pt; font-weight: bold; }
  .record-header .type { font-size: 12pt; color: #475569; }
  .section { margin-bottom: 14px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; }
  .field { margin-bottom: 4px; }
  .field-label { font-weight: bold; color: #475569; }
  .full-width { grid-column: 1 / -1; }
  .signatures { display: flex; justify-content: space-between; margin-top: 20px; padding-top: 12px; border-top: 2px solid #e2e8f0; }
  .sig-block { text-align: center; width: 45%; }
  .sig-label { font-weight: bold; margin-bottom: 4px; }
  .sig-img { max-width: 180px; max-height: 80px; }
  .sig-line { border-top: 1px solid #000; width: 200px; margin: 60px auto 4px; }
  .footer { text-align: center; font-size: 9pt; color: #94a3b8; margin-top: 20px; }
</style>
</head>
<body>
<div class="page">
  <div style="display:flex;flex-direction:column;justify-content:center;min-height:60vh;">
    <h1>לוגבוק טכנאים</h1>
    <h2>Technician Logbook</h2>
    ${profile ? [
      profile.full_name ? `<p class="profile-info">שם: ${profile.full_name}</p>` : '',
      profile.license_number ? `<p class="profile-info">מס' רישיון: ${profile.license_number}</p>` : '',
      profile.company_name ? `<p class="profile-info">חברה: ${profile.company_name}</p>` : '',
      profile.phone ? `<p class="profile-info">טלפון: ${profile.phone}</p>` : '',
      profile.email ? `<p class="profile-info">דוא"ל: ${profile.email}</p>` : '',
      profile.signature_image ? `<div style="text-align:center;margin-top:20px;"><img src="${profile.signature_image}" class="sig-img" /></div>` : '',
    ].join('') : ''}
    <p class="footer" style="margin-top:30px;">הופק בתאריך: ${new Date().toLocaleDateString('he-IL')}</p>
  </div>
</div>
${selected.map((rec, i) => `
<div class="page">
  <div class="record-header">
    <div class="id">רשומה #${rec.id} — ${formatDate(rec.record_date)}</div>
    <div class="type">${workTypeLabels[rec.work_type] || rec.work_type || ''}</div>
  </div>
  <div class="section"><h3>פרטי לקוח</h3><div class="grid">
    <div class="field"><span class="field-label">שם: </span>${rec.client_name || '-'}</div>
    <div class="field"><span class="field-label">טלפון: </span>${rec.client_phone || '-'}</div>
    <div class="field"><span class="field-label">כתובת: </span>${rec.client_address || '-'} ${rec.client_city || ''}</div>
    <div class="field"><span class="field-label">אתר: </span>${rec.site_name || '-'}</div>
  </div></div>
  <div class="section"><h3>פרטי ציוד</h3><div class="grid">
    <div class="field"><span class="field-label">סוג: </span>${rec.equipment_type || '-'}</div>
    <div class="field"><span class="field-label">יצרן: </span>${rec.equipment_manufacturer || '-'}</div>
    <div class="field"><span class="field-label">דגם: </span>${rec.equipment_model || '-'}</div>
    <div class="field"><span class="field-label">מספר סידורי: </span>${rec.equipment_serial || '-'}</div>
  </div></div>
  <div class="section"><h3>פרטי עבודה</h3><div class="grid">
    <div class="field"><span class="field-label">שעות: </span>${rec.start_time || '-'} — ${rec.end_time || '-'}</div>
    <div class="field"><span class="field-label">סטטוס: </span>${rec.status === 'completed' ? 'הושלם' : rec.status === 'pending' ? 'ממתין' : rec.status || '-'}</div>
    <div class="field full-width"><span class="field-label">תיאור: </span>${rec.work_description || '-'}</div>
    <div class="field full-width"><span class="field-label">חלקים: </span>${rec.parts_used || '-'}</div>
  </div></div>
  ${rec.refrigerant_type || rec.refrigerant_amount ? `<div class="section"><h3>גז קירור</h3><div class="grid">
    <div class="field"><span class="field-label">סוג: </span>${rec.refrigerant_type || '-'}</div>
    <div class="field"><span class="field-label">כמות: </span>${rec.refrigerant_amount || 0} ק"ג</div>
    <div class="field"><span class="field-label">פעולה: </span>${rec.refrigerant_action || '-'}</div>
  </div></div>` : ''}
  ${rec.findings ? `<div class="section"><h3>ממצאים</h3><p>${rec.findings}</p></div>` : ''}
  ${rec.recommendations ? `<div class="section"><h3>המלצות</h3><p>${rec.recommendations}</p></div>` : ''}
  ${rec.next_service_date ? `<p><span class="field-label">טיפול הבא: </span>${formatDate(rec.next_service_date)}</p>` : ''}
  <div class="signatures">
    <div class="sig-block"><div class="sig-label">חתימת טכנאי</div>${rec.signature_image ? `<img src="${rec.signature_image}" class="sig-img" />` : '<div class="sig-line"></div>'}</div>
    <div class="sig-block"><div class="sig-label">חתימת לקוח</div>${rec.client_signature ? `<img src="${rec.client_signature}" class="sig-img" />` : '<div class="sig-line"></div>'}</div>
  </div>
  <div class="footer">עמוד ${i + 2} | הופק: ${new Date().toLocaleDateString('he-IL')}</div>
</div>`).join('')}
</body></html>`

    const printWindow = window.open('', '_blank')
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.onload = () => {
      printWindow.print()
      setExporting(false)
    }
    // Fallback if onload doesn't fire
    setTimeout(() => setExporting(false), 3000)
  }

  return (
    <div>
      <div className="page-header"><h1>ייצוא רשומות</h1></div>

      <div className="card">
        <h3 style={{ marginBottom: 16 }}>הגדרות ייצוא</h3>
        <div className="form-row">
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
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 12 }}>
          הייצוא יפתח חלון הדפסה — משם תוכל לשמור כ-PDF או להדפיס ישירות.
        </p>
        <button className="btn btn-primary btn-lg" onClick={handleExport} disabled={exporting || selectedIds.size === 0}>
          {exporting ? <><span className="spinner"></span> מייצא...</> : `הדפס / שמור PDF (${selectedIds.size} רשומות)`}
        </button>
      </div>

      <div className="card">
        <form onSubmit={handleSearch} className="search-bar">
          <input type="text" placeholder="חיפוש..." value={search} onChange={e => setSearch(e.target.value)} />
          <select value={workType} onChange={e => setWorkType(e.target.value)}>
            {Object.entries(WORK_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <button type="submit" className="btn btn-primary">סנן</button>
        </form>
      </div>

      {loading ? (
        <div className="loading-page"><div className="spinner"></div></div>
      ) : records.length === 0 ? (
        <div className="card empty-state"><h3>אין רשומות</h3><p>צור רשומות כדי לייצא אותן</p></div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{selectedIds.size} מתוך {records.length} רשומות נבחרו</span>
            <button className="btn btn-secondary btn-sm" onClick={toggleSelectAll}>{selectedIds.size === records.length ? 'בטל הכל' : 'בחר הכל'}</button>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th className="checkbox-cell"><input type="checkbox" checked={selectedIds.size === records.length && records.length > 0} onChange={toggleSelectAll} /></th>
                  <th>#</th><th>תאריך</th><th>לקוח</th><th>סוג עבודה</th><th>ציוד</th><th>חתימה</th>
                </tr>
              </thead>
              <tbody>
                {records.map(r => (
                  <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => toggleSelect(r.id)}>
                    <td className="checkbox-cell" onClick={e => e.stopPropagation()}><input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelect(r.id)} /></td>
                    <td>{r.id}</td>
                    <td>{formatDate(r.record_date)}</td>
                    <td>{r.client_name || '-'}</td>
                    <td>{WORK_TYPES[r.work_type] || r.work_type || '-'}</td>
                    <td>{r.equipment_type || '-'}</td>
                    <td>{r.signed ? <span className="badge badge-success">חתום</span> : <span className="badge badge-warning">לא חתום</span>}</td>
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
