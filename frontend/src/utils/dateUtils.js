const dueDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const todayDateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

export function getGreeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatTodayDate(now = new Date()) {
  return todayDateFormatter.format(now);
}

export function formatDueDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return dueDateFormatter.format(date);
}

export function formatRelativeDueDate(isoString, completed = false, now = new Date()) {
  if (!isoString) return '';
  const due = new Date(isoString);
  if (Number.isNaN(due.getTime())) return '';

  if (completed) {
    return formatDueDate(isoString);
  }

  const diffMs = due.getTime() - now.getTime();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const dayDiff = Math.round((startOfDueDay - startOfToday) / (24 * 60 * 60 * 1000));

  if (diffMs < 0) {
    const absMs = Math.abs(diffMs);
    if (absMs < 60 * 60 * 1000) {
      const mins = Math.max(1, Math.round(absMs / 60000));
      return `${mins} minute${mins === 1 ? '' : 's'} overdue`;
    }
    if (dayDiff === 0) {
      const hrs = Math.max(1, Math.round(absMs / 3600000));
      return `${hrs} hour${hrs === 1 ? '' : 's'} overdue`;
    }
    if (dayDiff === -1) {
      return '1 day overdue';
    }
    return `${Math.abs(dayDiff)} days overdue`;
  }

  if (dayDiff === 0) {
    if (diffMs < 60 * 60 * 1000) {
      const mins = Math.max(1, Math.round(diffMs / 60000));
      return `Due in ${mins} minute${mins === 1 ? '' : 's'}`;
    }
    const hrs = Math.max(1, Math.round(diffMs / 3600000));
    return `Due in ${hrs} hour${hrs === 1 ? '' : 's'}`;
  }

  if (dayDiff === 1) {
    return 'Due tomorrow';
  }

  if (dayDiff <= 7) {
    return `Due in ${dayDiff} days`;
  }

  return `Due ${formatDueDate(isoString)}`;
}

export function toDateTimeLocalValue(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const pad = (num) => String(num).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function fromDateTimeLocalValue(value) {
  if (!value || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function isTaskOverdue(task) {
  if (!task || task.completed || !task.dueDate) return false;
  const dueTime = new Date(task.dueDate).getTime();
  return !Number.isNaN(dueTime) && dueTime < Date.now();
}
