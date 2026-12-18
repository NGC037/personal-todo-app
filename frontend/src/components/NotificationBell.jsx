import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { formatRelativeDueDate, isTaskOverdue } from '../utils/dateUtils';

const NOTIFIED_SESSION_KEY = 'todo_browser_notified_ids';

function getNotifiedSet() {
  try {
    const raw = sessionStorage.getItem(NOTIFIED_SESSION_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (_error) {
    return new Set();
  }
}

function saveNotifiedSet(set) {
  try {
    sessionStorage.setItem(NOTIFIED_SESSION_KEY, JSON.stringify(Array.from(set)));
  } catch (_error) {
    // Ignore storage errors
  }
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [overdueCount, setOverdueCount] = useState(0);
  const [dueSoonCount, setDueSoonCount] = useState(0);
  const [permission, setPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  const triggerBrowserNotifications = useCallback((taskList, currentPerm) => {
    if (
      currentPerm !== 'granted' ||
      typeof window === 'undefined' ||
      !('Notification' in window)
    ) {
      return;
    }

    const notified = getNotifiedSet();
    let changed = false;

    for (const task of taskList) {
      if (notified.has(task._id)) continue;
      notified.add(task._id);
      changed = true;

      const label = formatRelativeDueDate(task.dueDate, false);
      const body = label ? `${task.title} (${label})` : task.title;
      try {
        const notification = new window.Notification('Task Reminder', {
          body,
          tag: `task-${task._id}`,
        });
        notification.onclick = () => {
          window.focus();
          navigate(`/dashboard?task=${task._id}`);
        };
      } catch (_error) {
        // Ignore browser notification errors in restricted environments
      }
    }

    if (changed) {
      saveNotifiedSet(notified);
    }
  }, [navigate]);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/tasks/notifications');
      const list = data.tasks || [];
      setTasks(list);
      setOverdueCount(data.overdueCount || 0);
      setDueSoonCount(data.dueSoonCount || 0);

      if (typeof window !== 'undefined' && 'Notification' in window) {
        const perm = window.Notification.permission;
        setPermission(perm);
        if (perm === 'granted') {
          triggerBrowserNotifications(list, perm);
        }
      }
    } catch (_error) {
      // Keep previous notifications on transient failure
    }
  }, [triggerBrowserNotifications]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60 * 1000);

    function handleTasksUpdated() {
      fetchNotifications();
    }

    window.addEventListener('tasks-updated', handleTasksUpdated);
    return () => {
      clearInterval(interval);
      window.removeEventListener('tasks-updated', handleTasksUpdated);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  async function handleEnableBrowserAlerts() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        triggerBrowserNotifications(tasks, result);
      }
    } catch (_error) {
      // Ignore permission request failure
    }
  }

  function handleSelectTask(taskId) {
    setIsOpen(false);
    navigate(`/dashboard?task=${taskId}`);
  }

  const totalCount = overdueCount + dueSoonCount;
  const badgeText = totalCount > 99 ? '99+' : String(totalCount);

  return (
    <div className="notif-wrapper" ref={containerRef}>
      <button
        type="button"
        className="btn btn-ghost btn-sm notif-bell-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={`Notifications: ${totalCount} overdue or due within 24 hours`}
        title="Due soon & overdue notifications"
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {totalCount > 0 && <span className="notif-badge">{badgeText}</span>}
      </button>

      {isOpen && (
        <div
          className="notif-dropdown"
          role="dialog"
          aria-label="Upcoming and overdue task notifications"
        >
          <div className="notif-dropdown-header">
            <div>
              <strong>Reminders</strong>
              <span className="notif-summary">
                {overdueCount} overdue · {dueSoonCount} due within 24h
              </span>
            </div>
            {permission === 'default' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleEnableBrowserAlerts}
              >
                Enable alerts
              </button>
            )}
          </div>

          {permission === 'granted' && (
            <p className="notif-perm-note">Browser alerts enabled for due-soon tasks.</p>
          )}
          {permission === 'denied' && (
            <p className="notif-perm-note">Browser notifications are blocked in settings.</p>
          )}

          {tasks.length === 0 ? (
            <p className="notif-empty">
              You&apos;re all caught up — no overdue tasks or tasks due within 24 hours.
            </p>
          ) : (
            <ul className="notif-list">
              {tasks.map((task) => {
                const overdue = isTaskOverdue(task);
                return (
                  <li key={task._id}>
                    <button
                      type="button"
                      className={`notif-item${overdue ? ' notif-item-overdue' : ''}`}
                      onClick={() => handleSelectTask(task._id)}
                    >
                      <span
                        className={`notif-dot${
                          overdue ? ' notif-dot-overdue' : ' notif-dot-soon'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="notif-item-content">
                        <span className="notif-item-title">{task.title}</span>
                        <span className="notif-item-due">
                          {formatRelativeDueDate(task.dueDate, false)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
