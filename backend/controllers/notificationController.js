const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const { emitToUser } = require('../socket');

const countUnread = (userId) =>
  Notification.countDocuments({ user: userId, read: false });

exports.getNotifications = async (req, res) => {
  try {
    const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 10000);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip((page - 1) * limit);

    const total = await Notification.countDocuments({ user: req.user._id });
    const unread = await countUnread(req.user._id);

    res.json({
      notifications,
      total,
      unread,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getUnreadCount = async (req, res) => {
  try {
    const count = await countUnread(req.user._id);
    res.json({ count });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    const notification = await Notification.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    let changed = false;
    if (!notification.read) {
      notification.read = true;
      await notification.save();
      changed = true;
    }

    const unread = await countUnread(req.user._id);
    const id = notification._id.toString();

    if (changed) {
      emitToUser(req.user._id.toString(), 'notification:read', { id, unread });
    }

    res.json({ message: 'Notification marked as read', id, read: true, unread });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { user: req.user._id, read: false },
      { $set: { read: true } }
    );

    if (result.modifiedCount > 0) {
      emitToUser(req.user._id.toString(), 'notification:read-all', { unread: 0 });
    }

    res.json({
      message: 'All notifications marked as read',
      count: result.modifiedCount,
      unread: 0,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    const wasUnread = !notification.read;
    const unread = await countUnread(req.user._id);
    const id = notification._id.toString();

    emitToUser(req.user._id.toString(), 'notification:deleted', {
      id,
      wasUnread,
      unread,
    });

    res.json({ message: 'Notification deleted', id, wasUnread, unread });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
