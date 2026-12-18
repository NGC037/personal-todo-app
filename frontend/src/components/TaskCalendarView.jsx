import { useMemo, useState } from 'react';
import { formatRelativeDueDate, isTaskOverdue } from '../utils/dateUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toLocalDateKey(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function buildMonthCells(year, month) {
  const firstOfMonth = new Date(year, month, 1);
  const startDayOfWeek = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const totalCells = Math.ceil((startDayOfWeek + daysInMonth) / 7) * 7;
  const cells = [];

  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(year, month, i - startDayOfWeek + 1);
    cells.push({
      date: cellDate,
      dateKey: toLocalDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === month,
    });
  }

  return cells;
}

export default function TaskCalendarView({
  tasks,
  togglingIds,
  onToggle,
  onEdit,
  onDelete,
  onAddForDate,
}) {
  const today = useMemo(() => new Date(), []);
  const todayKey = toLocalDateKey(today);

  const [cursorMonth, setCursorMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const tasksByDate = useMemo(() => {
    const map = new Map();
    for (const task of tasks) {
      if (!task.dueDate) continue;
      const d = new Date(task.dueDate);
      if (Number.isNaN(d.getTime())) continue;
      const key = toLocalDateKey(d);
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key).push(task);
    }
    return map;
  }, [tasks]);

  const cells = useMemo(
    () => buildMonthCells(cursorMonth.getFullYear(), cursorMonth.getMonth()),
    [cursorMonth]
  );

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
      }).format(cursorMonth),
    [cursorMonth]
  );

  const selectedTasks = tasksByDate.get(selectedDateKey) || [];
  const selectedDateFormatted = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    if (!y || !m || !d) return selectedDateKey;
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(y, m - 1, d));
  }, [selectedDateKey]);

  function goToPrevMonth() {
    setCursorMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  }

  function goToNextMonth() {
    setCursorMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  }

  function goToToday() {
    const now = new Date();
    setCursorMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateKey(toLocalDateKey(now));
  }

  return (
    <div className="calendar-layout" role="region" aria-label="Task calendar view">
      <div className="card calendar-card">
        <div className="calendar-header">
          <h2>{monthLabel}</h2>
          <div className="calendar-nav">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={goToPrevMonth}
              aria-label="Previous month"
            >
              &larr;
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={goToToday}
            >
              Today
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={goToNextMonth}
              aria-label="Next month"
            >
              &rarr;
            </button>
          </div>
        </div>

        <div className="calendar-weekdays" aria-hidden="true">
          {WEEKDAYS.map((day) => (
            <div key={day} className="calendar-weekday">
              {day}
            </div>
          ))}
        </div>

        <div className="calendar-grid">
          {cells.map((cell) => {
            const dayTasks = tasksByDate.get(cell.dateKey) || [];
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey)}
                className={`calendar-day${
                  cell.inCurrentMonth ? '' : ' calendar-day-outside'
                }${isToday ? ' calendar-day-today' : ''}${
                  isSelected ? ' calendar-day-selected' : ''
                }`}
                aria-label={`${cell.dateKey}: ${dayTasks.length} task${
                  dayTasks.length === 1 ? '' : 's'
                }`}
                aria-pressed={isSelected}
              >
                <span className="calendar-day-number">{cell.dayNumber}</span>
                {dayTasks.length > 0 && (
                  <div className="calendar-day-pills">
                    {dayTasks.slice(0, 2).map((task) => {
                      const overdue = isTaskOverdue(task);
                      return (
                        <span
                          key={task._id}
                          className={`calendar-pill${
                            task.completed
                              ? ' calendar-pill-completed'
                              : overdue
                                ? ' calendar-pill-overdue'
                                : ` calendar-pill-${task.priority || 'medium'}`
                          }`}
                        >
                          {task.title}
                        </span>
                      );
                    })}
                    {dayTasks.length > 2 && (
                      <span className="calendar-more">+{dayTasks.length - 2} more</span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <aside className="card calendar-day-panel" aria-label="Selected day tasks">
        <div className="calendar-panel-header">
          <div>
            <h3>{selectedDateFormatted}</h3>
            <p className="subtitle">
              {selectedTasks.length} task{selectedTasks.length === 1 ? '' : 's'} due
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onAddForDate(`${selectedDateKey}T09:00`)}
          >
            + Add Task
          </button>
        </div>

        {selectedTasks.length === 0 ? (
          <p className="calendar-panel-empty">
            No tasks due on this day. Click &ldquo;+ Add Task&rdquo; to schedule one.
          </p>
        ) : (
          <ul className="calendar-task-list">
            {selectedTasks.map((task) => {
              const overdue = isTaskOverdue(task);
              const isToggling = togglingIds.has(task._id);
              return (
                <li
                  key={task._id}
                  className={`calendar-task-item${
                    task.completed ? ' calendar-task-item-completed' : ''
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(task.completed)}
                    disabled={isToggling}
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

                  <div className="calendar-task-info">
                    <span className="calendar-task-title">{task.title}</span>
                    <span
                      className={`calendar-task-due${
                        overdue ? ' task-due-overdue' : ''
                      }`}
                    >
                      {formatRelativeDueDate(task.dueDate, Boolean(task.completed))}
                    </span>
                  </div>

                  <div className="calendar-task-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onEdit(task)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => onDelete(task)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}
