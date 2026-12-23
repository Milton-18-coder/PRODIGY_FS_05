import { useEffect, useState } from 'react';
import {
  Home,
  Compass,
  Bell,
  User,
  Sparkles,
  Sun,
  Moon,
  LogOut,
  LogIn,
  Hash,
  X,
  ArrowLeftRight
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import { Avatar, VerifiedBadge } from './components/Avatar';
import { AuthModal } from './components/AuthModal';
import { PostComposer } from './components/PostComposer';
import { PostCard } from './components/PostCard';
import { ProfileView } from './components/ProfileView';
import { ExploreView } from './components/ExploreView';
import { NotificationsView } from './components/NotificationsView';
import { SidebarRight } from './components/SidebarRight';

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('pulsesocial_theme') === 'dark');
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Navigation state: 'home' | 'explore' | 'notifications' | 'profile' | 'post'
  const [activeView, setActiveView] = useState('home');
  const [feedFilter, setFeedFilter] = useState('all'); // 'all' | 'following'
  const [activeTag, setActiveTag] = useState('');
  const [profileUsername, setProfileUsername] = useState('');
  const [focusedPost, setFocusedPost] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Data state
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [trendingTags, setTrendingTags] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [liveToast, setLiveToast] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('pulsesocial_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('pulsesocial_theme', 'light');
    }
  }, [dark]);

  // Restore session
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthReady(true);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setCurrentUser(res.user))
      .catch(() => setStoredToken(''))
      .finally(() => setAuthReady(true));
  }, []);

  const fetchFeed = async () => {
    setPostsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('feed', feedFilter === 'following' && currentUser ? 'following' : 'all');
      if (activeTag) params.set('tag', activeTag);
      const res = await api.get(`/posts?${params.toString()}`);
      setPosts(res.posts || []);
    } finally {
      setPostsLoading(false);
    }
  };

  const fetchSidebarData = async () => {
    try {
      const [exploreRes, suggestedRes] = await Promise.all([
        api.get('/explore/trending'),
        api.get('/users/suggested')
      ]);
      setTrendingTags(exploreRes.trending_tags || []);
      setSuggestedUsers(suggestedRes.users || []);
    } catch {
      // ignore transient errors
    }
  };

  const fetchNotifications = async () => {
    if (!currentUser) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get('/notifications');
      setNotifications(res.notifications || []);
      setUnreadCount(res.unread_count || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!authReady) return;
    fetchFeed();
    fetchSidebarData();
  }, [authReady, currentUser?.id, feedFilter, activeTag]);

  // Real-time SSE notifications
  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    fetchNotifications();
    const token = getStoredToken();
    if (!token) return;

    const es = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse(event.data);
        setNotifications((prev) => [notif, ...prev]);
        setUnreadCount((c) => c + 1);
        setLiveToast(notif);
        setTimeout(() => setLiveToast((cur) => (cur?.id === notif.id ? null : cur)), 4500);
      } catch {
        // ignore parse errors
      }
    });

    return () => es.close();
  }, [currentUser?.id]);

  const handleAuthSuccess = ({ token, user }) => {
    setStoredToken(token);
    setCurrentUser(user);
    setAuthModalOpen(false);
  };

  const handleLogout = () => {
    setStoredToken('');
    setCurrentUser(null);
    setFeedFilter('all');
    setActiveView('home');
  };

  const openProfile = (uname) => {
    setProfileUsername(uname);
    setActiveView('profile');
  };

  const openTag = (tag) => {
    setActiveTag(tag);
    setActiveView('home');
  };

  const openPostDetail = async (postId) => {
    try {
      const res = await api.get(`/posts/${postId}`);
      setFocusedPost(res.post);
      setActiveView('post');
    } catch {
      setActiveView('home');
    }
  };

  const handleFollowSync = (userId, isFollowing) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.author.id === userId ? { ...p, author: { ...p.author, is_following: isFollowing } } : p
      )
    );
    setSuggestedUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, is_following: isFollowing } : u))
    );
  };

  const handleSidebarFollow = async (targetUser) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    const res = await api.post(`/users/${targetUser.id}/follow`);
    handleFollowSync(targetUser.id, res.following);
  };

  const handleMarkNotificationRead = async (id) => {
    const res = await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount(res.unread_count);
  };

  const handleMarkAllRead = async () => {
    await api.post('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const navItems = [
    { id: 'home', label: 'Feed', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    {
      id: 'profile',
      label: 'Profile',
      icon: User,
      onClick: () => {
        if (!currentUser) {
          setAuthModalOpen(true);
        } else {
          openProfile(currentUser.username);
        }
      }
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Mobile Header */}
      <header className="md:hidden sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setActiveTag('');
            setActiveView('home');
          }}
          className="flex items-center gap-2 font-bold text-lg cursor-pointer"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-pink-500 flex items-center justify-center text-white">
            <Sparkles className="w-4 h-4" />
          </span>
          <span>PulseSocial</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
          >
            {currentUser ? 'Switch' : 'Sign In'}
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8 flex gap-6 justify-center">
        {/* Left Navigation Sidebar */}
        <aside className="hidden md:flex flex-col w-60 shrink-0 sticky top-5 self-start h-[calc(100vh-2.5rem)] justify-between">
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setActiveTag('');
                setActiveView('home');
              }}
              className="flex items-center gap-2.5 px-3 py-2 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-pink-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
                <Sparkles className="w-5 h-5" />
              </div>
              <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-600 to-pink-500 dark:from-indigo-400 dark:to-pink-400 bg-clip-text text-transparent">
                PulseSocial
              </span>
            </button>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeView === item.id &&
                  (item.id !== 'profile' || profileUsername === currentUser?.username);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.onClick) {
                        item.onClick();
                      } else {
                        if (item.id === 'notifications' && !currentUser) {
                          setAuthModalOpen(true);
                          return;
                        }
                        setActiveView(item.id);
                      }
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold transition cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-5 h-5" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          isActive
                            ? 'bg-white text-indigo-600'
                            : 'bg-rose-500 text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 transition cursor-pointer"
            >
              {dark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
              <span>{dark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          {/* Current User Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 shadow-sm">
            {currentUser ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => openProfile(currentUser.username)}
                  className="w-full flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <Avatar user={currentUser} size="md" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                      <span className="truncate">{currentUser.display_name}</span>
                      <VerifiedBadge verified={currentUser.verified} />
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      @{currentUser.username}
                    </div>
                  </div>
                </button>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Switch</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 transition cursor-pointer"
                    title="Sign out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Join PulseSocial to share posts, upload media, and follow creators.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In / Create Profile</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Center Main Column */}
        <main className="w-full max-w-2xl space-y-4 min-w-0">
          {activeView === 'home' && (
            <>
              {/* Feed Filter Bar */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 flex items-center gap-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setFeedFilter('all')}
                  className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    feedFilter === 'all'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  For You
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      setAuthModalOpen(true);
                    } else {
                      setFeedFilter('following');
                    }
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    feedFilter === 'following'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Following
                </button>
              </div>

              {/* Active Tag Filter Pill */}
              {activeTag && (
                <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
                  <div className="flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                    <Hash className="w-4 h-4" />
                    <span>Filtering by #{activeTag}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTag('')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Clear
                  </button>
                </div>
              )}

              {/* Post Composer */}
              <PostComposer
                currentUser={currentUser}
                onRequireAuth={() => setAuthModalOpen(true)}
                onPostCreated={(newPost) => {
                  setPosts((prev) => [newPost, ...prev]);
                  fetchSidebarData();
                }}
              />

              {/* Feed Posts */}
              {postsLoading ? (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                  Loading feed...
                </div>
              ) : posts.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No posts in this feed yet.
                  </p>
                  <p className="text-xs text-slate-500">
                    {feedFilter === 'following'
                      ? 'Follow more creators or switch back to "For You" to discover posts.'
                      : 'Share the first post above!'}
                  </p>
                </div>
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUser={currentUser}
                    onPostUpdated={(updated) =>
                      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                    }
                    onPostDeleted={(deletedId) => {
                      setPosts((prev) => prev.filter((p) => p.id !== deletedId));
                      fetchSidebarData();
                    }}
                    onUserClick={openProfile}
                    onTagClick={openTag}
                    onFollowToggled={handleFollowSync}
                    onRequireAuth={() => setAuthModalOpen(true)}
                    onImageExpand={setLightboxImage}
                  />
                ))
              )}
            </>
          )}

          {activeView === 'explore' && (
            <ExploreView
              currentUser={currentUser}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onTagClick={openTag}
              onUserClick={openProfile}
              onRequireAuth={() => setAuthModalOpen(true)}
              onImageExpand={setLightboxImage}
              onFollowSync={handleFollowSync}
            />
          )}

          {activeView === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllRead}
              onOpenUser={openProfile}
              onOpenPost={openPostDetail}
            />
          )}

          {activeView === 'profile' && profileUsername && (
            <ProfileView
              username={profileUsername}
              currentUser={currentUser}
              onCurrentUserUpdated={(updatedUser) => {
                setCurrentUser(updatedUser);
                fetchFeed();
              }}
              onUserClick={openProfile}
              onTagClick={openTag}
              onRequireAuth={() => setAuthModalOpen(true)}
              onImageExpand={setLightboxImage}
              onFollowSync={handleFollowSync}
            />
          )}

          {activeView === 'post' && focusedPost && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setActiveView('home')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                ← Back to Feed
              </button>
              <PostCard
                post={focusedPost}
                currentUser={currentUser}
                defaultShowComments
                onPostUpdated={setFocusedPost}
                onPostDeleted={() => setActiveView('home')}
                onUserClick={openProfile}
                onTagClick={openTag}
                onFollowToggled={(uid, following) =>
                  setFocusedPost((prev) =>
                    prev && prev.author.id === uid
                      ? { ...prev, author: { ...prev.author, is_following: following } }
                      : prev
                  )
                }
                onRequireAuth={() => setAuthModalOpen(true)}
                onImageExpand={setLightboxImage}
              />
            </div>
          )}
        </main>

        {/* Right Sidebar */}
        <SidebarRight
          searchQuery={searchQuery}
          onSearchSubmit={(val) => {
            setSearchQuery(val);
            if (activeView !== 'explore' && val.trim()) {
              setActiveView('explore');
            }
          }}
          trendingTags={trendingTags}
          suggestedUsers={suggestedUsers}
          onTagClick={openTag}
          onUserClick={openProfile}
          onFollowToggle={handleSidebarFollow}
          onExploreClick={() => setActiveView('explore')}
        />
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex justify-around py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.onClick) {
                  item.onClick();
                } else {
                  if (item.id === 'notifications' && !currentUser) {
                    setAuthModalOpen(true);
                    return;
                  }
                  setActiveView(item.id);
                }
              }}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold cursor-pointer ${
                isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-0.5 right-2 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Live Real-time Notification Toast */}
      {liveToast && (
        <div
          onClick={() => {
            setLiveToast(null);
            setActiveView('notifications');
          }}
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 max-w-xs rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-3 shadow-2xl border border-slate-700 dark:border-slate-200 flex items-center gap-3 cursor-pointer"
        >
          <Avatar
            user={{
              display_name: liveToast.actor_display_name,
              username: liveToast.actor_username,
              avatar_url: liveToast.actor_avatar_url
            }}
            size="sm"
          />
          <div className="min-w-0 text-xs">
            <p className="font-bold truncate">{liveToast.actor_display_name}</p>
            <p className="opacity-85 truncate">{liveToast.message}</p>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxImage}
            alt="Full preview"
            className="max-w-full max-h-[90vh] rounded-2xl shadow-2xl object-contain"
          />
        </div>
      )}

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}
