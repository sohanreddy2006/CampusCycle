const mongoose = require('mongoose');
const User = require('../models/User');
const Listing = require('../models/Listing');
const Tag = require('../models/Tag');
const storage = require('../utils/storage');
const { getVerificationState } = require('../utils/verification');
const { emitToUser, emitToStaff } = require('../socket');

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, bio, phone } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Name is required' });
      }
      const trimmedName = name.trim();
      if (trimmedName.length > 80) {
        return res.status(400).json({ message: 'Name cannot exceed 80 characters' });
      }
      updates.name = trimmedName;
    }
    if (bio !== undefined) {
      if (typeof bio !== 'string') {
        return res.status(400).json({ message: 'Bio must be text' });
      }
      if (bio.length > 500) {
        return res.status(400).json({ message: 'Bio cannot exceed 500 characters' });
      }
      updates.bio = bio;
    }
    if (phone !== undefined) {
      if (typeof phone !== 'string') {
        return res.status(400).json({ message: 'Phone must be text' });
      }
      const trimmedPhone = phone.trim();
      if (trimmedPhone.length > 30) {
        return res.status(400).json({ message: 'Phone cannot exceed 30 characters' });
      }
      updates.phone = trimmedPhone;
    }

    const user = await User.findById(req.user._id);
    Object.assign(user, updates);
    await user.save();
    res.json(user);
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(error.errors).map((val) => val.message).join(', ') });
    }
    res.status(500).json({ message: error.message });
  }
};

exports.uploadAvatar = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const path = storage.avatarPath(userId, req.file.mimetype);
    await storage.uploadObject({
      bucket: storage.BUCKETS.media,
      path,
      buffer: req.file.buffer,
      contentType: req.file.mimetype,
      cacheControl: '3600',
    });
    const url = storage.getPublicUrl(storage.BUCKETS.media, path);

    let user;
    try {
      user = await User.findByIdAndUpdate(req.user._id, { avatar: url }, { new: true });
    } catch (error) {
      await storage.deleteObjects(storage.BUCKETS.media, [path]).catch(() => {});
      throw error;
    }

    if (req.user.avatar && req.user.avatar !== url) {
      await storage.deletePublicUrls(storage.BUCKETS.media, [req.user.avatar], `avatars/${userId}/`);
    }
    res.json(user);
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

exports.getMyVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(getVerificationState(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.submitVerification = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+verification.documentPath');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const state = getVerificationState(user);
    if (state.status === 'approved') {
      return res.status(400).json({ message: 'Your account is already verified' });
    }
    if (state.status === 'pending') {
      return res.status(400).json({ message: 'Your student ID is already awaiting review' });
    }

    const userId = user._id.toString();
    const path = storage.verificationDocumentPath(userId, req.file.mimetype);
    await storage.uploadObject({
      bucket: storage.BUCKETS.verification,
      path,
      buffer: req.file.buffer,
      contentType: req.file.mimetype,
      cacheControl: '3600',
    });

    const previousPath = user.verification?.documentPath;
    user.verification.status = 'pending';
    user.verification.documentPath = path;
    user.verification.note = '';
    user.verification.submittedAt = new Date();
    user.verification.reviewedAt = null;
    user.verification.reviewedBy = null;
    try {
      await user.save();
    } catch (error) {
      await storage.deleteObjects(storage.BUCKETS.verification, [path]).catch(() => {});
      throw error;
    }

    if (previousPath && previousPath !== path && previousPath.startsWith(`verification/${userId}/`)) {
      await storage.deleteObjects(storage.BUCKETS.verification, [previousPath]).catch((error) => {
        console.error('Old verification document cleanup failed:', error.message);
      });
    }

    const payload = getVerificationState(user);
    emitToUser(userId, 'verification:updated', payload);
    emitToStaff('verification:queue-updated', { userId, ...payload });
    res.status(201).json(payload);
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

exports.getPublicProfile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'User not found' });
    }
    const user = await User.findById(req.params.id).select('-email -phone -isActive -suspendedUntil -wishlist');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getUserListings = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'User not found' });
    }
    const listings = await Listing.find({ owner: req.params.id, status: { $ne: 'removed' } })
      .populate('domain', 'name slug icon')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyListings = async (req, res) => {
  try {
    const listings = await Listing.find({ owner: req.user._id })
      .populate('domain', 'name slug icon')
      .sort({ createdAt: -1 })
      .limit(200);
    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getWishlist = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'wishlist',
      match: { status: { $ne: 'removed' } },
      populate: { path: 'domain', select: 'name slug icon' },
    });
    res.json(user.wishlist);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.addToWishlist = async (req, res) => {
  try {
    const listingId = req.params.listingId;
    if (!mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({ message: 'Invalid listing id' });
    }
    const user = await User.findById(req.user._id);

    const index = user.wishlist.indexOf(listingId);
    if (index > -1) {
      user.wishlist.splice(index, 1);
    } else {
      user.wishlist.push(listingId);
    }

    await user.save();
    res.json({ wishlist: user.wishlist, added: index === -1 });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getWishlistCount = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('wishlist');
    res.json({ count: user.wishlist.length });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getFollowedTags = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('followedTags');
    res.json(user.followedTags);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const listings = await Listing.find({
      owner: req.user._id,
      status: { $in: ['sold', 'rented', 'borrowed', 'donated'] },
    })
      .sort({ updatedAt: -1 })
      .limit(200);

    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
