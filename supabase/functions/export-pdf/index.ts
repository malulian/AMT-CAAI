import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { getServiceClient, getUserIdFromRequest } from '../_shared/supabase.ts'

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('he-IL')
}

const workTypeLabels: Record<string, string> = {
  installation: 'התקנה',
  maintenance: 'תחזוקה',
  repair: 'תיקון',
  inspection: 'בדיקה',
  consultation: 'ייעוץ',
  emergency: 'חירום',
  other: 'אחר',
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const userId = await getUserIdFromRequest(req)
    if (!userId) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { record_ids, orientation = 'portrait', page_size = 'A4' } = await req.json()

    if (!record_ids?.length) {
      return new Response(JSON.stringify({ error: 'record_ids required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabase = getServiceClient()

    const { data: records } = await supabase
      .from('records')
      .select('*')
      .in('id', record_ids)
      .eq('user_id', userId)
      .order('record_date', { ascending: false })

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (!records?.length) {
      return new Response(JSON.stringify({ error: 'No records found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Generate HTML for PDF conversion
    const isLandscape = orientation === 'landscape'
    const pageWidth = isLandscape ? '297mm' : '210mm'
    const pageHeight = isLandscape ? '210mm' : '297mm'

    let html = `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="UTF-8">
<style>
  @page { size: ${page_size} ${orientation}; margin: 15mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; font-size: 11pt; direction: rtl; color: #1e293b; }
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
  .field-label { font-weight: bold; color: #475569; display: inline; }
  .field-value { display: inline; }
  .full-width { grid-column: 1 / -1; }
  .signatures { display: flex; justify-content: space-between; margin-top: 20px; padding-top: 12px; border-top: 2px solid #e2e8f0; }
  .sig-block { text-align: center; width: 45%; }
  .sig-label { font-weight: bold; margin-bottom: 4px; }
  .sig-img { max-width: 180px; max-height: 80px; }
  .sig-line { border-top: 1px solid #000; width: 200px; margin: 60px auto 4px; }
  .footer { text-align: center; font-size: 9pt; color: #94a3b8; margin-top: 20px; }
  .separator { border: none; border-top: 1px solid #e2e8f0; margin: 12px 0; }
</style>
</head>
<body>`

    // Title page
    html += `<div class="page">
  <div style="display:flex;flex-direction:column;justify-content:center;min-height:60vh;">
    <h1>לוגבוק טכנאים</h1>
    <h2>Technician Logbook</h2>`

    if (profile) {
      const lines = [
        profile.full_name ? `שם: ${profile.full_name}` : '',
        profile.license_number ? `מס' רישיון: ${profile.license_number}` : '',
        profile.license_type ? `סוג: ${profile.license_type}` : '',
        profile.company_name ? `חברה: ${profile.company_name}` : '',
        profile.phone ? `טלפון: ${profile.phone}` : '',
        profile.email ? `דוא"ל: ${profile.email}` : '',
      ].filter(Boolean)

      lines.forEach(l => {
        html += `<p class="profile-info">${l}</p>`
      })

      if (profile.signature_image) {
        html += `<div style="text-align:center;margin-top:20px;">
          <img src="${profile.signature_image}" class="sig-img" />
        </div>`
      }
    }

    html += `<p class="footer" style="margin-top:30px;">הופק בתאריך: ${new Date().toLocaleDateString('he-IL')}</p>
  </div>
</div>`

    // Record pages
    for (const rec of records) {
      html += `<div class="page">
  <div class="record-header">
    <div class="id">רשומה #${rec.id} — ${formatDate(rec.record_date)}</div>
    <div class="type">${workTypeLabels[rec.work_type] || rec.work_type || ''}</div>
  </div>

  <div class="section">
    <h3>פרטי לקוח</h3>
    <div class="grid">
      <div class="field"><span class="field-label">שם: </span><span class="field-value">${rec.client_name || '-'}</span></div>
      <div class="field"><span class="field-label">טלפון: </span><span class="field-value">${rec.client_phone || '-'}</span></div>
      <div class="field"><span class="field-label">כתובת: </span><span class="field-value">${rec.client_address || '-'} ${rec.client_city || ''}</span></div>
      <div class="field"><span class="field-label">אתר: </span><span class="field-value">${rec.site_name || '-'}</span></div>
    </div>
  </div>

  <div class="section">
    <h3>פרטי ציוד</h3>
    <div class="grid">
      <div class="field"><span class="field-label">סוג: </span><span class="field-value">${rec.equipment_type || '-'}</span></div>
      <div class="field"><span class="field-label">יצרן: </span><span class="field-value">${rec.equipment_manufacturer || '-'}</span></div>
      <div class="field"><span class="field-label">דגם: </span><span class="field-value">${rec.equipment_model || '-'}</span></div>
      <div class="field"><span class="field-label">מספר סידורי: </span><span class="field-value">${rec.equipment_serial || '-'}</span></div>
    </div>
  </div>

  <div class="section">
    <h3>פרטי עבודה</h3>
    <div class="grid">
      <div class="field"><span class="field-label">שעות: </span><span class="field-value">${rec.start_time || '-'} — ${rec.end_time || '-'}</span></div>
      <div class="field"><span class="field-label">סטטוס: </span><span class="field-value">${rec.status === 'completed' ? 'הושלם' : rec.status === 'pending' ? 'ממתין' : rec.status || '-'}</span></div>
      <div class="field full-width"><span class="field-label">תיאור: </span><span class="field-value">${rec.work_description || '-'}</span></div>
      <div class="field full-width"><span class="field-label">חלקים: </span><span class="field-value">${rec.parts_used || '-'}</span></div>
    </div>
  </div>`

      if (rec.refrigerant_type || rec.refrigerant_amount) {
        html += `<div class="section">
    <h3>גז קירור</h3>
    <div class="grid">
      <div class="field"><span class="field-label">סוג: </span><span class="field-value">${rec.refrigerant_type || '-'}</span></div>
      <div class="field"><span class="field-label">כמות: </span><span class="field-value">${rec.refrigerant_amount || 0} ק"ג</span></div>
      <div class="field"><span class="field-label">פעולה: </span><span class="field-value">${rec.refrigerant_action || '-'}</span></div>
    </div>
  </div>`
      }

      if (rec.findings) {
        html += `<div class="section"><h3>ממצאים</h3><p>${rec.findings}</p></div>`
      }
      if (rec.recommendations) {
        html += `<div class="section"><h3>המלצות</h3><p>${rec.recommendations}</p></div>`
      }
      if (rec.next_service_date) {
        html += `<p><span class="field-label">טיפול הבא: </span>${formatDate(rec.next_service_date)}</p>`
      }

      html += `<div class="signatures">
    <div class="sig-block">
      <div class="sig-label">חתימת טכנאי</div>
      ${rec.signature_image ? `<img src="${rec.signature_image}" class="sig-img" />` : '<div class="sig-line"></div>'}
    </div>
    <div class="sig-block">
      <div class="sig-label">חתימת לקוח</div>
      ${rec.client_signature ? `<img src="${rec.client_signature}" class="sig-img" />` : '<div class="sig-line"></div>'}
    </div>
  </div>
  <div class="footer">עמוד ${records.indexOf(rec) + 2} | הופק: ${new Date().toLocaleDateString('he-IL')}</div>
</div>`
    }

    html += '</body></html>'

    return new Response(html, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'X-Export-Format': 'html-for-pdf',
      },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
