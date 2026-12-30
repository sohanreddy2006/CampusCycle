const express = require('express');
const router = express.Router();
const { createRating, getUserRatings } = require('../controllers/ratingController');
const { protect } = require('../middleware/auth');
const { ratingLimiter } = require('../middleware/rateLimit');

router.post('/', protect, ratingLimiter, createRating);
router.get('/user/:userId', getUserRatings);

module.exports = router;
