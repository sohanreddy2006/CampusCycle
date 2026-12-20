const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema({
  listing: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Listing',
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  status: {
    type: String,
    enum: ['active', 'expired', 'completed', 'cancelled'],
    default: 'active',
  },
}, {
  timestamps: true,
});

reservationSchema.index({ status: 1, expiresAt: 1 });
reservationSchema.index({ user: 1, createdAt: -1 });
reservationSchema.index({ listing: 1, status: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);
