const mongoose = require('mongoose');
const User = require('../models/User');
const Listing = require('../models/Listing');
const Report = require('../models/Report');
const Message = require('../models/Message');
const Reservation = require('../models/Reservation');
const Ticket = require('../models/Ticket');
const Notification = require('../models/Notification');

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
    const { search, role, status, page = 1, limit = 20 } = req.query;
    const query = {};

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ name: regex }, { email: regex }];
    }
    if (role && role !== 'all') query.role = role;
    if (status === 'active') query.isActive = true;
    if (status === 'suspended') query.isActive = false;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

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
