const express = require('express');
const router = express.Router();
const {
  createTicket,
  getMyTickets,
  getStaff,
  getAllTickets,
  getTicket,
  addMessage,
  updateTicket,
} = require('../controllers/ticketController');
const { protect, admin } = require('../middleware/auth');
const { ticketLimiter, ticketReplyLimiter } = require('../middleware/rateLimit');

router.post('/', protect, ticketLimiter, createTicket);
router.get('/', protect, getMyTickets);
router.get('/staff', protect, admin, getStaff);
router.get('/all', protect, admin, getAllTickets);
router.get('/:id', protect, getTicket);
router.post('/:id/messages', protect, ticketReplyLimiter, addMessage);
router.put('/:id', protect, admin, updateTicket);

module.exports = router;
