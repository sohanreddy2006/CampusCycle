const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { emitToUser } = require('../socket');

const CATEGORIES = ['transaction', 'account', 'appeal', 'harassment', 'general'];
const STATUSES = ['open', 'in_review', 'waiting_user', 'waiting_action', 'resolved', 'closed'];
const READ_ONLY_STATUSES = ['resolved', 'closed'];
const STAFF_ROLES = ['admin', 'moderator'];

const MAX_TEXT_LENGTH = 2000;
const MAX_ATTACHMENTS = 5;
const MAX_URL_LENGTH = 500;

const CATEGORY_LABELS = {
  transaction: 'Transaction / Payment Dispute',
  account: 'Account Problem',
  appeal: 'Moderation Appeal',
  harassment: 'Repeated Harassment',
  general: 'General Complaint',
};

const STATUS_LABELS = {
  open: 'Open',
  in_review: 'In Review',
  waiting_user: 'Waiting for User',
  waiting_action: 'Waiting for Action',
  resolved: 'Resolved',
  closed: 'Closed',
};

// Allowed staff status transitions. Closed tickets are final and read-only.
const TRANSITIONS = {
  open: ['in_review'],
  in_review: ['waiting_user', 'waiting_action', 'resolved'],
  waiting_user: ['in_review', 'waiting_action', 'resolved'],
  waiting_action: ['in_review', 'waiting_user', 'resolved'],
  resolved: ['closed', 'in_review'],
  closed: [],
};

const STATUS_NOTIFICATIONS = {
  in_review: {
    title: 'Support Ticket In Review',
    message: 'A moderator is now reviewing your support ticket.',
  },
  waiting_user: {
    title: 'Support Ticket Needs Your Response',
    message: 'A moderator needs more information about your support ticket. Please open the ticket and reply with the requested details.',
  },
  waiting_action: {
    title: 'Support Ticket In Progress',
    message: 'Your support ticket is being worked on. We will keep you updated on progress.',
  },
  resolved: {
    title: 'Support Ticket Resolved',
    message: (ticket) => `Your support ticket has been resolved. Resolution: ${excerpt(ticket.resolution, 300)}`,
  },
  closed: {
    title: 'Support Ticket Closed',
    message: 'Your support ticket has been closed. Create a new ticket if you need further help.',
  },
};

const isStaff = (user) => Boolean(user && STAFF_ROLES.includes(user.role));
const isValidId = (id) => mongoose.isValidObjectId(id);

const idOf = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return value._id.toString();
  return value.toString();
};

function excerpt(text, max = 140) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}...` : clean;
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const emptyCounts = () =>
  STATUSES.reduce((acc, status) => {
    acc[status] = 0;
    return acc;
  }, {});

const populateTicket = (query) =>
  query
    .populate('user', 'name email avatar role')
    .populate('assignedTo', 'name avatar role')
    .populate('messages.sender', 'name avatar role');

const findTicket = (id) => populateTicket(Ticket.findById(id));

const activeStaff = () =>
  User.find({ role: { $in: STAFF_ROLES }, isActive: true })
    .select('_id name email role')
    .sort({ name: 1 });

const parseAttachments = (raw) => {
  if (raw === undefined || raw === null) return { value: [] };
  if (!Array.isArray(raw)) return { error: 'Evidence links must be sent as a list' };
  if (raw.length > MAX_ATTACHMENTS * 4) {
    return { error: `You can add up to ${MAX_ATTACHMENTS} evidence links` };
  }

  const links = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      return { error: 'Each evidence link must be text' };
    }
    const value = item.trim();
    if (!value) continue;
    if (value.length > MAX_URL_LENGTH) {
      return { error: `Evidence links cannot exceed ${MAX_URL_LENGTH} characters` };
    }

    let parsed;
    try {
      parsed = new URL(value);
    } catch (error) {
      return { error: 'Evidence link is not a valid URL' };
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { error: 'Evidence links must start with http:// or https://' };
    }
    if (!links.includes(value)) links.push(value);
    if (links.length > MAX_ATTACHMENTS) {
      return { error: `You can add up to ${MAX_ATTACHMENTS} evidence links` };
    }
  }

  return { value: links };
};

// Ping the owner, assignee, and active staff so open ticket views refresh in real time.
const emitTicketUpdated = async (ticket, event) => {
  const recipients = new Set();
  const ownerId = idOf(ticket.user);
  const assigneeId = idOf(ticket.assignedTo);
  if (ownerId) recipients.add(ownerId);
  if (assigneeId) recipients.add(assigneeId);

  try {
    const staff = await activeStaff();
    staff.forEach((member) => recipients.add(member._id.toString()));
  } catch (error) {
    // Real-time refresh is best-effort; the notification still persists.
  }

  const payload = {
    ticketId: ticket._id.toString(),
    status: ticket.status,
    event,
  };
  recipients.forEach((userId) => emitToUser(userId, 'ticket:updated', payload));
};

const notifyStaff = async (ticket, { title, message, excludeUserId }) => {
  const staff = await activeStaff();
  const targets = staff.filter((member) => member._id.toString() !== excludeUserId);
  await Promise.all(
    targets.map((member) =>
      Notification.create({
        user: member._id,
        type: 'ticket',
        title,
        message,
        link: `/support/${ticket._id}`,
      })
    )
  );
};

exports.createTicket = async (req, res) => {
  try {
    const { category, description, attachments } = req.body || {};

    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Invalid ticket category' });
    }
    const text = typeof description === 'string' ? description.trim() : '';
    if (!text) {
      return res.status(400).json({ message: 'Description is required' });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({ message: `Description cannot exceed ${MAX_TEXT_LENGTH} characters` });
    }

    const parsedLinks = parseAttachments(attachments);
    if (parsedLinks.error) {
      return res.status(400).json({ message: parsedLinks.error });
    }

    const ticket = await Ticket.create({
      user: req.user._id,
      category,
      description: text,
      attachments: parsedLinks.value,
      status: 'open',
    });

    const ownerName = req.user.name || 'A student';
    await notifyStaff(ticket, {
      title: 'New Support Ticket',
      message: `${ownerName} opened a ${CATEGORY_LABELS[category]} ticket: "${excerpt(text)}"`,
      excludeUserId: req.user._id.toString(),
    });

    await emitTicketUpdated(ticket, 'created');
    const populated = await findTicket(ticket._id);
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyTickets = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;

    const query = { user: req.user._id };
    if (status && status !== 'all') {
      if (!STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid ticket status' });
      }
      query.status = status;
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    const [tickets, total, statusAgg] = await Promise.all([
      populateTicket(Ticket.find(query))
        .sort({ updatedAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Ticket.countDocuments(query),
      Ticket.aggregate([
        { $match: { user: req.user._id } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const counts = emptyCounts();
    for (const row of statusAgg) counts[row._id] = row.count;

    res.json({
      tickets,
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      counts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStaff = async (req, res) => {
  try {
    const staff = await activeStaff();
    res.json({ staff });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAllTickets = async (req, res) => {
  try {
    const { status, category, assigned, search, page = 1, limit = 20 } = req.query;

    if (status && status !== 'all' && !STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid ticket status' });
    }
    if (category && category !== 'all' && !CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Invalid ticket category' });
    }
    if (assigned && !['me', 'unassigned'].includes(assigned) && !isValidId(assigned)) {
      return res.status(400).json({ message: 'Invalid assignee filter' });
    }

    const filters = [];
    if (category && category !== 'all') filters.push({ category });
    if (assigned === 'me') filters.push({ assignedTo: req.user._id });
    else if (assigned === 'unassigned') filters.push({ assignedTo: null });
    else if (assigned) filters.push({ assignedTo: assigned });

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingUsers = await User.find({ $or: [{ name: regex }, { email: regex }] })
        .select('_id')
        .limit(200);
      filters.push({
        $or: [{ description: regex }, { user: { $in: matchingUsers.map((u) => u._id) } }],
      });
    }

    const baseQuery = filters.length > 0 ? { $and: filters } : {};
    const query = { ...baseQuery };
    if (status && status !== 'all') query.status = status;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

    const [tickets, total, statusAgg] = await Promise.all([
      populateTicket(Ticket.find(query))
        .sort({ updatedAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Ticket.countDocuments(query),
      Ticket.aggregate([{ $match: baseQuery }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const counts = emptyCounts();
    for (const row of statusAgg) counts[row._id] = row.count;

    res.json({
      tickets,
      total,
      page: pageNum,
      totalPages: Math.max(Math.ceil(total / limitNum), 1),
      counts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getTicket = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const ownerId = idOf(ticket.user);
    if (ownerId !== req.user._id.toString() && !isStaff(req.user)) {
      return res.status(403).json({ message: 'Not authorized to view this ticket' });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.addMessage = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const actorIsStaff = isStaff(req.user);
    const isOwner = ticket.user.toString() === req.user._id.toString();
    if (!isOwner && !actorIsStaff) {
      return res.status(403).json({ message: 'Not authorized to reply to this ticket' });
    }

    if (READ_ONLY_STATUSES.includes(ticket.status)) {
      return res.status(400).json({
        message:
          ticket.status === 'closed'
            ? 'This ticket is closed and read-only. Create a new ticket if you need more help.'
            : 'This ticket is resolved and closed for replies. A moderator can reopen it if needed.',
      });
    }

    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content) {
      return res.status(400).json({ message: 'Message content is required' });
    }
    if (content.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({ message: `Message cannot exceed ${MAX_TEXT_LENGTH} characters` });
    }

    // A staff reply on an open ticket starts the review and claims it if unassigned.
    const autoStarted = actorIsStaff && ticket.status === 'open';
    if (autoStarted) {
      ticket.status = 'in_review';
      if (!ticket.assignedTo) ticket.assignedTo = req.user._id;
    } else if (!actorIsStaff && ticket.status === 'waiting_user') {
      // The owner answered the moderator's question, so it is back in the review queue.
      ticket.status = 'in_review';
    }

    ticket.messages.push({ sender: req.user._id, content, createdAt: new Date() });
    await ticket.save();

    if (actorIsStaff) {
      if (!isOwner) {
        await Notification.create({
          user: ticket.user,
          type: 'ticket',
          title: 'Support Team Replied',
          message: `A moderator replied to your support ticket: "${excerpt(content)}"`,
          link: `/support/${ticket._id}`,
        });
      }
    } else {
      const ownerName = req.user.name || 'A student';
      const payload = {
        title: 'New Reply on Support Ticket',
        message: `${ownerName} replied to the ${CATEGORY_LABELS[ticket.category] || 'support'} ticket: "${excerpt(content)}"`,
        excludeUserId: req.user._id.toString(),
      };

      if (ticket.assignedTo) {
        if (ticket.assignedTo.toString() !== req.user._id.toString()) {
          await Notification.create({
            user: ticket.assignedTo,
            type: 'ticket',
            title: payload.title,
            message: payload.message,
            link: `/support/${ticket._id}`,
          });
        }
      } else {
        await notifyStaff(ticket, payload);
      }
    }

    await emitTicketUpdated(ticket, 'message');
    const populated = await findTicket(ticket._id);
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateTicket = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const { status: nextStatus, resolution, assignedTo } = req.body || {};
    const hasStatus = nextStatus !== undefined;
    const hasResolution = resolution !== undefined;
    const hasAssignment = assignedTo !== undefined;

    if (!hasStatus && !hasResolution && !hasAssignment) {
      return res.status(400).json({ message: 'No ticket updates provided' });
    }

    const actorId = req.user._id.toString();

    // 1. Validate assignment / claim rules.
    let newAssignee;
    if (hasAssignment) {
      if (assignedTo === null || assignedTo === '') {
        if (req.user.role !== 'admin') {
          return res.status(403).json({ message: 'Only an admin can unassign tickets' });
        }
        newAssignee = null;
      } else {
        if (!isValidId(assignedTo)) {
          return res.status(400).json({ message: 'Invalid assignee' });
        }
        const targetId = assignedTo.toString();
        if (req.user.role !== 'admin' && targetId !== actorId) {
          return res.status(403).json({ message: 'Only an admin can assign tickets to other staff' });
        }

        const target = await User.findById(targetId).select('_id role isActive');
        if (!target) {
          return res.status(400).json({ message: 'Assignee not found' });
        }
        if (!isStaff(target)) {
          return res.status(400).json({ message: 'Tickets can only be assigned to moderators or admins' });
        }
        if (!target.isActive) {
          return res.status(400).json({ message: 'Tickets cannot be assigned to a suspended account' });
        }
        if (
          req.user.role !== 'admin' &&
          ticket.assignedTo &&
          ticket.assignedTo.toString() !== actorId &&
          targetId === actorId
        ) {
          return res.status(403).json({ message: 'Only an admin can reassign tickets assigned to another staff member' });
        }
        newAssignee = target._id;
      }
    }

    // 2. Validate status transition and resolution note.
    let targetStatus = null;
    if (hasStatus) {
      if (typeof nextStatus !== 'string' || !STATUSES.includes(nextStatus)) {
        return res.status(400).json({ message: 'Invalid ticket status' });
      }
      const allowed = TRANSITIONS[ticket.status] || [];
      if (nextStatus === ticket.status) {
        return res.status(400).json({ message: `Ticket is already ${STATUS_LABELS[ticket.status]}` });
      }
      if (!allowed.includes(nextStatus)) {
        return res.status(400).json({
          message: `Cannot move ticket from ${STATUS_LABELS[ticket.status]} to ${STATUS_LABELS[nextStatus]}`,
        });
      }
      targetStatus = nextStatus;
    }

    if (hasResolution && resolution !== null && typeof resolution !== 'string') {
      return res.status(400).json({ message: 'Resolution note must be text' });
    }
    const trimmedResolution = typeof resolution === 'string' ? resolution.trim() : '';
    if (targetStatus === 'resolved') {
      if (!trimmedResolution) {
        return res.status(400).json({ message: 'A resolution note is required to resolve a ticket' });
      }
      if (trimmedResolution.length > MAX_TEXT_LENGTH) {
        return res.status(400).json({ message: `Resolution note cannot exceed ${MAX_TEXT_LENGTH} characters` });
      }
    } else if (trimmedResolution || (hasResolution && !hasStatus)) {
      return res.status(400).json({ message: 'Resolution note can only be added when resolving a ticket' });
    }

    // 3. Apply the changes, auto-claiming unassigned tickets on any status change.
    const previousStatus = ticket.status;
    if (hasAssignment) {
      ticket.assignedTo = newAssignee;
    }
    if (targetStatus && !ticket.assignedTo) {
      ticket.assignedTo = req.user._id;
    }
    if (targetStatus) {
      ticket.status = targetStatus;
      if (targetStatus === 'resolved') {
        ticket.resolution = trimmedResolution;
      }
    }
    await ticket.save();

    // 4. Tell the owner about any status change on their ticket.
    const ownerId = ticket.user.toString();
    if (targetStatus && ownerId !== actorId) {
      const isReopen = previousStatus === 'resolved' && targetStatus === 'in_review';
      const copy = STATUS_NOTIFICATIONS[targetStatus];
      await Notification.create({
        user: ticket.user,
        type: 'ticket',
        title: isReopen ? 'Support Ticket Reopened' : copy.title,
        message: isReopen
          ? 'A moderator reopened your support ticket for further review.'
          : typeof copy.message === 'function'
            ? copy.message(ticket)
            : copy.message,
        link: `/support/${ticket._id}`,
      });
    }

    await emitTicketUpdated(ticket, 'updated');
    const populated = await findTicket(ticket._id);
    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
