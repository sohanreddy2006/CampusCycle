import { useState, useEffect, useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  LifeBuoy,
  Clock,
  Shield,
  Link2,
  ExternalLink,
  CheckCircle2,
  LoaderCircle,
  MessageSquare,
  Send,
  RotateCcw,
  CirclePlay,
  PauseCircle,
  Lock,
  UserCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../utils/api'
import { getTicketCategoryLabel, getTicketStatus } from '../utils/constants'
import { formatDateTime, getStatusColor } from '../utils/helpers'
import ConfirmModal from '../components/modals/ConfirmModal'

const MAX_MESSAGE = 2000

// Mirrors the backend transition rules so we only render actions that are valid.
const STATUS_FLOW = {
  open: ['in_review'],
  in_review: ['waiting_user', 'waiting_action', 'resolved'],
  waiting_user: ['in_review', 'waiting_action', 'resolved'],
  waiting_action: ['in_review', 'waiting_user', 'resolved'],
  resolved: ['in_review', 'closed'],
  closed: [],
}

const ACTION_META = {
  waiting_user: {
    label: 'Waiting for User',
    title: 'Ask the student for more information. Their reply moves the ticket back to In Review.',
    icon: Clock,
  },
  waiting_action: {
    label: 'Waiting for Action',
    title: 'Mark the ticket as being worked on internally.',
    icon: PauseCircle,
  },
}

function TicketDetail() {
  const { id } = useParams()
  const { user, loading: authLoading } = useAuth()
  const socket = useSocket()

  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [showResolve, setShowResolve] = useState(false)
  const [resolution, setResolution] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)

  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)

  const [staffList, setStaffList] = useState([])

  const isStaff = Boolean(user && ['admin', 'moderator'].includes(user.role))
  const isAdmin = user?.role === 'admin'

  const fetchTicket = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setLoading(true)
      try {
        const res = await api.get(`/tickets/${id}`)
        setTicket(res.data)
        setError('')
      } catch (err) {
        if (showSpinner) {
          setTicket(null)
          setError(
            err.response?.status === 403
              ? 'You do not have permission to view this ticket.'
              : err.response?.data?.message || 'Could not load this ticket.'
          )
        }
      } finally {
        if (showSpinner) setLoading(false)
      }
    },
    [id]
  )

  useEffect(() => {
    if (user) fetchTicket()
  }, [user, fetchTicket])

  // Refresh in place when a reply or status change lands from another session.
  useEffect(() => {
    if (!socket) return
    const onTicketUpdated = (payload) => {
      if (payload?.ticketId === id) fetchTicket(false)
    }
    socket.on('ticket:updated', onTicketUpdated)
    return () => socket.off('ticket:updated', onTicketUpdated)
  }, [socket, id, fetchTicket])

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    api
      .get('/tickets/staff')
      .then((res) => {
        if (active) setStaffList(res.data.staff || [])
      })
      .catch(() => {
        // Assignment selector simply falls back to the current assignee.
      })
    return () => {
      active = false
    }
  }, [isAdmin])

  const runAction = async (payload, successMessage) => {
    setActionError('')
    setBusy(true)
    try {
      const res = await api.put(`/tickets/${id}`, payload)
      setTicket(res.data)
      toast.success(successMessage)
      return true
    } catch (err) {
      const message = err.response?.data?.message || 'Could not update this ticket'
      setActionError(message)
      toast.error(message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleResolve = async (e) => {
    e.preventDefault()
    const note = resolution.trim()
    if (!note) {
      setActionError('A resolution note is required to resolve a ticket.')
      return
    }
    const ok = await runAction({ status: 'resolved', resolution: note }, 'Ticket resolved')
    if (ok) {
      setShowResolve(false)
      setResolution('')
    }
  }

  const handleConfirmClose = async () => {
    const ok = await runAction({ status: 'closed' }, 'Ticket closed')
    if (ok) setConfirmClose(false)
  }

  const handleAssign = async (value) => {
    await runAction(
      { assignedTo: value || null },
      value ? 'Ticket assignment updated' : 'Ticket moved back to the unassigned queue'
    )
  }

  const handleClaim = async () => {
    await runAction({ assignedTo: user._id }, 'Ticket claimed')
  }

  const handleReply = async (e) => {
    e.preventDefault()
    const content = reply.trim()
    if (!content) {
      toast.error('Write a reply first')
      return
    }
    if (content.length > MAX_MESSAGE) {
      toast.error(`Replies cannot exceed ${MAX_MESSAGE} characters`)
      return
    }
    setSending(true)
    try {
      const res = await api.post(`/tickets/${id}/messages`, { content })
      setTicket(res.data)
      setReply('')
      toast.success('Reply sent')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send reply')
    } finally {
      setSending(false)
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="neo-card p-8 text-center space-y-2">
          <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Not Logged In</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">Please log in to view support tickets</p>
          <Link to="/login" className="neo-btn-primary px-4 py-2 text-sm mt-2">
            Login
          </Link>
        </div>
      </div>
    )
  }

  const backTo = isStaff ? '/dashboard?tab=tickets' : '/support'

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
        <p className="text-stone-500 mt-4 dark:text-stone-400">Loading ticket...</p>
      </div>
    )
  }

  if (error || !ticket) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 space-y-4">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {isStaff ? 'Back to Tickets' : 'Back to Support'}
        </Link>
        <div className="neo-card p-8 text-center space-y-3">
          <LifeBuoy className="h-12 w-12 text-stone-300 mx-auto dark:text-stone-600" />
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">Ticket unavailable</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{error || 'Ticket not found.'}</p>
          <Link to={backTo} className="neo-btn-primary inline-flex px-4 py-2 text-sm">
            {isStaff ? 'Back to Tickets' : 'Back to Support'}
          </Link>
        </div>
      </div>
    )
  }

  const statusMeta = getTicketStatus(ticket.status)
  const owner = ticket.user || {}
  const ownerId = owner._id || owner
  const isOwner = String(ownerId) === String(user._id)
  const isClosed = ticket.status === 'closed'
  const isResolved = ticket.status === 'resolved'
  const allowedNext = STATUS_FLOW[ticket.status] || []
  const canResolve = allowedNext.includes('resolved')
  const canReply = !isResolved && !isClosed && (isOwner || isStaff)
  const messages = ticket.messages || []
  const attachments = ticket.attachments || []

  const assignOptions = [...staffList]
  if (ticket.assignedTo && !assignOptions.some((member) => String(member._id) === String(ticket.assignedTo._id))) {
    assignOptions.push(ticket.assignedTo)
  }

  const renderStatusButton = (next) => {
    let label = 'Move to In Review'
    let Icon = RotateCcw
    let title = 'Return this ticket to In Review.'
    let buttonClass = 'neo-btn-secondary'

    if (next === 'in_review' && ticket.status === 'open') {
      label = ticket.assignedTo ? 'Start Review' : 'Start Review & Claim'
      Icon = CirclePlay
      title = 'Start reviewing this ticket. Unassigned tickets are claimed automatically.'
      buttonClass = 'neo-btn-primary'
    } else if (next === 'in_review' && ticket.status === 'resolved') {
      label = 'Reopen Ticket'
      title = 'Reopen this ticket for further review. The student will be notified.'
    } else if (ACTION_META[next]) {
      label = ACTION_META[next].label
      Icon = ACTION_META[next].icon
      title = ACTION_META[next].title
    } else if (next === 'closed') {
      label = 'Close Ticket'
      Icon = Lock
      title = 'Close this ticket permanently. Closed tickets are read-only.'
    }

    const onClick = () => {
      if (next === 'closed') {
        setConfirmClose(true)
        return
      }
      let success = `Ticket status updated to ${getTicketStatus(next).label}`
      if (next === 'in_review' && ticket.status === 'open') {
        success = ticket.assignedTo ? 'Ticket moved to In Review' : 'Ticket claimed and moved to In Review'
      } else if (next === 'in_review' && ticket.status === 'resolved') {
        success = 'Ticket reopened for review'
      } else if (ACTION_META[next]) {
        success = `Ticket marked ${ACTION_META[next].label}`
      }
      runAction({ status: next }, success)
    }

    return (
      <button
        key={next}
        type="button"
        onClick={onClick}
        disabled={busy}
        title={title}
        className={`${buttonClass} px-3.5 py-2 text-sm disabled:opacity-60`}
      >
        <Icon className="h-4 w-4" />
        {label}
      </button>
    )
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-5">
      <Link
        to={backTo}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        {isStaff ? 'Back to Tickets' : 'Back to Support'}
      </Link>

      {/* Ticket header */}
      <div className="neo-card p-5 space-y-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-primary-600 border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-white flex-shrink-0">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                {getTicketCategoryLabel(ticket.category)}
              </h1>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getStatusColor(ticket.status)}`}>
                {statusMeta.label}
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Ticket #{ticket._id.slice(-6).toUpperCase()} · Opened {formatDateTime(ticket.createdAt)} · Updated{' '}
              {formatDateTime(ticket.updatedAt)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="p-3 rounded-lg bg-stone-100 border border-stone-300 dark:bg-stone-800 dark:border-stone-700">
            <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1">
              Opened by
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isStaff && ownerId ? (
                <Link
                  to={`/user/${ownerId}`}
                  className="font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  {owner.name || 'Unknown user'}
                </Link>
              ) : (
                <span className="font-semibold text-stone-900 dark:text-stone-100">{owner.name || 'You'}</span>
              )}
              {isOwner && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary-100 text-primary-900 border border-primary-300 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40">
                  You
                </span>
              )}
            </div>
            {owner.email && <div className="text-xs text-stone-500 dark:text-stone-400 truncate">{owner.email}</div>}
          </div>

          <div className="p-3 rounded-lg bg-stone-100 border border-stone-300 dark:bg-stone-800 dark:border-stone-700">
            <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1">
              Assigned moderator
            </div>
            {ticket.assignedTo ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {ticket.assignedTo.name || 'Staff member'}
                </span>
                {ticket.assignedTo.role && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 capitalize dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40">
                    {ticket.assignedTo.role}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-stone-500 dark:text-stone-400">Unassigned — awaiting a moderator</span>
            )}
          </div>
        </div>
      </div>

      {/* Original description */}
      <div className="neo-card p-5 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Original Description
        </h2>
        <p className="text-sm text-stone-800 dark:text-stone-200 whitespace-pre-wrap break-words leading-relaxed">
          {ticket.description}
        </p>

        {attachments.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Evidence Links
            </div>
            <ul className="space-y-1.5">
              {attachments.map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-start gap-2 text-sm text-primary-600 hover:underline break-all dark:text-primary-400"
                  >
                    <Link2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
                    <span className="break-all">{url}</span>
                    <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Resolution */}
      {ticket.resolution && (isResolved || isClosed) && (
        <div className="neo-card p-5 bg-emerald-50 border-emerald-700 space-y-2 dark:bg-emerald-950/30 dark:border-emerald-500/60">
          <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Resolution
          </h2>
          <p className="text-sm text-emerald-900 dark:text-emerald-100 whitespace-pre-wrap break-words leading-relaxed">
            {ticket.resolution}
          </p>
        </div>
      )}

      {/* Moderator controls */}
      {isStaff && (
        <div className="neo-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Moderator Controls
            </h2>
            {isClosed && (
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                Closed tickets are read-only
              </span>
            )}
          </div>

          {actionError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border-2 border-red-300 text-sm font-medium text-red-700 dark:bg-red-900/20 dark:border-red-500/40 dark:text-red-300"
            >
              {actionError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Assignment
            </span>
            {isAdmin ? (
              <select
                value={ticket.assignedTo?._id || ''}
                onChange={(e) => handleAssign(e.target.value)}
                disabled={busy}
                className="neo-input px-3 py-1.5 text-sm"
                aria-label="Assign ticket to staff"
              >
                <option value="">Unassigned</option>
                {assignOptions.map((member) => (
                  <option key={member._id} value={member._id}>
                    {member.name} ({member.role})
                  </option>
                ))}
              </select>
            ) : ticket.assignedTo && String(ticket.assignedTo._id) === String(user._id) ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40">
                Assigned to you
              </span>
            ) : ticket.assignedTo ? (
              <span className="text-xs text-stone-500 dark:text-stone-400">
                Assigned to {ticket.assignedTo.name} — only an admin can reassign
              </span>
            ) : !isClosed ? (
              <button
                type="button"
                onClick={handleClaim}
                disabled={busy}
                className="neo-btn-secondary px-3 py-1.5 text-xs disabled:opacity-60"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Claim Ticket
              </button>
            ) : (
              <span className="text-xs text-stone-500 dark:text-stone-400">Unassigned</span>
            )}
          </div>

          {allowedNext.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Status Actions
              </div>
              <div className="flex flex-wrap gap-2">
                {allowedNext.filter((next) => next !== 'resolved').map(renderStatusButton)}
                {canResolve && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionError('')
                      setShowResolve((prev) => !prev)
                    }}
                    disabled={busy}
                    title="Resolve the ticket with a resolution note. The student will be notified."
                    className="neo-btn-primary px-3.5 py-2 text-sm disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {showResolve ? 'Cancel Resolve' : 'Resolve Ticket'}
                  </button>
                )}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Status changes notify the student automatically. Unassigned tickets are claimed when you change status.
              </p>
            </div>
          )}

          {canResolve && showResolve && (
            <form
              onSubmit={handleResolve}
              className="p-3 rounded-xl bg-stone-100 border-2 border-stone-900 space-y-3 dark:bg-stone-800 dark:border-stone-600"
            >
              <div>
                <label
                  htmlFor="resolution-note"
                  className="block text-xs font-bold text-stone-600 mb-1 dark:text-stone-300"
                >
                  Resolution note <span className="text-red-600 dark:text-red-400">(required)</span>
                </label>
                <textarea
                  id="resolution-note"
                  rows={3}
                  value={resolution}
                  maxLength={MAX_MESSAGE}
                  onChange={(e) => setResolution(e.target.value)}
                  placeholder="Explain how this issue was resolved. The student will see this note."
                  className="neo-input w-full px-3 py-2 text-sm resize-y"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowResolve(false)
                    setResolution('')
                    setActionError('')
                  }}
                  disabled={busy}
                  className="neo-btn-secondary px-3 py-2 text-sm"
                >
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="neo-btn-primary px-3 py-2 text-sm disabled:opacity-60">
                  {busy ? 'Saving...' : 'Confirm Resolution'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Conversation */}
      <div className="neo-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Conversation
          </h2>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {messages.length} {messages.length === 1 ? 'reply' : 'replies'}
          </span>
        </div>

        {messages.length === 0 ? (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            No replies yet.{' '}
            {isStaff
              ? 'Send a reply below to start the conversation with the student.'
              : 'A moderator will reply here soon.'}
          </p>
        ) : (
          <div className="space-y-3">
            {messages.map((message, index) => {
              const sender = message.sender || {}
              const senderIsStaff = ['admin', 'moderator'].includes(sender.role)
              const senderIsMe = String(sender._id) === String(user._id)

              return (
                <div
                  key={message._id || index}
                  className={`p-3.5 rounded-xl border-2 ${
                    senderIsStaff
                      ? 'bg-amber-50 border-amber-300 dark:bg-amber-500/10 dark:border-amber-500/40'
                      : 'bg-stone-50 border-stone-300 dark:bg-stone-800/60 dark:border-stone-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <div className="w-6 h-6 rounded-full bg-primary-100 border border-stone-900 flex items-center justify-center text-[11px] font-bold text-primary-800 overflow-hidden flex-shrink-0 dark:bg-primary-500/20 dark:text-primary-300 dark:border-stone-600">
                      {sender.avatar ? (
                        <img src={sender.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        sender.name?.charAt(0).toUpperCase() || '?'
                      )}
                    </div>
                    <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      {sender.name || 'Unknown user'}
                    </span>
                    {senderIsMe && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-primary-100 text-primary-900 border border-primary-300 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40">
                        You
                      </span>
                    )}
                    {senderIsStaff && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40">
                        {sender.role === 'admin' ? 'Admin' : 'Moderator'}
                      </span>
                    )}
                    <span className="text-xs text-stone-500 dark:text-stone-400 ml-auto">
                      {formatDateTime(message.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-stone-800 dark:text-stone-200 whitespace-pre-wrap break-words leading-relaxed">
                    {message.content}
                  </p>
                </div>
              )
            })}
          </div>
        )}

        {isOwner && ticket.status === 'waiting_user' && (
          <div className="p-3 rounded-lg bg-orange-50 border-2 border-orange-300 text-sm text-orange-900 dark:bg-orange-500/10 dark:border-orange-500/40 dark:text-orange-200 flex items-start gap-2">
            <Clock className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>A moderator needs more information from you. Reply below to continue the review.</span>
          </div>
        )}
        {isStaff && ticket.status === 'waiting_user' && (
          <div className="p-3 rounded-lg bg-orange-50 border border-orange-300 text-sm text-orange-900 dark:bg-orange-500/10 dark:border-orange-500/40 dark:text-orange-200 flex items-start gap-2">
            <Clock className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>Waiting for the student to reply. Their next reply will move the ticket back to In Review.</span>
          </div>
        )}

        {isClosed ? (
          <div className="p-3 rounded-lg bg-stone-100 border border-stone-300 text-sm text-stone-600 dark:bg-stone-800 dark:border-stone-700 dark:text-stone-300 flex items-start gap-2">
            <Lock className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>
              This ticket is closed and read-only.
              {isOwner ? ' Create a new ticket if you need more help.' : ''}
            </span>
          </div>
        ) : isResolved ? (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-500/40 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>
              {isStaff
                ? 'This ticket is resolved and closed for replies. Reopen it above if more work is needed.'
                : 'This ticket has been resolved and is closed for replies. Create a new ticket if you need more help.'}
            </span>
          </div>
        ) : canReply ? (
          <form onSubmit={handleReply} className="space-y-2">
            <label
              htmlFor="ticket-reply"
              className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400"
            >
              {isStaff ? 'Reply as support' : 'Add a reply'}
            </label>
            <textarea
              id="ticket-reply"
              rows={3}
              value={reply}
              maxLength={MAX_MESSAGE}
              onChange={(e) => setReply(e.target.value)}
              placeholder={
                isStaff
                  ? 'Write a reply or ask the student for more details...'
                  : 'Provide more details or answer the moderator...'
              }
              className="neo-input w-full px-3 py-2 text-sm resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-stone-400 dark:text-stone-500">
                {reply.length}/{MAX_MESSAGE}
                {ticket.status === 'waiting_user' && isOwner ? ' · Replying moves this ticket back to In Review' : ''}
                {ticket.status === 'open' && isStaff ? ' · Replying starts the review and claims the ticket' : ''}
              </span>
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="neo-btn-primary px-4 py-2 text-sm disabled:opacity-60"
              >
                {sending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {sending ? 'Sending...' : 'Send Reply'}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <ConfirmModal
        isOpen={confirmClose}
        title="Close this ticket?"
        message="Closing a ticket is final — the conversation becomes read-only and the ticket cannot be reopened. The student will be notified."
        confirmLabel="Close Ticket"
        cancelLabel="Keep Open"
        variant="danger"
        loading={busy}
        onConfirm={handleConfirmClose}
        onCancel={() => setConfirmClose(false)}
      />
    </div>
  )
}

export default TicketDetail
