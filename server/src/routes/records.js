const express = require('express');
const db = require('../database');
const { authenticateApiKey } = require('../middleware/auth');

const router = express.Router();

// Get all records (with search/filter)
router.get('/', authenticateApiKey, (req, res) => {
  const {
    search, status, work_type, date_from, date_to,
    sort_by = 'record_date', sort_dir = 'DESC',
    page = 1, limit = 50
  } = req.query;

  let where = ['user_id = ?'];
  let params = [req.user.id];

  if (search) {
    where.push(`(client_name LIKE ? OR client_address LIKE ? OR client_city LIKE ? OR equipment_type LIKE ? OR work_description LIKE ? OR site_name LIKE ?)`);
    const s = `%${search}%`;
    params.push(s, s, s, s, s, s);
  }

  if (status) {
    where.push('status = ?');
    params.push(status);
  }

  if (work_type) {
    where.push('work_type = ?');
    params.push(work_type);
  }

  if (date_from) {
    where.push('record_date >= ?');
    params.push(date_from);
  }

  if (date_to) {
    where.push('record_date <= ?');
    params.push(date_to);
  }

  const allowedSorts = ['record_date', 'client_name', 'created_at', 'status', 'work_type'];
  const sortCol = allowedSorts.includes(sort_by) ? sort_by : 'record_date';
  const sortDirection = sort_dir.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const offset = (parseInt(page) - 1) * parseInt(limit);

  const countQuery = `SELECT COUNT(*) as total FROM records WHERE ${where.join(' AND ')}`;
  const total = db.prepare(countQuery).get(...params).total;

  const query = `SELECT * FROM records WHERE ${where.join(' AND ')} ORDER BY ${sortCol} ${sortDirection} LIMIT ? OFFSET ?`;
  const records = db.prepare(query).all(...params, parseInt(limit), offset);

  res.json({
    records,
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil(total / parseInt(limit))
    }
  });
});

// Get single record
router.get('/:id', authenticateApiKey, (req, res) => {
  const record = db.prepare('SELECT * FROM records WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!record) {
    return res.status(404).json({ error: 'רשומה לא נמצאה' });
  }
  res.json(record);
});

// Create record
router.post('/', authenticateApiKey, (req, res) => {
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

  const result = db.prepare(`
    INSERT INTO records (
      user_id, record_date, client_name, client_phone, client_address, client_city,
      site_name, equipment_type, equipment_manufacturer, equipment_model,
      equipment_serial, work_type, work_description, parts_used,
      refrigerant_type, refrigerant_amount, refrigerant_action,
      findings, recommendations, next_service_date,
      start_time, end_time, status, signed, signature_image, client_signature
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id, record_date,
    client_name || '', client_phone || '', client_address || '', client_city || '',
    site_name || '', equipment_type || '', equipment_manufacturer || '', equipment_model || '',
    equipment_serial || '', work_type || '', work_description || '', parts_used || '',
    refrigerant_type || '', refrigerant_amount || 0, refrigerant_action || '',
    findings || '', recommendations || '', next_service_date || '',
    start_time || '', end_time || '', status || 'completed',
    signature_image ? 1 : 0, signature_image || '', client_signature || ''
  );

  const record = db.prepare('SELECT * FROM records WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(record);
});

// Update record
router.put('/:id', authenticateApiKey, (req, res) => {
  const existing = db.prepare('SELECT * FROM records WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) {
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

  const updates = [];
  const values = [];

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(req.body[field]);
    }
  }

  if (req.body.signature_image) {
    updates.push('signed = 1');
  }

  if (updates.length === 0) {
    return res.json(existing);
  }

  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id, req.user.id);

  db.prepare(`UPDATE records SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);

  const record = db.prepare('SELECT * FROM records WHERE id = ?').get(req.params.id);
  res.json(record);
});

// Delete record
router.delete('/:id', authenticateApiKey, (req, res) => {
  const existing = db.prepare('SELECT * FROM records WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'רשומה לא נמצאה' });
  }

  db.prepare('DELETE FROM records WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ message: 'הרשומה נמחקה בהצלחה' });
});

// Batch delete
router.post('/batch-delete', authenticateApiKey, (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'נדרשת רשימת מזהים' });
  }

  const placeholders = ids.map(() => '?').join(',');
  const deleted = db.prepare(`DELETE FROM records WHERE id IN (${placeholders}) AND user_id = ?`).run(...ids, req.user.id);
  res.json({ message: `${deleted.changes} רשומות נמחקו` });
});

module.exports = router;
