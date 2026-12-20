const express = require('express');
const router = express.Router();
const {
  getStats,
  getUsers,
  updateRole,
  suspendUser,
  restoreUser,
} = require('../controllers/adminController');
const { protect, admin } = require('../middleware/auth');

router.get('/stats', protect, admin, getStats);
router.get('/users', protect, admin, getUsers);
router.put('/users/:id/role', protect, admin, updateRole);
router.put('/users/:id/suspend', protect, admin, suspendUser);
router.put('/users/:id/restore', protect, admin, restoreUser);

module.exports = router;
