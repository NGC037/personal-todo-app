const express = require('express');
const auth = require('../middleware/auth');
const { createTaskRateLimiter } = require('../middleware/rateLimit');
const {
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
} = require('../controllers/taskController');

const router = express.Router();

router.use(createTaskRateLimiter());
router.use(auth);

router.get('/summary', getTaskSummary);
router.get('/notifications', getTaskNotifications);
router.get('/tags', getUserTags);
router.patch('/bulk/complete', bulkCompleteTasks);
router.delete('/bulk', bulkDeleteTasks);

router.route('/').post(createTask).get(getTasks);
router.route('/:id').get(getTaskById).put(updateTask).delete(deleteTask);
router.patch('/:id/toggle', toggleTask);

module.exports = router;
