const mongoose = require('mongoose');
const { emitToUser } = require('../socket');

const notificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  link: {
    type: String,
  },
  read: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Push every newly created notification to its owner in real time
notificationSchema.pre('save', function () {
  this.$locals.wasNew = this.isNew;
});

notificationSchema.post('save', function (doc) {
  if (this.$locals.wasNew) {
    emitToUser(doc.user.toString(), 'notification:new', doc.toObject());
  }
});

module.exports = mongoose.model('Notification', notificationSchema);
