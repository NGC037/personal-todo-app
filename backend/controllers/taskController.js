const mongoose = require('mongoose');
const Task = require('../models/Task');

const { TASK_PRIORITIES } = Task;
const TASK_STATUSES = ['pending', 'completed', 'overdue', 'upcoming'];
const UPDATABLE_FIELDS = ['title', 'description', 'priority', 'dueDate', 'completed'];
const ALLOWED_SORT_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'dueDate',
  'priority',
  'title',
  'completed',
]);
const SORT_ALIASES = {
  newest: '-createdAt',
  oldest: 'createdAt',
};
const UPCOMING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function sendError(res, statusCode, message) {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseDueDate(value) {
  if (value === undefined) {
    return { valid: true, value: undefined };
  }
  if (value === null || value === '') {
    return { valid: true, value: null };
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, value: null };
  }
  return { valid: true, value: parsed };
}

function buildStatusFilter(status, now = new Date()) {
  const sevenDaysFromNow = new Date(now.getTime() + UPCOMING_WINDOW_MS);

  switch (status) {
    case 'pending':
      return { completed: false };
    case 'completed':
      return { completed: true };
    case 'overdue':
      return { completed: false, dueDate: { $lt: now } };
    case 'upcoming':
      return { completed: false, dueDate: { $gte: now, $lte: sevenDaysFromNow } };
    default:
      return null;
  }
}

function parseSortParam(sortParam) {
  if (!sortParam) {
    return '-createdAt';
  }
  if (typeof sortParam !== 'string') {
    return null;
  }

  const trimmed = sortParam.trim();
  if (!trimmed) {
    return '-createdAt';
  }
  if (SORT_ALIASES[trimmed]) {
    return SORT_ALIASES[trimmed];
  }

  const tokens = trimmed
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    return '-createdAt';
  }

  for (const token of tokens) {
    const field = token.startsWith('-') ? token.slice(1) : token;
    if (!ALLOWED_SORT_FIELDS.has(field)) {
      return null;
    }
  }

  return tokens.join(' ');
}

function validateTaskId(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    sendError(res, 400, 'Invalid task ID');
    return false;
  }
  return true;
}

/**
 * Create a new task owned by the authenticated user.
 */
async function createTask(req, res, next) {
  try {
    const { title, description, priority, dueDate, completed } = req.body || {};

    if (typeof title !== 'string' || !title.trim()) {
      return sendError(res, 400, 'Title is required');
    }

    const parsedDate = parseDueDate(dueDate);
    if (!parsedDate.valid) {
      return sendError(res, 400, 'Invalid dueDate');
    }

    if (completed !== undefined && typeof completed !== 'boolean') {
      return sendError(res, 400, 'Completed must be a boolean');
    }

    const isCompleted = completed === true;
    const taskData = {
      user: req.user._id,
      title: title.trim(),
      completed: isCompleted,
      completedAt: isCompleted ? new Date() : null,
    };

    if (description !== undefined) {
      if (typeof description !== 'string') {
        return sendError(res, 400, 'Description must be a string');
      }
      taskData.description = description.trim();
    }

    if (priority !== undefined) {
      taskData.priority = priority;
    }

    if (parsedDate.value !== undefined) {
      taskData.dueDate = parsedDate.value;
    }

    const task = await Task.create(taskData);
    return res.status(201).json({
      success: true,
      task,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * List tasks owned by the authenticated user with optional filtering and sorting.
 */
async function getTasks(req, res, next) {
  try {
    const { status, priority, search, sort } = req.query;
    const filter = { user: req.user._id };

    if (status !== undefined && status !== '') {
      if (!TASK_STATUSES.includes(status)) {
        return sendError(
          res,
          400,
          'Invalid status filter. Must be pending, completed, overdue, or upcoming'
        );
      }
      Object.assign(filter, buildStatusFilter(status, new Date()));
    }

    if (priority !== undefined && priority !== '') {
      if (!TASK_PRIORITIES.includes(priority)) {
        return sendError(
          res,
          400,
          'Invalid priority filter. Must be low, medium, or high'
        );
      }
      filter.priority = priority;
    }

    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }];
    }

    const sortExpr = parseSortParam(sort);
    if (!sortExpr) {
      return sendError(res, 400, 'Invalid sort parameter');
    }

    const tasks = await Task.find(filter).sort(sortExpr);
    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Return task counts (pending, completed, overdue, upcoming) for the authenticated user.
 */
async function getTaskSummary(req, res, next) {
  try {
    const now = new Date();
    const userId = req.user._id;

    const [pending, completed, overdue, upcoming] = await Promise.all([
      Task.countDocuments({ user: userId, ...buildStatusFilter('pending', now) }),
      Task.countDocuments({ user: userId, ...buildStatusFilter('completed', now) }),
      Task.countDocuments({ user: userId, ...buildStatusFilter('overdue', now) }),
      Task.countDocuments({ user: userId, ...buildStatusFilter('upcoming', now) }),
    ]);

    return res.status(200).json({
      success: true,
      summary: {
        pending,
        completed,
        overdue,
        upcoming,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Get a single task owned by the authenticated user.
 */
async function getTaskById(req, res, next) {
  try {
    if (!validateTaskId(req.params.id, res)) {
      return undefined;
    }

    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return sendError(res, 404, 'Task not found');
    }

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Update whitelisted fields on a task owned by the authenticated user.
 */
async function updateTask(req, res, next) {
  try {
    if (!validateTaskId(req.params.id, res)) {
      return undefined;
    }

    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return sendError(res, 404, 'Task not found');
    }

    const body = req.body || {};

    for (const field of UPDATABLE_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) {
        continue;
      }

      if (field === 'title') {
        if (typeof body.title !== 'string' || !body.title.trim()) {
          return sendError(res, 400, 'Title cannot be empty');
        }
        task.title = body.title.trim();
      } else if (field === 'description') {
        if (body.description !== null && typeof body.description !== 'string') {
          return sendError(res, 400, 'Description must be a string');
        }
        task.description = body.description === null ? '' : body.description.trim();
      } else if (field === 'priority') {
        task.priority = body.priority;
      } else if (field === 'dueDate') {
        const parsedDate = parseDueDate(body.dueDate);
        if (!parsedDate.valid) {
          return sendError(res, 400, 'Invalid dueDate');
        }
        task.dueDate = parsedDate.value;
      } else if (field === 'completed') {
        if (typeof body.completed !== 'boolean') {
          return sendError(res, 400, 'Completed must be a boolean');
        }
        if (body.completed && !task.completed) {
          task.completedAt = new Date();
        } else if (!body.completed) {
          task.completedAt = null;
        }
        task.completed = body.completed;
      }
    }

    await task.save();
    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Toggle a task between completed and pending for the authenticated user.
 */
async function toggleTask(req, res, next) {
  try {
    if (!validateTaskId(req.params.id, res)) {
      return undefined;
    }

    const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
    if (!task) {
      return sendError(res, 404, 'Task not found');
    }

    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date() : null;
    await task.save();

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Delete a task owned by the authenticated user.
 */
async function deleteTask(req, res, next) {
  try {
    if (!validateTaskId(req.params.id, res)) {
      return undefined;
    }

    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!task) {
      return sendError(res, 404, 'Task not found');
    }

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createTask,
  getTasks,
  getTaskSummary,
  getTaskById,
  updateTask,
  toggleTask,
  deleteTask,
};
