const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config/config');

const generateToken = (id) => {
  return jwt.sign({ id }, config.JWT_SECRET, { expiresIn: config.JWT_EXPIRE });
};

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const emailDomain = email.substring(email.lastIndexOf('@'));
    if (emailDomain !== config.UNIVERSITY_EMAIL_DOMAIN) {
      return res.status(400).json({ message: 'Please use your university email address' });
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
    res.status(500).json({ message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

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
