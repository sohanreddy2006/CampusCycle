const jwt = require('jsonwebtoken');
const config = require('../config/config');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, config.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, user not found' });
      }
      if (!req.user.isActive) {
        // Auto-lift an expired temporary suspension so existing sessions recover too.
        if (req.user.suspendedUntil && req.user.suspendedUntil <= new Date()) {
          req.user.isActive = true;
          req.user.suspendedUntil = null;
          await req.user.save();
        } else if (req.user.suspendedUntil) {
          return res.status(403).json({
            message: `Account suspended until ${req.user.suspendedUntil.toLocaleDateString('en-IN')}`,
          });
        } else {
          return res.status(403).json({ message: 'Account has been suspended' });
        }
      }
      next();
    } catch (error) {
      res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    res.status(401).json({ message: 'Not authorized, no token' });
  }
};

// Attaches req.user when a valid token is present, but never blocks the request.
const optionalAuth = async (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, config.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
    } catch (error) {
      // Ignore invalid tokens for public endpoints.
    }
  }
  next();
};

const admin = (req, res, next) => {
  if (req.user && (req.user.role === 'admin' || req.user.role === 'moderator')) {
    next();
  } else {
    res.status(403).json({ message: 'Not authorized as admin/moderator' });
  }
};

module.exports = { protect, optionalAuth, admin };
