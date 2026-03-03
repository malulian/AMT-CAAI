const supabase = require('../supabase');

async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'נדרשת התחברות' });
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
      return res.status(403).json({ error: 'טוקן לא תקין' });
    }
    req.user = { id: user.id, email: user.email, username: user.user_metadata?.username || user.email };
    next();
  } catch (err) {
    return res.status(403).json({ error: 'טוקן לא תקין' });
  }
}

async function authenticateApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey) {
    return authenticateToken(req, res, next);
  }

  const { data: keyRecord, error } = await supabase
    .from('api_keys')
    .select('*')
    .eq('key', apiKey)
    .eq('active', true)
    .single();

  if (error || !keyRecord) {
    return res.status(403).json({ error: 'מפתח API לא תקין' });
  }

  req.user = { id: keyRecord.user_id };
  next();
}

module.exports = { authenticateToken, authenticateApiKey };
