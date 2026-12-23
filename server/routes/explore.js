const express = require('express');
const { db } = require('../db');
const { optionalAuth } = require('../auth');
const { hydratePosts, getUserProfile } = require('../helpers');

const router = express.Router();

router.get('/trending', optionalAuth, (req, res) => {
  const viewerId = req.user ? req.user.id : null;
  const q = req.query.q ? String(req.query.q).trim() : '';

  const trendingTags = db.prepare(`
    SELECT pt.tag,
           COUNT(DISTINCT pt.post_id) AS posts_count,
           COALESCE(SUM(
             (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) * 2 +
             (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) * 3 + 1
           ), 0) AS score
    FROM post_tags pt
    JOIN posts p ON p.id = pt.post_id
    GROUP BY pt.tag
    ORDER BY score DESC, posts_count DESC, pt.tag ASC
    LIMIT 10
  `).all();

  const postRows = db.prepare(`
    SELECT p.*, u.username, u.display_name, u.avatar_url, u.verified,
           (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes_count,
           (SELECT COUNT(*) FROM comments WHERE post_id = p.id) AS comments_count,
           ((SELECT COUNT(*) FROM likes WHERE post_id = p.id) * 2 +
            (SELECT COUNT(*) FROM comments WHERE post_id = p.id) * 3 +
            CASE WHEN p.media_url IS NOT NULL THEN 2 ELSE 0 END) AS trend_score
    FROM posts p
    JOIN users u ON u.id = p.user_id
    ORDER BY trend_score DESC, p.created_at DESC
    LIMIT 15
  `).all();

  let matchedUsers = [];
  if (q) {
    const likeTerm = `%${q}%`;
    const userIds = db.prepare(`
      SELECT id FROM users
      WHERE username LIKE ? OR display_name LIKE ? OR bio LIKE ?
      LIMIT 8
    `).all(likeTerm, likeTerm, likeTerm);
    matchedUsers = userIds.map((r) => getUserProfile(r.id, viewerId)).filter(Boolean);
  } else {
    const topCreators = db.prepare(`
      SELECT u.id
      FROM users u
      ORDER BY (SELECT COUNT(*) FROM follows WHERE following_id = u.id) DESC,
               (SELECT COUNT(*) FROM posts WHERE user_id = u.id) DESC
      LIMIT 6
    `).all();
    matchedUsers = topCreators.map((r) => getUserProfile(r.id, viewerId)).filter(Boolean);
  }

  res.json({
    trending_tags: trendingTags.map((t) => ({
      tag: t.tag,
      posts_count: Number(t.posts_count || 0),
      score: Number(t.score || 0)
    })),
    trending_posts: hydratePosts(postRows, viewerId),
    creators: matchedUsers
  });
});

module.exports = router;
