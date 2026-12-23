const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { UPLOADS_DIR } = require('./db');

const MEDIA_DIR = path.join(UPLOADS_DIR, 'media');
fs.mkdirSync(MEDIA_DIR, { recursive: true });

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml'
]);

const ALLOWED_VIDEO_MIME = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg'
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, MEDIA_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = ext.replace(/[^a-z0-9.]/g, '');
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.has(file.mimetype) || ALLOWED_VIDEO_MIME.has(file.mimetype)) {
      return cb(null, true);
    }
    cb(new Error('Only image (JPG, PNG, GIF, WEBP, SVG) and video (MP4, WEBM, MOV, OGG) files are allowed'));
  }
});

function detectMediaType(mimetype) {
  if (!mimetype) return null;
  if (ALLOWED_IMAGE_MIME.has(mimetype)) return 'image';
  if (ALLOWED_VIDEO_MIME.has(mimetype)) return 'video';
  return null;
}

module.exports = {
  upload,
  detectMediaType
};
