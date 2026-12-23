export function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const normalized = isoString.includes('T') ? isoString : `${isoString.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '';

  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function renderRichText(text, { onTagClick, onUserClick }) {
  if (!text) return null;
  const parts = String(text).split(/(#[a-zA-Z0-9_]{2,32}|@[a-zA-Z0-9_]{2,32})/g);

  return parts.map((part, idx) => {
    if (part.startsWith('#') && part.length > 2) {
      const tag = part.slice(1).toLowerCase();
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTagClick?.(tag);
          }}
          className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
        >
          {part}
        </button>
      );
    }
    if (part.startsWith('@') && part.length > 2) {
      const username = part.slice(1).toLowerCase();
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUserClick?.(username);
          }}
          className="font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
        >
          {part}
        </button>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}
