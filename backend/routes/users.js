const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  updateAvatar,
  getPublicProfile,
  getUserListings,
  getMyListings,
  getWishlist,
  getWishlistCount,
  addToWishlist,
  getFollowedTags,
  getHistory,
  uploadAvatar,
  getMyVerification,
  submitVerification,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { uploadSingleImage } = require('../middleware/upload');

router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.put('/avatar', protect, updateAvatar);
router.post('/avatar', protect, uploadSingleImage('image'), uploadAvatar);

router.get('/me/verification', protect, getMyVerification);
router.post('/me/verification', protect, uploadSingleImage('image'), submitVerification);

router.get('/me/wishlist', protect, getWishlist);
router.get('/me/following', protect, getFollowedTags);
router.get('/me/history', protect, getHistory);
router.get('/me/listings', protect, getMyListings);
router.get('/me/wishlist/count', protect, getWishlistCount);

router.get('/:id', getPublicProfile);
router.get('/:id/listings', getUserListings);
router.post('/wishlist/:listingId', protect, addToWishlist);

module.exports = router;
