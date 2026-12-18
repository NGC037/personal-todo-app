const mongoose = require('mongoose');
const Task = require('../models/Task');
const { sendError } = require('../utils/validation');

const { TASK_PRIORITIES } = Task;
const TASK_STATUSES = ['pending', 'completed', 'overdue', 'upcoming'];
const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_TAGS_COUNT = 20;
const MAX_TAG_LENGTH = 40;
const MAX_SEARCH_LENGTH = 100;
const MAX_BULK_IDS = 100;
const UPDATABLE_FIELDS = [
  'title',
  'description',
  'priority',
  'tags',
  'dueDate',
  'completed',
];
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
const DUE_SOON_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_LIMIT = 100;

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

function normalizeTags(input) {
  if (input === undefined) {
    return { valid: true, value: undefined };
  }
  if (input === null || input === '') {
    return { valid: true, value: [] };
  }

  let rawList;
  if (Array.isArray(input)) {
    rawList = input;
  } else if (typeof input === 'string') {
    rawList = input.split(',');
  } else {
    return { valid: false, value: [] };
  }

  const normalized = [];
  const seen = new Set();

  for (const item of rawList) {
    if (typeof item !== 'string') {
      return {
        valid: false,
        message: 'Tags must be an array of strings or comma-separated text',
        value: [],
      };
    }
    const clean = item.trim().toLowerCase();
    if (!clean) continue;
    if (clean.length > MAX_TAG_LENGTH) {
      return {
        valid: false,
        message: `Each tag must not exceed ${MAX_TAG_LENGTH} characters`,
        value: [],
      };
    }
    if (!seen.has(clean)) {
      if (normalized.length >= MAX_TAGS_COUNT) {
        return {
          valid: false,
          message: `Maximum of ${MAX_TAGS_COUNT} tags allowed per task`,
          value: [],
        };
      }
      seen.add(clean);
      normalized.push(clean);
    }
  }

  return { valid: true, value: normalized };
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

function parsePagination(pageParam, limitParam) {
  const hasPagination = pageParam !== undefined || limitParam !== undefined;
  if (!hasPagination) {
    return { valid: true, enabled: false };
  }

  const page = pageParam !== undefined ? Number(pageParam) : 1;
  const limit = limitParam !== undefined ? Number(limitParam) : 20;

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_LIMIT
  ) {
    return { valid: false, enabled: true };
  }

  return {
    valid: true,
    enabled: true,
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

function validateTaskId(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    sendError(res, 400, 'Invalid task ID');
    return false;
  }
  return true;
}

function validateTaskIds(ids, res) {
  if (!Array.isArray(ids) || ids.length === 0) {
    sendError(res, 400, 'Please provide a non-empty array of task IDs');
    return false;
  }
  if (ids.length > MAX_BULK_IDS) {
    sendError(res, 400, `Cannot process more than ${MAX_BULK_IDS} tasks at once`);
    return false;
  }
  for (const id of ids) {
    if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
      sendError(res, 400, `Invalid task ID: ${id}`);
      return false;
    }
  }
  return true;
}

/**
 * Create a new task owned by the authenticated user.
 */
async function createTask(req, res, next) {
  try {
    const { title, description, priority, tags, dueDate, completed } = req.body || {};

    if (typeof title !== 'string' || !title.trim()) {
      return sendError(res, 400, 'Title is required');
    }
    if (title.trim().length > MAX_TITLE_LENGTH) {
      return sendError(res, 400, `Title must not exceed ${MAX_TITLE_LENGTH} characters`);
    }

    const parsedDate = parseDueDate(dueDate);
    if (!parsedDate.valid) {
      return sendError(res, 400, 'Invalid dueDate format');
    }

    const parsedTags = normalizeTags(tags);
    if (!parsedTags.valid) {
      return sendError(
        res,
        400,
        parsedTags.message || 'Tags must be an array of strings or comma-separated text'
      );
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

    if (description !== undefined && description !== null) {
      if (typeof description !== 'string') {
        return sendError(res, 400, 'Description must be a string');
      }
      const trimmedDesc = description.trim();
      if (trimmedDesc.length > MAX_DESCRIPTION_LENGTH) {
        return sendError(
          res,
          400,
          `Description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`
        );
      }
      taskData.description = trimmedDesc;
    }

    if (priority !== undefined) {
      if (!TASK_PRIORITIES.includes(priority)) {
        return sendError(res, 400, 'Priority must be low, medium, or high');
      }
      taskData.priority = priority;
    }

    if (parsedTags.value !== undefined) {
      taskData.tags = parsedTags.value;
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
 * List tasks owned by the authenticated user with optional filtering, sorting, and pagination.
 */
async function getTasks(req, res, next) {
  try {
    const { status, priority, tag, search, sort, page, limit } = req.query;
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

    if (typeof tag === 'string' && tag.trim()) {
      if (tag.trim().length > MAX_TAG_LENGTH) {
        return sendError(res, 400, `Tag filter must not exceed ${MAX_TAG_LENGTH} characters`);
      }
      filter.tags = tag.trim().toLowerCase();
    }

    if (typeof search === 'string' && search.trim()) {
      if (search.trim().length > MAX_SEARCH_LENGTH) {
        return sendError(
          res,
          400,
          `Search query must not exceed ${MAX_SEARCH_LENGTH} characters`
        );
      }
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { tags: regex }];
    }

    const sortExpr = parseSortParam(sort);
    if (!sortExpr) {
      return sendError(res, 400, 'Invalid sort parameter');
    }

    const pagination = parsePagination(page, limit);
    if (!pagination.valid) {
      return sendError(
        res,
        400,
        `Invalid pagination parameters. page >= 1 and 1 <= limit <= ${MAX_LIMIT}`
      );
    }

    const isPrioritySort = sortExpr === 'priority' || sortExpr === '-priority';
    let tasks;
    let total;

    if (isPrioritySort) {
      const direction = sortExpr === 'priority' ? 1 : -1;
      const pipeline = [
        { $match: filter },
        {
          $addFields: {
            priorityRank: {
              $switch: {
                branches: [
                  { case: { $eq: ['$priority', 'high'] }, then: 3 },
                  { case: { $eq: ['$priority', 'medium'] }, then: 2 },
                  { case: { $eq: ['$priority', 'low'] }, then: 1 },
                ],
                default: 0,
              },
            },
          },
        },
        { $sort: { priorityRank: direction, createdAt: -1 } },
        { $project: { priorityRank: 0, __v: 0 } },
      ];

      if (pagination.enabled) {
        pipeline.push({ $skip: pagination.skip }, { $limit: pagination.limit });
        const [aggTasks, totalCount] = await Promise.all([
          Task.aggregate(pipeline),
          Task.countDocuments(filter),
        ]);
        tasks = aggTasks;
        total = totalCount;
      } else {
        tasks = await Task.aggregate(pipeline);
        total = tasks.length;
      }
    } else if (pagination.enabled) {
      const [pagedTasks, totalCount] = await Promise.all([
        Task.find(filter).sort(sortExpr).skip(pagination.skip).limit(pagination.limit),
        Task.countDocuments(filter),
      ]);
      tasks = pagedTasks;
      total = totalCount;
    } else {
      tasks = await Task.find(filter).sort(sortExpr);
      total = tasks.length;
    }

    const currentPage = pagination.enabled ? pagination.page : 1;
    const currentLimit = pagination.enabled ? pagination.limit : tasks.length;
    const totalPages = currentLimit > 0 ? Math.ceil(total / currentLimit) : 1;
    const hasMore = pagination.enabled ? pagination.skip + tasks.length < total : false;

    return res.status(200).json({
      success: true,
      count: tasks.length,
      total,
      page: currentPage,
      limit: currentLimit,
      totalPages,
      hasMore,
      tasks,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Return overdue tasks and tasks due within the next 24 hours for the authenticated user.
 */
async function getTaskNotifications(req, res, next) {
  try {
    const now = new Date();
    const soonCutoff = new Date(now.getTime() + DUE_SOON_WINDOW_MS);

    const tasks = await Task.find({
      user: req.user._id,
      completed: false,
      dueDate: { $ne: null, $lte: soonCutoff },
    }).sort('dueDate');

    let overdueCount = 0;
    let dueSoonCount = 0;
    for (const task of tasks) {
      if (task.dueDate && task.dueDate.getTime() < now.getTime()) {
        overdueCount += 1;
      } else {
        dueSoonCount += 1;
      }
    }

    return res.status(200).json({
      success: true,
      count: tasks.length,
      overdueCount,
      dueSoonCount,
      tasks,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Return distinct tags used by the authenticated user.
 */
async function getUserTags(req, res, next) {
  try {
    const tags = await Task.distinct('tags', { user: req.user._id });
    const sorted = tags.filter(Boolean).sort((a, b) => a.localeCompare(b));
    return res.status(200).json({
      success: true,
      tags: sorted,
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
        if (body.title.trim().length > MAX_TITLE_LENGTH) {
          return sendError(
            res,
            400,
            `Title must not exceed ${MAX_TITLE_LENGTH} characters`
          );
        }
        task.title = body.title.trim();
      } else if (field === 'description') {
        if (body.description !== null && typeof body.description !== 'string') {
          return sendError(res, 400, 'Description must be a string');
        }
        const trimmedDesc = body.description === null ? '' : body.description.trim();
        if (trimmedDesc.length > MAX_DESCRIPTION_LENGTH) {
          return sendError(
            res,
            400,
            `Description must not exceed ${MAX_DESCRIPTION_LENGTH} characters`
          );
        }
        task.description = trimmedDesc;
      } else if (field === 'priority') {
        if (!TASK_PRIORITIES.includes(body.priority)) {
          return sendError(res, 400, 'Priority must be low, medium, or high');
        }
        task.priority = body.priority;
      } else if (field === 'tags') {
        const parsedTags = normalizeTags(body.tags);
        if (!parsedTags.valid) {
          return sendError(
            res,
            400,
            parsedTags.message || 'Tags must be an array of strings or comma-separated text'
          );
        }
        task.tags = parsedTags.value;
      } else if (field === 'dueDate') {
        const parsedDate = parseDueDate(body.dueDate);
        if (!parsedDate.valid) {
          return sendError(res, 400, 'Invalid dueDate format');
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

/**
 * Bulk mark tasks owned by the authenticated user as complete or pending.
 */
async function bulkCompleteTasks(req, res, next) {
  try {
    const { ids, completed = true } = req.body || {};
    if (!validateTaskIds(ids, res)) {
      return undefined;
    }
    if (typeof completed !== 'boolean') {
      return sendError(res, 400, 'Completed must be a boolean');
    }

    const result = await Task.updateMany(
      { _id: { $in: ids }, user: req.user._id },
      {
        $set: {
          completed,
          completedAt: completed ? new Date() : null,
        },
      }
    );

    return res.status(200).json({
      success: true,
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * Bulk delete tasks owned by the authenticated user.
 */
async function bulkDeleteTasks(req, res, next) {
  try {
    const { ids } = req.body || {};
    if (!validateTaskIds(ids, res)) {
      return undefined;
    }

    const result = await Task.deleteMany({
      _id: { $in: ids },
      user: req.user._id,
    });

    return res.status(200).json({
      success: true,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createTask,
  getTasks,
  getTaskNotifications,
  getUserTags,
  getTaskSummary,
  getTaskById,
  updateTask,
  toggleTask,
  deleteTask,
  bulkCompleteTasks,
  bulkDeleteTasks,
};
