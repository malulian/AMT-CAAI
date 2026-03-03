import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api from '../utils/api'

const WORK_TYPES = [
  { value: 'installation', label: 'התקנה' },
  { value: 'maintenance', label: 'תחזוקה' },
  { value: 'repair', label: 'תיקון' },
  { value: 'inspection', label: 'בדיקה' },
  { value: 'consultation', label: 'ייעוץ' },
  { value: 'emergency', label: 'חירום' },
  { value: 'other', label: 'אחר' }
]

const REFRIGERANT_TYPES = [
  'R-22', 'R-32', 'R-134a', 'R-404A', 'R-407C', 'R-410A', 'R-507', 'R-600a', 'R-290', 'אחר'
]

const REFRIGERANT_ACTIONS = [
  { value: 'fill', label: 'מילוי' },
  { value: 'recovery', label: 'שאיבה' },
  { value: 'topup', label: 'השלמה' },
  { value: 'replace', label: 'החלפה' },
  { value: 'none', label: 'ללא' }
]

export default function RecordFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEdit = !!id
  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [form, setForm] = useState({
    record_date: new Date().toISOString().split('T')[0],
    client_name: '',
    client_phone: '',
    client_address: '',
    client_city: '',
    site_name: '',
    equipment_type: '',
    equipment_manufacturer: '',
    equipment_model: '',
    equipment_serial: '',
    work_type: 'maintenance',
    work_description: '',
    parts_used: '',
    refrigerant_type: '',
    refrigerant_amount: 0,
    refrigerant_action: 'none',
    findings: '',
    recommendations: '',
    next_service_date: '',
    start_time: '',
    end_time: '',
    status: 'completed',
    signature_image: '',
    client_signature: ''
  })

  // Signature canvas refs
  const techSigCanvasRef = useRef(null)
  const clientSigCanvasRef = useRef(null)
  const [isDrawingTech, setIsDrawingTech] = useState(false)
  const [isDrawingClient, setIsDrawingClient] = useState(false)

  useEffect(() => {
    if (isEdit) {
      api.get(`/records/${id}`)
        .then(res => {
          setForm(res.data)
        })
        .catch(err => {
          setError(err.message)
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
    setError('')
    setSuccess('')
    setSaving(true)

    try {
      if (isEdit) {
        await api.put(`/records/${id}`, form)
        setSuccess('הרשומה עודכנה בהצלחה')
      } else {
        await api.post('/records', form)
        setSuccess('הרשומה נוצרה בהצלחה')
        setTimeout(() => navigate('/records'), 1000)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // Signature drawing functions
  const startDrawing = (canvasRef, setIsDrawing) => (e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left
    const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top
    ctx.beginPath()
    ctx.moveTo(x, y)
    setIsDrawing(true)
  }

  const draw = (canvasRef, isDrawing) => (e) => {
    if (!isDrawing) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left
    const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#000'
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const stopDrawing = (canvasRef, setIsDrawing, field) => () => {
    setIsDrawing(false)
    const canvas = canvasRef.current
    if (canvas) {
      setForm(prev => ({ ...prev, [field]: canvas.toDataURL() }))
    }
  }

  const clearCanvas = (canvasRef, field) => () => {
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      setForm(prev => ({ ...prev, [field]: '' }))
    }
  }

  if (loading) {
    return <div className="loading-page"><div className="spinner"></div></div>
  }

  return (
    <div>
      <div className="page-header">
        <h1>{isEdit ? 'עריכת רשומה' : 'רשומה חדשה'}</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/records')}>
          חזרה לרשומות
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit}>
        {/* General Details */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטים כלליים</h3>
          <div className="form-row">
            <div className="form-group">
              <label>תאריך *</label>
              <input type="date" name="record_date" value={form.record_date} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>סוג עבודה</label>
              <select name="work_type" value={form.work_type} onChange={handleChange}>
                {WORK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>סטטוס</label>
              <select name="status" value={form.status} onChange={handleChange}>
                <option value="completed">הושלם</option>
                <option value="pending">ממתין</option>
                <option value="in_progress">בביצוע</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>שעת התחלה</label>
              <input type="time" name="start_time" value={form.start_time} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>שעת סיום</label>
              <input type="time" name="end_time" value={form.end_time} onChange={handleChange} />
            </div>
          </div>
        </div>

        {/* Client Details */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטי לקוח</h3>
          <div className="form-row">
            <div className="form-group">
              <label>שם לקוח</label>
              <input type="text" name="client_name" value={form.client_name} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>טלפון</label>
              <input type="tel" name="client_phone" value={form.client_phone} onChange={handleChange} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>כתובת</label>
              <input type="text" name="client_address" value={form.client_address} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>עיר</label>
              <input type="text" name="client_city" value={form.client_city} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>שם אתר / מתקן</label>
              <input type="text" name="site_name" value={form.site_name} onChange={handleChange} />
            </div>
          </div>
        </div>

        {/* Equipment Details */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטי ציוד</h3>
          <div className="form-row">
            <div className="form-group">
              <label>סוג ציוד</label>
              <input type="text" name="equipment_type" value={form.equipment_type} onChange={handleChange}
                placeholder="מזגן, מקרר, מכונת קירור..." />
            </div>
            <div className="form-group">
              <label>יצרן</label>
              <input type="text" name="equipment_manufacturer" value={form.equipment_manufacturer} onChange={handleChange} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>דגם</label>
              <input type="text" name="equipment_model" value={form.equipment_model} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>מספר סידורי</label>
              <input type="text" name="equipment_serial" value={form.equipment_serial} onChange={handleChange} />
            </div>
          </div>
        </div>

        {/* Work Details */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>פרטי עבודה</h3>
          <div className="form-group">
            <label>תיאור העבודה</label>
            <textarea name="work_description" value={form.work_description} onChange={handleChange} rows={4}
              placeholder="תאר את העבודה שבוצעה..." />
          </div>
          <div className="form-group">
            <label>חלקים שהוחלפו / חומרים</label>
            <textarea name="parts_used" value={form.parts_used} onChange={handleChange} rows={2}
              placeholder="רשום חלקים וכמויות..." />
          </div>
        </div>

        {/* Refrigerant */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>גז קירור</h3>
          <div className="form-row">
            <div className="form-group">
              <label>סוג גז</label>
              <select name="refrigerant_type" value={form.refrigerant_type} onChange={handleChange}>
                <option value="">ללא</option>
                {REFRIGERANT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>כמות (ק"ג)</label>
              <input type="number" name="refrigerant_amount" value={form.refrigerant_amount}
                onChange={handleChange} step="0.1" min="0" />
            </div>
            <div className="form-group">
              <label>פעולה</label>
              <select name="refrigerant_action" value={form.refrigerant_action} onChange={handleChange}>
                {REFRIGERANT_ACTIONS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Findings & Recommendations */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>ממצאים והמלצות</h3>
          <div className="form-group">
            <label>ממצאים</label>
            <textarea name="findings" value={form.findings} onChange={handleChange} rows={3} />
          </div>
          <div className="form-group">
            <label>המלצות</label>
            <textarea name="recommendations" value={form.recommendations} onChange={handleChange} rows={3} />
          </div>
          <div className="form-group">
            <label>תאריך טיפול הבא</label>
            <input type="date" name="next_service_date" value={form.next_service_date} onChange={handleChange} />
          </div>
        </div>

        {/* Signatures */}
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>חתימות</h3>
          <div className="form-row">
            <div className="form-group">
              <label>חתימת טכנאי</label>
              {form.signature_image && !techSigCanvasRef.current ? (
                <div>
                  <img src={form.signature_image} alt="חתימה" className="signature-preview" />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={() => setForm(prev => ({ ...prev, signature_image: '' }))}>
                    חתום מחדש
                  </button>
                </div>
              ) : (
                <div>
                  <canvas
                    ref={techSigCanvasRef}
                    width={300}
                    height={120}
                    className="signature-canvas"
                    onMouseDown={startDrawing(techSigCanvasRef, setIsDrawingTech)}
                    onMouseMove={draw(techSigCanvasRef, isDrawingTech)}
                    onMouseUp={stopDrawing(techSigCanvasRef, setIsDrawingTech, 'signature_image')}
                    onMouseLeave={stopDrawing(techSigCanvasRef, setIsDrawingTech, 'signature_image')}
                    onTouchStart={startDrawing(techSigCanvasRef, setIsDrawingTech)}
                    onTouchMove={draw(techSigCanvasRef, isDrawingTech)}
                    onTouchEnd={stopDrawing(techSigCanvasRef, setIsDrawingTech, 'signature_image')}
                  />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={clearCanvas(techSigCanvasRef, 'signature_image')}>
                    נקה חתימה
                  </button>
                </div>
              )}
            </div>
            <div className="form-group">
              <label>חתימת לקוח</label>
              {form.client_signature && !clientSigCanvasRef.current ? (
                <div>
                  <img src={form.client_signature} alt="חתימת לקוח" className="signature-preview" />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={() => setForm(prev => ({ ...prev, client_signature: '' }))}>
                    חתום מחדש
                  </button>
                </div>
              ) : (
                <div>
                  <canvas
                    ref={clientSigCanvasRef}
                    width={300}
                    height={120}
                    className="signature-canvas"
                    onMouseDown={startDrawing(clientSigCanvasRef, setIsDrawingClient)}
                    onMouseMove={draw(clientSigCanvasRef, isDrawingClient)}
                    onMouseUp={stopDrawing(clientSigCanvasRef, setIsDrawingClient, 'client_signature')}
                    onMouseLeave={stopDrawing(clientSigCanvasRef, setIsDrawingClient, 'client_signature')}
                    onTouchStart={startDrawing(clientSigCanvasRef, setIsDrawingClient)}
                    onTouchMove={draw(clientSigCanvasRef, isDrawingClient)}
                    onTouchEnd={stopDrawing(clientSigCanvasRef, setIsDrawingClient, 'client_signature')}
                  />
                  <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}
                    onClick={clearCanvas(clientSigCanvasRef, 'client_signature')}>
                    נקה חתימה
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? <span className="spinner"></span> : isEdit ? 'עדכן רשומה' : 'שמור רשומה'}
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/records')}>
            ביטול
          </button>
        </div>
      </form>
    </div>
  )
}
