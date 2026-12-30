const express = require('express');
const router = express.Router();
const {
  createListing,
  getListings,
  getListing,
  updateListing,
  deleteListing,
  updateStatus,
  getMyListings,
  getListingsByDomain,
  uploadListingPhoto,
  deleteUnattachedPhoto,
} = require('../controllers/listingController');
const { protect, optionalAuth } = require('../middleware/auth');
const { uploadSingleImage } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimit');

router.get('/', optionalAuth, getListings);
router.get('/my', protect, getMyListings);
router.post('/photos', protect, uploadLimiter, uploadSingleImage('image'), uploadListingPhoto);
router.delete('/photos', protect, deleteUnattachedPhoto);
router.get('/:id', optionalAuth, getListing);
router.post('/', protect, createListing);
router.put('/:id', protect, updateListing);
router.delete('/:id', protect, deleteListing);
router.put('/:id/status', protect, updateStatus);
router.get('/domain/:domainId', getListingsByDomain);

module.exports = router;
