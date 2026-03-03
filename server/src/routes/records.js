const express = require('express');
const supabase = require('../supabase');
const { authenticateApiKey } = require('../middleware/auth');

const router = express.Router();

// Get all records (with search/filter)
router.get('/', authenticateApiKey, async (req, res) => {
  const {
    search, status, work_type, date_from, date_to,
    sort_by = 'record_date', sort_dir = 'DESC',
    page = 1, limit = 50
  } = req.query;

  const allowedSorts = ['record_date', 'client_name', 'created_at', 'status', 'work_type'];
  const sortCol = allowedSorts.includes(sort_by) ? sort_by : 'record_date';
  const ascending = sort_dir.toUpperCase() === 'ASC';

  const offset = (parseInt(page) - 1) * parseInt(limit);

  let query = supabase
    .from('records')
    .select('*', { count: 'exact' })
    .eq('user_id', req.user.id);

  if (search) {
    query = query.or(
      `client_name.ilike.%${search}%,client_address.ilike.%${search}%,client_city.ilike.%${search}%,equipment_type.ilike.%${search}%,work_description.ilike.%${search}%,site_name.ilike.%${search}%`
    );
  }

  if (status) {
    query = query.eq('status', status);
  }

  if (work_type) {
    query = query.eq('work_type', work_type);
  }

  if (date_from) {
    query = query.gte('record_date', date_from);
  }

  if (date_to) {
    query = query.lte('record_date', date_to);
  }

  query = query
    .order(sortCol, { ascending })
    .range(offset, offset + parseInt(limit) - 1);

  const { data: records, error, count } = await query;

  if (error) {
    return res.status(500).json({ error: 'שגיאה בשליפת רשומות' });
  }

  const total = count || 0;

  res.json({
    records: records || [],
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(total / parseInt(limit))
    }
  });
});

// Get single record
router.get('/:id', authenticateApiKey, async (req, res) => {
  const { data: record, error } = await supabase
    .from('records')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();

  if (error || !record) {
    return res.status(404).json({ error: 'רשומה לא נמצאה' });
  }
  res.json(record);
});

// Create record
router.post('/', authenticateApiKey, async (req, res) => {
  const {
    record_date, client_name, client_phone, client_address, client_city,
    site_name, equipment_type, equipment_manufacturer, equipment_model,
    equipment_serial, work_type, work_description, parts_used,
    refrigerant_type, refrigerant_amount, refrigerant_action,
    findings, recommendations, next_service_date,
    start_time, end_time, status, signature_image, client_signature
  } = req.body;

  if (!record_date) {
    return res.status(400).json({ error: 'תאריך נדרש' });
  }

  const { data: record, error } = await supabase
    .from('records')
    .insert({
      user_id: req.user.id,
      record_date,
      client_name: client_name || '',
      client_phone: client_phone || '',
      client_address: client_address || '',
      client_city: client_city || '',
      site_name: site_name || '',
      equipment_type: equipment_type || '',
      equipment_manufacturer: equipment_manufacturer || '',
      equipment_model: equipment_model || '',
      equipment_serial: equipment_serial || '',
      work_type: work_type || '',
      work_description: work_description || '',
      parts_used: parts_used || '',
      refrigerant_type: refrigerant_type || '',
      refrigerant_amount: refrigerant_amount || 0,
      refrigerant_action: refrigerant_action || '',
      findings: findings || '',
      recommendations: recommendations || '',
      next_service_date: next_service_date || '',
      start_time: start_time || '',
      end_time: end_time || '',
      status: status || 'completed',
      signed: !!signature_image,
      signature_image: signature_image || '',
      client_signature: client_signature || ''
    })
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: 'שגיאה ביצירת רשומה' });
  }

  res.status(201).json(record);
});

// Update record
router.put('/:id', authenticateApiKey, async (req, res) => {
  // Verify ownership
  const { data: existing, error: findError } = await supabase
    .from('records')
    .select('id')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();

  if (findError || !existing) {
    return res.status(404).json({ error: 'רשומה לא נמצאה' });
  }

  const fields = [
    'record_date', 'client_name', 'client_phone', 'client_address', 'client_city',
    'site_name', 'equipment_type', 'equipment_manufacturer', 'equipment_model',
    'equipment_serial', 'work_type', 'work_description', 'parts_used',
    'refrigerant_type', 'refrigerant_amount', 'refrigerant_action',
    'findings', 'recommendations', 'next_service_date',
    'start_time', 'end_time', 'status', 'signature_image', 'client_signature'
  ];

  const updates = {};
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (req.body.signature_image) {
    updates.signed = true;
  }

  if (Object.keys(updates).length === 0) {
    const { data: current } = await supabase.from('records').select('*').eq('id', req.params.id).single();
    return res.json(current);
  }

  const { data: record, error } = await supabase
    .from('records')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: 'שגיאה בעדכון רשומה' });
  }

  res.json(record);
});

// Delete record
router.delete('/:id', authenticateApiKey, async (req, res) => {
  const { data: existing } = await supabase
    .from('records')
    .select('id')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();

  if (!existing) {
    return res.status(404).json({ error: 'רשומה לא נמצאה' });
  }

  const { error } = await supabase
    .from('records')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);

  if (error) {
    return res.status(500).json({ error: 'שגיאה במחיקת רשומה' });
  }

  res.json({ message: 'הרשומה נמחקה בהצלחה' });
});

// Batch delete
router.post('/batch-delete', authenticateApiKey, async (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'נדרשת רשימת מזהים' });
  }

  const { error, count } = await supabase
    .from('records')
    .delete({ count: 'exact' })
    .in('id', ids)
    .eq('user_id', req.user.id);

  if (error) {
    return res.status(500).json({ error: 'שגיאה במחיקת רשומות' });
  }

  res.json({ message: `${count || 0} רשומות נמחקו` });
});

module.exports = router;
