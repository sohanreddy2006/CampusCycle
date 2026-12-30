const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');
const Listing = require('../models/Listing');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Rating = require('../models/Rating');
const { notifyMatchingRequesters } = require('../utils/matching');

/**
 * Release every active reservation that has passed its expiry time.
 * Returns the number of reservations that expired.
 * Safe to call often: it only touches reservations still marked active.
 */
const expireStaleReservations = async () => {
  const now = new Date();
  const stale = await Reservation.find({ status: 'active', expiresAt: { $lte: now } });

  for (const reservation of stale) {
    reservation.status = 'expired';
    await reservation.save();

    const listing = await Listing.findById(reservation.listing);
    if (
      listing &&
      listing.status === 'reserved' &&
      listing.reservedBy &&
      listing.reservedBy.toString() === reservation.user.toString()
    ) {
      listing.status = 'available';
      listing.reservedBy = null;
      listing.reservedUntil = null;
      await listing.save();
      await notifyMatchingRequesters(listing);
    }

    await Notification.create({
      user: reservation.user,
      type: 'reservation',
      title: 'Reservation Expired',
      message: listing
        ? `Your reservation for "${listing.title}" has expired.`
        : 'Your reservation has expired.',
      link: listing ? `/listing/${listing._id}` : '/browse',
    });

    if (listing) {
      await Notification.create({
        user: listing.owner,
        type: 'reservation',
        title: 'Listing Available Again',
        message: `The reservation on "${listing.title}" expired, so it is available again.`,
        link: `/listing/${listing._id}`,
      });
    }
  }

  return stale.length;
};

// Overlapping sweeps (interval timer plus request-triggered calls) must not
// process the same stale reservations twice and emit duplicate notifications.
let activeExpirySweep = null;

exports.releaseExpiredReservations = () => {
  if (!activeExpirySweep) {
    activeExpirySweep = expireStaleReservations().finally(() => {
      activeExpirySweep = null;
    });
  }
  return activeExpirySweep;
};

exports.createReservation = async (req, res) => {
  try {
    const { listingId, duration } = req.body;

    if (!mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({ message: 'Invalid listing id' });
    }

    await exports.releaseExpiredReservations();

    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    if (listing.status !== 'available') {
      return res.status(400).json({ message: 'Listing is not available' });
    }

    if (listing.owner.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot reserve your own listing' });
    }

    const existingReservation = await Reservation.findOne({
      listing: listingId,
      user: req.user._id,
      status: 'active',
    });

    if (existingReservation) {
      return res.status(400).json({ message: 'You already have an active reservation' });
    }

    const days = Math.min(Math.max(parseInt(duration, 10) || 3, 1), 14);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    const reservation = await Reservation.create({
      listing: listingId,
      user: req.user._id,
      expiresAt,
    });

    listing.status = 'reserved';
    listing.reservedBy = req.user._id;
    listing.reservedUntil = expiresAt;
    await listing.save();

    await Notification.create({
      user: listing.owner,
      type: 'reservation',
      title: 'Item Reserved',
      message: `${req.user.name} reserved your listing "${listing.title}"`,
      link: `/transactions`,
    });

    res.status(201).json(reservation);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyReservations = async (req, res) => {
  try {
    await exports.releaseExpiredReservations();

    const reservations = await Reservation.find({ user: req.user._id })
      .populate({
        path: 'listing',
        populate: { path: 'owner', select: 'name avatar' },
      })
      .sort({ createdAt: -1 })
      .limit(100);

    const result = await Promise.all(
      reservations.map(async (reservation) => {
        const listing = reservation.listing;
        const ownerId = listing?.owner?._id || listing?.owner;
        const hasRated = ownerId
          ? Boolean(
              await Rating.exists({
                from: req.user._id,
                to: ownerId,
                listing: listing._id,
              })
            )
          : false;
        return { ...reservation.toObject(), hasRated };
      })
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getReceivedReservations = async (req, res) => {
  try {
    await exports.releaseExpiredReservations();

    const myListings = await Listing.find({ owner: req.user._id }).select('_id');
    const listingIds = myListings.map((l) => l._id);

    const reservations = await Reservation.find({ listing: { $in: listingIds } })
      .populate('listing', 'title photos type price rentPrice status owner')
      .populate('user', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(100);

    const result = await Promise.all(
      reservations.map(async (reservation) => {
        const hasRated = reservation.user
          ? Boolean(
              await Rating.exists({
                from: req.user._id,
                to: reservation.user._id,
                listing: reservation.listing?._id,
              })
            )
          : false;
        return { ...reservation.toObject(), hasRated };
      })
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.cancelReservation = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    const listing = await Listing.findById(reservation.listing);
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    const isRenter = reservation.user.toString() === req.user._id.toString();
    const isOwner = listing.owner.toString() === req.user._id.toString();
    if (!isRenter && !isOwner) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (reservation.status !== 'active') {
      return res.status(400).json({ message: 'Only active reservations can be cancelled' });
    }

    reservation.status = 'cancelled';
    await reservation.save();

    if (
      listing.status === 'reserved' &&
      listing.reservedBy &&
      listing.reservedBy.toString() === reservation.user.toString()
    ) {
      listing.status = 'available';
      listing.reservedBy = null;
      listing.reservedUntil = null;
      await listing.save();
      await notifyMatchingRequesters(listing);
    }

    const notifyUser = isRenter ? listing.owner : reservation.user;
    await Notification.create({
      user: notifyUser,
      type: 'reservation',
      title: 'Reservation Cancelled',
      message: `${req.user.name} cancelled the reservation for "${listing.title}".`,
      link: '/transactions',
    });

    res.json({ message: 'Reservation cancelled' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.completeReservation = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({ message: 'Reservation not found' });
    }

    const listing = await Listing.findById(reservation.listing);
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    const isOwner = listing.owner.toString() === req.user._id.toString();
    const isRenter = reservation.user.toString() === req.user._id.toString();
    if (!isOwner && !isRenter) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (reservation.status !== 'active') {
      return res.status(400).json({ message: 'Only active reservations can be completed' });
    }

    reservation.status = 'completed';
    await reservation.save();

    if (listing.type === 'sell') {
      listing.status = 'sold';
    } else if (listing.type === 'donate') {
      listing.status = 'donated';
    } else {
      listing.status = 'available';
    }
    listing.reservedBy = null;
    listing.reservedUntil = null;
    await listing.save();

    if (listing.status === 'available') {
      await notifyMatchingRequesters(listing);
    }

    // Both sides completed a real exchange.
    await User.updateMany(
      { _id: { $in: [listing.owner, reservation.user] } },
      { $inc: { 'reputation.completedExchanges': 1 } }
    );

    const notifyUser = isOwner ? reservation.user : listing.owner;
    await Notification.create({
      user: notifyUser,
      type: 'transaction',
      title: 'Transaction Completed',
      message: `The exchange for "${listing.title}" is complete. Leave a rating for your counterpart.`,
      link: '/transactions',
    });

    res.json({ message: 'Reservation completed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getListingReservations = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.listingId)) {
      return res.json([]);
    }
    await exports.releaseExpiredReservations();

    const reservations = await Reservation.find({
      listing: req.params.listingId,
      status: 'active',
    })
      .populate('user', 'name avatar')
      .limit(100);

    res.json(reservations);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
