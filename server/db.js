const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const SEED_MEDIA_DIR = path.join(UPLOADS_DIR, 'seed');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(SEED_MEDIA_DIR, { recursive: true });

const dbPath = path.join(DATA_DIR, 'socialmedia.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    bio TEXT DEFAULT '',
    location TEXT DEFAULT '',
    website TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    cover_url TEXT DEFAULT '',
    verified INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL DEFAULT '',
    media_url TEXT DEFAULT NULL,
    media_type TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS post_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    UNIQUE(post_id, tag)
  );

  CREATE TABLE IF NOT EXISTS likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS follows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(follower_id, following_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    post_id INTEGER DEFAULT NULL REFERENCES posts(id) ON DELETE CASCADE,
    comment_id INTEGER DEFAULT NULL REFERENCES comments(id) ON DELETE CASCADE,
    message TEXT DEFAULT '',
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_posts_user_id ON posts(user_id);
  CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_post_tags_tag ON post_tags(tag);
  CREATE INDEX IF NOT EXISTS idx_likes_post_id ON likes(post_id);
  CREATE INDEX IF NOT EXISTS idx_comments_post_id ON comments(post_id);
  CREATE INDEX IF NOT EXISTS idx_follows_follower ON follows(follower_id);
  CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
`);

function writeSeedMediaAssets() {
  const assets = {
    'avatar-maya.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs>
  <rect width="120" height="120" rx="60" fill="url(#g1)"/>
  <circle cx="60" cy="46" r="20" fill="#fff" opacity="0.92"/>
  <path d="M26 104c4-20 18-30 34-30s30 10 34 30" fill="#fff" opacity="0.92"/>
</svg>`,
    'avatar-liam.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#10b981"/></linearGradient></defs>
  <rect width="120" height="120" rx="60" fill="url(#g2)"/>
  <circle cx="60" cy="46" r="20" fill="#fff" opacity="0.92"/>
  <path d="M26 104c4-20 18-30 34-30s30 10 34 30" fill="#fff" opacity="0.92"/>
</svg>`,
    'avatar-aria.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f97316"/><stop offset="100%" stop-color="#ef4444"/></linearGradient></defs>
  <rect width="120" height="120" rx="60" fill="url(#g3)"/>
  <circle cx="60" cy="46" r="20" fill="#fff" opacity="0.92"/>
  <path d="M26 104c4-20 18-30 34-30s30 10 34 30" fill="#fff" opacity="0.92"/>
</svg>`,
    'avatar-noah.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs><linearGradient id="g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#3b82f6"/></linearGradient></defs>
  <rect width="120" height="120" rx="60" fill="url(#g4)"/>
  <circle cx="60" cy="46" r="20" fill="#fff" opacity="0.92"/>
  <path d="M26 104c4-20 18-30 34-30s30 10 34 30" fill="#fff" opacity="0.92"/>
</svg>`,
    'post-design.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 460">
  <defs>
    <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="#1e1b4b"/>
      <stop offset="100%" stop-color="#312e81"/>
    </linearGradient>
    <linearGradient id="card1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#818cf8"/>
    </linearGradient>
  </defs>
  <rect width="800" height="460" fill="url(#bg1)"/>
  <circle cx="640" cy="95" r="140" fill="#ec4899" opacity="0.18"/>
  <circle cx="140" cy="390" r="160" fill="#38bdf8" opacity="0.16"/>
  <rect x="90" y="70" width="620" height="320" rx="24" fill="#1e293b" stroke="#475569" stroke-width="2"/>
  <rect x="130" y="110" width="230" height="240" rx="16" fill="url(#card1)"/>
  <circle cx="245" cy="200" r="48" fill="#ffffff" opacity="0.22"/>
  <path d="M175 280 L235 215 L285 265 L320 230 L345 280 Z" fill="#ffffff" opacity="0.85"/>
  <rect x="395" y="125" width="270" height="24" rx="8" fill="#e2e8f0"/>
  <rect x="395" y="168" width="210" height="14" rx="6" fill="#94a3b8"/>
  <rect x="395" y="196" width="245" height="14" rx="6" fill="#94a3b8"/>
  <rect x="395" y="242" width="110" height="36" rx="18" fill="#6366f1"/>
  <rect x="520" y="242" width="110" height="36" rx="18" fill="#334155"/>
  <text x="130" y="376" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="14" font-weight="600">DESIGN SYSTEM v2.4 • COMPONENT PREVIEW</text>
</svg>`,
    'post-sunset.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 460">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1e1b4b"/>
      <stop offset="45%" stop-color="#be185d"/>
      <stop offset="80%" stop-color="#f97316"/>
      <stop offset="100%" stop-color="#fde047"/>
    </linearGradient>
  </defs>
  <rect width="800" height="460" fill="url(#sky)"/>
  <circle cx="400" cy="255" r="78" fill="#fef08a" opacity="0.92"/>
  <path d="M0 320 Q180 255 360 315 T800 295 L800 460 L0 460 Z" fill="#311042" opacity="0.72"/>
  <path d="M0 355 Q230 300 470 355 T800 340 L800 460 L0 460 Z" fill="#180826"/>
  <rect x="0" y="395" width="800" height="65" fill="#0f0718"/>
  <circle cx="140" cy="95" r="2.5" fill="#fff" opacity="0.8"/>
  <circle cx="240" cy="60" r="2" fill="#fff" opacity="0.6"/>
  <circle cx="610" cy="80" r="3" fill="#fff" opacity="0.85"/>
  <circle cx="690" cy="130" r="2" fill="#fff" opacity="0.7"/>
</svg>`,
    'post-code.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 440">
  <rect width="800" height="440" fill="#0b1120"/>
  <rect x="48" y="38" width="704" height="364" rx="18" fill="#111827" stroke="#1f2937" stroke-width="2"/>
  <circle cx="84" cy="70" r="7" fill="#ef4444"/>
  <circle cx="108" cy="70" r="7" fill="#f59e0b"/>
  <circle cx="132" cy="70" r="7" fill="#10b981"/>
  <text x="84" y="132" fill="#38bdf8" font-family="monospace" font-size="22">const feed = await api.getTrending({</text>
  <text x="116" y="172" fill="#a78bfa" font-family="monospace" font-size="22">window: '24h',</text>
  <text x="116" y="212" fill="#a78bfa" font-family="monospace" font-size="22">includeTags: ['#webdev', '#ai', '#opensource'],</text>
  <text x="116" y="252" fill="#34d399" font-family="monospace" font-size="22">realtimeNotifications: true</text>
  <text x="84" y="292" fill="#38bdf8" font-family="monospace" font-size="22">});</text>
  <rect x="84" y="328" width="230" height="36" rx="10" fill="#065f46"/>
  <text x="104" y="352" fill="#6ee7b7" font-family="monospace" font-size="16" font-weight="bold">✓ 142ms • 24ms DB query</text>
</svg>`
  };

  for (const [filename, svg] of Object.entries(assets)) {
    const filePath = path.join(SEED_MEDIA_DIR, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, svg, 'utf8');
    }
  }
}

function seedDatabase() {
  writeSeedMediaAssets();

  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (existingUsers.count > 0) return;

  const passwordHash = bcrypt.hashSync('demo1234', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (username, display_name, email, password_hash, bio, location, website, avatar_url, cover_url, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const mayaId = insertUser.run(
    'maya_lin',
    'Maya Lin',
    'maya@pulsesocial.dev',
    passwordHash,
    'Product designer & visual storyteller. Crafting interfaces, photography, and cozy weekend sketches.',
    'San Francisco, CA',
    'https://mayalin.design',
    '/uploads/seed/avatar-maya.svg',
    'linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)',
    1
  ).lastInsertRowid;

  const liamId = insertUser.run(
    'liam_chen',
    'Liam Chen',
    'liam@pulsesocial.dev',
    passwordHash,
    'Full-stack engineer building fast web apps, developer tooling, and open-source SQLite utilities.',
    'Seattle, WA',
    'https://liamchen.io',
    '/uploads/seed/avatar-liam.svg',
    'linear-gradient(135deg, #0284c7 0%, #10b981 100%)',
    1
  ).lastInsertRowid;

  const ariaId = insertUser.run(
    'aria_patel',
    'Aria Patel',
    'aria@pulsesocial.dev',
    passwordHash,
    'Landscape photographer & travel writer chasing golden hour across mountain trails.',
    'Denver, CO',
    'https://ariapatel.photo',
    '/uploads/seed/avatar-aria.svg',
    'linear-gradient(135deg, #ea580c 0%, #db2777 100%)',
    0
  ).lastInsertRowid;

  const noahId = insertUser.run(
    'noah_brooks',
    'Noah Brooks',
    'noah@pulsesocial.dev',
    passwordHash,
    'AI & creative coding enthusiast. Sharing daily prototypes, shaders, and micro-interactions.',
    'Austin, TX',
    'https://noahbrooks.dev',
    '/uploads/seed/avatar-noah.svg',
    'linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)',
    0
  ).lastInsertRowid;

  const insertPost = db.prepare(`
    INSERT INTO posts (user_id, content, media_url, media_type, created_at)
    VALUES (?, ?, ?, ?, datetime('now', ?))
  `);
  const insertTag = db.prepare('INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES (?, ?)');

  const createSeedPost = (userId, content, mediaUrl, mediaType, offset, tags) => {
    const postId = insertPost.run(userId, content, mediaUrl, mediaType, offset).lastInsertRowid;
    for (const tag of tags) {
      insertTag.run(postId, tag.toLowerCase());
    }
    return postId;
  };

  const p1 = createSeedPost(
    mayaId,
    'Just wrapped up the component library refresh! Clean card hierarchy, high-contrast typography, and subtle motion make feeds feel effortless to scan. What do you think? #design #uiux #productdesign',
    '/uploads/seed/post-design.svg',
    'image',
    '-5 hours',
    ['design', 'uiux', 'productdesign']
  );

  const p2 = createSeedPost(
    ariaId,
    'Caught this unreal dusk gradient overlooking the ridge tonight. Sometimes stepping away from the screen for two hours resets everything. #photography #sunset #nature #travel',
    '/uploads/seed/post-sunset.svg',
    'image',
    '-3 hours',
    ['photography', 'sunset', 'nature', 'travel']
  );

  const p3 = createSeedPost(
    liamId,
    'Shipped real-time interaction notifications + hashtag ranking using zero external database dependencies—just Node built-in SQLite and clean indexing. #webdev #opensource #javascript #coding',
    '/uploads/seed/post-code.svg',
    'image',
    '-2 hours',
    ['webdev', 'opensource', 'javascript', 'coding']
  );

  const p4 = createSeedPost(
    noahId,
    'Hot take: micro-interactions in social apps matter way more than flashy 3D heroes. Instant optimistic likes, crisp comment drawers, and keyboard shortcuts keep people coming back. #uiux #webdev #frontend',
    null,
    null,
    '-45 minutes',
    ['uiux', 'webdev', 'frontend']
  );

  const p5 = createSeedPost(
    mayaId,
    'Weekend mood: experimenting with dual-tone gradients and clean editorial spacing for creator profiles. Drop your favorite portfolio inspiration below! #design #creativity #webdev',
    null,
    null,
    '-20 minutes',
    ['design', 'creativity', 'webdev']
  );

  const insertFollow = db.prepare('INSERT OR IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)');
  insertFollow.run(mayaId, liamId);
  insertFollow.run(mayaId, ariaId);
  insertFollow.run(liamId, mayaId);
  insertFollow.run(liamId, noahId);
  insertFollow.run(ariaId, mayaId);
  insertFollow.run(noahId, mayaId);
  insertFollow.run(noahId, liamId);

  const insertLike = db.prepare('INSERT OR IGNORE INTO likes (post_id, user_id) VALUES (?, ?)');
  [liamId, ariaId, noahId].forEach((uid) => insertLike.run(p1, uid));
  [mayaId, liamId, noahId].forEach((uid) => insertLike.run(p2, uid));
  [mayaId, ariaId, noahId].forEach((uid) => insertLike.run(p3, uid));
  [mayaId, liamId].forEach((uid) => insertLike.run(p4, uid));
  [liamId].forEach((uid) => insertLike.run(p5, uid));

  const insertComment = db.prepare('INSERT INTO comments (post_id, user_id, content, created_at) VALUES (?, ?, ?, datetime(\'now\', ?))');
  const c1 = insertComment.run(p1, liamId, 'Love the contrast and spacing on those action pills!', '-4 hours').lastInsertRowid;
  const c2 = insertComment.run(p1, ariaId, 'That palette is super clean. Looks great on dark backgrounds.', '-3 hours').lastInsertRowid;
  const c3 = insertComment.run(p2, mayaId, 'The color transition from magenta to gold is unreal!', '-2 hours').lastInsertRowid;
  const c4 = insertComment.run(p3, noahId, '24ms query time is awesome. Built-in SQLite in Node is underrated.', '-90 minutes').lastInsertRowid;
  const c5 = insertComment.run(p4, mayaId, '100% agree. Speed and clarity beat visual clutter every time.', '-30 minutes').lastInsertRowid;

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, actor_id, type, post_id, comment_id, message, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);

  insertNotif.run(mayaId, liamId, 'like', p1, null, 'liked your post', 0, '-4 hours');
  insertNotif.run(mayaId, liamId, 'comment', p1, c1, 'commented: "Love the contrast and spacing on those action pills!"', 0, '-4 hours');
  insertNotif.run(mayaId, ariaId, 'comment', p1, c2, 'commented: "That palette is super clean. Looks great on dark backgrounds."', 0, '-3 hours');
  insertNotif.run(mayaId, noahId, 'follow', null, null, 'started following you', 0, '-1 hour');
  insertNotif.run(mayaId, ariaId, 'like', p3, null, 'liked your shared design', 1, '-2 hours');

  insertNotif.run(liamId, mayaId, 'like', p3, null, 'liked your post', 0, '-1 hour');
  insertNotif.run(liamId, noahId, 'comment', p3, c4, 'commented: "24ms query time is awesome. Built-in SQLite in Node is underrated."', 0, '-90 minutes');
  insertNotif.run(ariaId, mayaId, 'comment', p2, c3, 'commented: "The color transition from magenta to gold is unreal!"', 0, '-2 hours');
  insertNotif.run(noahId, mayaId, 'comment', p4, c5, 'commented: "100% agree. Speed and clarity beat visual clutter every time."', 0, '-30 minutes');
}

seedDatabase();

module.exports = {
  db,
  UPLOADS_DIR,
  SEED_MEDIA_DIR
};
