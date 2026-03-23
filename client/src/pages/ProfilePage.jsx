import { useState, useEffect, useRef } from 'react'
import { supabase } from '../utils/supabase'
import { useAuth } from '../context/AuthContext'
import { useLang } from '../context/LanguageContext'
import { t } from '../utils/t'

const EASA_LICENSE_GROUPS = [
  {
    header: null,
    items: [
      { value: 'A', label: 'A', desc: 'Line Maintenance' },
    ],
  },
  {
    header: 'B1',
    items: [
      { value: 'B1.1', label: 'B1.1', desc: 'Turbine Aeroplane' },
      { value: 'B1.2', label: 'B1.2', desc: 'Piston Aeroplane' },
      { value: 'B1.3', label: 'B1.3', desc: 'Turbine Helicopter' },
      { value: 'B1.4', label: 'B1.4', desc: 'Piston Helicopter' },
    ],
  },
  {
    header: null,
    items: [
      { value: 'B2', label: 'B2', desc: 'Avionics' },
      { value: 'B3', label: 'B3', desc: 'Light Aircraft (ELA)' },
      { value: 'C', label: 'C', desc: 'Base Maintenance' },
    ],
  },
  {
    header: 'רת"א ישראל',
    items: [
      { value: 'engine_il', label: 'גוף מנוע', desc: 'Engine' },
      { value: 'avionics_il', label: 'אוויוניקה', desc: 'Avionics' },
    ],
  },
]

const STORAGE_KEY_ORGS = 'amt_maintenance_orgs'
const STORAGE_KEY_LICENSE_CATS = 'amt_license_categories'
const STORAGE_KEY_LICENSE_ALERT = 'amt_license_alert'

export default function ProfilePage() {
  const { user } = useAuth()
  const { lang } = useLang()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [newPassword, setNewPassword] = useState('')

  const [licenseCategories, setLicenseCategories] = useState([])

  const [alertEnabled, setAlertEnabled] = useState(false)
  const [alertDays, setAlertDays] = useState(30)

  const [orgs, setOrgs] = useState([])
  const [editingOrg, setEditingOrg] = useState(null)
  const [orgForm, setOrgForm] = useState({ org_name: '', org_certificate: '', org_stamp_image: '' })

  const sigFileInputRef = useRef(null)
  const stampFileInputRefs = useRef({})

  useEffect(() => {
    fetchProfile()
    const savedCats = localStorage.getItem(STORAGE_KEY_LICENSE_CATS)
    if (savedCats) setLicenseCategories(JSON.parse(savedCats))
    const savedAlert = localStorage.getItem(STORAGE_KEY_LICENSE_ALERT)
    if (savedAlert) {
      const a = JSON.parse(savedAlert)
      setAlertEnabled(a.enabled); setAlertDays(a.days || 30)
    }
    const savedOrgs = localStorage.getItem(STORAGE_KEY_ORGS)
    if (savedOrgs) setOrgs(JSON.parse(savedOrgs))
  }, [])

  const fetchProfile = async () => {
    const { data, error: err } = await supabase
      .from('profiles').select('*').eq('id', user.id).single()
    if (err) setError(err.message)
    else setProfile(data)
    setLoading(false)
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setProfile(prev => ({ ...prev, [name]: value }))
  }

  const toggleLicenseCategory = (val) => {
    setLicenseCategories(prev =>
      prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]
    )
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError(''); setSuccess(''); setSaving(true)

    const payload = { ...profile }
    delete payload.id; delete payload.created_at; delete payload.updated_at
    if (!payload.license_expiry) payload.license_expiry = null

    const { data, error: err } = await supabase
      .from('profiles').update(payload).eq('id', user.id).select().single()

    if (err) { setError(err.message); setSaving(false); return }

    setProfile(data)

    localStorage.setItem(STORAGE_KEY_LICENSE_CATS, JSON.stringify(licenseCategories))
    localStorage.setItem(STORAGE_KEY_LICENSE_ALERT, JSON.stringify({ enabled: alertEnabled, days: alertDays }))
    localStorage.setItem(STORAGE_KEY_ORGS, JSON.stringify(orgs))

    setSuccess(t('profile.savedSuccess', lang))
    setSaving(false)
  }

  const handleSignatureUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(''); setSuccess('')
    const filePath = `${user.id}/${Date.now()}-${file.name}`
    const { error: uploadErr } = await supabase.storage.from('signatures').upload(filePath, file)
    if (uploadErr) { setError(uploadErr.message); return }
    const { data: urlData } = supabase.storage.from('signatures').getPublicUrl(filePath)
    await supabase.from('profiles').update({ signature_image: urlData.publicUrl }).eq('id', user.id)
    setProfile(prev => ({ ...prev, signature_image: urlData.publicUrl }))
    setSuccess(t('profile.signatureUploaded', lang))
  }

  const handleStampUpload = async (e, index) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setOrgs(prev => {
        const updated = [...prev]
        updated[index] = { ...updated[index], org_stamp_image: reader.result }
        return updated
      })
    }
    reader.readAsDataURL(file)
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setError(''); setSuccess('')
    const { error: err } = await supabase.auth.updateUser({ password: newPassword })
    if (err) setError(err.message)
    else { setSuccess(t('profile.passwordChanged', lang)); setShowPasswordForm(false); setNewPassword('') }
  }

  const openAddOrg = () => {
    setEditingOrg(-1)
    setOrgForm({ org_name: '', org_certificate: '', org_stamp_image: '' })
  }

  const openEditOrg = (i) => {
    setEditingOrg(i)
    setOrgForm({ ...orgs[i] })
  }

  const saveOrg = () => {
    if (!orgForm.org_name.trim()) return
    if (editingOrg === -1) {
      setOrgs(prev => [...prev, { ...orgForm }])
    } else {
      setOrgs(prev => { const u = [...prev]; u[editingOrg] = { ...orgForm }; return u })
    }
    setEditingOrg(null)
    setOrgForm({ org_name: '', org_certificate: '', org_stamp_image: '' })
  }

  const deleteOrg = (i) => {
    if (!confirm(t('profile.deleteMroConfirm', lang))) return
    setOrgs(prev => prev.filter((_, idx) => idx !== i))
  }

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>

  return (
    <div>
      <div className="page-header"><h1>{t('profile.title', lang)}</h1></div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSave}>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>{t('profile.personalDetails', lang)}</h3>
          <div className="form-row">
            <div className="form-group"><label>{t('profile.fullName', lang)}</label><input type="text" name="full_name" value={profile?.full_name || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>{t('profile.idNumber', lang)}</label><input type="text" name="company_id" value={profile?.company_id || ''} onChange={handleChange} placeholder="000000000" /></div>
            <div className="form-group"><label>תאריך לידה (Date of Birth)</label><input type="date" name="city" value={profile?.city || ''} onChange={handleChange} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>{t('profile.phone', lang)}</label><input type="tel" name="phone" value={profile?.phone || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>{t('profile.email', lang)}</label><input type="email" name="email" value={profile?.email || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>{t('profile.address', lang)}</label><input type="text" name="address" value={profile?.address || ''} onChange={handleChange} placeholder={t('profile.addressPlaceholder', lang)} /></div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>{t('profile.licenseDetails', lang)}</h3>
          <div className="form-row">
            <div className="form-group">
              <label>{t('profile.licenseNumber', lang)}</label>
              <input type="text" name="license_number" value={profile?.license_number || ''} onChange={handleChange} />
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label>{t('profile.licenseExpiry', lang)}</label>
                <input type="date" name="license_expiry" value={profile?.license_expiry || ''} onChange={handleChange} />
              </div>
              <div style={{ paddingBottom: 6 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 'normal' }}>
                  <input type="checkbox" checked={alertEnabled} onChange={e => setAlertEnabled(e.target.checked)} />
                  {t('profile.expiryAlert', lang)}
                </label>
                {alertEnabled && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <input type="number" value={alertDays} onChange={e => setAlertDays(Number(e.target.value))}
                      min={1} max={365} style={{ width: 70 }} />
                    <span style={{ fontSize: 13 }}>{t('profile.daysBefore', lang)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <label style={{ display: 'block', marginBottom: 10, fontWeight: 600 }}>{t('profile.licenseTypes', lang)}</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {EASA_LICENSE_GROUPS.map((group, gi) => (
                <div key={gi}>
                  {group.header && (
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      {group.header}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {group.items.map(lt => {
                      const selected = licenseCategories.includes(lt.value)
                      return (
                        <button
                          key={lt.value}
                          type="button"
                          onClick={() => toggleLicenseCategory(lt.value)}
                          style={{
                            padding: '6px 14px',
                            borderRadius: 20,
                            border: selected ? '2px solid var(--primary)' : '1.5px solid var(--border)',
                            background: selected ? 'var(--primary)' : 'transparent',
                            color: selected ? '#fff' : 'var(--text)',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: 500,
                            fontFamily: 'inherit',
                            transition: 'all 0.15s ease',
                            lineHeight: 1.4,
                          }}
                        >
                          {lt.label} <span style={{ opacity: 0.7, fontWeight: 400 }}>— {lt.desc}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>{t('profile.digitalSignature', lang)}</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 16, fontSize: 14 }}>
            {t('profile.signatureDesc', lang)}
          </p>
          {profile?.signature_image && (
            <div style={{ marginBottom: 16 }}>
              <img src={profile.signature_image} alt="signature" className="signature-preview" />
            </div>
          )}
          <input type="file" ref={sigFileInputRef} accept="image/*" onChange={handleSignatureUpload} style={{ display: 'none' }} />
          <button type="button" className="btn btn-secondary" onClick={() => sigFileInputRef.current?.click()}>
            {profile?.signature_image ? t('profile.replaceSignature', lang) : t('profile.uploadSignature', lang)}
          </button>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3>{t('profile.mro', lang)}</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddOrg}>{t('profile.addMro', lang)}</button>
          </div>

          {orgs.length === 0 && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{t('profile.noMro', lang)}</p>
          )}

          {orgs.map((org, i) => (
            <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 16, marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{org.org_name}</div>
                  {org.org_certificate && <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{t('profile.certificate', lang)}: {org.org_certificate}</div>}
                  {org.org_stamp_image && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>{t('profile.stamp', lang)}:</div>
                      <img src={org.org_stamp_image} alt="stamp" style={{ maxHeight: 60, maxWidth: 200, border: '1px solid var(--border)', borderRadius: 6 }} />
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditOrg(i)}>{t('btn.edit', lang)}</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteOrg(i)}>{t('btn.delete', lang)}</button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? <span className="spinner"></span> : t('btn.saveChanges', lang)}
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => setShowPasswordForm(!showPasswordForm)}>{t('btn.changePassword', lang)}</button>
        </div>
      </form>

      {editingOrg !== null && (
        <div className="modal-overlay" onClick={() => setEditingOrg(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h2>{editingOrg === -1 ? t('profile.addMroTitle', lang) : t('profile.editMroTitle', lang)}</h2>
              <button className="modal-close" onClick={() => setEditingOrg(null)}>&times;</button>
            </div>
            <div style={{ padding: '0 0 16px' }}>
              <div className="form-group">
                <label>{t('profile.mroName', lang)} *</label>
                <input type="text" value={orgForm.org_name} onChange={e => setOrgForm(p => ({ ...p, org_name: e.target.value }))} placeholder={t('profile.mroName', lang)} />
              </div>
              <div className="form-group">
                <label>{t('profile.mroCertificate', lang)}</label>
                <input type="text" value={orgForm.org_certificate} onChange={e => setOrgForm(p => ({ ...p, org_certificate: e.target.value }))} placeholder="IL.145.XXXX" />
              </div>
              <div className="form-group">
                <label>{t('profile.mroStamp', lang)}</label>
                {orgForm.org_stamp_image && (
                  <div style={{ marginBottom: 8 }}>
                    <img src={orgForm.org_stamp_image} alt="stamp" style={{ maxHeight: 80, maxWidth: 220, border: '1px solid var(--border)', borderRadius: 6 }} />
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  ref={el => stampFileInputRefs.current[editingOrg] = el}
                  style={{ display: 'none' }}
                  onChange={e => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => setOrgForm(p => ({ ...p, org_stamp_image: reader.result }))
                    reader.readAsDataURL(file)
                  }}
                />
                <button type="button" className="btn btn-secondary btn-sm"
                  onClick={() => stampFileInputRefs.current[editingOrg]?.click()}>
                  {orgForm.org_stamp_image ? t('profile.replaceStamp', lang) : t('profile.uploadStamp', lang)}
                </button>
                {orgForm.org_stamp_image && (
                  <button type="button" className="btn btn-danger btn-sm" style={{ marginRight: 8 }}
                    onClick={() => setOrgForm(p => ({ ...p, org_stamp_image: '' }))}>{t('profile.removeStamp', lang)}</button>
                )}
              </div>
            </div>
            <div className="form-actions" style={{ padding: 0 }}>
              <button type="button" className="btn btn-primary" onClick={saveOrg} disabled={!orgForm.org_name.trim()}>{t('btn.save', lang)}</button>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingOrg(null)}>{t('btn.cancel', lang)}</button>
            </div>
          </div>
        </div>
      )}

      {showPasswordForm && (
        <div className="modal-overlay" onClick={() => setShowPasswordForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{t('btn.changePassword', lang)}</h2>
              <button className="modal-close" onClick={() => setShowPasswordForm(false)}>&times;</button>
            </div>
            <form onSubmit={handleChangePassword}>
              <div className="form-group">
                <label>{t('profile.newPassword', lang)}</label>
                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={6} />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">{t('btn.changePassword', lang)}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowPasswordForm(false)}>{t('btn.cancel', lang)}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
