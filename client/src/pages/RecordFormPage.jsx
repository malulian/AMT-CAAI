import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../utils/supabase'
import { useAuth } from '../context/AuthContext'
import { useLang } from '../context/LanguageContext'
import { t } from '../utils/t'

const WORK_TYPES = [
  { value: 'scheduled_maintenance', label: 'Scheduled Maintenance (100hr / Annual)' },
  { value: 'unscheduled_maintenance', label: 'Unscheduled Maintenance' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'repair', label: 'Repair' },
  { value: 'modification', label: 'Modification / STC' },
  { value: 'overhaul', label: 'Overhaul' },
  { value: 'troubleshooting', label: 'Troubleshooting' },
  { value: 'component_replacement', label: 'Component Replacement' },
  { value: 'airworthiness_directive', label: 'Airworthiness Directive (AD)' },
  { value: 'service_bulletin', label: 'Service Bulletin (SB)' },
  { value: 'ground_run', label: 'Ground Run / Engine Run-up' },
  { value: 'ferry_flight', label: 'Ferry Flight Preparation' },
  { value: 'return_to_service', label: 'Return to Service (RTS)' },
  { value: 'other', label: 'Other' },
]

export default function RecordFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { lang } = useLang()
  const isEdit = !!id
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [form, setForm] = useState({
    record_date: new Date().toISOString().split('T')[0],
    work_type: 'scheduled_maintenance',
    work_description: '',
    equipment_manufacturer: '',
    equipment_model: '',
    equipment_serial: '',
    equipment_type: '',
    signature_image: '',
    client_signature: '',
    site_name: '',
  })

  const [aircraftHistory, setAircraftHistory] = useState([])
  const [suggestions, setSuggestions] = useState({ equipment_manufacturer: [], equipment_model: [], equipment_serial: [] })
  const [activeSugField, setActiveSugField] = useState(null)

  const techSigCanvasRef = useRef(null)
  const supSigCanvasRef = useRef(null)
  const [isDrawingTech, setIsDrawingTech] = useState(false)
  const [isDrawingSup, setIsDrawingSup] = useState(false)

  useEffect(() => {
    supabase.from('records').select('equipment_manufacturer,equipment_model,equipment_serial').then(({ data }) => {
      if (data) {
        const unique = []
        const seen = new Set()
        for (const r of data) {
          const key = [r.equipment_manufacturer, r.equipment_model, r.equipment_serial].join('|')
          if (!seen.has(key) && (r.equipment_manufacturer || r.equipment_model || r.equipment_serial)) {
            seen.add(key)
            unique.push(r)
          }
        }
        setAircraftHistory(unique)
      }
    })
  }, [])

  const updateSuggestions = (field, value) => {
    if (!value.trim()) { setSuggestions(prev => ({ ...prev, [field]: [] })); return }
    const lower = value.toLowerCase()
    const matches = [...new Set(
      aircraftHistory
        .map(r => r[field])
        .filter(v => v && v.toLowerCase().includes(lower))
    )].slice(0, 8)
    setSuggestions(prev => ({ ...prev, [field]: matches }))
  }

  const handleAircraftChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
    updateSuggestions(name, value)
    setActiveSugField(name)
  }

  const applySuggestion = (field, value) => {
    setForm(prev => {
      const updated = { ...prev, [field]: value }
      const match = aircraftHistory.find(r => r[field] === value)
      if (match) {
        if (!prev.equipment_manufacturer && match.equipment_manufacturer) updated.equipment_manufacturer = match.equipment_manufacturer
        if (!prev.equipment_model && match.equipment_model) updated.equipment_model = match.equipment_model
        if (!prev.equipment_serial && match.equipment_serial) updated.equipment_serial = match.equipment_serial
        updated[field] = value
      }
      return updated
    })
    setSuggestions({ equipment_manufacturer: [], equipment_model: [], equipment_serial: [] })
    setActiveSugField(null)
  }

  useEffect(() => {
    if (isEdit) {
      supabase.from('records').select('*').eq('id', id).single()
        .then(({ data, error: err }) => {
          if (err) setError(err.message)
          else if (data) {
            setForm({
              record_date: data.record_date || new Date().toISOString().split('T')[0],
              work_type: data.work_type || 'scheduled_maintenance',
              work_description: data.work_description || '',
              equipment_manufacturer: data.equipment_manufacturer || '',
              equipment_model: data.equipment_model || '',
              equipment_serial: data.equipment_serial || '',
              equipment_type: data.equipment_type || '',
              signature_image: data.signature_image || '',
              client_signature: data.client_signature || '',
              site_name: data.site_name || '',
            })
          }
        })
        .finally(() => setLoading(false))
    }
  }, [id])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(''); setSuccess(''); setSaving(true)

    const payload = {
      record_date: form.record_date,
      work_type: form.work_type,
      work_description: form.work_description,
      equipment_manufacturer: form.equipment_manufacturer,
      equipment_model: form.equipment_model,
      equipment_serial: form.equipment_serial,
      equipment_type: [form.equipment_manufacturer, form.equipment_model].filter(Boolean).join(' '),
      site_name: form.site_name,
      signature_image: form.signature_image,
      client_signature: form.client_signature,
      signed: !!form.signature_image,
      status: 'completed',
    }

    try {
      if (isEdit) {
        const { error: err } = await supabase.from('records').update(payload).eq('id', id)
        if (err) throw err
        setSuccess(t('form.updated', lang))
      } else {
        payload.user_id = user.id
        const { error: err } = await supabase.from('records').insert(payload)
        if (err) throw err
        setSuccess(t('form.saved', lang))
        setTimeout(() => navigate('/records'), 1000)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const startDrawing = (canvasRef, setIsDrawing) => (e) => {
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX ?? e.touches?.[0]?.clientX) - rect.left
    const y = (e.clientY ?? e.touches?.[0]?.clientY) - rect.top
    ctx.beginPath(); ctx.moveTo(x, y); setIsDrawing(true)
  }

  const draw = (canvasRef, isDrawing) => (e) => {
    e.preventDefault()
    if (!isDrawing) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX ?? e.touches?.[0]?.clientX) - rect.left
    const y = (e.clientY ?? e.touches?.[0]?.clientY) - rect.top
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.strokeStyle = '#000'
    ctx.lineTo(x, y); ctx.stroke()
  }

  const stopDrawing = (canvasRef, setIsDrawing, field) => () => {
    setIsDrawing(false)
    const canvas = canvasRef.current
    if (canvas) setForm(prev => ({ ...prev, [field]: canvas.toDataURL() }))
  }

  const clearCanvas = (canvasRef, field) => () => {
    const canvas = canvasRef.current
    if (canvas) {
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
      setForm(prev => ({ ...prev, [field]: '' }))
    }
  }

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>

  const aircraftFields = [
    { name: 'equipment_manufacturer', label: t('form.manufacturer', lang), placeholder: t('form.manufacturerPlaceholder', lang) },
    { name: 'equipment_model', label: t('form.model', lang), placeholder: t('form.modelPlaceholder', lang) },
    { name: 'equipment_serial', label: t('form.registration', lang), placeholder: t('form.registrationPlaceholder', lang) },
  ]

  return (
    <div>
      <div className="page-header">
        <h1>{isEdit ? t('form.title.edit', lang) : t('form.title.new', lang)}</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/records')}>{t('btn.back', lang)}</button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit}>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>{t('form.taskDetails', lang)}</h3>
          <div className="form-row">
            <div className="form-group">
              <label>{t('form.date', lang)} *</label>
              <input type="date" name="record_date" value={form.record_date} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>{t('form.jobNo', lang)}</label>
              <input type="text" name="site_name" value={form.site_name} onChange={handleChange} placeholder={t('form.jobNo', lang)} />
            </div>
            <div className="form-group">
              <label>{t('form.activityType', lang)}</label>
              <select name="work_type" value={form.work_type} onChange={handleChange}>
                {WORK_TYPES.map(wt => <option key={wt.value} value={wt.value}>{wt.label}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>{t('form.aircraftDetails', lang)}</h3>
          <div className="form-row">
            {aircraftFields.map(field => (
              <div className="form-group" key={field.name} style={{ position: 'relative' }}>
                <label>{field.label}</label>
                <input
                  type="text"
                  name={field.name}
                  value={form[field.name]}
                  onChange={handleAircraftChange}
                  onFocus={() => { updateSuggestions(field.name, form[field.name]); setActiveSugField(field.name) }}
                  onBlur={() => setTimeout(() => setActiveSugField(null), 150)}
                  placeholder={field.placeholder}
                  autoComplete="off"
                />
                {activeSugField === field.name && suggestions[field.name].length > 0 && (
                  <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10,
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: '0 0 8px 8px', boxShadow: 'var(--shadow-lg)',
                    maxHeight: 180, overflowY: 'auto',
                  }}>
                    {suggestions[field.name].map((s, i) => (
                      <div
                        key={i}
                        onMouseDown={() => applySuggestion(field.name, s)}
                        style={{
                          padding: '8px 12px', cursor: 'pointer', fontSize: 14,
                          borderBottom: '1px solid var(--border)',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'var(--primary-light)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        {s}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>{t('form.workDescription', lang)}</h3>
          <div className="form-group">
            <textarea name="work_description" value={form.work_description} onChange={handleChange} rows={5} placeholder={t('form.workDescPlaceholder', lang)} />
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>{t('form.signatures', lang)}</h3>
          <div className="form-row">

            <div className="form-group">
              <label>{t('form.techSignature', lang)}</label>
              {form.signature_image ? (
                <div>
                  <img src={form.signature_image} alt="signature" className="signature-preview" />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={() => { clearCanvas(techSigCanvasRef, 'signature_image')(); setForm(prev => ({ ...prev, signature_image: '' })) }}>
                    {t('btn.reSign', lang)}
                  </button>
                </div>
              ) : (
                <div>
                  <canvas ref={techSigCanvasRef} width={300} height={120} className="signature-canvas"
                    onMouseDown={startDrawing(techSigCanvasRef, setIsDrawingTech)}
                    onMouseMove={draw(techSigCanvasRef, isDrawingTech)}
                    onMouseUp={stopDrawing(techSigCanvasRef, setIsDrawingTech, 'signature_image')}
                    onMouseLeave={stopDrawing(techSigCanvasRef, setIsDrawingTech, 'signature_image')}
                    onTouchStart={startDrawing(techSigCanvasRef, setIsDrawingTech)}
                    onTouchMove={draw(techSigCanvasRef, isDrawingTech)}
                    onTouchEnd={stopDrawing(techSigCanvasRef, setIsDrawingTech, 'signature_image')} />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={clearCanvas(techSigCanvasRef, 'signature_image')}>{t('btn.clear', lang)}</button>
                </div>
              )}
            </div>

            <div className="form-group">
              <label>{t('form.supSignature', lang)}</label>
              {form.client_signature ? (
                <div>
                  <img src={form.client_signature} alt="supervisor signature" className="signature-preview" />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={() => setForm(prev => ({ ...prev, client_signature: '' }))}>
                    {t('btn.reSign', lang)}
                  </button>
                </div>
              ) : (
                <div>
                  <canvas ref={supSigCanvasRef} width={300} height={120} className="signature-canvas"
                    onMouseDown={startDrawing(supSigCanvasRef, setIsDrawingSup)}
                    onMouseMove={draw(supSigCanvasRef, isDrawingSup)}
                    onMouseUp={stopDrawing(supSigCanvasRef, setIsDrawingSup, 'client_signature')}
                    onMouseLeave={stopDrawing(supSigCanvasRef, setIsDrawingSup, 'client_signature')}
                    onTouchStart={startDrawing(supSigCanvasRef, setIsDrawingSup)}
                    onTouchMove={draw(supSigCanvasRef, isDrawingSup)}
                    onTouchEnd={stopDrawing(supSigCanvasRef, setIsDrawingSup, 'client_signature')} />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={clearCanvas(supSigCanvasRef, 'client_signature')}>{t('btn.clear', lang)}</button>
                </div>
              )}
            </div>

          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? <span className="spinner"></span> : isEdit ? t('form.updateRecord', lang) : t('form.saveRecord', lang)}
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/records')}>{t('btn.cancel', lang)}</button>
        </div>

      </form>
    </div>
  )
}
