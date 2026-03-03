const express = require('express');
const supabase = require('../supabase');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Login - uses Supabase Auth
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'שם משתמש וסיסמה נדרשים' });
  }

  // Look up the user's email by username from profiles
  const { data: profileData } = await supabase
    .from('profiles')
    .select('email, user_id')
    .eq('username', username)
    .single();

  // Try login with username as email, or the email from profile
  const email = profileData?.email || username;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    return res.status(401).json({ error: 'שם משתמש או סיסמה שגויים' });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', data.user.id)
    .single();

  res.json({
    token: data.session.access_token,
    refreshToken: data.session.refresh_token,
    user: {
      id: data.user.id,
      username: profile?.username || data.user.user_metadata?.username || data.user.email,
      fullName: profile?.full_name || ''
    }
  });
});

// Register - uses Supabase Auth
router.post('/register', async (req, res) => {
  const { username, password, fullName } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'שם משתמש וסיסמה נדרשים' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'הסיסמה חייבת להכיל לפחות 6 תווים' });
  }

  // Check if username already exists
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .single();

  if (existing) {
    return res.status(409).json({ error: 'שם המשתמש כבר קיים' });
  }

  // Use username as email if it's not an email format
  const email = username.includes('@') ? username : `${username}@logbook.local`;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, full_name: fullName || '' }
  });

  if (error) {
    if (error.message.includes('already')) {
      return res.status(409).json({ error: 'שם המשתמש כבר קיים' });
    }
    return res.status(400).json({ error: error.message });
  }

  // Sign in to get session tokens
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (signInError) {
    return res.status(500).json({ error: 'ההרשמה הצליחה אך ההתחברות נכשלה' });
  }

  // Get the auto-created profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', data.user.id)
    .single();

  res.status(201).json({
    token: signInData.session.access_token,
    refreshToken: signInData.session.refresh_token,
    user: {
      id: data.user.id,
      username,
      fullName: fullName || ''
    }
  });
});

// Change password - uses Supabase Auth
router.put('/change-password', authenticateToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'סיסמה נוכחית וסיסמה חדשה נדרשות' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'הסיסמה חייבת להכיל לפחות 6 תווים' });
  }

  // Verify current password by attempting sign in
  const { data: profile } = await supabase
    .from('profiles')
    .select('email')
    .eq('user_id', req.user.id)
    .single();

  const email = profile?.email || req.user.email;

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword
  });

  if (verifyError) {
    return res.status(401).json({ error: 'הסיסמה הנוכחית שגויה' });
  }

  // Update password using admin API
  const { error } = await supabase.auth.admin.updateUserById(req.user.id, {
    password: newPassword
  });

  if (error) {
    return res.status(500).json({ error: 'שגיאה בשינוי הסיסמה' });
  }

  res.json({ message: 'הסיסמה שונתה בהצלחה' });
});

// Verify token
router.get('/verify', authenticateToken, async (req, res) => {
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .single();

  res.json({
    user: {
      id: req.user.id,
      username: profile?.username || req.user.username,
      fullName: profile?.full_name || ''
    }
  });
});

// Refresh token
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ error: 'refresh token נדרש' });
  }

  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error) {
    return res.status(401).json({ error: 'refresh token לא תקין' });
  }

  res.json({
    token: data.session.access_token,
    refreshToken: data.session.refresh_token
  });
});

module.exports = router;
