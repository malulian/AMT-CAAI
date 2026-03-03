const express = require('express');
const { v4: uuidv4 } = require('uuid');
const supabase = require('../supabase');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get all API keys for user
router.get('/', authenticateToken, async (req, res) => {
  const { data: keys, error } = await supabase
    .from('api_keys')
    .select('id, name, key, active, created_at')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: 'שגיאה בשליפת מפתחות' });
  }

  res.json(keys || []);
});

// Create new API key
router.post('/', authenticateToken, async (req, res) => {
  const { name } = req.body;
  const key = `tlb_${uuidv4().replace(/-/g, '')}`;

  const { data: apiKey, error } = await supabase
    .from('api_keys')
    .insert({
      user_id: req.user.id,
      key,
      name: name || 'Default'
    })
    .select('id, name, key, active, created_at')
    .single();

  if (error) {
    return res.status(500).json({ error: 'שגיאה ביצירת מפתח' });
  }

  res.status(201).json(apiKey);
});

// Toggle API key active status
router.put('/:id/toggle', authenticateToken, async (req, res) => {
  const { data: existing, error: findError } = await supabase
    .from('api_keys')
    .select('*')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();

  if (findError || !existing) {
    return res.status(404).json({ error: 'מפתח לא נמצא' });
  }

  const { data: updated, error } = await supabase
    .from('api_keys')
    .update({ active: !existing.active })
    .eq('id', req.params.id)
    .select('id, name, key, active, created_at')
    .single();

  if (error) {
    return res.status(500).json({ error: 'שגיאה בעדכון מפתח' });
  }

  res.json(updated);
});

// Delete API key
router.delete('/:id', authenticateToken, async (req, res) => {
  const { data: existing } = await supabase
    .from('api_keys')
    .select('id')
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();

  if (!existing) {
    return res.status(404).json({ error: 'מפתח לא נמצא' });
  }

  const { error } = await supabase
    .from('api_keys')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    return res.status(500).json({ error: 'שגיאה במחיקת מפתח' });
  }

  res.json({ message: 'המפתח נמחק' });
});

module.exports = router;
