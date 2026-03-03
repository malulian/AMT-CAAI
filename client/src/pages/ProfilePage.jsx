import { useState, useEffect, useRef } from 'react'
import { supabase } from '../utils/supabase'
import { useAuth } from '../context/AuthContext'

export default function ProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => { fetchProfile() }, [])

  const fetchProfile = async () => {
    const { data, error: err } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (err) setError(err.message)
    else setProfile(data)
    setLoading(false)
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setProfile(prev => ({ ...prev, [name]: value }))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError(''); setSuccess(''); setSaving(true)

    const payload = { ...profile }
    delete payload.id
    delete payload.created_at
    delete payload.updated_at
    if (!payload.license_expiry) payload.license_expiry = null

    const { data, error: err } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', user.id)
      .select()
      .single()

    if (err) setError(err.message)
    else { setProfile(data); setSuccess('הפרופיל עודכן בהצלחה') }
    setSaving(false)
  }

  const handleSignatureUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setError(''); setSuccess('')
    const filePath = `${user.id}/${Date.now()}-${file.name}`

    const { error: uploadErr } = await supabase.storage
      .from('signatures')
      .upload(filePath, file)

    if (uploadErr) { setError(uploadErr.message); return }

    const { data: urlData } = supabase.storage
      .from('signatures')
      .getPublicUrl(filePath)

    const publicUrl = urlData.publicUrl

    const { error: updateErr } = await supabase
      .from('profiles')
      .update({ signature_image: publicUrl })
      .eq('id', user.id)

    if (updateErr) setError(updateErr.message)
    else {
      setProfile(prev => ({ ...prev, signature_image: publicUrl }))
      setSuccess('החתימה הועלתה בהצלחה')
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setError(''); setSuccess('')

    const { error: err } = await supabase.auth.updateUser({ password: newPassword })
    if (err) setError(err.message)
    else {
      setSuccess('הסיסמה שונתה בהצלחה')
      setShowPasswordForm(false)
      setNewPassword('')
    }
  }

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>

  return (
    <div>
      <div className="page-header"><h1>אזור אישי</h1></div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSave}>
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטים אישיים</h3>
          <div className="form-row">
            <div className="form-group"><label>שם מלא</label><input type="text" name="full_name" value={profile?.full_name || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>טלפון</label><input type="tel" name="phone" value={profile?.phone || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>דוא"ל</label><input type="email" name="email" value={profile?.email || ''} onChange={handleChange} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>כתובת</label><input type="text" name="address" value={profile?.address || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>עיר</label><input type="text" name="city" value={profile?.city || ''} onChange={handleChange} /></div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטי רישיון</h3>
          <div className="form-row">
            <div className="form-group"><label>מספר רישיון</label><input type="text" name="license_number" value={profile?.license_number || ''} onChange={handleChange} /></div>
            <div className="form-group">
              <label>סוג רישיון</label>
              <select name="license_type" value={profile?.license_type || ''} onChange={handleChange}>
                <option value="">בחר סוג</option>
                <option value="refrigeration_1">טכנאי קירור דרגה 1</option>
                <option value="refrigeration_2">טכנאי קירור דרגה 2</option>
                <option value="refrigeration_3">טכנאי קירור דרגה 3</option>
                <option value="ac_technician">טכנאי מיזוג אוויר</option>
                <option value="electrician">חשמלאי</option>
                <option value="plumber">אינסטלטור</option>
                <option value="hvac">טכנאי HVAC</option>
                <option value="other">אחר</option>
              </select>
            </div>
            <div className="form-group"><label>תוקף רישיון</label><input type="date" name="license_expiry" value={profile?.license_expiry || ''} onChange={handleChange} /></div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטי חברה</h3>
          <div className="form-row">
            <div className="form-group"><label>שם החברה</label><input type="text" name="company_name" value={profile?.company_name || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>ח.פ / ע.מ</label><input type="text" name="company_id" value={profile?.company_id || ''} onChange={handleChange} /></div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטים מקצועיים</h3>
          <div className="form-row">
            <div className="form-group"><label>התמחות</label><input type="text" name="specialization" value={profile?.specialization || ''} onChange={handleChange} placeholder="קירור מסחרי, מיזוג אוויר ביתי..." /></div>
            <div className="form-group"><label>שנות ניסיון</label><input type="number" name="experience_years" value={profile?.experience_years || 0} onChange={handleChange} min="0" /></div>
          </div>
          <div className="form-group"><label>הערות</label><textarea name="notes" value={profile?.notes || ''} onChange={handleChange} rows={3} placeholder="הערות נוספות, הכשרות, הסמכות..." /></div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>חתימה דיגיטלית</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 16, fontSize: 14 }}>
            העלה תמונה של החתימה שלך (סריקה או צילום). החתימה תופיע בדוחות המיוצאים.
          </p>
          {profile?.signature_image && (
            <div style={{ marginBottom: 16 }}>
              <img src={profile.signature_image} alt="חתימה" className="signature-preview" />
            </div>
          )}
          <input type="file" ref={fileInputRef} accept="image/*" onChange={handleSignatureUpload} style={{ display: 'none' }} />
          <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>העלה תמונת חתימה</button>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? <span className="spinner"></span> : 'שמור שינויים'}
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => setShowPasswordForm(!showPasswordForm)}>שנה סיסמה</button>
        </div>
      </form>

      {showPasswordForm && (
        <div className="modal-overlay" onClick={() => setShowPasswordForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>שינוי סיסמה</h2>
              <button className="modal-close" onClick={() => setShowPasswordForm(false)}>&times;</button>
            </div>
            <form onSubmit={handleChangePassword}>
              <div className="form-group">
                <label>סיסמה חדשה</label>
                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={6} />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">שנה סיסמה</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowPasswordForm(false)}>ביטול</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
