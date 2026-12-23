import { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Link as LinkIcon,
  Calendar,
  Edit3,
  UserPlus,
  UserCheck,
  X,
  Camera
} from 'lucide-react';
import { api } from '../api';
import { Avatar, VerifiedBadge } from './Avatar';
import { PostCard } from './PostCard';

const COVER_OPTIONS = [
  'linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)',
  'linear-gradient(135deg, #0284c7 0%, #10b981 100%)',
  'linear-gradient(135deg, #ea580c 0%, #db2777 100%)',
  'linear-gradient(135deg, #7c3aed 0%, #2563eb 100%)',
  'linear-gradient(135deg, #0f172a 0%, #334155 100%)'
];

export function ProfileView({
  username,
  currentUser,
  onCurrentUserUpdated,
  onUserClick,
  onTagClick,
  onRequireAuth,
  onImageExpand,
  onFollowSync
}) {
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [tab, setTab] = useState('posts');
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [followModal, setFollowModal] = useState(null); // 'followers' | 'following' | null
  const [followUsers, setFollowUsers] = useState([]);

  // Edit state
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [coverUrl, setCoverUrl] = useState(COVER_OPTIONS[0]);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const avatarInputRef = useRef(null);

  const loadProfileAndPosts = async (targetTab = tab) => {
    setLoading(true);
    try {
      const [uRes, pRes] = await Promise.all([
        api.get(`/users/${username}`),
        api.get(`/users/${username}/posts?tab=${targetTab}`)
      ]);
      setProfile(uRes.user);
      setPosts(pRes.posts || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTab('posts');
    loadProfileAndPosts('posts');
  }, [username, currentUser?.id]);

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    loadProfileAndPosts(nextTab);
  };

  const isOwnProfile = currentUser && profile && Number(currentUser.id) === Number(profile.id);

  const openEditModal = () => {
    if (!profile) return;
    setDisplayName(profile.display_name || '');
    setBio(profile.bio || '');
    setLocation(profile.location || '');
    setWebsite(profile.website || '');
    setCoverUrl(profile.cover_url || COVER_OPTIONS[0]);
    setAvatarFile(null);
    setAvatarPreview(profile.avatar_url || '');
    setEditOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('display_name', displayName.trim());
      formData.append('bio', bio);
      formData.append('location', location);
      formData.append('website', website);
      formData.append('cover_url', coverUrl);
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }
      const res = await api.put('/users/me', formData);
      setProfile(res.user);
      onCurrentUserUpdated?.(res.user);
      setEditOpen(false);
      loadProfileAndPosts(tab);
    } finally {
      setSaving(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!currentUser) return onRequireAuth?.();
    if (!profile) return;
    const res = await api.post(`/users/${profile.id}/follow`);
    setProfile((prev) => ({
      ...prev,
      is_following: res.following,
      followers_count: res.followers_count
    }));
    onFollowSync?.(profile.id, res.following, res.followers_count);
  };

  const openFollowList = async (type) => {
    setFollowModal(type);
    const res = await api.get(`/users/${username}/${type}`);
    setFollowUsers(res.users || []);
  };

  if (loading && !profile) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Profile not found.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Profile Header Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div
          className="h-32 sm:h-40 w-full"
          style={{ background: profile.cover_url || COVER_OPTIONS[0] }}
        />

        <div className="px-5 pb-5">
          <div className="flex items-end justify-between -mt-12 mb-3">
            <Avatar
              user={profile}
              size="xl"
              className="ring-4 ring-white dark:ring-slate-900 bg-white dark:bg-slate-900"
            />
            {isOwnProfile ? (
              <button
                type="button"
                onClick={openEditModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFollowToggle}
                className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  profile.is_following
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
                }`}
              >
                {profile.is_following ? (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Following</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Follow</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {profile.display_name}
              </h1>
              <VerifiedBadge verified={profile.verified} />
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">@{profile.username}</p>

            {profile.bio && (
              <p className="mt-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {profile.bio}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {profile.location}
                </span>
              )}
              {profile.website && (
                <a
                  href={profile.website.startsWith('http') ? profile.website : `https://${profile.website}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <LinkIcon className="w-3.5 h-3.5" /> {profile.website.replace(/^https?:\/\//, '')}
                </a>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Joined{' '}
                {new Date(profile.created_at.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, {
                  month: 'short',
                  year: 'numeric'
                })}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-5 text-sm">
              <button
                type="button"
                onClick={() => openFollowList('following')}
                className="hover:underline cursor-pointer"
              >
                <strong className="text-slate-900 dark:text-white">{profile.following_count}</strong>{' '}
                <span className="text-slate-500 dark:text-slate-400">Following</span>
              </button>
              <button
                type="button"
                onClick={() => openFollowList('followers')}
                className="hover:underline cursor-pointer"
              >
                <strong className="text-slate-900 dark:text-white">{profile.followers_count}</strong>{' '}
                <span className="text-slate-500 dark:text-slate-400">Followers</span>
              </button>
              <span>
                <strong className="text-slate-900 dark:text-white">{profile.posts_count}</strong>{' '}
                <span className="text-slate-500 dark:text-slate-400">Posts</span>
              </span>
            </div>
          </div>
        </div>

        {/* Profile Tabs */}
        <div className="flex border-t border-slate-100 dark:border-slate-800">
          {[
            { id: 'posts', label: 'Posts' },
            { id: 'likes', label: 'Liked Posts' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              className={`flex-1 py-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
                tab === item.id
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Posts List */}
      {posts.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
          {tab === 'posts' ? 'No posts shared yet.' : 'No liked posts yet.'}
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
            onPostDeleted={(deletedId) =>
              setPosts((prev) => prev.filter((p) => p.id !== deletedId))
            }
            onUserClick={onUserClick}
            onTagClick={onTagClick}
            onFollowToggled={(authorId, following) => {
              setPosts((prev) =>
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

      {/* Edit Profile Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Avatar preview"
                    className="w-16 h-16 rounded-full object-cover ring-2 ring-indigo-500"
                  />
                ) : (
                  <Avatar user={profile} size="lg" />
                )}
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-indigo-600 text-white shadow hover:bg-indigo-500 cursor-pointer"
                  title="Upload avatar"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAvatarFile(file);
                      setAvatarPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="hidden"
                />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Cover Gradient
                </p>
                <div className="flex gap-2">
                  {COVER_OPTIONS.map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setCoverUrl(bg)}
                      style={{ background: bg }}
                      className={`w-7 h-7 rounded-full cursor-pointer transition ${
                        coverUrl === bg ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Bio
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Website
                </label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Followers / Following List Modal */}
      {followModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white capitalize">
                {followModal}
              </h3>
              <button
                type="button"
                onClick={() => setFollowModal(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="mt-3 max-h-80 overflow-y-auto space-y-2.5">
              {followUsers.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6">No users here yet.</p>
              ) : (
                followUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setFollowModal(null);
                        onUserClick?.(u.username);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                    >
                      <Avatar user={u} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1">
                          <span className="truncate">{u.display_name}</span>
                          <VerifiedBadge verified={u.verified} />
                        </div>
                        <div className="text-xs text-slate-500 truncate">@{u.username}</div>
                      </div>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
