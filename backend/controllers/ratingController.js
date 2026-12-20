const mongoose = require('mongoose');
const Rating = require('../models/Rating');
const Reservation = require('../models/Reservation');
const Listing = require('../models/Listing');
const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Create a rating for the other party of a completed reservation.
 * One rating per person per listing.
 */
exports.createRating = async (req, res) => {
  try {
    const { reservationId, score, comment } = req.body;

    if (!mongoose.isValidObjectId(reservationId)) {
      return res.status(400).json({ message: 'Invalid reservation id' });
    }

    const numericScore = Number(score);
    if (!Number.isInteger(numericScore) || numericScore < 1 || numericScore > 5) {
      return res.status(400).json({ message: 'Score must be an integer from 1 to 5' });
    }

    const reservation = await Reservation.findById(reservationId);
    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    if (reservation.status !== 'completed') {
      return res.status(400).json({ message: 'You can only rate a completed exchange' });
    }

    const listing = await Listing.findById(reservation.listing).select('title owner type');
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    const isRenter = reservation.user.toString() === req.user._id.toString();
    const isOwner = listing.owner.toString() === req.user._id.toString();
    if (!isRenter && !isOwner) {
      return res.status(403).json({ message: 'Not authorized to rate this exchange' });
    }

    const to = isRenter ? listing.owner : reservation.user;

    const existing = await Rating.findOne({
      from: req.user._id,
      to,
      listing: listing._id,
    });
    if (existing) {
      return res.status(400).json({ message: 'You already rated this exchange' });
    }

    let type;
    if (isRenter) {
      type = listing.type === 'rent' || listing.type === 'lend' ? 'lender' : 'seller';
    } else {
      type = listing.type === 'rent' || listing.type === 'lend' ? 'borrower' : 'buyer';
    }

    const rating = await Rating.create({
      from: req.user._id,
      to,
      listing: listing._id,
      score: numericScore,
      comment: typeof comment === 'string' ? comment.trim().slice(0, 500) : '',
      type,
    });

    await User.findByIdAndUpdate(to, {
      $inc: { 'reputation.rating': numericScore, 'reputation.totalRatings': 1 },
    });

    await Notification.create({
      user: to,
      type: 'rating',
      title: 'New Rating Received',
      message: `${req.user.name} rated your exchange for "${listing.title}" ${numericScore}/5.`,
      link: '/profile',
    });

    const populated = await Rating.findById(rating._id)
      .populate('from', 'name avatar')
      .populate('to', 'name avatar')
      .populate('listing', 'title');

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * Ratings received by a user.
 */
exports.getUserRatings = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const ratings = await Rating.find({ to: req.params.userId })
      .populate('from', 'name avatar')
      .populate('listing', 'title')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(ratings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
