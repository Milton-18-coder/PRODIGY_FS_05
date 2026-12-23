const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { signToken, requireAuth } = require('../auth');
const { getUserProfile } = require('../helpers');

const router = express.Router();

const COVER_PRESETS = [
  'linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)',
  'linear-gradient(135deg, #0284c7 0%, #10b981 100%)',
  'linear-gradient(135deg, #ea580c 0%, #db2777 100%)',
  'linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)'
];

router.post('/register', (req, res) => {
  const { username, display_name, email, password, bio = '', location = '' } = req.body || {};

  const cleanUsername = String(username || '').trim().toLowerCase().replace(/^@/, '');
  const cleanDisplayName = String(display_name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
    return res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, underscores)' });
  }
  if (!cleanDisplayName || cleanDisplayName.length < 2) {
    return res.status(400).json({ error: 'Display name is required (at least 2 characters)' });
  }
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(cleanUsername, cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'Username or email is already taken' });
  }

  const passwordHash = bcrypt.hashSync(String(password), 10);
  const coverUrl = COVER_PRESETS[Math.floor(Math.random() * COVER_PRESETS.length)];

  const result = db.prepare(`
    INSERT INTO users (username, display_name, email, password_hash, bio, location, cover_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(cleanUsername, cleanDisplayName, cleanEmail, passwordHash, String(bio).slice(0, 240), String(location).slice(0, 80), coverUrl);

  const user = getUserProfile(result.lastInsertRowid, result.lastInsertRowid);
  const token = signToken(user);
  res.status(201).json({ token, user });
});

router.post('/login', (req, res) => {
  const { identifier, password } = req.body || {};
  const cleanId = String(identifier || '').trim().toLowerCase().replace(/^@/, '');

  if (!cleanId || !password) {
    return res.status(400).json({ error: 'Username/email and password are required' });
  }

  const row = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(cleanId, cleanId);
  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const user = getUserProfile(row.id, row.id);
  const token = signToken(user);
  res.json({ token, user });
});

router.get('/demo-accounts', (_req, res) => {
  const users = db.prepare(`
    SELECT id, username, display_name, avatar_url, bio, verified
    FROM users
    WHERE username IN ('maya_lin', 'liam_chen', 'aria_patel', 'noah_brooks')
    ORDER BY id ASC
  `).all();
  res.json({ accounts: users.map((u) => ({ ...u, verified: Boolean(u.verified) })) });
});

router.post('/demo-login', (req, res) => {
  const { username } = req.body || {};
  const cleanUsername = String(username || '').trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(cleanUsername);
  if (!row) {
    return res.status(404).json({ error: 'Demo account not found' });
  }
  const user = getUserProfile(row.id, row.id);
  const token = signToken(user);
  res.json({ token, user });
});

router.get('/me', requireAuth, (req, res) => {
  const user = getUserProfile(req.user.id, req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ user });
});

module.exports = router;
