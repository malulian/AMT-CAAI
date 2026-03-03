const jwt = require('jsonwebtoken');
const db = require('../database');

const JWT_SECRET = process.env.JWT_SECRET || 'technician-logbook-secret-key-change-in-production';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'נדרשת התחברות' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'טוקן לא תקין' });
  }
}

function authenticateApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey) {
    return authenticateToken(req, res, next);
  }

  const keyRecord = db.prepare('SELECT * FROM api_keys WHERE key = ? AND active = 1').get(apiKey);
  if (!keyRecord) {
    return res.status(403).json({ error: 'מפתח API לא תקין' });
  }

  req.user = { id: keyRecord.user_id };
  next();
}

module.exports = { authenticateToken, authenticateApiKey, JWT_SECRET };
