const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config/config');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 6;
// bcrypt only hashes the first 72 bytes, so reject longer passwords instead of silently truncating.
const MAX_PASSWORD_LENGTH = 72;

const generateToken = (id) => {
  return jwt.sign({ id }, config.JWT_SECRET, { expiresIn: config.JWT_EXPIRE });
};

exports.register = async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name) {
      return res.status(400).json({ message: 'Name is required' });
    }
    if (name.length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters' });
    }
    if (name.length > MAX_NAME_LENGTH) {
      return res.status(400).json({ message: `Name cannot exceed ${MAX_NAME_LENGTH} characters` });
    }
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }
    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const emailDomain = email.substring(email.lastIndexOf('@'));
    if (emailDomain !== config.UNIVERSITY_EMAIL_DOMAIN) {
      return res.status(400).json({ message: 'Please use your university email address' });
    }
    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({ message: `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters` });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const user = await User.create({ name, email, password });

    res.status(201).json({
      token: generateToken(user._id),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        verified: user.verified,
        avatar: user.avatar,
        wishlist: user.wishlist,
      },
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(error.errors).map((val) => val.message).join(', ') });
    }
    res.status(500).json({ message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      // Auto-lift an expired temporary suspension.
      if (user.suspendedUntil && user.suspendedUntil <= new Date()) {
        user.isActive = true;
        user.suspendedUntil = null;
        await user.save();
      } else if (user.suspendedUntil) {
        return res.status(403).json({
          message: `Account suspended until ${user.suspendedUntil.toLocaleDateString('en-IN')}`,
        });
      } else {
        return res.status(403).json({ message: 'Account has been suspended' });
      }
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({
      token: generateToken(user._id),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        verified: user.verified,
        avatar: user.avatar,
        reputation: user.reputation,
        wishlist: user.wishlist,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
