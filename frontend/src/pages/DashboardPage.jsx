import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import { DashboardTasksSkeleton } from '../components/Skeletons';
import TaskItem from '../components/TaskItem';
import TaskModal from '../components/TaskModal';

const TaskBoardView = lazy(() => import('../components/TaskBoardView'));
const TaskCalendarView = lazy(() => import('../components/TaskCalendarView'));
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatTodayDate, getGreeting } from '../utils/dateUtils';
import { getApiErrorMessage } from '../utils/validation';

const PAGE_SIZE = 10;
const FULL_VIEW_LIMIT = 100;

const VIEW_MODES = [
  { value: 'list', label: 'List' },
  { value: 'board', label: 'Board' },
  { value: 'calendar', label: 'Calendar' },
];

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Upcoming' },
];

const INITIAL_SUMMARY = {
  pending: 0,
  completed: 0,
  overdue: 0,
  upcoming: 0,
};

function SummaryIcon({ type }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (type) {
    case 'pending':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case 'completed':
      return (
        <svg {...props}>
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      );
    case 'overdue':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    case 'upcoming':
    default:
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
  }
}

const SUMMARY_CARDS = [
  { key: 'pending', label: 'Pending', status: 'pending', tone: 'pending' },
  { key: 'completed', label: 'Completed', status: 'completed', tone: 'completed' },
  { key: 'overdue', label: 'Overdue', status: 'overdue', tone: 'overdue' },
  { key: 'upcoming', label: 'Upcoming', status: 'upcoming', tone: 'upcoming' },
];

function EmptyStateIllustration({ filtered }) {
  if (filtered) {
    return (
      <svg
        className="empty-illustration"
        width="88"
        height="88"
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="44" cy="44" r="28" fill="var(--accent-primary-soft)" />
        <circle
          cx="42"
          cy="42"
          r="18"
          stroke="var(--accent-primary)"
          strokeWidth="3.5"
        />
        <line
          x1="55"
          y1="55"
          x2="72"
          y2="72"
          stroke="var(--accent-primary)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M36 42h12"
          stroke="var(--accent-primary)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      className="empty-illustration"
      width="88"
      height="88"
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="20"
        y="16"
        width="56"
        height="66"
        rx="10"
        fill="var(--accent-primary-soft)"
        stroke="var(--accent-primary)"
        strokeWidth="2.5"
      />
      <rect
        x="36"
        y="10"
        width="24"
        height="10"
        rx="5"
        fill="var(--bg-surface)"
        stroke="var(--accent-primary)"
        strokeWidth="2.5"
      />
      <path
        d="M32 38l5 5 10-10"
        stroke="var(--success-base)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="53"
        y1="40"
        x2="66"
        y2="40"
        stroke="var(--accent-primary)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <line
        x1="32"
        y1="55"
        x2="66"
        y2="55"
        stroke="var(--border-strong)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <line
        x1="32"
        y1="67"
        x2="56"
        y2="67"
        stroke="var(--border-strong)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function isEditableElement(target) {
  if (!target) return false;
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState('list');
  const [highlightedTaskId, setHighlightedTaskId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState(INITIAL_SUMMARY);
  const [availableTags, setAvailableTags] = useState([]);

  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [sortBy, setSortBy] = useState('-createdAt');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [page, setPage] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [quickTitle, setQuickTitle] = useState('');
  const [quickAdding, setQuickAdding] = useState(false);

  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkDeleteCount, setBulkDeleteCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [togglingIds, setTogglingIds] = useState(() => new Set());
  const [removingIds, setRemovingIds] = useState(() => new Set());

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [defaultDueDate, setDefaultDueDate] = useState('');
  const [deletingTask, setDeletingTask] = useState(null);

  const requestCounterRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);
  const pageRef = useRef(1);
  const searchInputRef = useRef(null);

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildFilterParams = useCallback(
    (targetPage, targetLimit) => {
      const params = {
        sort: sortBy,
        page: targetPage,
        limit: targetLimit,
      };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (tagFilter) params.tag = tagFilter;
      if (debouncedSearch) params.search = debouncedSearch;
      return params;
    },
    [statusFilter, priorityFilter, tagFilter, debouncedSearch, sortBy]
  );

  const fetchSummary = useCallback(async () => {
    const { data } = await api.get('/tasks/summary');
    setSummary(data.summary || INITIAL_SUMMARY);
  }, []);

  const fetchTags = useCallback(async () => {
    const { data } = await api.get('/tasks/tags');
    setAvailableTags(data.tags || []);
  }, []);

  const fetchTasks = useCallback(
    async ({ targetPage = 1, targetLimit, append = false } = {}) => {
      const requestId = ++requestCounterRef.current;
      const effectiveLimit =
        targetLimit || (viewMode === 'list' ? PAGE_SIZE : FULL_VIEW_LIMIT);

      if (append) {
        setLoadingMore(true);
      } else if (hasLoadedOnceRef.current) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const params = buildFilterParams(targetPage, effectiveLimit);
        const { data } = await api.get('/tasks', { params });
        if (requestId === requestCounterRef.current) {
          const incoming = data.tasks || [];
          setTasks((prev) => (append ? [...prev, ...incoming] : incoming));
          setTotalFiltered(data.total ?? incoming.length);
          setHasMore(viewMode === 'list' ? Boolean(data.hasMore) : false);
          setPage(targetPage);
          hasLoadedOnceRef.current = true;
        }
      } catch (err) {
        if (requestId === requestCounterRef.current) {
          setError(getApiErrorMessage(err, 'Failed to load tasks.'));
        }
      } finally {
        if (requestId === requestCounterRef.current) {
          setLoading(false);
          setRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [buildFilterParams, viewMode]
  );

  useEffect(() => {
    fetchSummary().catch(() => {});
    fetchTags().catch(() => {});
  }, [fetchSummary, fetchTags]);

  useEffect(() => {
    setSelectedIds(new Set());
    const initialLimit = viewMode === 'list' ? PAGE_SIZE : FULL_VIEW_LIMIT;
    fetchTasks({ targetPage: 1, targetLimit: initialLimit, append: false });
  }, [fetchTasks, viewMode]);

  const refreshDashboard = useCallback(async () => {
    const loadedLimit =
      viewMode === 'list'
        ? Math.min(FULL_VIEW_LIMIT, Math.max(PAGE_SIZE, pageRef.current * PAGE_SIZE))
        : FULL_VIEW_LIMIT;
    await Promise.all([
      fetchTasks({ targetPage: 1, targetLimit: loadedLimit, append: false }),
      fetchSummary(),
      fetchTags(),
    ]);
    window.dispatchEvent(new CustomEvent('tasks-updated'));
  }, [fetchTasks, fetchSummary, fetchTags, viewMode]);

  // Focus/highlight a task navigated from the notification bell (?task=<id>)
  useEffect(() => {
    const focusTaskId = searchParams.get('task');
    if (!focusTaskId) return;

    setHighlightedTaskId(focusTaskId);
    setStatusFilter('');
    setPriorityFilter('');
    setTagFilter('');
    setSearchInput('');
    setDebouncedSearch('');

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('task');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!highlightedTaskId || loading) return undefined;

    const el = document.getElementById(`task-card-${highlightedTaskId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const timer = setTimeout(() => {
      setHighlightedTaskId(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [highlightedTaskId, loading, tasks]);

  const openCreateModal = useCallback(() => {
    setEditingTask(null);
    setDefaultDueDate('');
    setIsTaskModalOpen(true);
  }, []);

  function openCreateForDate(dueDateValue) {
    setEditingTask(null);
    setDefaultDueDate(dueDateValue);
    setIsTaskModalOpen(true);
  }

  const openEditModal = useCallback((task) => {
    setEditingTask(task);
    setDefaultDueDate('');
    setIsTaskModalOpen(true);
  }, []);

  function closeTaskModal() {
    setIsTaskModalOpen(false);
    setEditingTask(null);
    setDefaultDueDate('');
  }

  // Keyboard shortcuts: N = new task, / = focus search, Esc = clear selection / blur search
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const modalOpen = isTaskModalOpen || Boolean(deletingTask) || bulkDeleteCount > 0;
      if (modalOpen) {
        return;
      }

      if (event.key === 'Escape') {
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current.blur();
        } else if (selectedIds.size > 0) {
          setSelectedIds(new Set());
        }
        return;
      }

      if (isEditableElement(event.target)) {
        return;
      }

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        openCreateModal();
      } else if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTaskModalOpen, deletingTask, bulkDeleteCount, selectedIds.size, openCreateModal]);

  async function handleQuickAdd(event) {
    event.preventDefault();
    const cleanTitle = quickTitle.trim();
    if (!cleanTitle || quickAdding) return;

    setQuickAdding(true);
    setActionError('');
    try {
      const payload = { title: cleanTitle };
      if (tagFilter) {
        payload.tags = [tagFilter];
      }
      await api.post('/tasks', payload);
      setQuickTitle('');
      await refreshDashboard();
      toast.success('Task added.');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to add task.');
      setActionError(msg);
      toast.error(msg);
    } finally {
      setQuickAdding(false);
    }
  }

  async function handleSaveTask(payload) {
    setActionError('');
    if (editingTask) {
      await api.put(`/tasks/${editingTask._id}`, payload);
      await refreshDashboard();
      toast.success('Task updated.');
    } else {
      await api.post('/tasks', payload);
      await refreshDashboard();
      toast.success('Task created.');
    }
  }

  const handleToggleTask = useCallback(
    async (taskId) => {
      setActionError('');
      setTogglingIds((prev) => new Set(prev).add(taskId));
      try {
        const { data } = await api.patch(`/tasks/${taskId}/toggle`);
        await refreshDashboard();
        toast.success(data.task?.completed ? 'Task marked complete.' : 'Task reopened.');
      } catch (err) {
        const msg = getApiErrorMessage(err, 'Failed to update task status.');
        setActionError(msg);
        toast.error(msg);
      } finally {
        setTogglingIds((prev) => {
          const next = new Set(prev);
          next.delete(taskId);
          return next;
        });
      }
    },
    [refreshDashboard, toast]
  );

  async function handleDeleteConfirm(taskId) {
    setActionError('');

    if (bulkDeleteCount > 0) {
      const idsToDelete = Array.from(selectedIds);
      await api.delete('/tasks/bulk', { data: { ids: idsToDelete } });
      setSelectedIds(new Set());
      await refreshDashboard();
      toast.success(
        `Deleted ${idsToDelete.length} task${idsToDelete.length === 1 ? '' : 's'}.`
      );
      return;
    }

    const deletedSnapshot = deletingTask
      ? {
          title: deletingTask.title,
          description: deletingTask.description || '',
          priority: deletingTask.priority || 'medium',
          tags: Array.isArray(deletingTask.tags) ? deletingTask.tags : [],
          dueDate: deletingTask.dueDate || null,
          completed: Boolean(deletingTask.completed),
        }
      : null;

    await api.delete(`/tasks/${taskId}`);
    setSelectedIds((prev) => {
      if (!prev.has(taskId)) return prev;
      const next = new Set(prev);
      next.delete(taskId);
      return next;
    });

    setRemovingIds((prev) => new Set(prev).add(taskId));
    await new Promise((resolve) => setTimeout(resolve, 220));
    setRemovingIds((prev) => {
      const next = new Set(prev);
      next.delete(taskId);
      return next;
    });

    await refreshDashboard();

    if (deletedSnapshot) {
      toast.info(`Deleted "${deletedSnapshot.title}".`, {
        duration: 6000,
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            await api.post('/tasks', deletedSnapshot);
            await refreshDashboard();
            toast.success('Task restored.');
          } catch (err) {
            toast.error(getApiErrorMessage(err, 'Could not restore task.'));
          }
        },
      });
    } else {
      toast.success('Task deleted.');
    }
  }

  const handleSelectToggle = useCallback((taskId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }, []);

  function handleSelectAllToggle() {
    if (tasks.length === 0) return;
    const allVisibleSelected = tasks.every((t) => selectedIds.has(t._id));
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(tasks.map((t) => t._id)));
    }
  }

  async function handleBulkComplete(completed = true) {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || bulkBusy) return;

    setBulkBusy(true);
    setActionError('');
    try {
      await api.patch('/tasks/bulk/complete', { ids, completed });
      setSelectedIds(new Set());
      await refreshDashboard();
      toast.success(
        completed
          ? `Marked ${ids.length} task${ids.length === 1 ? '' : 's'} complete.`
          : `Reopened ${ids.length} task${ids.length === 1 ? '' : 's'}.`
      );
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Bulk update failed.');
      setActionError(msg);
      toast.error(msg);
    } finally {
      setBulkBusy(false);
    }
  }

  function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    fetchTasks({
      targetPage: page + 1,
      targetLimit: PAGE_SIZE,
      append: true,
    });
  }

  const handleTagClick = useCallback((tag) => {
    setTagFilter((prev) => (prev === tag ? '' : tag));
  }, []);

  function clearFilters() {
    setStatusFilter('');
    setPriorityFilter('');
    setTagFilter('');
    setSearchInput('');
    setDebouncedSearch('');
    setSortBy('-createdAt');
  }

  const hasActiveFilters = Boolean(
    statusFilter || priorityFilter || tagFilter || debouncedSearch
  );
  const totalTasks = (summary.pending ?? 0) + (summary.completed ?? 0);
  const completionPercent = useMemo(
    () =>
      totalTasks > 0 ? Math.round(((summary.completed ?? 0) / totalTasks) * 100) : 0,
    [summary.completed, totalTasks]
  );

  const greeting = useMemo(() => getGreeting(), []);
  const todayLabel = useMemo(() => formatTodayDate(), []);
  const allVisibleSelected = useMemo(
    () => tasks.length > 0 && tasks.every((t) => selectedIds.has(t._id)),
    [tasks, selectedIds]
  );

  return (
    <section className="page-container dashboard">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-date">{todayLabel}</p>
          <h1>
            {greeting}
            {user?.name ? `, ${user.name}` : ''}
          </h1>
          <p className="subtitle">Organize, prioritize, and track your tasks.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          + Add Task
        </button>
      </div>

      <div className="summary-grid" role="group" aria-label="Task summary">
        {SUMMARY_CARDS.map((card) => {
          const count = summary[card.key] ?? 0;
          const isSelected = statusFilter === card.status;
          return (
            <button
              key={card.key}
              type="button"
              aria-pressed={isSelected}
              aria-label={`Filter by ${card.label}: ${count} tasks`}
              className={`summary-card summary-card-${card.tone}${
                isSelected ? ' summary-card-active' : ''
              }`}
              onClick={() =>
                setStatusFilter((prev) => (prev === card.status ? '' : card.status))
              }
            >
              <div className="summary-card-top">
                <span className="summary-label">{card.label}</span>
                <span className={`summary-icon summary-icon-${card.tone}`}>
                  <SummaryIcon type={card.key} />
                </span>
              </div>
              <span className="summary-value">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="card progress-card" aria-label="Completion progress">
        <div className="progress-header">
          <div>
            <span className="progress-title">Completion Progress</span>
            <span className="progress-counts">
              {summary.completed ?? 0} of {totalTasks} task{totalTasks === 1 ? '' : 's'}{' '}
              completed
            </span>
          </div>
          <span className="progress-percent">{completionPercent}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Percentage of tasks completed"
          aria-valuenow={completionPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-fill"
            style={{ width: `${completionPercent}%` }}
          />
        </div>
      </div>

      <div className="card toolbar-card toolbar-card-sticky">
        <div className="toolbar-top-row">
          <div className="status-tabs" role="tablist" aria-label="Filter tasks by status">
            {STATUS_TABS.map((tab) => {
              const isActive = statusFilter === tab.value;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`tab-btn${isActive ? ' tab-btn-active' : ''}`}
                  onClick={() => setStatusFilter(tab.value)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="view-switcher" role="tablist" aria-label="Task view mode">
            {VIEW_MODES.map((mode) => {
              const isActive = viewMode === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`view-btn${isActive ? ' view-btn-active' : ''}`}
                  onClick={() => setViewMode(mode.value)}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="filters-row">
          <div className="search-box">
            <label htmlFor="task-search" className="sr-only">
              Search tasks
            </label>
            <svg
              className="search-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchInputRef}
              id="task-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, description, or tag... ( / )"
            />
          </div>

          <div className="filter-selects">
            <label htmlFor="priority-filter" className="sr-only">
              Filter by priority
            </label>
            <select
              id="priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>

            <label htmlFor="tag-filter" className="sr-only">
              Filter by tag
            </label>
            <select
              id="tag-filter"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
            >
              <option value="">All Tags</option>
              {availableTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>

            <label htmlFor="sort-select" className="sr-only">
              Sort tasks
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="-createdAt">Created: Newest</option>
              <option value="createdAt">Created: Oldest</option>
              <option value="dueDate">Due Date: Earliest</option>
              <option value="-dueDate">Due Date: Latest</option>
              <option value="-priority">Priority: High to Low</option>
              <option value="priority">Priority: Low to High</option>
              <option value="title">Title: A-Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Inline Quick-Add */}
      <form className="card quick-add-card" onSubmit={handleQuickAdd}>
        <label htmlFor="quick-add-input" className="sr-only">
          Quick add task title
        </label>
        <input
          id="quick-add-input"
          type="text"
          className="quick-add-input"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder={
            tagFilter
              ? `Quick add task tagged #${tagFilter} (press Enter)...`
              : 'Quick add a task (type title and press Enter)...'
          }
          disabled={quickAdding}
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={quickAdding || !quickTitle.trim()}
        >
          {quickAdding ? 'Adding...' : 'Quick Add'}
        </button>
      </form>

      {actionError && (
        <div className="alert alert-error alert-dismissible" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
          >
            &times;
          </button>
        </div>
      )}

      {selectedIds.size > 0 && (
        <div className="card bulk-bar" role="region" aria-label="Bulk task actions">
          <span className="bulk-count">
            {selectedIds.size} task{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div className="bulk-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleBulkComplete(true)}
              disabled={bulkBusy}
            >
              Mark Complete
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setBulkDeleteCount(selectedIds.size)}
              disabled={bulkBusy}
            >
              Delete Selected
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSelectedIds(new Set())}
              disabled={bulkBusy}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <DashboardTasksSkeleton />
      ) : error ? (
        <div className="card state-card state-card-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={refreshDashboard}>
            Retry
          </button>
        </div>
      ) : viewMode === 'calendar' ? (
        <Suspense fallback={<DashboardTasksSkeleton />}>
          <TaskCalendarView
            tasks={tasks}
            togglingIds={togglingIds}
            onToggle={handleToggleTask}
            onEdit={openEditModal}
            onDelete={setDeletingTask}
            onAddForDate={openCreateForDate}
          />
        </Suspense>
      ) : tasks.length === 0 ? (
        <div className="card state-card empty-state-card">
          <EmptyStateIllustration filtered={hasActiveFilters} />
          <h3>{hasActiveFilters ? 'No matching tasks' : 'All clear — no tasks yet'}</h3>
          <p className="subtitle">
            {hasActiveFilters
              ? 'No tasks match your current filters or search query.'
              : 'Use quick add above or create a detailed task with tags and a due date.'}
          </p>
          {hasActiveFilters ? (
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              Clear filters
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              + Add Your First Task
            </button>
          )}
        </div>
      ) : viewMode === 'board' ? (
        <Suspense fallback={<DashboardTasksSkeleton />}>
          <TaskBoardView
            tasks={tasks}
            togglingIds={togglingIds}
            removingIds={removingIds}
            highlightedTaskId={highlightedTaskId}
            onToggle={handleToggleTask}
            onEdit={openEditModal}
            onDelete={setDeletingTask}
            onTagClick={handleTagClick}
          />
        </Suspense>
      ) : (
        <div className="task-list-wrapper">
          <div className="list-meta-bar">
            <label htmlFor="select-all-tasks" className="select-all-label">
              <input
                id="select-all-tasks"
                type="checkbox"
                checked={allVisibleSelected}
                onChange={handleSelectAllToggle}
              />
              <span>Select all ({tasks.length})</span>
            </label>

            <span className="list-count">
              {refreshing
                ? 'Updating...'
                : `Showing ${tasks.length} of ${totalFiltered} task${
                    totalFiltered === 1 ? '' : 's'
                  }`}
            </span>
          </div>

          <ul className="task-list">
            {tasks.map((task) => (
              <TaskItem
                key={task._id}
                task={task}
                isToggling={togglingIds.has(task._id)}
                isRemoving={removingIds.has(task._id)}
                isSelected={selectedIds.has(task._id)}
                isHighlighted={highlightedTaskId === task._id}
                activeTag={tagFilter}
                onSelectToggle={handleSelectToggle}
                onTagClick={handleTagClick}
                onToggle={handleToggleTask}
                onEdit={openEditModal}
                onDelete={setDeletingTask}
              />
            ))}
          </ul>

          {hasMore && (
            <div className="load-more-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading more...' : 'Load more tasks'}
              </button>
            </div>
          )}
        </div>
      )}

      <p className="shortcuts-hint" aria-label="Keyboard shortcuts">
        Shortcuts: <kbd>N</kbd> New task · <kbd>/</kbd> Search · <kbd>Esc</kbd> Close
      </p>

      <TaskModal
        isOpen={isTaskModalOpen}
        task={editingTask}
        defaultDueDate={defaultDueDate}
        onClose={closeTaskModal}
        onSave={handleSaveTask}
      />

      <ConfirmDeleteModal
        task={deletingTask}
        bulkCount={bulkDeleteCount}
        onClose={() => {
          setDeletingTask(null);
          setBulkDeleteCount(0);
        }}
        onConfirm={handleDeleteConfirm}
      />
    </section>
  );
}
