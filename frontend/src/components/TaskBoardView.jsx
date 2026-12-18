import { memo, useMemo } from 'react';
import {
  formatDueDate,
  formatRelativeDueDate,
  isTaskOverdue,
} from '../utils/dateUtils';

const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

const COLUMNS = [
  { key: 'pending', title: 'Pending', tone: 'pending' },
  { key: 'overdue', title: 'Overdue', tone: 'overdue' },
  { key: 'completed', title: 'Completed', tone: 'completed' },
];

function TaskBoardView({
  tasks,
  togglingIds,
  removingIds,
  highlightedTaskId,
  onToggle,
  onEdit,
  onDelete,
  onTagClick,
}) {
  const grouped = useMemo(() => {
    const result = {
      pending: [],
      overdue: [],
      completed: [],
    };

    for (const task of tasks) {
      if (task.completed) {
        result.completed.push(task);
      } else if (isTaskOverdue(task)) {
        result.overdue.push(task);
      } else {
        result.pending.push(task);
      }
    }

    return result;
  }, [tasks]);

  return (
    <div className="board-grid" role="region" aria-label="Task board view">
      {COLUMNS.map((col) => {
        const columnTasks = grouped[col.key];
        return (
          <section
            key={col.key}
            className={`board-column board-column-${col.tone}`}
            aria-label={`${col.title} column`}
          >
            <header className="board-column-header">
              <h2>{col.title}</h2>
              <span className="board-column-count">{columnTasks.length}</span>
            </header>

            {columnTasks.length === 0 ? (
              <p className="board-column-empty">No {col.title.toLowerCase()} tasks</p>
            ) : (
              <ul className="board-card-list">
                {columnTasks.map((task) => {
                  const priority = task.priority || 'medium';
                  const isToggling = togglingIds.has(task._id);
                  const isRemoving = removingIds.has(task._id);
                  const isHighlighted = highlightedTaskId === task._id;
                  const relativeDue = formatRelativeDueDate(
                    task.dueDate,
                    Boolean(task.completed)
                  );
                  const exactDue = formatDueDate(task.dueDate);

                  return (
                    <li
                      key={task._id}
                      id={`task-card-${task._id}`}
                      className={`board-card${
                        task.completed ? ' board-card-completed' : ''
                      }${col.key === 'overdue' ? ' board-card-overdue' : ''}${
                        isRemoving ? ' task-item-removing' : ''
                      }${isHighlighted ? ' task-item-highlighted' : ''}`}
                    >
                      <span
                        className={`task-priority-strip task-priority-strip-${priority}`}
                        aria-hidden="true"
                      />

                      <div className="board-card-top">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={Boolean(task.completed)}
                          disabled={isToggling || isRemoving}
                          onClick={() => onToggle(task._id)}
                          className={`task-complete-btn${
                            task.completed ? ' task-complete-btn-checked' : ''
                          }`}
                          aria-label={
                            task.completed
                              ? `Reopen "${task.title}"`
                              : `Mark "${task.title}" as complete`
                          }
                        >
                          {task.completed && (
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </button>
                        <h3 className="board-card-title">{task.title}</h3>
                      </div>

                      {task.description && (
                        <p className="board-card-desc">{task.description}</p>
                      )}

                      <div className="board-card-meta">
                        <span className={`badge badge-priority-${priority}`}>
                          {PRIORITY_LABELS[priority] || 'Medium'}
                        </span>
                        {Array.isArray(task.tags) &&
                          task.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              className="tag-chip"
                              onClick={() => onTagClick(tag)}
                            >
                              #{tag}
                            </button>
                          ))}
                      </div>

                      {relativeDue && (
                        <p
                          className={`task-due${
                            col.key === 'overdue' ? ' task-due-overdue' : ''
                          }`}
                          title={exactDue}
                        >
                          {relativeDue}
                        </p>
                      )}

                      <div className="board-card-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onEdit(task)}
                          disabled={isToggling || isRemoving}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => onDelete(task)}
                          disabled={isToggling || isRemoving}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default memo(TaskBoardView);
