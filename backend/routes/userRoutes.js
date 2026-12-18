const express = require('express');
const auth = require('../middleware/auth');
const {
  getProfile,
  updateProfile,
  changePassword,
} = require('../controllers/userController');

const router = express.Router();

router.use(auth);

router.route('/profile').get(getProfile).put(updateProfile);
router.put('/change-password', changePassword);

module.exports = router;
