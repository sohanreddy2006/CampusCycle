const express = require('express');
const router = express.Router();
const {
  createReport,
  getReports,
  startReview,
  resolveReport,
} = require('../controllers/reportController');
const { protect, admin } = require('../middleware/auth');
const { reportLimiter } = require('../middleware/rateLimit');

router.post('/', protect, reportLimiter, createReport);
router.get('/', protect, admin, getReports);
router.put('/:id/review', protect, admin, startReview);
router.put('/:id/resolve', protect, admin, resolveReport);

module.exports = router;
