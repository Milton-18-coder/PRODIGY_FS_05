import { Search, TrendingUp, Hash, UserPlus, UserCheck, ArrowRight } from 'lucide-react';
import { Avatar, VerifiedBadge } from './Avatar';

export function SidebarRight({
  searchQuery,
  onSearchSubmit,
  trendingTags,
  suggestedUsers,
  onTagClick,
  onUserClick,
  onFollowToggle,
  onExploreClick
}) {
  return (
    <aside className="hidden lg:block w-80 shrink-0 space-y-4 sticky top-5 self-start">
      {/* Quick Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onExploreClick?.();
        }}
        className="relative"
      >
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchSubmit?.(e.target.value)}
          placeholder="Search posts, #tags, creators..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
        />
      </form>

      {/* Trending Hashtags */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Trending Now</h3>
          </div>
          <button
            type="button"
            onClick={onExploreClick}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>Explore</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="space-y-2">
          {trendingTags.slice(0, 6).map((item) => (
            <button
              key={item.tag}
              type="button"
              onClick={() => onTagClick?.(item.tag)}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition text-left cursor-pointer"
            >
              <div className="min-w-0 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {item.tag}
                </span>
              </div>
              <span className="text-xs text-slate-400 shrink-0">
                {item.posts_count} {item.posts_count === 1 ? 'post' : 'posts'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Who to Follow */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
          Who to Follow
        </h3>
        {suggestedUsers.length === 0 ? (
          <p className="text-xs text-slate-400">You are following everyone!</p>
        ) : (
          <div className="space-y-3">
            {suggestedUsers.slice(0, 4).map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => onUserClick?.(u.username)}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                >
                  <Avatar user={u} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1">
                      <span className="truncate">{u.display_name}</span>
                      <VerifiedBadge verified={u.verified} />
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">@{u.username}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onFollowToggle?.(u)}
                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    u.is_following
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  {u.is_following ? (
                    <>
                      <UserCheck className="w-3 h-3" />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3 h-3" />
                      <span>Follow</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
