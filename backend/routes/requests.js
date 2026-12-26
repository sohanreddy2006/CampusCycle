const express = require('express');
const router = express.Router();
const {
  createRequest,
  getRequests,
  getRequest,
  getRequestMatches,
  updateRequest,
  deleteRequest,
  getMyRequests,
  fulfillRequest,
  matchRequest,
  unmatchRequest,
} = require('../controllers/requestController');
const { protect } = require('../middleware/auth');

router.get('/', getRequests);
router.get('/my', protect, getMyRequests);
router.get('/:id/matches', getRequestMatches);
router.get('/:id', getRequest);
router.post('/', protect, createRequest);
router.put('/:id/match', protect, matchRequest);
router.put('/:id/unmatch', protect, unmatchRequest);
router.put('/:id/fulfill', protect, fulfillRequest);
router.put('/:id', protect, updateRequest);
router.delete('/:id', protect, deleteRequest);

module.exports = router;
