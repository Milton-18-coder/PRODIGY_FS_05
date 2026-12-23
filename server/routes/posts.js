const express = require('express');
const { db } = require('../db');
const { requireAuth, optionalAuth } = require('../auth');
const { upload, detectMediaType } = require('../upload');
const { extractTags, extractMentionUsernames, hydratePosts } = require('../helpers');
const { createNotification } = require('../realtime');

const router = express.Router();

const BASE_POST_SELECT = `
  SELECT p.*, u.username, u.display_name, u.avatar_url, u.verified,
         (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
         (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count
  FROM posts p
  JOIN users u ON u.id = p.user_id
`;

router.get('/', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : null;
  const feed = String(req.query.feed || 'all');
  const tag = req.query.tag ? String(req.query.tag).trim().toLowerCase().replace(/^#/, '') : '';
  const q = req.query.q ? String(req.query.q).trim() : '';
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 60);
  const offset = Math.max(Number(req.query.offset) || 0, 0);

  const conditions = [];
  const params = [];

  if (feed === 'following' && viewerId) {
    conditions.push(`(p.user_id = ? OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = p.user_id))`);
    params.push(viewerId, viewerId);
  }

  if (tag) {
    conditions.push(`EXISTS (SELECT 1 FROM post_tags pt WHERE pt.post_id = p.id AND pt.tag = ?)`);
    params.push(tag);
  }

  if (q) {
    const likeTerm = `%${q}%`;
    conditions.push(`(
      p.content LIKE ?
      OR u.username LIKE ?
      OR u.display_name LIKE ?
      OR EXISTS (SELECT 1 FROM post_tags pt WHERE pt.post_id = p.id AND pt.tag LIKE ?)
    )`);
    params.push(likeTerm, likeTerm, likeTerm, likeTerm);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = feed === 'trending'
    ? `ORDER BY ((SELECT COUNT(*) FROM likes WHERE post_id = p.id) * 2 + (SELECT COUNT(*) FROM comments WHERE post_id = p.id) * 3) DESC, p.created_at DESC`
    : `ORDER BY p.created_at DESC, p.id DESC`;

  const sql = `
    ${BASE_POST_SELECT}
    ${whereClause}
    ${orderBy}
    LIMIT ? OFFSET ?
  `;

  const rows = db.prepare(sql).all(...params, limit, offset);
  res.json({ posts: hydratePosts(rows, viewerId) });
});

router.get('/:id', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : null;
  const row = db.prepare(`${BASE_POST_SELECT} WHERE p.id = ?`).get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Post not found' });
  res.json({ post: hydratePosts([row], viewerId)[0] });
});

router.post('/', requireAuth, upload.single('media'), (req, res) => {
  const content = String(req.body?.content || '').trim();
  const explicitTags = req.body?.tags || [];

  let mediaUrl = null;
  let mediaType = null;
  if (req.file) {
    mediaType = detectMediaType(req.file.mimetype);
    if (!mediaType) {
      return res.status(400).json({ error: 'Unsupported media file type' });
    }
    mediaUrl = `/uploads/media/${req.file.filename}`;
  }

  if (!content && !mediaUrl) {
    return res.status(400).json({ error: 'Post must contain text or media' });
  }

  const result = db.prepare(`
    INSERT INTO posts (user_id, content, media_url, media_type)
    VALUES (?, ?, ?, ?)
  `).run(req.user.id, content.slice(0, 1000), mediaUrl, mediaType);

  const postId = Number(result.lastInsertRowid);
  const tags = extractTags(content, explicitTags);
  const insertTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES (?, ?)');
  for (const tag of tags) {
    insertTag.run(postId, tag);
  }

  const mentioned = extractMentionUsernames(content);
  const findUser = db.prepare('SELECT id FROM users WHERE username = ?');
  for (const uname of mentioned) {
    const target = findUser.get(uname);
    if (target && Number(target.id) !== req.user.id) {
      createNotification({
        userId: target.id,
        actorId: req.user.id,
        type: 'mention',
        postId,
        message: 'mentioned you in a post'
      });
    }
  }

  const createdRow = db.prepare(`${BASE_POST_SELECT} WHERE p.id = ?`).get(postId);
  res.status(201).json({ post: hydratePosts([createdRow], req.user.id)[0] });
});

router.delete('/:id', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const post = db.prepare('SELECT id, user_id FROM posts WHERE id = ?').get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (Number(post.user_id) !== req.user.id) {
    return res.status(403).json({ error: 'You can only delete your own posts' });
  }

  db.prepare('DELETE FROM posts WHERE id = ?').run(postId);
  res.json({ deleted: true, id: postId });
});

router.post('/:id/like', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const post = db.prepare('SELECT id, user_id FROM posts WHERE id = ?').get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const existing = db.prepare('SELECT id FROM likes WHERE post_id = ? AND user_id = ?').get(postId, req.user.id);
  let liked = false;
  if (existing) {
    db.prepare('DELETE FROM likes WHERE id = ?').run(existing.id);
  } else {
    db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)').run(postId, req.user.id);
    liked = true;
    createNotification({
      userId: post.user_id,
      actorId: req.user.id,
      type: 'like',
      postId,
      message: 'liked your post'
    });
  }

  const counts = db.prepare('SELECT COUNT(*) AS count FROM likes WHERE post_id = ?').get(postId);
  res.json({
    liked,
    likes_count: Number(counts.count || 0)
  });
});

router.post('/:id/comments', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const content = String(req.body?.content || '').trim();
  if (!content) {
    return res.status(400).json({ error: 'Comment text is required' });
  }

  const post = db.prepare('SELECT id, user_id FROM posts WHERE id = ?').get(postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const result = db.prepare(`
    INSERT INTO comments (post_id, user_id, content)
    VALUES (?, ?, ?)
  `).run(postId, req.user.id, content.slice(0, 500));

  const commentId = Number(result.lastInsertRowid);
  const comment = db.prepare(`
    SELECT c.id, c.post_id, c.user_id, c.content, c.created_at,
           u.username, u.display_name, u.avatar_url, u.verified
    FROM comments c
    JOIN users u ON u.id = c.user_id
    WHERE c.id = ?
  `).get(commentId);

  const excerpt = content.length > 70 ? `${content.slice(0, 67)}...` : content;
  createNotification({
    userId: post.user_id,
    actorId: req.user.id,
    type: 'comment',
    postId,
    commentId,
    message: `commented: "${excerpt}"`
  });

  const mentioned = extractMentionUsernames(content);
  const findUser = db.prepare('SELECT id FROM users WHERE username = ?');
  for (const uname of mentioned) {
    const target = findUser.get(uname);
    if (target && Number(target.id) !== req.user.id && Number(target.id) !== Number(post.user_id)) {
      createNotification({
        userId: target.id,
        actorId: req.user.id,
        type: 'mention',
        postId,
        commentId,
        message: `mentioned you in a comment: "${excerpt}"`
      });
    }
  }

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM comments WHERE post_id = ?').get(postId);
  res.status(201).json({
    comment: { ...comment, verified: Boolean(comment.verified) },
    comments_count: Number(countRow.count || 0)
  });
});

router.delete('/:postId/comments/:commentId', requireAuth, (req, res) => {
  const postId = Number(req.params.postId);
  const commentId = Number(req.params.commentId);

  const row = db.prepare(`
    SELECT c.id, c.user_id, p.user_id AS post_owner_id
    FROM comments c
    JOIN posts p ON p.id = c.post_id
    WHERE c.id = ? AND c.post_id = ?
  `).get(commentId, postId);

  if (!row) return res.status(404).json({ error: 'Comment not found' });
  if (Number(row.user_id) !== req.user.id && Number(row.post_owner_id) !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized to delete this comment' });
  }

  db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM comments WHERE post_id = ?').get(postId);
  res.json({ deleted: true, comments_count: Number(countRow.count || 0) });
});

module.exports = router;
