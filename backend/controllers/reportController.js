const mongoose = require('mongoose');
const Report = require('../models/Report');
const Listing = require('../models/Listing');
const Message = require('../models/Message');
const User = require('../models/User');
const Reservation = require('../models/Reservation');
const Notification = require('../models/Notification');

const REASONS = ['harassment', 'threatening', 'scam', 'prohibited', 'spam', 'inappropriate', 'other'];
const ACTIONS = ['dismiss', 'warn', 'remove_content', 'restrict', 'temp_suspend', 'perm_suspend'];
const REPORT_TYPES = ['listing', 'message', 'user'];

const ACTION_LABELS = {
  dismiss: 'Report dismissed',
  warn: 'Warning issued',
  remove_content: 'Content removed',
  restrict: 'Account restricted',
  temp_suspend: 'Temporary suspension',
  perm_suspend: 'Permanent suspension',
};

const loadTarget = async (type, targetId) => {
  if (type === 'listing') {
    return Listing.findById(targetId).select('title status owner photos type price');
  }
  if (type === 'message') {
    return Message.findById(targetId).select('content sender conversation removed');
  }
  if (type === 'user') {
    return User.findById(targetId).select('name email avatar role isActive suspendedUntil restricted');
  }
  return null;
};

const ownerIdOfTarget = (type, target) => {
  if (type === 'listing') return target.owner;
  if (type === 'message') return target.sender;
  if (type === 'user') return target._id;
  return null;
};

exports.createReport = async (req, res) => {
  try {
    const { type, targetId, reason, explanation, context } = req.body;

    if (!REPORT_TYPES.includes(type)) {
      return res.status(400).json({ message: 'Invalid report type' });
    }
    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ message: 'Invalid target id' });
    }
    if (!REASONS.includes(reason)) {
      return res.status(400).json({ message: 'Invalid report reason' });
    }

    const target = await loadTarget(type, targetId);
    if (!target) {
      return res.status(404).json({ message: 'Reported item not found' });
    }

    const reportedUserId = ownerIdOfTarget(type, target);
    if (reportedUserId && reportedUserId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot report yourself' });
    }

    const duplicate = await Report.findOne({
      reporter: req.user._id,
      type,
      targetId,
      status: { $in: ['pending', 'under_review'] },
    });
    if (duplicate) {
      return res.status(400).json({ message: 'You already reported this' });
    }

    const report = await Report.create({
      reporter: req.user._id,
      type,
      targetId,
      reason,
      explanation: typeof explanation === 'string' ? explanation.trim().slice(0, 1000) : '',
      context: context || undefined,
    });

    res.status(201).json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getReports = async (req, res) => {
  try {
    const { status, type, page = 1, limit = 20 } = req.query;
    const query = {};
    if (status && status !== 'all') query.status = status;
    if (type && type !== 'all') query.type = type;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    const [reports, total, statusAgg] = await Promise.all([
      Report.find(query)
        .populate('reporter', 'name email avatar')
        .populate('moderator', 'name')
        .populate('history.moderator', 'name')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Report.countDocuments(query),
      Report.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const counts = { pending: 0, under_review: 0, resolved: 0, dismissed: 0 };
    for (const row of statusAgg) counts[row._id] = row.count;

    const enriched = await Promise.all(
      reports.map(async (report) => {
        const target = await loadTarget(report.type, report.targetId);
        return { ...report.toObject(), target: target ? target.toObject() : null };
      })
    );

    res.json({
      reports: enriched,
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      counts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.startReview = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Report not found' });
    }
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    if (report.status === 'resolved' || report.status === 'dismissed') {
      return res.status(400).json({ message: 'Report is already closed' });
    }

    report.status = 'under_review';
    report.moderator = req.user._id;
    report.history.push({
      moderator: req.user._id,
      action: 'review',
      decision: 'Marked under review',
    });
    await report.save();

    res.json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.resolveReport = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Report not found' });
    }
    const { action, decision, durationDays } = req.body || {};

    if (!ACTIONS.includes(action)) {
      return res.status(400).json({ message: 'Invalid moderation action' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    if (report.status === 'resolved' || report.status === 'dismissed') {
      return res.status(400).json({ message: 'Report is already closed' });
    }

    const target = await loadTarget(report.type, report.targetId);
    // A dismissed report can still be closed even if its target was deleted in the meantime.
    if (!target && action !== 'dismiss') {
      return res.status(404).json({ message: 'Reported item no longer exists' });
    }

    const reportedUserId = target ? ownerIdOfTarget(report.type, target) : null;
    if (reportedUserId && reportedUserId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot moderate a report about yourself' });
    }

    const targetUser = reportedUserId ? await User.findById(reportedUserId) : null;
    if (targetUser && targetUser.role !== 'student' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only an admin can action moderator or admin accounts' });
    }

    const trimmedDecision = typeof decision === 'string' ? decision.trim().slice(0, 500) : '';

    if (action === 'remove_content' && report.type === 'user') {
      return res.status(400).json({ message: 'There is no content to remove for a user report' });
    }
    if (['warn', 'restrict', 'temp_suspend', 'perm_suspend'].includes(action) && !targetUser) {
      return res.status(404).json({ message: 'Reported user no longer exists' });
    }

    if (action === 'remove_content') {
      if (report.type === 'listing') {
        const activeReservations = await Reservation.find({
          listing: report.targetId,
          status: 'active',
        });
        target.status = 'removed';
        target.reservedBy = null;
        target.reservedUntil = null;
        await target.save();

        // Removing a listing must also release anyone who had an active reservation on it.
        for (const reservation of activeReservations) {
          reservation.status = 'cancelled';
          await reservation.save();
          await Notification.create({
            user: reservation.user,
            type: 'moderation',
            title: 'Listing Removed',
            message: `The listing "${target.title}" you reserved was removed by a moderator.`,
            link: '/browse',
          });
        }
      } else if (report.type === 'message') {
        target.content = '[Message removed by moderator]';
        target.removed = true;
        target.reported = true;
        await target.save();
      }
    }

    let actionDetail = ACTION_LABELS[action];
    if (action === 'restrict') {
      targetUser.restricted = true;
      await targetUser.save();
    }
    if (action === 'temp_suspend') {
      const days = Math.min(Math.max(parseInt(durationDays, 10) || 7, 1), 365);
      const until = new Date();
      until.setDate(until.getDate() + days);
      targetUser.suspendedUntil = until;
      targetUser.isActive = false;
      await targetUser.save();
      actionDetail = `Suspended for ${days} day${days === 1 ? '' : 's'}`;
    }
    if (action === 'perm_suspend') {
      targetUser.isActive = false;
      targetUser.suspendedUntil = null;
      await targetUser.save();
    }

    const historyEntry = {
      moderator: req.user._id,
      action,
      decision: trimmedDecision || ACTION_LABELS[action],
      reason: trimmedDecision,
    };

    report.status = action === 'dismiss' ? 'dismissed' : 'resolved';
    report.moderator = req.user._id;
    report.action = action;
    report.decision = trimmedDecision || ACTION_LABELS[action];
    report.history.push(historyEntry);
    await report.save();

    if (action !== 'dismiss' && targetUser) {
      await Notification.create({
        user: targetUser._id,
        type: 'moderation',
        title: 'Moderation Action Taken',
        message: `A moderator reviewed a report about your account/content (${report.type}). Action: ${ACTION_LABELS[action]}. ${trimmedDecision ? `Note: ${trimmedDecision}` : ''}`.trim(),
        link: report.type === 'listing' ? `/listing/${report.targetId}` : '/notifications',
      });
    }

    await Notification.create({
      user: report.reporter,
      type: 'moderation',
      title: 'Report Reviewed',
      message: `Your report was reviewed by a moderator. Outcome: ${ACTION_LABELS[action]}.`,
      link: report.type === 'listing' ? `/listing/${report.targetId}` : '/notifications',
    });

    res.json({
      ...report.toObject(),
      target: target ? (target.toObject ? target.toObject() : target) : null,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
