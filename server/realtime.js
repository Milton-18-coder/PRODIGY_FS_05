const { db } = require('./db');

const clientsByUserId = new Map();

function addClient(userId, res) {
  const key = Number(userId);
  if (!clientsByUserId.has(key)) {
    clientsByUserId.set(key, new Set());
  }
  clientsByUserId.get(key).add(res);
}

function removeClient(userId, res) {
  const key = Number(userId);
  const set = clientsByUserId.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) {
    clientsByUserId.delete(key);
  }
}

function pushEvent(userId, eventName, data) {
  const set = clientsByUserId.get(Number(userId));
  if (!set || set.size === 0) return;
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) {
    try {
      res.write(payload);
    } catch {
      removeClient(userId, res);
    }
  }
}

function createNotification({ userId, actorId, type, postId = null, commentId = null, message = '' }) {
  if (!userId || !actorId || Number(userId) === Number(actorId)) {
    return null;
  }

  const result = db.prepare(`
    INSERT INTO notifications (user_id, actor_id, type, post_id, comment_id, message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(Number(userId), Number(actorId), type, postId, commentId, message);

  const row = db.prepare(`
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
    WHERE n.id = ?
  `).get(result.lastInsertRowid);

  if (row) {
    pushEvent(userId, 'notification', row);
  }
  return row;
}

module.exports = {
  addClient,
  removeClient,
  pushEvent,
  createNotification
};
