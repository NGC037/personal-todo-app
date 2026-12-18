const express = require('express');
const auth = require('../middleware/auth');
const {
  createTask,
  getTasks,
  getTaskSummary,
  getTaskById,
  updateTask,
  toggleTask,
  deleteTask,
} = require('../controllers/taskController');

const router = express.Router();

router.use(auth);

router.get('/summary', getTaskSummary);
router.route('/').post(createTask).get(getTasks);
router.route('/:id').get(getTaskById).put(updateTask).delete(deleteTask);
router.patch('/:id/toggle', toggleTask);

module.exports = router;
