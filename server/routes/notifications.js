const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');
const { addClient, removeClient } = require('../realtime');

const router = express.Router();

router.get('/stream', requireAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ userId: req.user.id })}\n\n`);
  addClient(req.user.id, res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    removeClient(req.user.id, res);
  });
});

router.get('/', requireAuth, (req, res) => {
  const notifications = db.prepare(`
    SELECT n.*,
           u.username AS actor_username,
           u.display_name AS actor_display_name,
           u.avatar_url AS actor_avatar_url,
           u.verified AS actor_verified,
           p.content AS post_excerpt,
           p.media_url AS post_media_url
    FROM notifications n
    JOIN users u ON u.id = n.actor_id
    LEFT JOIN posts p ON p.id = n.post_id
    WHERE n.user_id = ?
    ORDER BY n.created_at DESC, n.id DESC
    LIMIT 60
  `).all(req.user.id).map((n) => ({
    ...n,
    is_read: Boolean(n.is_read),
    actor_verified: Boolean(n.actor_verified)
  }));

  const unread = db.prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id);

  res.json({
    notifications,
    unread_count: Number(unread.count || 0)
  });
});

router.patch('/:id/read', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
  const unread = db.prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id);
  res.json({ unread_count: Number(unread.count || 0) });
});

router.post('/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
  res.json({ unread_count: 0 });
});

module.exports = router;
