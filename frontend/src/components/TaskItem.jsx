import { memo } from 'react';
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

function TaskItem({
  task,
  isToggling,
  isRemoving,
  isSelected,
  isHighlighted,
  activeTag,
  onSelectToggle,
  onTagClick,
  onToggle,
  onEdit,
  onDelete,
}) {
  const overdue = isTaskOverdue(task);
  const priority = task.priority || 'medium';
  const exactDue = formatDueDate(task.dueDate);
  const relativeDue = formatRelativeDueDate(task.dueDate, Boolean(task.completed));
  const tags = Array.isArray(task.tags) ? task.tags : [];

  return (
    <li
      id={`task-card-${task._id}`}
      className={`task-item task-item-priority-${priority}${
        task.completed ? ' task-item-completed' : ''
      }${overdue ? ' task-item-overdue' : ''}${
        isRemoving ? ' task-item-removing' : ''
      }${isSelected ? ' task-item-selected' : ''}${
        isHighlighted ? ' task-item-highlighted' : ''
      }`}
    >
      <span
        className={`task-priority-strip task-priority-strip-${priority}`}
        aria-hidden="true"
      />

      <div className="task-main">
        <label
          htmlFor={`select-task-${task._id}`}
          className="task-select-label"
          title="Select for bulk actions"
        >
          <input
            id={`select-task-${task._id}`}
            type="checkbox"
            className="task-select-checkbox"
            checked={Boolean(isSelected)}
            disabled={isRemoving}
            onChange={() => onSelectToggle(task._id)}
            aria-label={`Select "${task.title}"`}
          />
        </label>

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
          title={task.completed ? 'Reopen task' : 'Mark complete'}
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

        <div className="task-body">
          <div className="task-title-row">
            <h3 className="task-title">{task.title}</h3>
            <div className="task-badges">
              <span className={`badge badge-priority-${priority}`}>
                {PRIORITY_LABELS[priority] || 'Medium'}
              </span>
              {overdue && <span className="badge badge-overdue">Overdue</span>}
              {task.completed && <span className="badge badge-completed">Completed</span>}
            </div>
          </div>

          {task.description && <p className="task-description">{task.description}</p>}

          {tags.length > 0 && (
            <div className="task-tags" aria-label="Task tags">
              {tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`tag-chip${activeTag === tag ? ' tag-chip-active' : ''}`}
                  onClick={() => onTagClick(tag)}
                  title={
                    activeTag === tag ? `Clear #${tag} filter` : `Filter by #${tag}`
                  }
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {relativeDue && (
            <p
              className={`task-due${overdue ? ' task-due-overdue' : ''}`}
              title={exactDue}
            >
              <svg
                className="task-due-icon"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>{relativeDue}</span>
              {!task.completed && exactDue && relativeDue !== `Due ${exactDue}` && (
                <span className="task-due-exact">· {exactDue}</span>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="task-actions">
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
}

export default memo(TaskItem);
