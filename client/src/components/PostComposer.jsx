import { useRef, useState } from 'react';
import { ImagePlus, Film, Hash, X, Send, Plus } from 'lucide-react';
import { api } from '../api';
import { Avatar } from './Avatar';

const SUGGESTED_TAGS = ['webdev', 'design', 'photography', 'ai', 'opensource', 'lifestyle'];

export function PostComposer({ currentUser, onPostCreated, onRequireAuth }) {
  const [content, setContent] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState(null);
  const [mediaKind, setMediaKind] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleFileSelect = (file) => {
    if (!file) return;
    setError('');
    if (file.type.startsWith('image/')) {
      setMediaKind('image');
    } else if (file.type.startsWith('video/')) {
      setMediaKind('video');
    } else {
      setError('Please select an image or video file.');
      return;
    }

    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
  };

  const clearMedia = () => {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaFile(null);
    setMediaPreview(null);
    setMediaKind(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const addTag = (raw) => {
    const clean = String(raw || '').trim().replace(/^#/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (clean.length < 2 || clean.length > 32) return;
    if (!tags.includes(clean) && tags.length < 10) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput('');
  };

  const removeTag = (tagToRemove) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      if (tagInput.trim()) {
        e.preventDefault();
        addTag(tagInput);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    if (!content.trim() && !mediaFile) {
      setError('Write something or attach an image/video before posting.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('content', content.trim());
      formData.append('tags', JSON.stringify(tags));
      if (mediaFile) {
        formData.append('media', mediaFile);
      }

      const data = await api.post('/posts', formData);
      setContent('');
      setTags([]);
      setTagInput('');
      clearMedia();
      onPostCreated?.(data.post);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) handleFileSelect(dropped);
      }}
      className={`rounded-2xl bg-white dark:bg-slate-900 border transition p-4 sm:p-5 shadow-sm ${
        isDragging
          ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/20'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex gap-3.5">
        <Avatar user={currentUser} size="md" />
        <div className="flex-1 min-w-0">
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onFocus={() => {
              if (!currentUser) onRequireAuth?.();
            }}
            placeholder={
              currentUser
                ? `What's happening, ${currentUser.display_name.split(' ')[0]}? Use #tags or @mentions...`
                : 'Sign in to share posts, upload photos/videos, and tag topics...'
            }
            className="w-full resize-none bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-[15px] leading-relaxed focus:outline-none"
          />

          {mediaPreview && (
            <div className="relative mt-3 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950/5 dark:bg-slate-950">
              <button
                type="button"
                onClick={clearMedia}
                className="absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full bg-slate-900/75 text-white hover:bg-slate-900 transition cursor-pointer"
                title="Remove media"
              >
                <X className="w-4 h-4" />
              </button>
              {mediaKind === 'image' ? (
                <img
                  src={mediaPreview}
                  alt="Upload preview"
                  className="w-full max-h-80 object-contain mx-auto"
                />
              ) : (
                <video
                  src={mediaPreview}
                  controls
                  className="w-full max-h-80 mx-auto"
                />
              )}
            </div>
          )}

          {/* Post Tagging UI */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 mr-1">
                <Hash className="w-3.5 h-3.5" /> Tags:
              </span>
              {tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => removeTag(t)}
                    className="hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                  placeholder="Add tag..."
                  className="w-24 sm:w-28 px-2 py-1 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                {tagInput.trim() && (
                  <button
                    type="button"
                    onClick={() => addTag(tagInput)}
                    className="p-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer"
                    title="Add tag"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {SUGGESTED_TAGS.filter((st) => !tags.includes(st)).slice(0, 5).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => addTag(st)}
                  className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition cursor-pointer"
                >
                  +#{st}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = 'image/*';
                    fileInputRef.current.click();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Photo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = 'video/*';
                    fileInputRef.current.click();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-pink-950/40 hover:text-pink-600 dark:hover:text-pink-400 transition cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>Video</span>
              </button>
              <span className="hidden sm:inline text-[11px] text-slate-400 ml-1">
                or drag & drop media
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || (!content.trim() && !mediaFile)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-500/20 disabled:opacity-50 transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Sharing...' : 'Share Post'}</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
