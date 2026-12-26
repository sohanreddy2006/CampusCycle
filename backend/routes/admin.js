const express = require('express');
const router = express.Router();
const {
  getStats,
  getUsers,
  updateRole,
  suspendUser,
  restoreUser,
  getVerifications,
  approveVerification,
  rejectVerification,
} = require('../controllers/adminController');
const { protect, admin } = require('../middleware/auth');

router.get('/stats', protect, admin, getStats);
router.get('/users', protect, admin, getUsers);
router.put('/users/:id/role', protect, admin, updateRole);
router.put('/users/:id/suspend', protect, admin, suspendUser);
router.put('/users/:id/restore', protect, admin, restoreUser);

router.get('/verifications', protect, admin, getVerifications);
router.put('/verifications/:id/approve', protect, admin, approveVerification);
router.put('/verifications/:id/reject', protect, admin, rejectVerification);

module.exports = router;
