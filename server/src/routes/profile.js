const express = require('express');
const multer = require('multer');
const supabase = require('../supabase');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Configure multer for memory storage (we'll upload to Supabase Storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const path = require('path');
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) return cb(null, true);
    cb(new Error('רק קבצי תמונה מותרים'));
  }
});

// Get profile
router.get('/', authenticateToken, async (req, res) => {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .single();

  if (error || !profile) {
    return res.status(404).json({ error: 'פרופיל לא נמצא' });
  }
  res.json(profile);
});

// Update profile
router.put('/', authenticateToken, async (req, res) => {
  const {
    full_name, license_number, license_type, license_expiry,
    company_name, company_id, phone, email, address, city,
    specialization, experience_years, notes
  } = req.body;

  const updates = {};
  if (full_name !== undefined) updates.full_name = full_name;
  if (license_number !== undefined) updates.license_number = license_number;
  if (license_type !== undefined) updates.license_type = license_type;
  if (license_expiry !== undefined) updates.license_expiry = license_expiry;
  if (company_name !== undefined) updates.company_name = company_name;
  if (company_id !== undefined) updates.company_id = company_id;
  if (phone !== undefined) updates.phone = phone;
  if (email !== undefined) updates.email = email;
  if (address !== undefined) updates.address = address;
  if (city !== undefined) updates.city = city;
  if (specialization !== undefined) updates.specialization = specialization;
  if (experience_years !== undefined) updates.experience_years = experience_years;
  if (notes !== undefined) updates.notes = notes;

  const { data: profile, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('user_id', req.user.id)
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: 'שגיאה בעדכון פרופיל' });
  }

  res.json(profile);
});

// Upload signature image (to Supabase Storage)
router.post('/signature', authenticateToken, upload.single('signature'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'לא הועלה קובץ' });
  }

  const path = require('path');
  const ext = path.extname(req.file.originalname);
  const fileName = `signatures/${req.user.id}-${Date.now()}${ext}`;

  // Upload to Supabase Storage
  const { error: uploadError } = await supabase.storage
    .from('uploads')
    .upload(fileName, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: true
    });

  if (uploadError) {
    return res.status(500).json({ error: 'שגיאה בהעלאת הקובץ' });
  }

  const { data: { publicUrl } } = supabase.storage
    .from('uploads')
    .getPublicUrl(fileName);

  await supabase
    .from('profiles')
    .update({ signature_image: publicUrl })
    .eq('user_id', req.user.id);

  res.json({ signature_image: publicUrl });
});

// Upload signature as base64
router.post('/signature-base64', authenticateToken, async (req, res) => {
  const { signature } = req.body;
  if (!signature) {
    return res.status(400).json({ error: 'לא התקבלה חתימה' });
  }

  const { error } = await supabase
    .from('profiles')
    .update({ signature_image: signature })
    .eq('user_id', req.user.id);

  if (error) {
    return res.status(500).json({ error: 'שגיאה בשמירת חתימה' });
  }

  res.json({ signature_image: signature });
});

module.exports = router;
