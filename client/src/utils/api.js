import { supabase, supabaseUrl, supabaseAnonKey } from './supabase'

class ApiClient {
  // === Public interface (same as before) ===

  async get(path, params = {}) {
    if (path === '/records') return this._getRecords(params)
    if (path === '/profile') return this._getProfile()
    if (path === '/apikeys') return this._getApiKeys()

    const recordMatch = path.match(/^\/records\/(\d+)$/)
    if (recordMatch) return this._getRecord(recordMatch[1])

    throw new Error(`Unknown route: GET ${path}`)
  }

  async post(path, body) {
    if (path === '/records') return this._createRecord(body)
    if (path === '/records/batch-delete') return this._batchDeleteRecords(body.ids)
    if (path === '/auth/register') return this._register(body)
    if (path === '/apikeys') return this._createApiKey(body)
    if (path === '/profile/signature-base64') return this._saveSignatureBase64(body)
    if (path === '/export/pdf' || path === '/export/word') return this._exportPrint(body)

    throw new Error(`Unknown route: POST ${path}`)
  }

  async put(path, body) {
    if (path === '/profile') return this._updateProfile(body)
    if (path === '/auth/change-password') return this._changePassword(body)

    const recordMatch = path.match(/^\/records\/(\d+)$/)
    if (recordMatch) return this._updateRecord(recordMatch[1], body)

    const toggleMatch = path.match(/^\/apikeys\/(\d+)\/toggle$/)
    if (toggleMatch) return this._toggleApiKey(toggleMatch[1])

    throw new Error(`Unknown route: PUT ${path}`)
  }

  async delete(path) {
    const recordMatch = path.match(/^\/records\/(\d+)$/)
    if (recordMatch) return this._deleteRecord(recordMatch[1])

    const keyMatch = path.match(/^\/apikeys\/(\d+)$/)
    if (keyMatch) return this._deleteApiKey(keyMatch[1])

    throw new Error(`Unknown route: DELETE ${path}`)
  }

  async uploadFile(path, file, fieldName) {
    if (path === '/profile/signature') return this._uploadSignature(file)
    throw new Error(`Unknown upload route: ${path}`)
  }

  // === Records ===

  async _getRecords(params) {
    const {
      search, status, work_type, date_from, date_to,
      sort_by = 'record_date', sort_dir = 'DESC',
      page = 1, limit = 50
    } = params

    const allowedSorts = ['record_date', 'client_name', 'created_at', 'status', 'work_type']
    const sortCol = allowedSorts.includes(sort_by) ? sort_by : 'record_date'
    const ascending = sort_dir?.toUpperCase() === 'ASC'
    const offset = (parseInt(page) - 1) * parseInt(limit)

    let query = supabase
      .from('records')
      .select('*', { count: 'exact' })

    if (search) {
      query = query.or(
        `client_name.ilike.%${search}%,client_address.ilike.%${search}%,client_city.ilike.%${search}%,equipment_type.ilike.%${search}%,work_description.ilike.%${search}%,site_name.ilike.%${search}%`
      )
    }
    if (status) query = query.eq('status', status)
    if (work_type) query = query.eq('work_type', work_type)
    if (date_from) query = query.gte('record_date', date_from)
    if (date_to) query = query.lte('record_date', date_to)

    query = query
      .order(sortCol, { ascending })
      .range(offset, offset + parseInt(limit) - 1)

    const { data: records, error, count } = await query

    if (error) throw new Error('שגיאה בשליפת רשומות')

    const total = count || 0
    return {
      data: {
        records: records || [],
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)) || 1
        }
      }
    }
  }

  async _getRecord(id) {
    const { data: record, error } = await supabase
      .from('records')
      .select('*')
      .eq('id', id)
      .single()

    if (error || !record) throw new Error('רשומה לא נמצאה')
    return { data: record }
  }

  async _createRecord(body) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('נדרשת התחברות')

    if (!body.record_date) throw new Error('תאריך נדרש')

    const { data: record, error } = await supabase
      .from('records')
      .insert({
        user_id: user.id,
        record_date: body.record_date,
        client_name: body.client_name || '',
        client_phone: body.client_phone || '',
        client_address: body.client_address || '',
        client_city: body.client_city || '',
        site_name: body.site_name || '',
        equipment_type: body.equipment_type || '',
        equipment_manufacturer: body.equipment_manufacturer || '',
        equipment_model: body.equipment_model || '',
        equipment_serial: body.equipment_serial || '',
        work_type: body.work_type || '',
        work_description: body.work_description || '',
        parts_used: body.parts_used || '',
        refrigerant_type: body.refrigerant_type || '',
        refrigerant_amount: body.refrigerant_amount || 0,
        refrigerant_action: body.refrigerant_action || '',
        findings: body.findings || '',
        recommendations: body.recommendations || '',
        next_service_date: body.next_service_date || '',
        start_time: body.start_time || '',
        end_time: body.end_time || '',
        status: body.status || 'completed',
        signed: !!body.signature_image,
        signature_image: body.signature_image || '',
        client_signature: body.client_signature || ''
      })
      .select()
      .single()

    if (error) throw new Error('שגיאה ביצירת רשומה')
    return { data: record, status: 201 }
  }

  async _updateRecord(id, body) {
    const fields = [
      'record_date', 'client_name', 'client_phone', 'client_address', 'client_city',
      'site_name', 'equipment_type', 'equipment_manufacturer', 'equipment_model',
      'equipment_serial', 'work_type', 'work_description', 'parts_used',
      'refrigerant_type', 'refrigerant_amount', 'refrigerant_action',
      'findings', 'recommendations', 'next_service_date',
      'start_time', 'end_time', 'status', 'signature_image', 'client_signature'
    ]

    const updates = {}
    for (const field of fields) {
      if (body[field] !== undefined) {
        updates[field] = body[field]
      }
    }
    if (body.signature_image) updates.signed = true

    if (Object.keys(updates).length === 0) {
      const { data: current } = await supabase.from('records').select('*').eq('id', id).single()
      return { data: current }
    }

    const { data: record, error } = await supabase
      .from('records')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw new Error('שגיאה בעדכון רשומה')
    return { data: record }
  }

  async _deleteRecord(id) {
    const { error } = await supabase
      .from('records')
      .delete()
      .eq('id', id)

    if (error) throw new Error('שגיאה במחיקת רשומה')
    return { data: { message: 'הרשומה נמחקה בהצלחה' } }
  }

  async _batchDeleteRecords(ids) {
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw new Error('נדרשת רשימת מזהים')
    }

    const { error, count } = await supabase
      .from('records')
      .delete({ count: 'exact' })
      .in('id', ids)

    if (error) throw new Error('שגיאה במחיקת רשומות')
    return { data: { message: `${count || 0} רשומות נמחקו` } }
  }

  // === Profile ===

  async _getProfile() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('נדרשת התחברות')

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (error || !profile) throw new Error('פרופיל לא נמצא')
    return { data: profile }
  }

  async _updateProfile(body) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('נדרשת התחברות')

    const fields = [
      'full_name', 'license_number', 'license_type', 'license_expiry',
      'company_name', 'company_id', 'phone', 'email', 'address', 'city',
      'specialization', 'experience_years', 'notes'
    ]

    const updates = {}
    for (const field of fields) {
      if (body[field] !== undefined) updates[field] = body[field]
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('user_id', user.id)
      .select()
      .single()

    if (error) throw new Error('שגיאה בעדכון פרופיל')
    return { data: profile }
  }

  async _uploadSignature(file) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('נדרשת התחברות')

    const ext = file.name.split('.').pop()
    const fileName = `signatures/${user.id}-${Date.now()}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('uploads')
      .upload(fileName, file, {
        contentType: file.type,
        upsert: true
      })

    if (uploadError) throw new Error('שגיאה בהעלאת הקובץ')

    const { data: { publicUrl } } = supabase.storage
      .from('uploads')
      .getPublicUrl(fileName)

    await supabase
      .from('profiles')
      .update({ signature_image: publicUrl })
      .eq('user_id', user.id)

    return { data: { signature_image: publicUrl } }
  }

  async _saveSignatureBase64(body) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('נדרשת התחברות')

    const { error } = await supabase
      .from('profiles')
      .update({ signature_image: body.signature })
      .eq('user_id', user.id)

    if (error) throw new Error('שגיאה בשמירת חתימה')
    return { data: { signature_image: body.signature } }
  }

  // === API Keys ===

  async _getApiKeys() {
    const { data: keys, error } = await supabase
      .from('api_keys')
      .select('id, name, key, active, created_at')
      .order('created_at', { ascending: false })

    if (error) throw new Error('שגיאה בשליפת מפתחות')
    return { data: keys || [] }
  }

  async _createApiKey(body) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('נדרשת התחברות')

    const key = `tlb_${crypto.randomUUID().replace(/-/g, '')}`

    const { data: apiKey, error } = await supabase
      .from('api_keys')
      .insert({
        user_id: user.id,
        key,
        name: body.name || 'Default'
      })
      .select('id, name, key, active, created_at')
      .single()

    if (error) throw new Error('שגיאה ביצירת מפתח')
    return { data: apiKey }
  }

  async _toggleApiKey(id) {
    const { data: existing, error: findError } = await supabase
      .from('api_keys')
      .select('*')
      .eq('id', id)
      .single()

    if (findError || !existing) throw new Error('מפתח לא נמצא')

    const { data: updated, error } = await supabase
      .from('api_keys')
      .update({ active: !existing.active })
      .eq('id', id)
      .select('id, name, key, active, created_at')
      .single()

    if (error) throw new Error('שגיאה בעדכון מפתח')
    return { data: updated }
  }

  async _deleteApiKey(id) {
    const { error } = await supabase
      .from('api_keys')
      .delete()
      .eq('id', id)

    if (error) throw new Error('שגיאה במחיקת מפתח')
    return { data: { message: 'המפתח נמחק' } }
  }

  // === Auth ===

  async _register(body) {
    const response = await fetch(
      `${supabaseUrl}/functions/v1/register`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseAnonKey,
        },
        body: JSON.stringify(body)
      }
    )

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'שגיאה בהרשמה')
    }

    return { data, status: response.status }
  }

  async _changePassword(body) {
    const { currentPassword, newPassword } = body

    if (!currentPassword || !newPassword) {
      throw new Error('סיסמה נוכחית וסיסמה חדשה נדרשות')
    }
    if (newPassword.length < 6) {
      throw new Error('הסיסמה חייבת להכיל לפחות 6 תווים')
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('נדרשת התחברות')

    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('user_id', user.id)
      .single()

    const email = profile?.email || user.email

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword
    })
    if (verifyError) throw new Error('הסיסמה הנוכחית שגויה')

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw new Error('שגיאה בשינוי הסיסמה')

    return { data: { message: 'הסיסמה שונתה בהצלחה' } }
  }

  // === Export (client-side print) ===

  async _exportPrint(body) {
    const { record_ids, orientation = 'portrait', page_size = 'A4' } = body

    if (!record_ids || !Array.isArray(record_ids) || record_ids.length === 0) {
      throw new Error('נדרשת רשימת מזהי רשומות')
    }

    const { data: records, error: recordsError } = await supabase
      .from('records')
      .select('*')
      .in('id', record_ids)
      .order('record_date', { ascending: false })

    if (recordsError || !records || records.length === 0) {
      throw new Error('לא נמצאו רשומות')
    }

    const { data: { user } } = await supabase.auth.getUser()
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.id)
      .single()

    const WORK_TYPES = {
      'installation': 'התקנה', 'maintenance': 'תחזוקה', 'repair': 'תיקון',
      'inspection': 'בדיקה', 'consultation': 'ייעוץ', 'emergency': 'חירום', 'other': 'אחר'
    }

    const formatDate = (d) => {
      if (!d) return ''
      const dt = new Date(d)
      return isNaN(dt.getTime()) ? d : dt.toLocaleDateString('he-IL')
    }

    const html = `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>לוגבוק טכנאים - ייצוא</title>
  <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Heebo', sans-serif; direction: rtl; padding: 20px; color: #1e293b; }
    @page { size: ${page_size} ${orientation}; margin: 15mm; }
    .title-page { text-align: center; padding: 60px 0; page-break-after: always; }
    .title-page h1 { font-size: 32px; margin-bottom: 8px; color: #2563eb; }
    .title-page .profile-info { margin-top: 30px; font-size: 14px; line-height: 2; }
    .record { page-break-after: always; padding: 20px 0; }
    .record:last-child { page-break-after: auto; }
    .record-header { text-align: center; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 2px solid #2563eb; }
    .record-header h2 { font-size: 20px; color: #2563eb; }
    .record-header .work-type { font-size: 16px; color: #64748b; }
    .section { margin-bottom: 16px; }
    .section h3 { font-size: 15px; color: #2563eb; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; }
    .field { font-size: 13px; line-height: 1.8; }
    .field-label { font-weight: 600; color: #64748b; }
    .text-block { font-size: 13px; line-height: 1.6; white-space: pre-wrap; background: #f8fafc; padding: 8px; border-radius: 4px; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; padding-top: 16px; border-top: 2px solid #e2e8f0; }
    .sig-box { text-align: center; }
    .sig-box h4 { margin-bottom: 8px; color: #64748b; }
    .sig-box img { max-width: 180px; max-height: 80px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="title-page">
    <h1>לוגבוק טכנאים</h1>
    <p style="font-size:16px;color:#64748b;">דוח עבודה</p>
    ${profile ? `<div class="profile-info">
      ${profile.full_name ? `<div><strong>שם:</strong> ${profile.full_name}</div>` : ''}
      ${profile.license_number ? `<div><strong>מס' רישיון:</strong> ${profile.license_number}</div>` : ''}
      ${profile.license_type ? `<div><strong>סוג רישיון:</strong> ${profile.license_type}</div>` : ''}
      ${profile.company_name ? `<div><strong>חברה:</strong> ${profile.company_name}</div>` : ''}
      ${profile.phone ? `<div><strong>טלפון:</strong> ${profile.phone}</div>` : ''}
      ${profile.email ? `<div><strong>דוא"ל:</strong> ${profile.email}</div>` : ''}
    </div>` : ''}
    ${profile?.signature_image?.startsWith('data:image') ? `<div style="margin-top:20px"><img src="${profile.signature_image}" style="max-width:180px;max-height:80px"></div>` : ''}
  </div>
  ${records.map(r => `
  <div class="record">
    <div class="record-header">
      <h2>רשומה #${r.id} - ${formatDate(r.record_date)}</h2>
      <div class="work-type">${WORK_TYPES[r.work_type] || r.work_type || ''}</div>
    </div>
    <div class="section">
      <h3>פרטי לקוח</h3>
      <div class="field-grid">
        <div class="field"><span class="field-label">שם:</span> ${r.client_name || '-'}</div>
        <div class="field"><span class="field-label">טלפון:</span> ${r.client_phone || '-'}</div>
        <div class="field"><span class="field-label">כתובת:</span> ${r.client_address || '-'} ${r.client_city || ''}</div>
        <div class="field"><span class="field-label">אתר:</span> ${r.site_name || '-'}</div>
      </div>
    </div>
    <div class="section">
      <h3>פרטי ציוד</h3>
      <div class="field-grid">
        <div class="field"><span class="field-label">סוג:</span> ${r.equipment_type || '-'}</div>
        <div class="field"><span class="field-label">יצרן:</span> ${r.equipment_manufacturer || '-'}</div>
        <div class="field"><span class="field-label">דגם:</span> ${r.equipment_model || '-'}</div>
        <div class="field"><span class="field-label">מס' סידורי:</span> ${r.equipment_serial || '-'}</div>
      </div>
    </div>
    <div class="section">
      <h3>פרטי עבודה</h3>
      <div class="field-grid">
        <div class="field"><span class="field-label">שעות:</span> ${r.start_time || '-'} - ${r.end_time || '-'}</div>
        <div class="field"><span class="field-label">סטטוס:</span> ${r.status === 'completed' ? 'הושלם' : r.status === 'pending' ? 'ממתין' : r.status}</div>
      </div>
      ${r.work_description ? `<div style="margin-top:8px"><span class="field-label">תיאור:</span><div class="text-block">${r.work_description}</div></div>` : ''}
      ${r.parts_used ? `<div style="margin-top:8px"><span class="field-label">חלקים:</span><div class="text-block">${r.parts_used}</div></div>` : ''}
    </div>
    ${r.refrigerant_type || r.refrigerant_amount ? `
    <div class="section">
      <h3>גז קירור</h3>
      <div class="field-grid">
        <div class="field"><span class="field-label">סוג:</span> ${r.refrigerant_type || '-'}</div>
        <div class="field"><span class="field-label">כמות:</span> ${r.refrigerant_amount || 0} ק"ג</div>
        <div class="field"><span class="field-label">פעולה:</span> ${r.refrigerant_action || '-'}</div>
      </div>
    </div>` : ''}
    ${r.findings ? `<div class="section"><h3>ממצאים</h3><div class="text-block">${r.findings}</div></div>` : ''}
    ${r.recommendations ? `<div class="section"><h3>המלצות</h3><div class="text-block">${r.recommendations}</div></div>` : ''}
    ${r.next_service_date ? `<div class="field" style="margin-top:8px"><span class="field-label">טיפול הבא:</span> ${formatDate(r.next_service_date)}</div>` : ''}
    <div class="signatures">
      <div class="sig-box">
        <h4>חתימת טכנאי</h4>
        ${r.signature_image?.startsWith('data:image') ? `<img src="${r.signature_image}">` : '<div style="height:60px;border-bottom:1px solid #ccc;width:150px;margin:0 auto"></div>'}
      </div>
      <div class="sig-box">
        <h4>חתימת לקוח</h4>
        ${r.client_signature?.startsWith('data:image') ? `<img src="${r.client_signature}">` : '<div style="height:60px;border-bottom:1px solid #ccc;width:150px;margin:0 auto"></div>'}
      </div>
    </div>
  </div>`).join('')}
</body>
</html>`

    const printWindow = window.open('', '_blank')
    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.onload = () => printWindow.print()

    return { data: null, _printed: true }
  }
}

const api = new ApiClient()
export default api
