# PulseSocial — Social Media Platform (Task-05)

A full-stack social media web application built with **React**, **Vite**, **Tailwind CSS**, **Node.js**, **Express**, and **Node's built-in SQLite (`node:sqlite`)**.

## Features Implemented

### Core Features
- **User Profiles**: Register new accounts, sign in, quick-switch between demo profiles, and edit profile details (display name, bio, location, website, cover gradient, and custom avatar upload).
- **Post Sharing & Media Uploads**: Create posts with rich text, drag-and-drop or browse image/video uploads (served from `/uploads`), and full-screen image lightbox preview.
- **Post Tagging**: Add custom `#tag` chips or inline `#hashtags` and `@mentions`; click any hashtag to filter the feed or explore view.
- **Likes & Comments**: Like/unlike posts with live counts, expand inline comment threads, add new comments, and delete your own posts/comments.

### Optional Features
- **Follow System**: Follow/unfollow creators from posts, profiles, explore, or the "Who to Follow" sidebar; switch between **For You** and **Following** feeds; inspect Followers and Following lists.
- **Real-Time Notifications**: Server-Sent Events (`/api/notifications/stream`) + persistent notifications for likes, comments, follows, and `@mentions`, with unread badge counts, toast alerts, and mark-as-read controls.
- **Explore & Trending Content**: Ranked trending `#hashtags`, top trending posts scored by engagement, creator discovery, and full-text search across posts, tags, and users.

## Getting Started

```bash
# Install dependencies (root + client)
npm install
npm install --prefix client

# Run development servers (API on :5000, Vite client on :5173)
npm run dev
```

Or build the frontend and run the unified server on port `5000`:

```bash
npm run build
npm start
```

### Seeded Demo Accounts
Password for all demo accounts is `demo1234` (or use the one-click switcher in the Sign In modal):
- `@maya_lin`
- `@liam_chen`
- `@aria_patel`
- `@noah_brooks`
