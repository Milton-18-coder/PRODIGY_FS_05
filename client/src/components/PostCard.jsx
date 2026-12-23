import { useState } from 'react';
import {
  Heart,
  MessageCircle,
  Trash2,
  Share2,
  UserPlus,
  UserCheck,
  Send,
  Flame,
  Check
} from 'lucide-react';
import { api } from '../api';
import { Avatar, VerifiedBadge } from './Avatar';
import { formatRelativeTime, renderRichText } from '../utils/time';

export function PostCard({
  post,
  currentUser,
  rankBadge = null,
  defaultShowComments = false,
  onPostUpdated,
  onPostDeleted,
  onUserClick,
  onTagClick,
  onFollowToggled,
  onRequireAuth,
  onImageExpand
}) {
  const [showComments, setShowComments] = useState(defaultShowComments);
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const isOwner = currentUser && Number(currentUser.id) === Number(post.user_id);

  const handleToggleLike = async () => {
    if (!currentUser) return onRequireAuth?.();
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      const res = await api.post(`/posts/${post.id}/like`);
      onPostUpdated?.({
        ...post,
        liked_by_me: res.liked,
        likes_count: res.likes_count
      });
    } finally {
      setLikeBusy(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!currentUser) return onRequireAuth?.();
    const trimmed = commentText.trim();
    if (!trimmed || commentBusy) return;

    setCommentBusy(true);
    try {
      const res = await api.post(`/posts/${post.id}/comments`, { content: trimmed });
      setCommentText('');
      onPostUpdated?.({
        ...post,
        comments: [...(post.comments || []), res.comment],
        comments_count: res.comments_count
      });
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    const res = await api.delete(`/posts/${post.id}/comments/${commentId}`);
    onPostUpdated?.({
      ...post,
      comments: (post.comments || []).filter((c) => c.id !== commentId),
      comments_count: res.comments_count
    });
  };

  const handleDeletePost = async () => {
    await api.delete(`/posts/${post.id}`);
    onPostDeleted?.(post.id);
  };

  const handleToggleFollow = async () => {
    if (!currentUser) return onRequireAuth?.();
    if (followBusy) return;
    setFollowBusy(true);
    try {
      const res = await api.post(`/users/${post.author.id}/follow`);
      onFollowToggled?.(post.author.id, res.following, res.followers_count);
    } finally {
      setFollowBusy(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?post=${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore clipboard fallback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition">
      {rankBadge && (
        <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-semibold">
          <Flame className="w-3.5 h-3.5" />
          <span>{rankBadge}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onUserClick?.(post.author.username)}
            className="shrink-0 cursor-pointer"
          >
            <Avatar user={post.author} size="md" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onUserClick?.(post.author.username)}
                className="font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white hover:underline truncate cursor-pointer"
              >
                {post.author.display_name}
              </button>
              <VerifiedBadge verified={post.author.verified} />
              <button
                type="button"
                onClick={() => onUserClick?.(post.author.username)}
                className="text-xs text-slate-500 dark:text-slate-400 hover:underline truncate cursor-pointer"
              >
                @{post.author.username}
              </button>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {formatRelativeTime(post.created_at)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isOwner && (
            <button
              type="button"
              disabled={followBusy}
              onClick={handleToggleFollow}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                post.author.is_following
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400'
                  : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
              }`}
            >
              {post.author.is_following ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Follow</span>
                </>
              )}
            </button>
          )}
          {isOwner && (
            <button
              type="button"
              onClick={handleDeletePost}
              className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
              title="Delete post"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {post.content && (
        <div className="mt-3 text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words">
          {renderRichText(post.content, { onTagClick, onUserClick })}
        </div>
      )}

      {/* Tags */}
      {post.tags && post.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTagClick?.(tag)}
              className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800/90 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 transition cursor-pointer"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Media */}
      {post.media_url && (
        <div className="mt-3.5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
          {post.media_type === 'video' ? (
            <video
              src={post.media_url}
              controls
              playsInline
              className="w-full max-h-[440px] object-contain mx-auto bg-black"
            />
          ) : (
            <img
              src={post.media_url}
              alt="Post attachment"
              onClick={() => onImageExpand?.(post.media_url)}
              className="w-full max-h-[440px] object-cover cursor-zoom-in hover:opacity-95 transition"
            />
          )}
        </div>
      )}

      {/* Action Bar */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={handleToggleLike}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
              post.liked_by_me
                ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-600 dark:hover:text-rose-400'
            }`}
          >
            <Heart className={`w-4 h-4 ${post.liked_by_me ? 'fill-current' : ''}`} />
            <span>{post.likes_count}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
              showComments
                ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span>{post.comments_count}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Share2 className="w-4 h-4" />}
          <span>{copied ? 'Copied' : 'Share'}</span>
        </button>
      </div>

      {/* Comments Drawer */}
      {showComments && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {(post.comments || []).length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-2">
              No comments yet. Start the conversation!
            </p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {post.comments.map((c) => {
                const canDelete =
                  currentUser &&
                  (Number(currentUser.id) === Number(c.user_id) ||
                    Number(currentUser.id) === Number(post.user_id));

                return (
                  <div
                    key={c.id}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60"
                  >
                    <button
                      type="button"
                      onClick={() => onUserClick?.(c.username)}
                      className="shrink-0 cursor-pointer"
                    >
                      <Avatar user={c} size="xs" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onUserClick?.(c.username)}
                            className="text-xs font-semibold text-slate-900 dark:text-white hover:underline truncate cursor-pointer"
                          >
                            {c.display_name}
                          </button>
                          <VerifiedBadge verified={c.verified} />
                          <span className="text-[11px] text-slate-400">
                            {formatRelativeTime(c.created_at)}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            className="text-slate-400 hover:text-rose-500 cursor-pointer"
                            title="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 break-words">
                        {renderRichText(c.content, { onTagClick, onUserClick })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleAddComment} className="flex items-center gap-2">
            <Avatar user={currentUser} size="xs" />
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onFocus={() => {
                if (!currentUser) onRequireAuth?.();
              }}
              placeholder={currentUser ? 'Write a comment...' : 'Sign in to comment...'}
              className="flex-1 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={commentBusy || !commentText.trim()}
              className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 transition cursor-pointer"
              title="Send comment"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
