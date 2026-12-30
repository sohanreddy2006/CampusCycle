const mongoose = require('mongoose');
const Listing = require('../models/Listing');
const Domain = require('../models/Domain');
const User = require('../models/User');
const Tag = require('../models/Tag');
const Notification = require('../models/Notification');
const { notifyMatchingRequesters } = require('../utils/matching');
const storage = require('../utils/storage');

const MAX_LISTING_PHOTOS = 5;
const MAX_PHOTO_URL_LENGTH = 2048;
const MAX_SEARCH_LENGTH = 100;
const MAX_MY_LISTINGS = 200;
const MAX_DOMAIN_LISTINGS = 100;
const SORT_OPTIONS = ['-createdAt', 'createdAt', 'price', '-price', 'views', '-views', 'title', '-title'];

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const queryString = (value) => (typeof value === 'string' ? value.trim() : '');

// Photos must be uploads owned by this user. Photos already on the listing are kept as-is,
// which preserves the inline SVG data URIs on seeded demo listings without letting new ones be injected.
const parsePhotos = (photos, ownerId, existingPhotos = []) => {
  if (!Array.isArray(photos)) {
    return { error: 'Photos must be an array' };
  }
  const cleaned = [];
  for (const photo of photos) {
    if (typeof photo !== 'string') {
      return { error: 'Each photo must be an uploaded image' };
    }
    const value = photo.trim();
    if (value) cleaned.push(value);
  }
  if (cleaned.length > MAX_LISTING_PHOTOS) {
    return { error: `You can add up to ${MAX_LISTING_PHOTOS} photos` };
  }
  const existing = new Set(Array.isArray(existingPhotos) ? existingPhotos : []);
  for (const value of cleaned) {
    if (value.length > MAX_PHOTO_URL_LENGTH) {
      return { error: 'Photo URL is too long' };
    }
    const uploadedPath = storage.storagePathFromPublicUrl(storage.BUCKETS.media, value);
    const isOwnUpload = Boolean(uploadedPath && uploadedPath.startsWith(`listings/${ownerId}/`));
    if (!isOwnUpload && !existing.has(value)) {
      return { error: 'Each photo must be an uploaded image' };
    }
  }
  return { value: cleaned };
};

const validateDomain = async (domain, { required = false } = {}) => {
  if (domain === undefined || domain === null || String(domain).trim() === '') {
    return { error: required ? 'Domain is required' : null, value: undefined };
  }
  if (!mongoose.isValidObjectId(domain)) {
    return { error: 'Invalid domain' };
  }
  const exists = await Domain.exists({ _id: domain });
  if (!exists) {
    return { error: 'Invalid domain' };
  }
  return { value: domain };
};

const sendControllerError = (res, error) => {
  if (error.name === 'CastError' || error.name === 'ValidationError') {
    return res.status(400).json({ message: error.message });
  }
  return res.status(500).json({ message: error.message });
};

exports.createListing = async (req, res) => {
  try {
    if (req.user.restricted) {
      return res.status(403).json({ message: 'Your account is restricted from posting new listings' });
    }

    const {
      title, description, photos, type, price, rentPrice,
      rentDuration, deposit, condition, availability,
      domain, category, subcategory, tags, location
    } = req.body;

    const domainResult = await validateDomain(domain, { required: true });
    if (domainResult.error) {
      return res.status(400).json({ message: domainResult.error });
    }

    const photosResult = photos === undefined
      ? { value: undefined }
      : parsePhotos(photos, req.user._id.toString());
    if (photosResult.error) {
      return res.status(400).json({ message: photosResult.error });
    }

    const listing = await Listing.create({
      owner: req.user._id,
      title, description, photos: photosResult.value, type, price, rentPrice,
      rentDuration, deposit, condition, availability,
      domain: domainResult.value, category, subcategory, tags, location,
    });

    await User.findByIdAndUpdate(req.user._id, {
      $inc: { 'reputation.listings': 1 }
    });

    // Notify matching requesters first so a requester who follows a tag gets one
    // specific match alert instead of both a match and a tag alert.
    await notifyMatchingRequesters(listing);

    const listingLink = `/listing/${listing._id}`;
    const notifiedFollowers = new Set();

    if (listing.tags && listing.tags.length > 0) {
      for (const tagName of listing.tags) {
        if (!tagName || !tagName.trim()) continue;
        const slug = tagName.toLowerCase().replace(/\s+/g, '-');
        const tag = await Tag.findOneAndUpdate(
          { slug },
          { $inc: { count: 1 }, $setOnInsert: { name: tagName.trim().toLowerCase(), slug } },
          { upsert: true, new: true }
        );

        if (tag && tag.followers && tag.followers.length > 0) {
          for (const followerId of tag.followers) {
            const followerKey = followerId.toString();
            if (followerKey === req.user._id.toString() || notifiedFollowers.has(followerKey)) continue;
            notifiedFollowers.add(followerKey);

            const alreadyNotified = await Notification.exists({ user: followerId, link: listingLink });
            if (alreadyNotified) continue;

            await Notification.create({
              user: followerId,
              type: 'tag_match',
              title: 'New listing matches followed tag',
              message: `A new listing "${title}" matches #${tag.name || tagName}`,
              link: listingLink,
            });
          }
        }
      }
    }

    res.status(201).json(listing);
  } catch (error) {
    sendControllerError(res, error);
  }
};

exports.getListings = async (req, res) => {
  try {
    const page = Math.min(Math.max(parseInt(queryString(req.query.page), 10) || 1, 1), 10000);
    const limit = Math.min(Math.max(parseInt(queryString(req.query.limit), 10) || 12, 1), 50);
    const search = queryString(req.query.search).slice(0, MAX_SEARCH_LENGTH);
    const type = queryString(req.query.type);
    const domain = queryString(req.query.domain);
    const category = queryString(req.query.category);
    const condition = queryString(req.query.condition);
    const location = queryString(req.query.location);
    const status = queryString(req.query.status) || 'available';
    const sortParam = queryString(req.query.sort);
    const sort = SORT_OPTIONS.includes(sortParam) ? sortParam : '-createdAt';

    const isStaff = Boolean(req.user && ['admin', 'moderator'].includes(req.user.role));
    let query;
    if (status === 'all') {
      query = isStaff ? {} : { status: { $ne: 'removed' } };
    } else if (status === 'removed') {
      query = isStaff ? { status: 'removed' } : { _id: null };
    } else {
      query = { status };
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { title: regex },
        { description: regex },
        { tags: { $in: [regex] } },
      ];
    }
    if (type) query.type = type;
    if (domain) {
      if (mongoose.isValidObjectId(domain)) query.domain = domain;
      else query._id = null;
    }
    if (category) query.category = category;
    if (condition) query.condition = condition;
    if (location) query.location = location;
    const minPriceValue = Number(queryString(req.query.minPrice));
    const maxPriceValue = Number(queryString(req.query.maxPrice));
    if ((queryString(req.query.minPrice) && Number.isFinite(minPriceValue))
      || (queryString(req.query.maxPrice) && Number.isFinite(maxPriceValue))) {
      query.price = {};
      if (queryString(req.query.minPrice) && Number.isFinite(minPriceValue)) query.price.$gte = minPriceValue;
      if (queryString(req.query.maxPrice) && Number.isFinite(maxPriceValue)) query.price.$lte = maxPriceValue;
    }

    const listings = await Listing.find(query)
      .populate('owner', 'name avatar verified')
      .populate('domain', 'name slug icon')
      .sort(sort)
      .limit(limit)
      .skip((page - 1) * limit);

    const total = await Listing.countDocuments(query);

    res.json({
      listings,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getListing = async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id)
      .populate('owner', 'name avatar verified reputation')
      .populate('domain', 'name slug icon')
      .populate('reservedBy', 'name avatar');

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    const isStaff = Boolean(req.user && ['admin', 'moderator'].includes(req.user.role));
    const isOwner = Boolean(
      req.user && listing.owner && listing.owner._id.toString() === req.user._id.toString()
    );
    if (listing.status === 'removed' && !isStaff && !isOwner) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    await Listing.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });

    const slugify = (name) => name.trim().toLowerCase().replace(/\s+/g, '-');
    const tagNames = (listing.tags || []).map((t) => String(t).trim().toLowerCase()).filter(Boolean);

    let tagRefs = tagNames.length
      ? await Tag.find({ name: { $in: tagNames } }).select('name slug count followers')
      : [];

    // Self-heal: older/seeded listings can carry tag strings with no Tag document.
    // Create the missing ones on first view so every tag can be followed.
    const foundNames = new Set(tagRefs.map((t) => t.name));
    const missingNames = tagNames.filter((name) => !foundNames.has(name));
    if (missingNames.length > 0) {
      const created = [];
      for (const name of missingNames) {
        const count = await Listing.countDocuments({ tags: name });
        const tag = await Tag.findOneAndUpdate(
          { slug: slugify(name) },
          { $setOnInsert: { name, slug: slugify(name), count } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        ).select('name slug count followers');
        if (tag) created.push(tag);
      }
      tagRefs = [...tagRefs, ...created];
    }

    const isWishlisted = Boolean(
      req.user && req.user.wishlist?.some((w) => w.toString() === listing._id.toString())
    );

    res.json({ ...listing.toObject(), tagRefs, isWishlisted });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateListing = async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    if (listing.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (listing.status === 'removed') {
      return res.status(403).json({ message: 'This listing was removed by a moderator and cannot be edited' });
    }

    // Only listing content may be edited here; ownership, status and moderation flags are server-controlled.
    const {
      title, description, photos, type, price, rentPrice,
      rentDuration, deposit, condition, availability,
      domain, category, subcategory, tags, location
    } = req.body;

    const hasDomain = Object.prototype.hasOwnProperty.call(req.body, 'domain');
    const domainResult = hasDomain ? await validateDomain(domain, { required: true }) : null;
    if (domainResult?.error) {
      return res.status(400).json({ message: domainResult.error });
    }

    let photosResult = { value: undefined };
    if (photos !== undefined) {
      photosResult = parsePhotos(photos, req.user._id.toString(), listing.photos || []);
      if (photosResult.error) {
        return res.status(400).json({ message: photosResult.error });
      }
    }

    const previousPhotos = listing.photos || [];
    const updates = {
      title, description, photos: photosResult.value, type, price, rentPrice,
      rentDuration, deposit, condition, availability,
      domain: domainResult ? domainResult.value : undefined,
      category, subcategory, tags, location,
    };
    Object.keys(updates).forEach((key) => updates[key] === undefined && delete updates[key]);

    const updated = await Listing.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (photos !== undefined) {
      const kept = new Set(updated.photos || []);
      const removedPhotos = previousPhotos.filter((photo) => !kept.has(photo));
      await storage.deletePublicUrls(
        storage.BUCKETS.media,
        removedPhotos,
        `listings/${listing.owner}/`
      );
    }

    const matchingFields = ['title', 'type', 'domain', 'category', 'tags'];
    const matchingChanged = matchingFields.some((field) =>
      Object.prototype.hasOwnProperty.call(req.body, field)
    );
    if (matchingChanged && updated && updated.status === 'available') {
      await notifyMatchingRequesters(updated);
    }

    res.json(updated);
  } catch (error) {
    sendControllerError(res, error);
  }
};

exports.deleteListing = async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    if (listing.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Listing.findByIdAndDelete(req.params.id);
    await storage.deletePublicUrls(
      storage.BUCKETS.media,
      listing.photos || [],
      `listings/${listing.owner}/`
    );

    res.json({ message: 'Listing removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.uploadListingPhoto = async (req, res) => {
  if (req.user.restricted) {
    return res.status(403).json({ message: 'Your account is restricted from posting new listings' });
  }

  try {
    const path = storage.listingPhotoPath(req.user._id.toString(), req.file.mimetype);
    await storage.uploadObject({
      bucket: storage.BUCKETS.media,
      path,
      buffer: req.file.buffer,
      contentType: req.file.mimetype,
      cacheControl: '3600',
    });
    const url = storage.getPublicUrl(storage.BUCKETS.media, path);
    res.status(201).json({ url });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

// Removes an uploaded listing photo that was not saved to any listing yet.
exports.deleteUnattachedPhoto = async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ message: 'Photo url is required' });
    }
    const path = storage.storagePathFromPublicUrl(storage.BUCKETS.media, url);
    if (!path || !path.startsWith(`listings/${req.user._id}/`)) {
      return res.status(400).json({ message: 'Invalid photo' });
    }
    const attached = await Listing.exists({ photos: url });
    if (attached) {
      return res.json({ message: 'Photo is attached to a listing' });
    }
    await storage.deleteObjects(storage.BUCKETS.media, [path]);
    res.json({ message: 'Photo removed' });
  } catch (error) {
    res.status(error.status || 500).json({ message: error.message });
  }
};

exports.updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    if (listing.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (listing.status === 'removed') {
      return res.status(403).json({ message: 'This listing was removed by a moderator' });
    }

    const ownerStatuses = ['available', 'reserved', 'sold', 'rented', 'borrowed', 'donated', 'unavailable'];
    if (!ownerStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid listing status' });
    }

    const previousStatus = listing.status;
    listing.status = status;
    await listing.save();

    if (status === 'available' && previousStatus !== 'available') {
      await notifyMatchingRequesters(listing);
    }

    res.json(listing);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyListings = async (req, res) => {
  try {
    const listings = await Listing.find({ owner: req.user._id })
      .populate('domain', 'name slug icon')
      .sort({ createdAt: -1 })
      .limit(MAX_MY_LISTINGS);
    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getListingsByDomain = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.domainId)) {
      return res.json([]);
    }
    const listings = await Listing.find({
      domain: req.params.domainId,
      status: 'available',
    })
      .populate('owner', 'name avatar verified')
      .populate('domain', 'name slug icon')
      .sort({ createdAt: -1 })
      .limit(MAX_DOMAIN_LISTINGS);

    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
