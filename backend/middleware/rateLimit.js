// Small in-memory fixed-window rate limiter. Good enough for a single backend instance;
// swap the Map for a shared store (e.g. Redis) if the API is ever scaled horizontally.
// Expired entries are swept at most once per minute so a burst of unique keys
// cannot turn every request into an O(n) scan of the whole map.
const MAX_SWEEP_INTERVAL = 60 * 1000;

const ipKey = (req) => req.ip || req.socket?.remoteAddress || 'unknown';
const userKey = (req) => (req.user ? String(req.user._id) : ipKey(req));

const createRateLimiter = ({
  windowMs,
  max,
  message = 'Too many requests. Please try again later.',
  keyPrefix = 'limit',
  keyGenerator = userKey,
}) => {
  const hits = new Map();
  let lastSweep = Date.now();

  const sweep = (now) => {
    if (now - lastSweep < Math.min(windowMs, MAX_SWEEP_INTERVAL)) return;
    lastSweep = now;
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  };

  const middleware = (req, res, next) => {
    const now = Date.now();
    sweep(now);

    const bucketKey = `${keyPrefix}:${keyGenerator(req)}`;
    let entry = hits.get(bucketKey);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(bucketKey, entry);
    }
    entry.count += 1;

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(max - entry.count, 0)));
    res.setHeader('RateLimit-Reset', String(Math.max(Math.ceil((entry.resetAt - now) / 1000), 1)));

    if (entry.count > max) {
      const retryAfter = Math.max(Math.ceil((entry.resetAt - now) / 1000), 1);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ message });
    }
    return next();
  };

  middleware.reset = () => hits.clear();
  return middleware;
};

const fifteenMinutes = 15 * 60 * 1000;
const oneHour = 60 * 60 * 1000;

const loginLimiter = createRateLimiter({
  keyPrefix: 'login',
  windowMs: fifteenMinutes,
  max: 15,
  keyGenerator: (req) => `${ipKey(req)}:${String(req.body?.email || '').trim().toLowerCase()}`,
  message: 'Too many login attempts. Please try again in a few minutes.',
});

const registerLimiter = createRateLimiter({
  keyPrefix: 'register',
  windowMs: oneHour,
  max: 20,
  keyGenerator: ipKey,
  message: 'Too many accounts created from this network. Please try again later.',
});

const uploadLimiter = createRateLimiter({
  keyPrefix: 'upload',
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: 'Too many uploads. Please try again later.',
});

const verificationLimiter = createRateLimiter({
  keyPrefix: 'verification',
  windowMs: oneHour,
  max: 15,
  message: 'Too many verification submissions. Please try again later.',
});

const reportLimiter = createRateLimiter({
  keyPrefix: 'report',
  windowMs: oneHour,
  max: 20,
  message: 'Too many reports submitted. Please try again later.',
});

const ticketLimiter = createRateLimiter({
  keyPrefix: 'ticket',
  windowMs: oneHour,
  max: 15,
  message: 'Too many support tickets opened. Please try again later.',
});

const ticketReplyLimiter = createRateLimiter({
  keyPrefix: 'ticket-reply',
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: 'Too many ticket replies. Please try again later.',
});

const messageLimiter = createRateLimiter({
  keyPrefix: 'message',
  windowMs: 60 * 1000,
  max: 120,
  message: 'You are sending messages too quickly. Please slow down.',
});

const ratingLimiter = createRateLimiter({
  keyPrefix: 'rating',
  windowMs: oneHour,
  max: 30,
  message: 'Too many ratings submitted. Please try again later.',
});

const tagCreateLimiter = createRateLimiter({
  keyPrefix: 'tag-create',
  windowMs: oneHour,
  max: 20,
  message: 'Too many tags created. Please try again later.',
});

module.exports = {
  createRateLimiter,
  loginLimiter,
  registerLimiter,
  uploadLimiter,
  verificationLimiter,
  reportLimiter,
  ticketLimiter,
  ticketReplyLimiter,
  messageLimiter,
  ratingLimiter,
  tagCreateLimiter,
};
