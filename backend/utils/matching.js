const Listing = require('../models/Listing');
const Request = require('../models/Request');
const Notification = require('../models/Notification');

// Request type -> listing types that can satisfy it.
const REQUEST_TYPE_COMPATIBILITY = {
  buy: ['sell', 'donate'],
  rent: ['rent', 'lend'],
  borrow: ['lend', 'donate'],
};

const STOP_WORDS = new Set([
  'and', 'are', 'available', 'borrow', 'borrowing', 'buy', 'buying', 'campus',
  'college', 'condition', 'for', 'from', 'good', 'have', 'item', 'items',
  'lend', 'lending', 'looking', 'need', 'needed', 'needs', 'please', 'rent',
  'rental', 'required', 'sell', 'selling', 'student', 'students', 'the',
  'this', 'urgent', 'urgently', 'used', 'want', 'wanted', 'with', 'your',
]);

// Safety cap on candidates loaded into memory for scoring; newest first.
const MAX_MATCH_CANDIDATES = 500;

const idOf = (value) => (value && value._id ? value._id : value);

const cleanText = (value) => String(value || '').trim().toLowerCase();

const normalizeKey = (value) => cleanText(value).replace(/[^a-z0-9]/g, '');

// Lowercase keywords with a light singular normalization so "books" matches "book".
const titleTokens = (value) => {
  const tokens = new Set();
  cleanText(value)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token))
    .forEach((token) => {
      const normalized = token.length > 3 && token.endsWith('s') && !token.endsWith('ss')
        ? token.slice(0, -1)
        : token;
      if (!STOP_WORDS.has(normalized)) tokens.add(normalized);
    });
  return tokens;
};

/**
 * Returns the signals that make a listing relevant to a request.
 * Empty array means the two do not match.
 */
const getMatchReasons = (listing, request) => {
  if (!listing || !request) return [];

  const listingOwner = idOf(listing.owner);
  const requester = idOf(request.requester);
  if (listingOwner && requester && String(listingOwner) === String(requester)) return [];

  const listingDomain = idOf(listing.domain);
  const requestDomain = idOf(request.domain);
  if (!listingDomain || !requestDomain || String(listingDomain) !== String(requestDomain)) return [];

  const compatibleTypes = REQUEST_TYPE_COMPATIBILITY[request.type] || [];
  if (!compatibleTypes.includes(listing.type)) return [];

  const reasons = [];

  const listingCategory = cleanText(listing.category);
  if (listingCategory && listingCategory === cleanText(request.category)) {
    reasons.push('category');
  }

  const listingTags = new Set((listing.tags || []).map(normalizeKey).filter(Boolean));
  const hasSharedTag = (request.tags || [])
    .map(normalizeKey)
    .some((tag) => tag && listingTags.has(tag));
  if (hasSharedTag) reasons.push('tag');

  const listingTokens = titleTokens(listing.title);
  const requestTokens = titleTokens(request.title);
  if ([...requestTokens].some((token) => listingTokens.has(token))) {
    reasons.push('title');
  }

  return reasons;
};

/**
 * Available listings that match an active request, best signals first then newest.
 * Only meaningful for active/matched requests; callers check status.
 */
const findMatchingListings = async (request, { limit } = {}) => {
  const compatibleTypes = REQUEST_TYPE_COMPATIBILITY[request?.type] || [];
  const domainId = idOf(request?.domain);
  if (!request || !domainId || compatibleTypes.length === 0) return [];

  const query = {
    status: 'available',
    domain: domainId,
    type: { $in: compatibleTypes },
  };
  const requesterId = idOf(request.requester);
  if (requesterId) query.owner = { $ne: requesterId };

  const candidates = await Listing.find(query).sort({ createdAt: -1 }).limit(MAX_MATCH_CANDIDATES);
  const matches = candidates
    .map((listing) => ({ listing, score: getMatchReasons(listing, request).length }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || new Date(b.listing.createdAt) - new Date(a.listing.createdAt))
    .map((entry) => entry.listing);

  return typeof limit === 'number' ? matches.slice(0, limit) : matches;
};

/**
 * Notify active requesters when an available listing matches them.
 * One notification per requester per listing (shared with followed-tag alerts).
 */
const notifyMatchingRequesters = async (listing) => {
  if (!listing || listing.status !== 'available') return 0;

  const listingDomain = idOf(listing.domain);
  const listingOwner = idOf(listing.owner);
  if (!listingDomain) return 0;

  const requestTypes = Object.keys(REQUEST_TYPE_COMPATIBILITY).filter((type) =>
    REQUEST_TYPE_COMPATIBILITY[type].includes(listing.type)
  );
  if (requestTypes.length === 0) return 0;

  const query = {
    status: 'active',
    domain: listingDomain,
    type: { $in: requestTypes },
  };
  if (listingOwner) query.requester = { $ne: listingOwner };

  const candidates = await Request.find(query).sort({ createdAt: -1 }).limit(MAX_MATCH_CANDIDATES);
  const link = `/listing/${listing._id}`;
  let notified = 0;

  for (const request of candidates) {
    if (getMatchReasons(listing, request).length === 0) continue;

    const requesterId = idOf(request.requester);
    if (!requesterId) continue;

    const alreadyNotified = await Notification.exists({ user: requesterId, link });
    if (alreadyNotified) continue;

    await Notification.create({
      user: requesterId,
      type: 'match',
      title: 'New match for your request',
      message: `A new listing "${listing.title}" matches your request "${request.title}".`,
      link,
    });
    notified += 1;
  }

  return notified;
};

/**
 * When a request is created, tell the requester if the marketplace already has matches.
 */
const notifyRequesterOfExistingMatches = async (request) => {
  if (!request || request.status !== 'active') return 0;

  const requesterId = idOf(request.requester);
  if (!requesterId) return 0;

  const matches = await findMatchingListings(request);
  if (matches.length === 0) return 0;

  const link = `/request/${request._id}`;
  const alreadyNotified = await Notification.exists({ user: requesterId, type: 'match', link });
  if (alreadyNotified) return 0;

  const title = matches.length === 1
    ? 'A listing matches your request'
    : `${matches.length} listings match your request`;
  const message = matches.length === 1
    ? `"${matches[0].title}" is available and matches your request "${request.title}".`
    : `${matches.length} available listings match your request "${request.title}".`;

  await Notification.create({
    user: requesterId,
    type: 'match',
    title,
    message,
    link,
  });

  return matches.length;
};

/**
 * Tell a listing owner when a student confirms a match with their listing.
 * Deduplicated per owner and request so switching back to the same listing stays quiet.
 */
const notifyListingOwnerOfMatch = async (request, listing, requesterName) => {
  const ownerId = idOf(listing.owner);
  const requesterId = idOf(request.requester);
  if (!ownerId || !requesterId || String(ownerId) === String(requesterId)) return false;

  const link = `/request/${request._id}`;
  const alreadyNotified = await Notification.exists({ user: ownerId, type: 'match', link });
  if (alreadyNotified) return false;

  await Notification.create({
    user: ownerId,
    type: 'match',
    title: 'A student matched your listing',
    message: `${requesterName || 'A student'} matched your listing "${listing.title}" with their request "${request.title}".`,
    link,
  });

  return true;
};

/**
 * Tell a listing owner when their listing was used to fulfil someone's request.
 */
const notifyListingOwnerOfFulfillment = async (request, listing, requesterName) => {
  const ownerId = idOf(listing.owner);
  const requesterId = idOf(request.requester);
  if (!ownerId || !requesterId || String(ownerId) === String(requesterId)) return false;

  await Notification.create({
    user: ownerId,
    type: 'match',
    title: 'Your listing fulfilled a request',
    message: `${requesterName || 'A student'} marked their request "${request.title}" as fulfilled using your listing "${listing.title}".`,
    link: `/request/${request._id}`,
  });

  return true;
};

module.exports = {
  REQUEST_TYPE_COMPATIBILITY,
  getMatchReasons,
  findMatchingListings,
  notifyMatchingRequesters,
  notifyRequesterOfExistingMatches,
  notifyListingOwnerOfMatch,
  notifyListingOwnerOfFulfillment,
};
