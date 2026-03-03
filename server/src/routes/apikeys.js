const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all API keys for user
router.get('/', authenticateToken, (req, res) => {
  const keys = db.prepare('SELECT id, name, key, active, created_at FROM api_keys WHERE user_id = ?').all(req.user.id);
  res.json(keys);
});

// Create new API key
router.post('/', authenticateToken, (req, res) => {
  const { name } = req.body;
  const key = `tlb_${uuidv4().replace(/-/g, '')}`;

  const result = db.prepare('INSERT INTO api_keys (user_id, key, name) VALUES (?, ?, ?)')
    .run(req.user.id, key, name || 'Default');

  const apiKey = db.prepare('SELECT id, name, key, active, created_at FROM api_keys WHERE id = ?')
    .get(result.lastInsertRowid);

  res.status(201).json(apiKey);
});

// Toggle API key active status
router.put('/:id/toggle', authenticateToken, (req, res) => {
  const existing = db.prepare('SELECT * FROM api_keys WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'מפתח לא נמצא' });
  }

  db.prepare('UPDATE api_keys SET active = ? WHERE id = ?').run(existing.active ? 0 : 1, req.params.id);
  const updated = db.prepare('SELECT id, name, key, active, created_at FROM api_keys WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// Delete API key
router.delete('/:id', authenticateToken, (req, res) => {
  const existing = db.prepare('SELECT * FROM api_keys WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'מפתח לא נמצא' });
  }

  db.prepare('DELETE FROM api_keys WHERE id = ?').run(req.params.id);
  res.json({ message: 'המפתח נמחק' });
});

module.exports = router;
