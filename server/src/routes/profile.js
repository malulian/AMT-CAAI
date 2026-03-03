const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Configure multer for signature uploads
const uploadsDir = path.join(__dirname, '..', '..', 'data', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `signature-${req.user.id}-${Date.now()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) return cb(null, true);
    cb(new Error('רק קבצי תמונה מותרים'));
  }
});

// Get profile
router.get('/', authenticateToken, (req, res) => {
  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  if (!profile) {
    return res.status(404).json({ error: 'פרופיל לא נמצא' });
  }
  res.json(profile);
});

// Update profile
router.put('/', authenticateToken, (req, res) => {
  const {
    full_name, license_number, license_type, license_expiry,
    company_name, company_id, phone, email, address, city,
    specialization, experience_years, notes
  } = req.body;

  db.prepare(`
    UPDATE profiles SET
      full_name = COALESCE(?, full_name),
      license_number = COALESCE(?, license_number),
      license_type = COALESCE(?, license_type),
      license_expiry = COALESCE(?, license_expiry),
      company_name = COALESCE(?, company_name),
      company_id = COALESCE(?, company_id),
      phone = COALESCE(?, phone),
      email = COALESCE(?, email),
      address = COALESCE(?, address),
      city = COALESCE(?, city),
      specialization = COALESCE(?, specialization),
      experience_years = COALESCE(?, experience_years),
      notes = COALESCE(?, notes),
      updated_at = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(
    full_name, license_number, license_type, license_expiry,
    company_name, company_id, phone, email, address, city,
    specialization, experience_years, notes,
    req.user.id
  );

  const profile = db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  res.json(profile);
});

// Upload signature image
router.post('/signature', authenticateToken, upload.single('signature'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'לא הועלה קובץ' });
  }

  const signaturePath = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE profiles SET signature_image = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
    .run(signaturePath, req.user.id);

  res.json({ signature_image: signaturePath });
});

// Upload signature as base64
router.post('/signature-base64', authenticateToken, (req, res) => {
  const { signature } = req.body;
  if (!signature) {
    return res.status(400).json({ error: 'לא התקבלה חתימה' });
  }

  db.prepare('UPDATE profiles SET signature_image = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
    .run(signature, req.user.id);

  res.json({ signature_image: signature });
});

module.exports = router;
