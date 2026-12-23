import { BadgeCheck } from 'lucide-react';

const PALETTES = [
  'from-indigo-500 to-purple-600',
  'from-sky-500 to-emerald-500',
  'from-orange-500 to-rose-500',
  'from-violet-600 to-blue-500',
  'from-pink-500 to-amber-500'
];

export function Avatar({ user, size = 'md', className = '' }) {
  const sizes = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-xl',
    xl: 'w-24 h-24 text-2xl'
  };

  const name = user?.display_name || user?.username || 'U';
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const paletteIdx = (user?.username?.charCodeAt(0) || 0) % PALETTES.length;

  if (user?.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={name}
        className={`${sizes[size] || sizes.md} rounded-full object-cover ring-2 ring-white/80 dark:ring-slate-800 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size] || sizes.md} rounded-full bg-gradient-to-br ${PALETTES[paletteIdx]} text-white font-semibold flex items-center justify-center shrink-0 ring-2 ring-white/80 dark:ring-slate-800 select-none ${className}`}
    >
      {initials}
    </div>
  );
}

export function VerifiedBadge({ verified }) {
  if (!verified) return null;
  return (
    <BadgeCheck
      className="w-4 h-4 text-indigo-500 dark:text-indigo-400 inline-block shrink-0"
      title="Verified creator"
    />
  );
}
