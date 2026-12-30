const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  category: {
    type: String,
    enum: ['transaction', 'account', 'appeal', 'harassment', 'general'],
    required: true,
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    maxlength: 2000,
  },
  attachments: [{
    type: String,
  }],
  status: {
    type: String,
    enum: ['open', 'in_review', 'waiting_user', 'waiting_action', 'resolved', 'closed'],
    default: 'open',
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  messages: [{
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    content: String,
    createdAt: { type: Date, default: Date.now },
  }],
  resolution: {
    type: String,
  },
}, {
  timestamps: true,
});

ticketSchema.index({ user: 1, updatedAt: -1 });
ticketSchema.index({ status: 1, updatedAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1 });
ticketSchema.index({ category: 1, updatedAt: -1 });

module.exports = mongoose.model('Ticket', ticketSchema);
