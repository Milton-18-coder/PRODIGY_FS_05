import { Heart, MessageCircle, UserPlus, AtSign, CheckCheck, Bell } from 'lucide-react';
import { Avatar, VerifiedBadge } from './Avatar';
import { formatRelativeTime } from '../utils/time';

const TYPE_META = {
  like: { icon: Heart, bg: 'bg-rose-500', text: 'text-white' },
  comment: { icon: MessageCircle, bg: 'bg-indigo-500', text: 'text-white' },
  follow: { icon: UserPlus, bg: 'bg-emerald-500', text: 'text-white' },
  mention: { icon: AtSign, bg: 'bg-sky-500', text: 'text-white' }
};

export function NotificationsView({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onOpenUser,
  onOpenPost
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Notifications
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {unreadCount > 0
                ? `${unreadCount} unread interaction${unreadCount === 1 ? '' : 's'}`
                : 'All caught up!'}
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No notifications yet. When someone likes, comments, mentions, or follows you, it will appear here in real time.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.map((n) => {
            const meta = TYPE_META[n.type] || TYPE_META.like;
            const Icon = meta.icon;

            return (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.is_read) onMarkRead?.(n.id);
                  if (n.post_id) {
                    onOpenPost?.(n.post_id);
                  } else {
                    onOpenUser?.(n.actor_username);
                  }
                }}
                className={`flex items-start gap-3.5 p-4 transition cursor-pointer ${
                  n.is_read
                    ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    : 'bg-indigo-50/50 dark:bg-indigo-950/20 hover:bg-indigo-50 dark:hover:bg-indigo-950/35'
                }`}
              >
                <div className="relative shrink-0">
                  <Avatar
                    user={{
                      display_name: n.actor_display_name,
                      username: n.actor_username,
                      avatar_url: n.actor_avatar_url
                    }}
                    size="md"
                  />
                  <span
                    className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ${meta.bg} ${meta.text} flex items-center justify-center ring-2 ring-white dark:ring-slate-900`}
                  >
                    <Icon className="w-3 h-3" />
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!n.is_read) onMarkRead?.(n.id);
                          onOpenUser?.(n.actor_username);
                        }}
                        className="font-semibold text-slate-900 dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{n.actor_display_name}</span>
                        <VerifiedBadge verified={n.actor_verified} />
                      </button>{' '}
                      <span className="text-slate-600 dark:text-slate-300">{n.message}</span>
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(n.created_at)}
                      </span>
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-indigo-500" />}
                    </div>
                  </div>

                  {n.post_excerpt && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1 bg-slate-100/80 dark:bg-slate-800/70 px-2.5 py-1.5 rounded-lg">
                      “{n.post_excerpt}”
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
