const express = require('express');
const { db } = require('../db');
const { requireAuth, optionalAuth } = require('../auth');
const { upload, detectMediaType } = require('../upload');
const { getUserProfile, hydratePosts } = require('../helpers');
const { createNotification } = require('../realtime');

const router = express.Router();

router.get('/suggested', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : null;
  const rows = viewerId
    ? db.prepare(`
        SELECT u.id
        FROM users u
        WHERE u.id != ?
          AND NOT EXISTS (
            SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = u.id
          )
        ORDER BY (SELECT COUNT(*) FROM follows WHERE following_id = u.id) DESC, u.id ASC
        LIMIT 6
      `).all(viewerId, viewerId)
    : db.prepare(`
        SELECT u.id
        FROM users u
        ORDER BY (SELECT COUNT(*) FROM follows WHERE following_id = u.id) DESC, u.id ASC
        LIMIT 6
      `).all();

  const users = rows.map((r) => getUserProfile(r.id, viewerId)).filter(Boolean);
  res.json({ users });
});

router.put('/me', requireAuth, upload.single('avatar'), (req, res) => {
  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!current) return res.status(404).json({ error: 'User not found' });

  const { display_name, bio, location, website, cover_url } = req.body || {};
  const nextDisplayName = display_name !== undefined ? String(display_name).trim() : current.display_name;
  if (!nextDisplayName || nextDisplayName.length < 2) {
    return res.status(400).json({ error: 'Display name must be at least 2 characters' });
  }

  let nextAvatar = current.avatar_url;
  if (req.file) {
    if (detectMediaType(req.file.mimetype) !== 'image') {
      return res.status(400).json({ error: 'Profile avatar must be an image file' });
    }
    nextAvatar = `/uploads/media/${req.file.filename}`;
  }

  db.prepare(`
    UPDATE users
    SET display_name = ?, bio = ?, location = ?, website = ?, cover_url = ?, avatar_url = ?
    WHERE id = ?
  `).run(
    nextDisplayName.slice(0, 60),
    bio !== undefined ? String(bio).slice(0, 240) : current.bio,
    location !== undefined ? String(location).slice(0, 80) : current.location,
    website !== undefined ? String(website).slice(0, 120) : current.website,
    cover_url !== undefined ? String(cover_url).slice(0, 240) : current.cover_url,
    nextAvatar,
    req.user.id
  );

  const user = getUserProfile(req.user.id, req.user.id);
  res.json({ user });
});

router.get('/:username', optionalAuth, (req, res) => {
  const clean = String(req.params.username || '').trim().toLowerCase().replace(/^@/, '');
  const row = db.prepare('SELECT id FROM users WHERE username = ?').get(clean);
  if (!row) {
    return res.status(404).json({ error: 'User not found' });
  }
  const viewerId = req.user ? req.user.id : null;
  const user = getUserProfile(row.id, viewerId);
  res.json({ user });
});

router.get('/:username/posts', optionalAuth, (req, res) => {
  const clean = String(req.params.username || '').trim().toLowerCase().replace(/^@/, '');
  const target = db.prepare('SELECT id FROM users WHERE username = ?').get(clean);
  if (!target) {
    return res.status(404).json({ error: 'User not found' });
  }

  const viewerId = req.user ? req.user.id : null;
  const tab = req.query.tab === 'likes' ? 'likes' : 'posts';

  const rows = tab === 'likes'
    ? db.prepare(`
        SELECT p.*, u.username, u.display_name, u.avatar_url, u.verified,
               (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
               (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count
        FROM likes l
        JOIN posts p ON p.id = l.post_id
        JOIN users u ON u.id = p.user_id
        WHERE l.user_id = ?
        ORDER BY l.created_at DESC, p.id DESC
      `).all(target.id)
    : db.prepare(`
        SELECT p.*, u.username, u.display_name, u.avatar_url, u.verified,
               (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
               (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count
        FROM posts p
        JOIN users u ON u.id = p.user_id
        WHERE p.user_id = ?
        ORDER BY p.created_at DESC, p.id DESC
      `).all(target.id);

  res.json({ posts: hydratePosts(rows, viewerId) });
});

router.get('/:username/followers', optionalAuth, (req, res) => {
  const clean = String(req.params.username || '').trim().toLowerCase().replace(/^@/, '');
  const target = db.prepare('SELECT id FROM users WHERE username = ?').get(clean);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const viewerId = req.user ? req.user.id : null;
  const rows = db.prepare('SELECT follower_id AS uid FROM follows WHERE following_id = ? ORDER BY created_at DESC').all(target.id);
  const users = rows.map((r) => getUserProfile(r.uid, viewerId)).filter(Boolean);
  res.json({ users });
});

router.get('/:username/following', optionalAuth, (req, res) => {
  const clean = String(req.params.username || '').trim().toLowerCase().replace(/^@/, '');
  const target = db.prepare('SELECT id FROM users WHERE username = ?').get(clean);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const viewerId = req.user ? req.user.id : null;
  const rows = db.prepare('SELECT following_id AS uid FROM follows WHERE follower_id = ? ORDER BY created_at DESC').all(target.id);
  const users = rows.map((r) => getUserProfile(r.uid, viewerId)).filter(Boolean);
  res.json({ users });
});

router.post('/:id/follow', requireAuth, (req, res) => {
  const targetId = Number(req.params.id);
  if (!targetId || targetId === req.user.id) {
    return res.status(400).json({ error: 'Invalid user to follow' });
  }

  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(targetId);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const existing = db.prepare('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?')
    .get(req.user.id, targetId);

  let following = false;
  if (existing) {
    db.prepare('DELETE FROM follows WHERE id = ?').run(existing.id);
  } else {
    db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)').run(req.user.id, targetId);
    following = true;
    createNotification({
      userId: targetId,
      actorId: req.user.id,
      type: 'follow',
      message: 'started following you'
    });
  }

  const counts = db.prepare('SELECT COUNT(*) AS count FROM follows WHERE following_id = ?').get(targetId);
  res.json({
    following,
    followers_count: Number(counts.count || 0)
  });
});

module.exports = router;
