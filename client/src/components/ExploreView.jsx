import { useEffect, useState } from 'react';
import { Flame, TrendingUp, Hash, Search, UserPlus, UserCheck } from 'lucide-react';
import { api } from '../api';
import { Avatar, VerifiedBadge } from './Avatar';
import { PostCard } from './PostCard';

export function ExploreView({
  currentUser,
  searchQuery,
  onSearchChange,
  onTagClick,
  onUserClick,
  onRequireAuth,
  onImageExpand,
  onFollowSync
}) {
  const [trendingTags, setTrendingTags] = useState([]);
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [creators, setCreators] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadExplore = async (q = searchQuery) => {
    setLoading(true);
    try {
      const qs = q ? `?q=${encodeURIComponent(q)}` : '';
      const [exploreRes, filteredPostsRes] = await Promise.all([
        api.get(`/explore/trending${qs}`),
        q ? api.get(`/posts?q=${encodeURIComponent(q)}&feed=trending`) : Promise.resolve(null)
      ]);
      setTrendingTags(exploreRes.trending_tags || []);
      setCreators(exploreRes.creators || []);
      setTrendingPosts(
        filteredPostsRes ? filteredPostsRes.posts || [] : exploreRes.trending_posts || []
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExplore(searchQuery);
  }, [searchQuery, currentUser?.id]);

  const handleToggleFollow = async (creator) => {
    if (!currentUser) return onRequireAuth?.();
    const res = await api.post(`/users/${creator.id}/follow`);
    setCreators((prev) =>
      prev.map((c) =>
        c.id === creator.id
          ? { ...c, is_following: res.following, followers_count: res.followers_count }
          : c
      )
    );
    setTrendingPosts((prev) =>
      prev.map((p) =>
        p.author.id === creator.id
          ? { ...p, author: { ...p.author, is_following: res.following } }
          : p
      )
    );
    onFollowSync?.(creator.id, res.following, res.followers_count);
  };

  return (
    <div className="space-y-5">
      {/* Search Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center gap-2.5 mb-3">
          <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Explore Trending Content
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Top topics, rising posts, and creators gaining momentum right now.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search posts, #hashtags, or @creators..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Trending Hashtags */}
      {trendingTags.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Trending Hashtags
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {trendingTags.map((t, index) => (
              <button
                key={t.tag}
                type="button"
                onClick={() => onTagClick?.(t.tag)}
                className="flex items-start justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 text-left transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-400">
                    #{index + 1} Trending
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-1 mt-0.5">
                    <Hash className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span className="truncate">{t.tag}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {t.posts_count} {t.posts_count === 1 ? 'post' : 'posts'} • {t.score} pts
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Matching / Featured Creators */}
      {creators.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
            {searchQuery ? 'Matching Creators' : 'Popular Creators'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {creators.map((creator) => {
              const isMe = currentUser && Number(currentUser.id) === Number(creator.id);
              return (
                <div
                  key={creator.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                >
                  <button
                    type="button"
                    onClick={() => onUserClick?.(creator.username)}
                    className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <Avatar user={creator} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1">
                        <span className="truncate">{creator.display_name}</span>
                        <VerifiedBadge verified={creator.verified} />
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        @{creator.username} • {creator.followers_count} followers
                      </div>
                    </div>
                  </button>

                  {!isMe && (
                    <button
                      type="button"
                      onClick={() => handleToggleFollow(creator)}
                      className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        creator.is_following
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      }`}
                    >
                      {creator.is_following ? (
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
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ranked Trending Posts */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 px-1">
          {searchQuery ? `Results for "${searchQuery}"` : 'Top Trending Posts'}
        </h3>

        {loading ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
            Loading trending content...
          </div>
        ) : trendingPosts.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
            No matching posts found.
          </div>
        ) : (
          trendingPosts.map((post, idx) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              rankBadge={!searchQuery && idx < 3 ? `#${idx + 1} Trending` : null}
              onPostUpdated={(updated) =>
                setTrendingPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
              }
              onPostDeleted={(deletedId) =>
                setTrendingPosts((prev) => prev.filter((p) => p.id !== deletedId))
              }
              onUserClick={onUserClick}
              onTagClick={onTagClick}
              onFollowToggled={(authorId, following) => {
                setTrendingPosts((prev) =>
                  prev.map((p) =>
                    p.author.id === authorId
                      ? { ...p, author: { ...p.author, is_following: following } }
                      : p
                  )
                );
                onFollowSync?.(authorId, following);
              }}
              onRequireAuth={onRequireAuth}
              onImageExpand={onImageExpand}
            />
          ))
        )}
      </div>
    </div>
  );
}
