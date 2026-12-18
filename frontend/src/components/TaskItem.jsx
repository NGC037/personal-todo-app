import { formatDueDate, isTaskOverdue } from '../utils/dateUtils';

const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export default function TaskItem({
  task,
  isToggling,
  onToggle,
  onEdit,
  onDelete,
}) {
  const overdue = isTaskOverdue(task);
  const formattedDue = formatDueDate(task.dueDate);

  return (
    <li
      className={`task-item${task.completed ? ' task-item-completed' : ''}${
        overdue ? ' task-item-overdue' : ''
      }`}
    >
      <div className="task-main">
        <label className="task-checkbox-label">
          <input
            type="checkbox"
            className="task-checkbox"
            checked={Boolean(task.completed)}
            disabled={isToggling}
            onChange={() => onToggle(task._id)}
            aria-label={
              task.completed
                ? `Reopen "${task.title}"`
                : `Mark "${task.title}" as complete`
            }
          />
        </label>

        <div className="task-body">
          <div className="task-title-row">
            <h3 className="task-title">{task.title}</h3>
            <div className="task-badges">
              <span className={`badge badge-priority-${task.priority || 'medium'}`}>
                {PRIORITY_LABELS[task.priority] || 'Medium'}
              </span>
              {overdue && <span className="badge badge-overdue">Overdue</span>}
              {task.completed && <span className="badge badge-completed">Completed</span>}
            </div>
          </div>

          {task.description && <p className="task-description">{task.description}</p>}

          {formattedDue && (
            <p className={`task-due${overdue ? ' task-due-overdue' : ''}`}>
              Due: {formattedDue}
            </p>
          )}
        </div>
      </div>

      <div className="task-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onEdit(task)}
          disabled={isToggling}
        >
          Edit
        </button>
        <button
          type="button"
          className="btn btn-danger-outline btn-sm"
          onClick={() => onDelete(task)}
          disabled={isToggling}
        >
          Delete
        </button>
      </div>
    </li>
  );
}
