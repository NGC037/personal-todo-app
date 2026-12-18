import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import TaskItem from '../components/TaskItem';
import TaskModal from '../components/TaskModal';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../utils/validation';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Upcoming' },
];

const SUMMARY_CARDS = [
  { key: 'pending', label: 'Pending', status: 'pending', tone: 'pending' },
  { key: 'completed', label: 'Completed', status: 'completed', tone: 'completed' },
  { key: 'overdue', label: 'Overdue', status: 'overdue', tone: 'overdue' },
  { key: 'upcoming', label: 'Upcoming', status: 'upcoming', tone: 'upcoming' },
];

const INITIAL_SUMMARY = {
  pending: 0,
  completed: 0,
  overdue: 0,
  upcoming: 0,
};

export default function DashboardPage() {
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState(INITIAL_SUMMARY);

  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [sortBy, setSortBy] = useState('-createdAt');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [togglingIds, setTogglingIds] = useState(() => new Set());

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  const requestCounterRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchSummary = useCallback(async () => {
    const { data } = await api.get('/tasks/summary');
    setSummary(data.summary || INITIAL_SUMMARY);
  }, []);

  const fetchTasks = useCallback(async () => {
    const requestId = ++requestCounterRef.current;

    if (hasLoadedOnceRef.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const params = { sort: sortBy };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (debouncedSearch) params.search = debouncedSearch;

      const { data } = await api.get('/tasks', { params });
      if (requestId === requestCounterRef.current) {
        setTasks(data.tasks || []);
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
      }
    }
  }, [statusFilter, priorityFilter, debouncedSearch, sortBy]);

  useEffect(() => {
    fetchSummary().catch(() => {
      // Summary errors surface via main load if tasks also fail
    });
  }, [fetchSummary]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const refreshDashboard = useCallback(async () => {
    await Promise.all([fetchTasks(), fetchSummary()]);
  }, [fetchTasks, fetchSummary]);

  function openCreateModal() {
    setEditingTask(null);
    setIsTaskModalOpen(true);
  }

  function openEditModal(task) {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  }

  function closeTaskModal() {
    setIsTaskModalOpen(false);
    setEditingTask(null);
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

  async function handleToggleTask(taskId) {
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
  }

  async function handleDeleteTask(taskId) {
    setActionError('');
    await api.delete(`/tasks/${taskId}`);
    await refreshDashboard();
    toast.success('Task deleted.');
  }

  function clearFilters() {
    setStatusFilter('');
    setPriorityFilter('');
    setSearchInput('');
    setDebouncedSearch('');
    setSortBy('-createdAt');
  }

  const hasActiveFilters = Boolean(statusFilter || priorityFilter || debouncedSearch);

  return (
    <section className="page-container dashboard">
      <div className="dashboard-header">
        <div>
          <h1>Tasks Dashboard</h1>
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
              <span className="summary-label">{card.label}</span>
              <span className="summary-value">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="card toolbar-card">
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

        <div className="filters-row">
          <div className="search-box">
            <label htmlFor="task-search" className="sr-only">
              Search tasks
            </label>
            <input
              id="task-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title or description..."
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

            <label htmlFor="sort-select" className="sr-only">
              Sort tasks
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="-createdAt">Newest first</option>
              <option value="createdAt">Oldest first</option>
              <option value="dueDate">Due date (earliest)</option>
              <option value="-dueDate">Due date (latest)</option>
              <option value="title">Title (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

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

      {loading ? (
        <div className="card state-card" role="status" aria-live="polite">
          Loading tasks...
        </div>
      ) : error ? (
        <div className="card state-card state-card-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={refreshDashboard}>
            Retry
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="card state-card">
          <h3>{hasActiveFilters ? 'No matching tasks' : 'No tasks yet'}</h3>
          <p className="subtitle">
            {hasActiveFilters
              ? 'Try adjusting your search or filters.'
              : 'Create your first task to get started.'}
          </p>
          {hasActiveFilters ? (
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              Clear filters
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              + Add Task
            </button>
          )}
        </div>
      ) : (
        <div className="task-list-wrapper">
          {refreshing && (
            <div className="refresh-indicator" role="status" aria-live="polite">
              Updating...
            </div>
          )}
          <ul className="task-list">
            {tasks.map((task) => (
              <TaskItem
                key={task._id}
                task={task}
                isToggling={togglingIds.has(task._id)}
                onToggle={handleToggleTask}
                onEdit={openEditModal}
                onDelete={setDeletingTask}
              />
            ))}
          </ul>
        </div>
      )}

      <TaskModal
        isOpen={isTaskModalOpen}
        task={editingTask}
        onClose={closeTaskModal}
        onSave={handleSaveTask}
      />

      <ConfirmDeleteModal
        task={deletingTask}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
      />
    </section>
  );
}
