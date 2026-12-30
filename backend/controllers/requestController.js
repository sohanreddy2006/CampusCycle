const mongoose = require('mongoose');
const Request = require('../models/Request');
const Listing = require('../models/Listing');
const Domain = require('../models/Domain');
const {
  getMatchReasons,
  findMatchingListings,
  notifyRequesterOfExistingMatches,
  notifyListingOwnerOfMatch,
  notifyListingOwnerOfFulfillment,
} = require('../utils/matching');

const REQUEST_TYPES = ['buy', 'rent', 'borrow'];
const REQUEST_SORTS = ['-createdAt', 'createdAt', 'requiredDate', '-requiredDate', 'title', '-title'];
const MAX_SEARCH_LENGTH = 100;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 50;
const MAX_CATEGORY_LENGTH = 100;
const MAX_DURATION_LENGTH = 100;
const MAX_MY_REQUESTS = 200;

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const queryString = (value) => (typeof value === 'string' ? value.trim() : '');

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

const parseText = (value, { field, max, required = false }) => {
  if (value === undefined || value === null) {
    return required ? { error: `${field} is required` } : { value: '' };
  }
  if (typeof value !== 'string') {
    return { error: `${field} must be text` };
  }
  const text = value.trim();
  if (required && !text) {
    return { error: `${field} is required` };
  }
  if (text.length > max) {
    return { error: `${field} cannot exceed ${max} characters` };
  }
  return { value: text };
};

const parseType = (type, { required = false } = {}) => {
  if (type === undefined || type === null || type === '') {
    return required ? { error: 'Request type is required' } : { value: undefined };
  }
  if (typeof type !== 'string' || !REQUEST_TYPES.includes(type)) {
    return { error: 'Request type must be buy, rent, or borrow' };
  }
  return { value: type };
};

const parseDate = (value) => {
  if (value === undefined || value === null || value === '') {
    return { value: null };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { error: 'Invalid required date' };
  }
  return { value: date };
};

const parseTags = (tags) => {
  if (!Array.isArray(tags)) {
    return { error: 'Tags must be an array' };
  }
  if (tags.length > MAX_TAGS) {
    return { error: `Up to ${MAX_TAGS} tags are allowed` };
  }
  const values = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') {
      return { error: 'Each tag must be text' };
    }
    const value = tag.trim().toLowerCase();
    if (!value) continue;
    if (value.length > MAX_TAG_LENGTH) {
      return { error: `Tags cannot exceed ${MAX_TAG_LENGTH} characters` };
    }
    if (!values.includes(value)) values.push(value);
  }
  return { value: values };
};

const sendControllerError = (res, error) => {
  if (error.name === 'CastError' || error.name === 'ValidationError') {
    return res.status(400).json({ message: error.message });
  }
  return res.status(500).json({ message: error.message });
};

const findPopulatedRequest = (id) => Request.findById(id)
  .populate('requester', 'name avatar verified reputation')
  .populate('domain', 'name slug icon')
  .populate({
    path: 'matchedListing',
    populate: [
      { path: 'owner', select: 'name avatar verified' },
      { path: 'domain', select: 'name slug icon' },
    ],
  });

exports.createRequest = async (req, res) => {
  try {
    const { title, description, type, requiredDate, duration, domain, category, tags } = req.body;

    const titleResult = parseText(title, { field: 'Title', max: 200, required: true });
    if (titleResult.error) return res.status(400).json({ message: titleResult.error });

    const descriptionResult = parseText(description, { field: 'Description', max: 2000 });
    if (descriptionResult.error) return res.status(400).json({ message: descriptionResult.error });

    const typeResult = parseType(type, { required: true });
    if (typeResult.error) return res.status(400).json({ message: typeResult.error });

    const requiredDateResult = parseDate(requiredDate);
    if (requiredDateResult.error) return res.status(400).json({ message: requiredDateResult.error });

    const durationResult = parseText(duration, { field: 'Duration', max: MAX_DURATION_LENGTH });
    if (durationResult.error) return res.status(400).json({ message: durationResult.error });

    const domainResult = await validateDomain(domain, { required: true });
    if (domainResult.error) return res.status(400).json({ message: domainResult.error });

    const categoryResult = parseText(category, { field: 'Category', max: MAX_CATEGORY_LENGTH });
    if (categoryResult.error) return res.status(400).json({ message: categoryResult.error });

    let tagsValue = [];
    if (tags !== undefined) {
      const tagsResult = parseTags(tags);
      if (tagsResult.error) return res.status(400).json({ message: tagsResult.error });
      tagsValue = tagsResult.value;
    }

    const request = await Request.create({
      requester: req.user._id,
      title: titleResult.value,
      description: descriptionResult.value,
      type: typeResult.value,
      requiredDate: requiredDateResult.value,
      duration: durationResult.value,
      domain: domainResult.value,
      category: categoryResult.value,
      tags: tagsValue,
    });

    await notifyRequesterOfExistingMatches(request);

    res.status(201).json(request);
  } catch (error) {
    sendControllerError(res, error);
  }
};

exports.getRequests = async (req, res) => {
  try {
    const page = Math.min(Math.max(parseInt(queryString(req.query.page), 10) || 1, 1), 10000);
    const limit = Math.min(Math.max(parseInt(queryString(req.query.limit), 10) || 12, 1), 50);
    const search = queryString(req.query.search).slice(0, MAX_SEARCH_LENGTH);
    const type = queryString(req.query.type);
    const domain = queryString(req.query.domain);
    const category = queryString(req.query.category);
    const status = queryString(req.query.status) || 'active';
    const sortParam = queryString(req.query.sort);
    const sort = REQUEST_SORTS.includes(sortParam) ? sortParam : '-createdAt';

    const query = { status };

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

    const requests = await Request.find(query)
      .populate('requester', 'name avatar verified')
      .populate('domain', 'name slug icon')
      .sort(sort)
      .limit(limit)
      .skip((page - 1) * limit);

    const total = await Request.countDocuments(query);

    res.json({
      requests,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const request = await findPopulatedRequest(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    res.json(request);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getRequestMatches = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (!['active', 'matched'].includes(request.status)) {
      return res.json({ matches: [], total: 0 });
    }

    const allMatches = await findMatchingListings(request);
    const matches = allMatches.slice(0, 24);
    await Listing.populate(matches, [
      { path: 'owner', select: 'name avatar verified' },
      { path: 'domain', select: 'name slug icon' },
    ]);

    res.json({ matches, total: allMatches.length });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const request = await Request.findById(req.params.id);

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.requester.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const body = req.body || {};
    const forbidden = ['requester', 'status', 'matchedListing', 'createdAt', 'updatedAt']
      .filter((field) => Object.prototype.hasOwnProperty.call(body, field));
    if (forbidden.length > 0) {
      return res.status(400).json({ message: 'Requester, status, and match details cannot be edited here' });
    }

    if (request.status !== 'active') {
      return res.status(400).json({ message: 'Only active requests can be edited' });
    }

    const updates = {};

    if (Object.prototype.hasOwnProperty.call(body, 'title')) {
      const result = parseText(body.title, { field: 'Title', max: 200, required: true });
      if (result.error) return res.status(400).json({ message: result.error });
      updates.title = result.value;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'description')) {
      const result = parseText(body.description, { field: 'Description', max: 2000 });
      if (result.error) return res.status(400).json({ message: result.error });
      updates.description = result.value;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'type')) {
      const result = parseType(body.type, { required: true });
      if (result.error) return res.status(400).json({ message: result.error });
      updates.type = result.value;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'requiredDate')) {
      const result = parseDate(body.requiredDate);
      if (result.error) return res.status(400).json({ message: result.error });
      updates.requiredDate = result.value;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'duration')) {
      const result = parseText(body.duration, { field: 'Duration', max: MAX_DURATION_LENGTH });
      if (result.error) return res.status(400).json({ message: result.error });
      updates.duration = result.value;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'domain')) {
      const result = await validateDomain(body.domain, { required: true });
      if (result.error) return res.status(400).json({ message: result.error });
      updates.domain = result.value;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'category')) {
      const result = parseText(body.category, { field: 'Category', max: MAX_CATEGORY_LENGTH });
      if (result.error) return res.status(400).json({ message: result.error });
      updates.category = result.value;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'tags')) {
      const result = parseTags(body.tags);
      if (result.error) return res.status(400).json({ message: result.error });
      updates.tags = result.value;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    Object.assign(request, updates);
    await request.save();

    const populated = await findPopulatedRequest(request._id);
    res.json(populated || request);
  } catch (error) {
    sendControllerError(res, error);
  }
};

exports.matchRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.requester.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (!['active', 'matched'].includes(request.status)) {
      return res.status(400).json({ message: 'Only active or matched requests can be matched' });
    }

    const { listingId } = req.body || {};
    if (!listingId || !mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({ message: 'Invalid listing id' });
    }

    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ message: 'Listing not found' });
    }
    if (listing.status !== 'available') {
      return res.status(400).json({ message: 'Listing is not available' });
    }
    if (listing.owner.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot match your own listing' });
    }
    if (getMatchReasons(listing, request).length === 0) {
      return res.status(400).json({ message: 'This listing does not match your request' });
    }

    const alreadyMatched = request.status === 'matched'
      && request.matchedListing
      && request.matchedListing.toString() === listing._id.toString();

    request.status = 'matched';
    request.matchedListing = listing._id;
    await request.save();

    if (!alreadyMatched) {
      await notifyListingOwnerOfMatch(request, listing, req.user.name);
    }

    const populated = await findPopulatedRequest(request._id);
    res.json(populated || request);
  } catch (error) {
    sendControllerError(res, error);
  }
};

exports.unmatchRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.requester.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (request.status !== 'matched') {
      return res.status(400).json({ message: 'Only matched requests can be reopened' });
    }

    request.status = 'active';
    request.matchedListing = null;
    await request.save();

    const populated = await findPopulatedRequest(request._id);
    res.json(populated || request);
  } catch (error) {
    sendControllerError(res, error);
  }
};

exports.deleteRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const request = await Request.findById(req.params.id);

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.requester.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Request.findByIdAndDelete(req.params.id);
    res.json({ message: 'Request removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyRequests = async (req, res) => {
  try {
    const requests = await Request.find({ requester: req.user._id })
      .populate('domain', 'name slug icon')
      .populate('matchedListing', 'title photos type price status')
      .sort({ createdAt: -1 })
      .limit(MAX_MY_REQUESTS);
    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.fulfillRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Request not found' });
    }

    const request = await Request.findById(req.params.id);

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.requester.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (!['active', 'matched'].includes(request.status)) {
      return res.status(400).json({ message: 'Only active or matched requests can be fulfilled' });
    }

    const { listingId } = req.body || {};
    let listing = null;

    if (listingId !== undefined) {
      if (!mongoose.isValidObjectId(listingId)) {
        return res.status(400).json({ message: 'Invalid listing id' });
      }
      listing = await Listing.findById(listingId);
      if (!listing) {
        return res.status(404).json({ message: 'Listing not found' });
      }
      if (listing.owner.toString() === req.user._id.toString()) {
        return res.status(400).json({ message: 'You cannot use your own listing' });
      }
      if (getMatchReasons(listing, request).length === 0) {
        return res.status(400).json({ message: 'This listing does not match your request' });
      }
      request.matchedListing = listing._id;
    } else if (request.matchedListing) {
      listing = await Listing.findById(request.matchedListing);
    }

    request.status = 'fulfilled';
    await request.save();

    if (listing) {
      await notifyListingOwnerOfFulfillment(request, listing, req.user.name);
    }

    const populated = await findPopulatedRequest(request._id);
    res.json(populated || request);
  } catch (error) {
    sendControllerError(res, error);
  }
};
