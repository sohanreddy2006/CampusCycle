const mongoose = require('mongoose');
const User = require('../models/User');
const Listing = require('../models/Listing');
const Report = require('../models/Report');
const Message = require('../models/Message');
const Reservation = require('../models/Reservation');
const Ticket = require('../models/Ticket');
const Notification = require('../models/Notification');
const storage = require('../utils/storage');
const { getVerificationState } = require('../utils/verification');
const { emitToUser, emitToStaff } = require('../socket');

const VERIFICATION_STATUSES = ['pending', 'approved', 'rejected'];
const MAX_REVIEW_NOTE_LENGTH = 500;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.getStats = async (req, res) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      suspendedUsers,
      restrictedUsers,
      newUsers7d,
      totalListings,
      availableListings,
      removedListings,
      totalReports,
      pendingReports,
      underReviewReports,
      resolvedReports,
      dismissedReports,
      totalReservations,
      completedReservations,
      totalMessages,
      totalTickets,
      openTickets,
      inReviewTickets,
      waitingUserTickets,
      waitingActionTickets,
      resolvedTickets,
      closedTickets,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ restricted: true }),
      User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      Listing.countDocuments(),
      Listing.countDocuments({ status: 'available' }),
      Listing.countDocuments({ status: 'removed' }),
      Report.countDocuments(),
      Report.countDocuments({ status: 'pending' }),
      Report.countDocuments({ status: 'under_review' }),
      Report.countDocuments({ status: 'resolved' }),
      Report.countDocuments({ status: 'dismissed' }),
      Reservation.countDocuments(),
      Reservation.countDocuments({ status: 'completed' }),
      Message.countDocuments(),
      Ticket.countDocuments(),
      Ticket.countDocuments({ status: 'open' }),
      Ticket.countDocuments({ status: 'in_review' }),
      Ticket.countDocuments({ status: 'waiting_user' }),
      Ticket.countDocuments({ status: 'waiting_action' }),
      Ticket.countDocuments({ status: 'resolved' }),
      Ticket.countDocuments({ status: 'closed' }),
    ]);

    res.json({
      users: { total: totalUsers, suspended: suspendedUsers, restricted: restrictedUsers, new7d: newUsers7d },
      listings: { total: totalListings, available: availableListings, removed: removedListings },
      reports: {
        total: totalReports,
        pending: pendingReports,
        underReview: underReviewReports,
        resolved: resolvedReports,
        dismissed: dismissedReports,
      },
      reservations: { total: totalReservations, completed: completedReservations },
      messages: { total: totalMessages },
      tickets: {
        total: totalTickets,
        open: openTickets,
        inReview: inReviewTickets,
        waitingUser: waitingUserTickets,
        waitingAction: waitingActionTickets,
        resolved: resolvedTickets,
        closed: closedTickets,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const role = typeof req.query.role === 'string' ? req.query.role : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const query = {};

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ name: regex }, { email: regex }];
    }
    if (['student', 'moderator', 'admin'].includes(role)) query.role = role;
    else if (role && role !== 'all') query._id = null;
    if (status === 'active') query.isActive = true;
    if (status === 'suspended') query.isActive = false;

    const pageNum = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const [users, total] = await Promise.all([
      User.find(query)
        .select('-password -wishlist -followedTags')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      User.countDocuments(query),
    ]);

    res.json({
      users,
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateRole = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only an admin can change roles' });
    }

    const { role } = req.body;
    if (!['student', 'moderator', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user._id.toString() === req.user._id.toString() && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role' });
    }

    const previous = user.role;
    user.role = role;
    await user.save();

    await Notification.create({
      user: user._id,
      type: 'moderation',
      title: 'Account Role Updated',
      message: `Your account role changed from ${previous} to ${role}.`,
      link: '/profile',
    });

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.suspendUser = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot suspend yourself' });
    }
    if (user.role !== 'student' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only an admin can suspend moderator or admin accounts' });
    }

    const days = parseInt(req.body.days, 10);
    if (Number.isFinite(days) && days > 0) {
      const until = new Date();
      until.setDate(until.getDate() + Math.min(days, 365));
      user.suspendedUntil = until;
    } else {
      user.suspendedUntil = null;
    }
    user.isActive = false;
    await user.save();

    await Notification.create({
      user: user._id,
      type: 'moderation',
      title: 'Account Suspended',
      message: user.suspendedUntil
        ? `Your account is suspended until ${user.suspendedUntil.toLocaleDateString()}.`
        : 'Your account has been permanently suspended.',
      link: '/notifications',
    });

    res.json({ message: 'User suspended', suspendedUntil: user.suspendedUntil });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.restoreUser = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user.role !== 'student' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only an admin can restore moderator or admin accounts' });
    }

    user.isActive = true;
    user.suspendedUntil = null;
    user.restricted = false;
    await user.save();

    await Notification.create({
      user: user._id,
      type: 'moderation',
      title: 'Account Restored',
      message: 'Your account has been restored and restrictions were lifted.',
      link: '/profile',
    });

    res.json({ message: 'User restored' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getVerifications = async (req, res) => {
  try {
    const requested = req.query.status;
    const status = requested === 'all' || VERIFICATION_STATUSES.includes(requested)
      ? requested
      : 'pending';
    const query = status === 'all'
      ? { 'verification.status': { $in: VERIFICATION_STATUSES } }
      : { 'verification.status': status };

    const pageNum = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 10000);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

    const [users, pending, approved, rejected] = await Promise.all([
      User.find(query)
        .select('name email avatar role createdAt verified verification.status verification.note verification.submittedAt verification.reviewedAt verification.reviewedBy +verification.documentPath')
        .populate('verification.reviewedBy', 'name')
        .sort({ 'verification.submittedAt': -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      User.countDocuments({ 'verification.status': 'pending' }),
      User.countDocuments({ 'verification.status': 'approved' }),
      User.countDocuments({ 'verification.status': 'rejected' }),
    ]);

    const verifications = await Promise.all(users.map(async (user) => {
      let documentUrl = null;
      const documentPath = user.verification?.documentPath;
      if (documentPath) {
        try {
          documentUrl = await storage.createSignedUrl(storage.BUCKETS.verification, documentPath, 600);
        } catch (error) {
          console.error('Could not sign verification document:', error.message);
        }
      }
      return {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          role: user.role,
          createdAt: user.createdAt,
          verified: user.verified,
        },
        status: user.verification.status,
        note: user.verification.note || '',
        submittedAt: user.verification.submittedAt || null,
        reviewedAt: user.verification.reviewedAt || null,
        reviewedBy: user.verification.reviewedBy
          ? { _id: user.verification.reviewedBy._id, name: user.verification.reviewedBy.name }
          : null,
        documentUrl,
      };
    }));

    const counts = { pending, approved, rejected, all: pending + approved + rejected };
    const totalForStatus = status === 'all' ? counts.all : counts[status];

    res.json({
      verifications,
      counts,
      page: pageNum,
      totalPages: Math.max(Math.ceil(totalForStatus / limitNum), 1),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const reviewVerification = async (req, res, decision) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';
    if (note.length > MAX_REVIEW_NOTE_LENGTH) {
      return res.status(400).json({ message: `Note must be ${MAX_REVIEW_NOTE_LENGTH} characters or fewer` });
    }

    const user = await User.findById(req.params.id).select('+verification.documentPath');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if ((user.verification?.status || 'unverified') !== 'pending') {
      return res.status(400).json({ message: 'No pending verification for this user' });
    }

    const approved = decision === 'approved';
    user.verified = approved;
    user.verification.status = decision;
    user.verification.note = note;
    user.verification.reviewedAt = new Date();
    user.verification.reviewedBy = req.user._id;
    await user.save();

    let message;
    if (approved) {
      message = note
        ? `Your student ID was approved. Note: ${note}`
        : 'Your student ID was approved. Your profile now shows a verified badge.';
    } else {
      message = note
        ? `Your student ID was rejected: ${note}. You can submit a new photo from your profile.`
        : 'Your student ID was rejected. You can submit a new photo from your profile.';
    }

    await Notification.create({
      user: user._id,
      type: 'verification',
      title: approved ? 'Student verification approved' : 'Student verification rejected',
      message,
      link: '/profile',
    });

    const payload = getVerificationState(user);
    emitToUser(user._id.toString(), 'verification:updated', payload);
    emitToStaff('verification:queue-updated', { userId: user._id.toString(), ...payload });

    res.json({ userId: user._id, ...payload });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

exports.approveVerification = (req, res) => reviewVerification(req, res, 'approved');
exports.rejectVerification = (req, res) => reviewVerification(req, res, 'rejected');
