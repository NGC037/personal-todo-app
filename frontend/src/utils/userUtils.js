const AVATAR_COLORS = [
  '#4f46e5',
  '#2563eb',
  '#0891b2',
  '#059669',
  '#d97706',
  '#db2777',
  '#7c3aed',
];

export function getInitials(name) {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || '').join('') || '?';
}

export function getAvatarColor(seed = '') {
  if (!seed) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function formatMemberSince(isoString) {
  if (!isoString) return 'Recently joined';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recently joined';
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function getPasswordStrength(password) {
  if (!password) {
    return { score: 0, label: '', tone: 'none' };
  }

  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  else if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 0.5;

  const normalized = Math.min(4, Math.max(1, Math.floor(score)));
  const levels = {
    1: { label: 'Weak', tone: 'weak' },
    2: { label: 'Fair', tone: 'fair' },
    3: { label: 'Good', tone: 'good' },
    4: { label: 'Strong', tone: 'strong' },
  };

  return { score: normalized, ...levels[normalized] };
}
