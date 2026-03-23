import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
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

const STORAGE_KEY_ORGS = 'amt_maintenance_orgs'
const STORAGE_KEY_LICENSE_CATS = 'amt_license_categories'

const LICENSE_LABELS = {
  'A':           'A — Airframe & Powerplant',
  'B1.1':        'B1.1 — Turbine Aeroplane',
  'B1.2':        'B1.2 — Piston Aeroplane',
  'B1.3':        'B1.3 — Turbine Helicopter',
  'B1.4':        'B1.4 — Piston Helicopter',
  'B2':          'B2 — Avionics',
  'B3':          'B3 — Light Aircraft (ELA)',
  'C':           'C — Base Maintenance',
  'engine_il':   'גוף מנוע — רת"א ישראל',
  'avionics_il': 'אוויוניקה — רת"א ישראל',
}

function smartAircraftGroup(equipmentType) {
  if (!equipmentType) return 'לא מוגדר'
  const m = equipmentType.trim().match(/^(.*?\d+)[A-Za-z]*$/)
  return m ? m[1].trim() : equipmentType.trim()
}

export default function ExportPage() {
  const { lang } = useLang()
  const [searchParams] = useSearchParams()
  const [records, setRecords] = useState([])
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [exportSort, setExportSort] = useState('record_date-asc')
  const [groupBy, setGroupBy] = useState('none')
  const [search, setSearch] = useState('')
  const [workType, setWorkType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [tableSortBy, setTableSortBy] = useState('record_date')
  const [tableSortDir, setTableSortDir] = useState('desc')
  const [orientation, setOrientation] = useState('landscape')
  const [pageSize, setPageSize] = useState('A4')
  const [includeSupervisorsPage, setIncludeSupervisorsPage] = useState(false)
  const [includeSummaryPage, setIncludeSummaryPage] = useState(true)

  const SORT_OPTIONS = [
    { value: 'record_date-asc',  label: t('sort.dateAsc', lang) },
    { value: 'record_date-desc', label: t('sort.dateDesc', lang) },
    { value: 'equipment_type-asc', label: t('sort.aircraftAsc', lang) },
    { value: 'id-asc',  label: t('sort.idAsc', lang) },
    { value: 'id-desc', label: t('sort.idDesc', lang) },
  ]

  const GROUP_OPTIONS = [
    { value: 'none', label: t('group.none', lang) },
    { value: 'equipment_smart', label: t('group.equipmentSmart', lang) },
    { value: 'equipment_type', label: t('group.equipmentType', lang) },
    { value: 'work_type', label: t('group.workType', lang) },
  ]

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
      query = query.or(`client_name.ilike.%${search}%,equipment_type.ilike.%${search}%,site_name.ilike.%${search}%,equipment_serial.ilike.%${search}%`)
    }
    const { data } = await query
    setRecords(data || [])
    setLoading(false)
  }

  const handleSearch = (e) => { e.preventDefault(); setLoading(true); fetchRecords() }

  const toggleSelect = (id) => {
    setSelectedIds(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  const getSortedRecords = () => {
    return [...records].sort((a, b) => {
      let va = a[tableSortBy] ?? ''; let vb = b[tableSortBy] ?? ''
      if (tableSortBy === 'id') { va = Number(va); vb = Number(vb) }
      else { va = String(va).toLowerCase(); vb = String(vb).toLowerCase() }
      if (va < vb) return tableSortDir === 'asc' ? -1 : 1
      if (va > vb) return tableSortDir === 'asc' ? 1 : -1
      return 0
    })
  }

  const toggleSelectAll = () => {
    const visible = getSortedRecords()
    if (selectedIds.size === visible.length) setSelectedIds(new Set())
    else setSelectedIds(new Set(visible.map(r => r.id)))
  }

  const handleTableSort = (col) => {
    if (tableSortBy === col) setTableSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setTableSortBy(col); setTableSortDir('asc') }
  }

  const formatDate = (d) => d ? new Date(d).toLocaleDateString('he-IL') : '-'

  const getAircraftType = (rec) => {
    if (rec.equipment_type) return rec.equipment_type
    return [rec.equipment_manufacturer, rec.equipment_model].filter(Boolean).join(' ') || '-'
  }

  const sortForExport = (recs) => {
    const [col, dir] = exportSort.split('-')
    return [...recs].sort((a, b) => {
      let va = a[col] ?? ''; let vb = b[col] ?? ''
      if (col === 'id') { va = Number(va); vb = Number(vb) }
      else { va = String(va).toLowerCase(); vb = String(vb).toLowerCase() }
      if (va < vb) return dir === 'asc' ? -1 : 1
      if (va > vb) return dir === 'asc' ? 1 : -1
      return 0
    })
  }

  const groupForExport = (recs) => {
    if (groupBy === 'none') return [{ title: null, records: recs }]
    const map = new Map()
    for (const rec of recs) {
      let key
      const aircraftType = getAircraftType(rec)
      if (groupBy === 'equipment_smart') key = smartAircraftGroup(aircraftType)
      else if (groupBy === 'equipment_type') key = aircraftType
      else if (groupBy === 'work_type') key = WORK_TYPES[rec.work_type] || rec.work_type || 'אחר'
      else key = rec[groupBy] || 'לא מוגדר'
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(rec)
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, 'he')).map(([title, records]) => ({ title, records }))
  }

  const buildSummaryPage = (selected, groups, profile) => {
    const total = selected.length
    const signedCount = selected.filter(r => r.signature_image).length
    const supervisedCount = selected.filter(r => r.client_signature).length

    const dates = selected.map(r => r.record_date).filter(Boolean).sort()
    const earliest = dates[0] ? new Date(dates[0]).toLocaleDateString('he-IL') : '-'
    const latest = dates[dates.length - 1] ? new Date(dates[dates.length - 1]).toLocaleDateString('he-IL') : '-'

    const aircraftMap = new Map()
    for (const rec of selected) {
      const type = getAircraftType(rec)
      aircraftMap.set(type, (aircraftMap.get(type) || 0) + 1)
    }
    const aircraftRows = [...aircraftMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([type, count]) => `<tr><td style="font-weight:600;">${type}</td><td style="text-align:center;">${count}</td><td style="text-align:center;">${((count / total) * 100).toFixed(1)}%</td></tr>`)
      .join('')

    const uniqueAircraft = aircraftMap.size

    return `
<div class="summary-page">
  <div class="summary-title">סיכום</div>
  <div class="summary-subtitle">Summary of Recorded Maintenance Activities</div>

  <div class="summary-stat-grid">
    <div class="summary-stat-box">
      <div class="summary-stat-value">${total}</div>
      <div class="summary-stat-label">סה"כ רשומות<br/>Total Records</div>
    </div>
    <div class="summary-stat-box">
      <div class="summary-stat-value">${uniqueAircraft}</div>
      <div class="summary-stat-label">סוגי מטוסים<br/>Aircraft Types</div>
    </div>
    <div class="summary-stat-box">
      <div class="summary-stat-value">${signedCount}</div>
      <div class="summary-stat-label">רשומות חתומות<br/>Signed Records</div>
    </div>
  </div>

  <div class="summary-section">
    <div class="summary-section-title">תקופת הדיווח (Reporting Period)</div>
    <table class="summary-table">
      <tbody>
        <tr><td style="font-weight:600;width:40%;">מתאריך (From)</td><td>${earliest}</td></tr>
        <tr><td style="font-weight:600;">עד תאריך (To)</td><td>${latest}</td></tr>
        <tr><td style="font-weight:600;">רשומות עם חתימת משגיח (Supervised)</td><td>${supervisedCount} מתוך ${total}</td></tr>
      </tbody>
    </table>
  </div>

  <div class="summary-section">
    <div class="summary-section-title">פירוט לפי סוג מטוס (By Aircraft Type)</div>
    <table class="summary-table">
      <thead><tr><th>סוג מטוס / Aircraft Type</th><th style="text-align:center;width:80px;">כמות</th><th style="text-align:center;width:80px;">אחוז</th></tr></thead>
      <tbody>${aircraftRows}</tbody>
    </table>
  </div>

  <div class="summary-footer">
    שם הטכנאי: ${profile?.full_name || ''} | מספר רישיון: ${profile?.license_number || ''} | הופק בתאריך: ${new Date().toLocaleDateString('he-IL')}
  </div>
</div>`
  }

  const handleExport = () => {
    if (selectedIds.size === 0) { alert(t('export.selectAtLeast', lang)); return }
    setExporting(true)

    const selected = sortForExport(records.filter(r => selectedIds.has(r.id)))
    const groups = groupForExport(selected)
    const licenseCategories = JSON.parse(localStorage.getItem(STORAGE_KEY_LICENSE_CATS) || '[]')
    const orgs = JSON.parse(localStorage.getItem(STORAGE_KEY_ORGS) || '[]')

    // ── Cover page (Page 1) ──────────────────────────────────────────────────
    const nameParts = (profile?.full_name || '').trim().split(' ')
    const firstName = nameParts[0] || ''
    const lastName = nameParts.slice(1).join(' ') || ''

    const orgsHtml = orgs.length ? orgs.map(org => `
<tr>
  <td class="cover-label">שם מכון הבדק:</td>
  <td class="cover-value">${org.org_name}</td>
  <td class="cover-label">מספר אישור:</td>
  <td class="cover-value">${org.org_certificate || ''}</td>
  ${org.org_stamp_image ? `<td rowspan="1" style="text-align:center;vertical-align:middle;padding:4px;"><img src="${org.org_stamp_image}" style="max-height:50px;max-width:120px;" /></td>` : '<td></td>'}
</tr>`).join('') : '<tr><td colspan="5" style="color:#94a3b8;font-style:italic;">לא הוזנו מכוני בדק</td></tr>'

    const coverPage = `
<div class="cover-page">
  <div class="cover-title">
    <div class="cover-title-he">יומן משימות אישי לתיעוד ניסיון מקצועי</div>
    <div class="cover-title-en">Aircraft Maintenance Engineer — Personal Experience Logbook</div>
  </div>

  <div class="cover-section">
    <div class="cover-section-title">1. פרטים אישיים (Personal Details):</div>
    <table class="cover-table">
      <tr>
        <td class="cover-label">שם פרטי:</td>
        <td class="cover-value">${firstName}</td>
        <td class="cover-label">שם משפחה:</td>
        <td class="cover-value">${lastName}</td>
      </tr>
      <tr>
        <td class="cover-label">תאריך לידה:</td>
        <td class="cover-value">${profile?.city ? new Date(profile.city).toLocaleDateString('he-IL') : ''}</td>
        <td class="cover-label">מספר תעודת זהות:</td>
        <td class="cover-value">${profile?.company_id || ''}</td>
      </tr>
      <tr>
        <td class="cover-label">מספר רישיון טכנאי"ט:</td>
        <td class="cover-value">${profile?.license_number || ''}</td>
        <td class="cover-label">תוקף רישיון:</td>
        <td class="cover-value">${profile?.license_expiry ? new Date(profile.license_expiry).toLocaleDateString('he-IL') : ''}</td>
      </tr>
      <tr>
        <td class="cover-label">שטח התמחות:</td>
        <td class="cover-value" colspan="3">${licenseCategories.map(c => LICENSE_LABELS[c] || c).join(' | ') || ''}</td>
      </tr>
      <tr>
        <td class="cover-label">כתובת מגורים:</td>
        <td class="cover-value" colspan="3">${profile?.address || ''}</td>
      </tr>
      <tr>
        <td class="cover-label">חתימת מחזיק:</td>
        <td class="cover-value" colspan="2">
          ${profile?.signature_image
            ? `<img src="${profile.signature_image}" style="max-height:45px;max-width:150px;" />`
            : '<div style="border-bottom:1px solid #000;margin-top:30px;"></div>'}
        </td>
        <td class="cover-label">זיהוי חותמת אישית:</td>
        <td class="cover-value"></td>
      </tr>
    </table>
  </div>

  <div class="cover-section">
    <div class="cover-section-title">2. מכוני הבדק (Maintenance Organizations / MRO):</div>
    <table class="cover-table">
      ${orgsHtml}
    </table>
  </div>

  <div class="cover-footer">הופק בתאריך: ${new Date().toLocaleDateString('he-IL')} | סה"כ רשומות: ${selected.length}</div>
</div>`

    // ── Supervisors page (Page 2 — optional) ──────────────────────────────────
    const supervisorRecords = selected.filter(r => r.client_signature)
    const uniqueSups = [...new Map(supervisorRecords.map(r => [r.client_signature, r])).values()]

    // Show supervisors page only if checkbox AND there are actual supervisor signatures
    // If checkbox is on but no signatures, show one blank template
    const supCount = includeSupervisorsPage ? Math.max(uniqueSups.length, 1) : 0
    const supervisorsPage = includeSupervisorsPage ? `
<div class="sup-page">
  <div class="sup-title">2. מיידעים אישיים של המשגיחים (Supervisor's):</div>
  ${Array.from({ length: supCount }).map(() => `
  <table class="sup-table">
    <tr>
      <td class="sup-label">שם פרטי:</td>
      <td class="sup-value"></td>
      <td class="sup-label">שם משפחה:</td>
      <td class="sup-value"></td>
    </tr>
    <tr>
      <td class="sup-label">מספר תעודת זהות:</td>
      <td class="sup-value"></td>
      <td class="sup-label">מספר רישיון טכבכ"ט:</td>
      <td class="sup-value"></td>
    </tr>
    <tr>
      <td class="sup-label">חתימה אישית:</td>
      <td class="sup-value"></td>
      <td class="sup-label">זיהוי חותמת אישית:</td>
      <td class="sup-value"></td>
    </tr>
  </table>
  <div style="height:16px;"></div>`).join('')}
</div>` : ''

    // ── Records table ─────────────────────────────────────────────
    let rowNum = 1
    let tableBlocks = ''
    for (const group of groups) {
      const groupTitle = group.title
        ? `<div class="group-title-bar">Aircraft Type: ${group.title}</div>`
        : ''
      let groupRows = ''
      for (const rec of group.records) {
        const aircraftType = getAircraftType(rec)
        const reg = rec.equipment_serial || '-'
        const jobNo = rec.site_name || '-'
        const activityType = WORK_TYPES[rec.work_type] || rec.work_type || '-'
        const hasEmpSig = !!rec.signature_image
        const hasSupSig = !!rec.client_signature
        const empSig = hasEmpSig ? `<img src="${rec.signature_image}" class="sig-img" />` : '<div class="sig-line"></div>'
        const supSig = hasSupSig ? `<img src="${rec.client_signature}" class="sig-img" />` : '<div class="sig-line"></div>'
        groupRows += `
<tr>
  <td class="num">${rowNum++}</td>
  <td>${activityType}</td>
  <td>${jobNo}</td>
  <td class="aircraft-type">${aircraftType}</td>
  <td>${reg}</td>
  <td class="date-cell">${formatDate(rec.record_date)}</td>
  <td class="sig-cell${hasEmpSig ? '' : ' sig-cell-empty'}">${empSig}</td>
  <td class="sig-cell${hasSupSig ? '' : ' sig-cell-empty'}">${supSig}</td>
</tr>`
        if (rec.work_description) {
          groupRows += `<tr class="desc-row"><td></td><td colspan="7" style="font-size:9pt;color:#475569;padding:2px 8px 6px;">${rec.work_description}</td></tr>`
        }
      }
      tableBlocks += `
<div class="group-block">
  ${groupTitle}
  <table class="log">
    <thead>
      <tr>
        <th style="width:36px">No.</th>
        <th>Activity Type</th>
        <th>Job / Tasks No.</th>
        <th>Aircraft Type</th>
        <th>Aircraft Reg.</th>
        <th style="width:82px">Date</th>
        <th style="width:110px">Employee Signature</th>
        <th style="width:120px">Supervisor Sign. &amp; Stamp</th>
      </tr>
    </thead>
    <tbody>${groupRows}</tbody>
  </table>
</div>`
    }

    const summaryHtml = includeSummaryPage ? buildSummaryPage(selected, groups, profile) : ''

    const isEn = lang === 'en'
    const html = `<!DOCTYPE html>
<html dir="${isEn ? 'ltr' : 'rtl'}" lang="${lang}">
<head>
<meta charset="UTF-8">
<title>${isEn ? 'Aircraft Maintenance Engineer Logbook' : 'לוגבוק טכנאי תחזוקת מטוסים'}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, 'Helvetica Neue', sans-serif; font-size: 10pt; color: #1e293b; direction: rtl; }

  @page { size: ${pageSize} ${orientation}; margin: 10mm 12mm; }

  /* Cover page — portrait */
  .cover-page {
    width: 100%; min-height: 95vh;
    display: flex; flex-direction: column; padding: 16mm 14mm;
    page-break-after: always;
  }
  .cover-title { text-align: center; margin-bottom: 20px; border-bottom: 3px double #1e3a5f; padding-bottom: 14px; }
  .cover-title-he { font-size: 18pt; font-weight: bold; color: #1e3a5f; margin-bottom: 4px; }
  .cover-title-en { font-size: 12pt; color: #475569; }
  .cover-section { margin-bottom: 20px; }
  .cover-section-title { font-size: 11pt; font-weight: bold; color: #1e3a5f; margin-bottom: 8px; border-bottom: 1px solid #1e3a5f; padding-bottom: 3px; text-decoration: underline; }
  .cover-table { width: 100%; border-collapse: collapse; }
  .cover-table td { border: 1px solid #64748b; padding: 7px 10px; }
  .cover-label { font-weight: bold; background: #f8fafc; width: 22%; }
  .cover-value { width: 28%; min-height: 28px; }
  .cover-footer { margin-top: auto; text-align: center; font-size: 8.5pt; color: #94a3b8; padding-top: 12px; border-top: 1px solid #e2e8f0; }

  /* Supervisors page */
  .sup-page { padding: 16mm 14mm; page-break-after: always; }
  .sup-title { font-size: 12pt; font-weight: bold; color: #1e3a5f; margin-bottom: 16px; text-decoration: underline; }
  .sup-table { width: 100%; border-collapse: collapse; margin-bottom: 0; }
  .sup-table td { border: 1px solid #64748b; padding: 8px 12px; min-height: 36px; }
  .sup-label { font-weight: bold; background: #f8fafc; width: 25%; }
  .sup-value { width: 25%; min-height: 36px; }

  /* Records table page */
  .page-break { page-break-after: always; }
  .records-page { padding: 8mm 10mm; page-break-before: always; }

  .records-table-section { border-top: 3px solid #2563eb; border: 1px solid #cbd5e1; outline: 1px solid #e2e8f0; }
  table.log { width: 100%; border-collapse: collapse; font-size: 10.5pt; direction: ltr; }
  table.log th { background: #0f2d5c; color: #ffffff; padding: 8px 10px; border: 1px solid #0a1f40; text-align: center; font-weight: 700; font-size: 10pt; letter-spacing: 0.4px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  table.log td { padding: 5px 10px; border: 1px solid #94a3b8; vertical-align: middle; direction: ltr; min-height: 32px; line-height: 1.4; }
  table.log tbody tr:nth-child(even) td { background: #dbeafe; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  table.log tbody tr:nth-child(odd) td { background: #ffffff; }
  .num { text-align: center; width: 36px; background: #e2e8f0 !important; color: #334155; font-weight: 600; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .aircraft-type { font-weight: 700; }
  .date-cell { width: 82px; text-align: center; }
  .group-header td { background: #1e3a5f !important; font-weight: 700; font-size: 10.5pt; padding: 8px 12px; border: 1px solid #152d4a; color: #ffffff; text-transform: uppercase; letter-spacing: 0.5px; }
  .group-block { margin-bottom: 8px; }
  .group-block + .group-block { page-break-before: always; }
  .group-title-bar { background: #0f2d5c; color: #fff; font-weight: bold; font-size: 11.5pt; padding: 9px 14px; border-radius: 4px 4px 0 0; direction: ltr; letter-spacing: 0.5px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sig-cell { text-align: center; width: 110px; height: 50px; }
  .sig-cell-empty { border: 1px dashed #94a3b8 !important; background: #fafbfc; }
  .sig-img { max-height: 40px; max-width: 95px; }
  .sig-line { border-bottom: 1px dashed #94a3b8; margin: 30px 8px 2px; }
  .desc-row td { background: #f1f5f9 !important; }
  .log-title { font-size: 13pt; font-weight: bold; color: #1e3a5f; text-align: center; margin-bottom: 10px; direction: rtl; }
  .footer { text-align: center; font-size: 8pt; color: #94a3b8; margin-top: 10px; }

  /* Summary page */
  .summary-page { padding: 16mm 14mm; direction: rtl; page-break-before: always; }
  .summary-title { font-size: 18pt; font-weight: bold; color: #1e3a5f; text-align: center; margin-bottom: 8px; border-bottom: 3px double #1e3a5f; padding-bottom: 12px; }
  .summary-subtitle { font-size: 11pt; color: #475569; text-align: center; margin-bottom: 24px; }
  .summary-section { margin-bottom: 20px; }
  .summary-section-title { font-size: 12pt; font-weight: bold; color: #1e3a5f; margin-bottom: 10px; border-bottom: 1px solid #1e3a5f; padding-bottom: 4px; }
  table.summary-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 10.5pt; }
  table.summary-table th { background: #1e3a5f; color: #fff; padding: 8px 12px; border: 1px solid #152d4a; text-align: right; font-weight: 700; }
  table.summary-table td { padding: 7px 12px; border: 1px solid #c7d2e0; }
  table.summary-table tbody tr:nth-child(even) td { background: #f0f4ff; }
  table.summary-table tbody tr:nth-child(odd) td { background: #ffffff; }
  .summary-stat-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-bottom: 20px; }
  .summary-stat-box { border: 1px solid #c7d2e0; border-radius: 6px; padding: 14px; text-align: center; background: #f8fafc; }
  .summary-stat-value { font-size: 22pt; font-weight: 700; color: #1e3a5f; }
  .summary-stat-label { font-size: 9.5pt; color: #64748b; margin-top: 4px; }
  .summary-footer { margin-top: auto; text-align: center; font-size: 8.5pt; color: #94a3b8; padding-top: 12px; border-top: 1px solid #e2e8f0; }
</style>
</head>
<body>

${coverPage}

${supervisorsPage}
<div class="records-page">
  <div class="log-title">${isEn ? 'Aircraft Maintenance Engineer Logbook — General Tasks Performed' : 'לוגבוק טכנאי תחזוקת מטוסים — פירוט משימות'}</div>
  ${tableBlocks}
  <div class="footer">הופק על ידי AMT Logbook — caai-amt.netlify.app | ${new Date().toLocaleDateString('he-IL')}</div>
</div>

${summaryHtml}

</body></html>`

    const printWindow = window.open('', '_blank')
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.onload = () => { printWindow.print(); setExporting(false) }
    setTimeout(() => setExporting(false), 3000)
  }

  const sortedRecords = getSortedRecords()

  const SortTh = ({ col, label }) => (
    <th onClick={() => handleTableSort(col)} style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}>
      {label} {tableSortBy === col ? (tableSortDir === 'asc' ? '▲' : '▼') : <span style={{ color: '#cbd5e1' }}>⇅</span>}
    </th>
  )

  return (
    <div>
      <div className="page-header"><h1>{t('export.title', lang)}</h1></div>

      <div className="card">
        <h3 style={{ marginBottom: 16 }}>{t('export.settings', lang)}</h3>

        {/* Row 1: Orientation + Page Size */}
        <div className="form-row">
          <div className="form-group">
            <label>{t('export.orientation', lang)}</label>
            <div style={{ display: 'flex', gap: 16, marginTop: 4 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 'normal' }}>
                <input type="radio" name="orientation" value="portrait" checked={orientation === 'portrait'} onChange={() => setOrientation('portrait')} />
                {t('export.portrait', lang)}
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 'normal' }}>
                <input type="radio" name="orientation" value="landscape" checked={orientation === 'landscape'} onChange={() => setOrientation('landscape')} />
                {t('export.landscape', lang)}
              </label>
            </div>
          </div>
          <div className="form-group">
            <label>{t('export.pageSize', lang)}</label>
            <select value={pageSize} onChange={e => setPageSize(e.target.value)}>
              <option value="A4">A4</option>
              <option value="A3">A3</option>
              <option value="Letter">Letter</option>
            </select>
          </div>
        </div>

        {/* Row 2: Sort + Group By */}
        <div className="form-row">
          <div className="form-group">
            <label>{t('export.sort', lang)}</label>
            <select value={exportSort} onChange={e => setExportSort(e.target.value)}>
              {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>{t('export.groupBy', lang)}</label>
            <select value={groupBy} onChange={e => setGroupBy(e.target.value)}>
              {GROUP_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        {groupBy === 'equipment_smart' && (
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 8 }}>
            {t('export.smartGroupHint', lang)}
          </p>
        )}

        {/* Row 3: Extra pages checkboxes */}
        <div style={{ background: 'var(--bg-secondary, #f8fafc)', border: '1px solid var(--border)', borderRadius: 10, padding: '12px 16px', marginBottom: 16 }}>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10, color: 'var(--text-secondary)' }}>{t('export.extraPages', lang)}</div>
          <div style={{ display: 'flex', gap: 24 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 'normal', fontSize: 14 }}>
              <input type="checkbox" checked={includeSupervisorsPage} onChange={e => setIncludeSupervisorsPage(e.target.checked)} style={{ width: 16, height: 16 }} />
              {t('export.includeSupervisors', lang)}
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 'normal', fontSize: 14 }}>
              <input type="checkbox" checked={includeSummaryPage} onChange={e => setIncludeSummaryPage(e.target.checked)} style={{ width: 16, height: 16 }} />
              {t('export.includeSummary', lang)}
            </label>
          </div>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 12 }}>
          {t('export.printHint', lang)}
        </p>
        <button className="btn btn-primary btn-lg" onClick={handleExport} disabled={exporting || selectedIds.size === 0}>
          {exporting ? <><span className="spinner"></span> {t('export.exporting', lang)}</> : `${t('export.printBtn', lang)} (${selectedIds.size} ${t('records.recordsCount', lang)})`}
        </button>
      </div>

      <div className="card">
        <form onSubmit={handleSearch} className="search-bar">
          <input type="text" placeholder={t('export.searchPlaceholder', lang)} value={search} onChange={e => setSearch(e.target.value)} />
          <select value={workType} onChange={e => setWorkType(e.target.value)}>
            {Object.entries(WORK_TYPES).map(([k, v]) => <option key={k} value={k}>{k === '' ? t('records.all', lang) : v}</option>)}
          </select>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <button type="submit" className="btn btn-primary">{t('btn.filter', lang)}</button>
        </form>
      </div>

      {loading ? (
        <div className="loading-page"><div className="spinner"></div></div>
      ) : records.length === 0 ? (
        <div className="card empty-state"><h3>{t('export.noRecords', lang)}</h3></div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{selectedIds.size} {t('export.outOf', lang)} {records.length} {t('export.selected', lang)}</span>
            <button className="btn btn-secondary btn-sm" onClick={toggleSelectAll}>
              {selectedIds.size === sortedRecords.length ? t('btn.deselectAll', lang) : t('btn.selectAll', lang)}
            </button>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th className="checkbox-cell">
                    <input type="checkbox" checked={selectedIds.size === sortedRecords.length && sortedRecords.length > 0} onChange={toggleSelectAll} />
                  </th>
                  <SortTh col="id" label="#" />
                  <SortTh col="record_date" label={t('records.date', lang)} />
                  <SortTh col="equipment_type" label="Aircraft Type" />
                  <SortTh col="equipment_serial" label="Reg." />
                  <SortTh col="work_type" label="Activity Type" />
                  <th>Job No.</th>
                  <th>{t('records.signature', lang)}</th>
                </tr>
              </thead>
              <tbody>
                {sortedRecords.map(r => (
                  <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => toggleSelect(r.id)}>
                    <td className="checkbox-cell" onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={selectedIds.has(r.id)} onChange={() => toggleSelect(r.id)} />
                    </td>
                    <td>{r.id}</td>
                    <td>{formatDate(r.record_date)}</td>
                    <td>{getAircraftType(r)}</td>
                    <td>{r.equipment_serial || '-'}</td>
                    <td>{WORK_TYPES[r.work_type] || r.work_type || '-'}</td>
                    <td>{r.site_name || '-'}</td>
                    <td>{r.signed ? <span className="badge badge-success">{t('records.signed', lang)}</span> : <span className="badge badge-warning">{t('records.unsigned', lang)}</span>}</td>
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
