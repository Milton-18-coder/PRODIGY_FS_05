const { db } = require('./db');

function getUserProfile(userId, viewerId = null) {
  const user = db.prepare(`
    SELECT
      u.id, u.username, u.display_name, u.email, u.bio, u.location, u.website,
      u.avatar_url, u.cover_url, u.verified, u.created_at,
      (SELECT COUNT(*) FROM follows WHERE following_id = u.id) AS followers_count,
      (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) AS following_count,
      (SELECT COUNT(*) FROM posts WHERE user_id = u.id) AS posts_count
    FROM users u
    WHERE u.id = ?
  `).get(Number(userId));

  if (!user) return null;

  let isFollowing = false;
  if (viewerId && Number(viewerId) !== Number(user.id)) {
    const rel = db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
      .get(Number(viewerId), Number(user.id));
    isFollowing = Boolean(rel);
  }

  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    email: viewerId && Number(viewerId) === Number(user.id) ? user.email : undefined,
    bio: user.bio || '',
    location: user.location || '',
    website: user.website || '',
    avatar_url: user.avatar_url || '',
    cover_url: user.cover_url || '',
    verified: Boolean(user.verified),
    created_at: user.created_at,
    followers_count: Number(user.followers_count || 0),
    following_count: Number(user.following_count || 0),
    posts_count: Number(user.posts_count || 0),
    is_following: isFollowing
  };
}

function extractTags(content = '', explicitTags = []) {
  const tagSet = new Set();

  const inlineMatches = String(content).match(/#([a-zA-Z0-9_]{2,32})/g) || [];
  for (const match of inlineMatches) {
    tagSet.add(match.slice(1).toLowerCase());
  }

  let parsedExplicit = explicitTags;
  if (typeof explicitTags === 'string') {
    const trimmed = explicitTags.trim();
    if (trimmed.startsWith('[')) {
      try {
        parsedExplicit = JSON.parse(trimmed);
      } catch {
        parsedExplicit = trimmed.split(',');
      }
    } else {
      parsedExplicit = trimmed.split(',');
    }
  }

  if (Array.isArray(parsedExplicit)) {
    for (const raw of parsedExplicit) {
      const clean = String(raw || '').trim().replace(/^#/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (clean.length >= 2 && clean.length <= 32) {
        tagSet.add(clean);
      }
    }
  }

  return Array.from(tagSet).slice(0, 10);
}

function extractMentionUsernames(content = '') {
  const matches = String(content).match(/@([a-zA-Z0-9_]{2,32})/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

function hydratePosts(posts, viewerId = null) {
  if (!posts || posts.length === 0) return [];

  const getTagsStmt = db.prepare('SELECT tag FROM post_tags WHERE post_id = ? ORDER BY id ASC');
  const getCommentsStmt = db.prepare(`
    SELECT c.id, c.post_id, c.user_id, c.content, c.created_at,
           u.username, u.display_name, u.avatar_url, u.verified
    FROM comments c
    JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ?
    ORDER BY c.created_at ASC, c.id ASC
  `);
  const isLikedStmt = viewerId
    ? db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?')
    : null;
  const isFollowingStmt = viewerId
    ? db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
    : null;

  return posts.map((post) => {
    const tags = getTagsStmt.all(post.id).map((r) => r.tag);
    const comments = getCommentsStmt.all(post.id).map((c) => ({
      ...c,
      verified: Boolean(c.verified)
    }));
    const likedByMe = isLikedStmt ? Boolean(isLikedStmt.get(post.id, Number(viewerId))) : false;
    const isFollowingAuthor =
      isFollowingStmt && Number(viewerId) !== Number(post.user_id)
        ? Boolean(isFollowingStmt.get(Number(viewerId), Number(post.user_id)))
        : false;

    return {
      id: post.id,
      user_id: post.user_id,
      content: post.content,
      media_url: post.media_url,
      media_type: post.media_type,
      created_at: post.created_at,
      likes_count: Number(post.likes_count || 0),
      comments_count: Number(post.comments_count || comments.length),
      liked_by_me: likedByMe,
      tags,
      comments,
      author: {
        id: post.user_id,
        username: post.username,
        display_name: post.display_name,
        avatar_url: post.avatar_url || '',
        verified: Boolean(post.verified),
        is_following: isFollowingAuthor
      }
    };
  });
}

module.exports = {
  getUserProfile,
  extractTags,
  extractMentionUsernames,
  hydratePosts
};
