import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LifeBuoy,
  Plus,
  X,
  Link2,
  LoaderCircle,
  Send,
  MessageSquare,
  Clock,
  ChevronRight,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../utils/api'
import ErrorState from '../components/common/ErrorState'
import {
  TICKET_CATEGORIES,
  TICKET_STATUSES,
  getTicketCategoryLabel,
  getTicketStatus,
} from '../utils/constants'
import { formatDateTime, getStatusColor, truncateText } from '../utils/helpers'

const MAX_DESCRIPTION = 2000
const MAX_LINKS = 5

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  ...TICKET_STATUSES.map((status) => ({ value: status.value, label: status.label })),
]

function Support() {
  const { user, loading: authLoading } = useAuth()
  const socket = useSocket()
  const navigate = useNavigate()

  const [showForm, setShowForm] = useState(false)
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [links, setLinks] = useState([''])
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [statusFilter, setStatusFilter] = useState('all')
  const [tickets, setTickets] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const fetchTickets = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) {
        setLoading(true)
        setLoadError(false)
      }
      try {
        const res = await api.get('/tickets', { params: { status: statusFilter, limit: 50 } })
        setTickets(res.data.tickets || [])
        setCounts(res.data.counts || {})
      } catch (error) {
        if (showSpinner) {
          setTickets([])
          setLoadError(true)
        }
      } finally {
        if (showSpinner) setLoading(false)
      }
    },
    [statusFilter]
  )

  useEffect(() => {
    if (user) fetchTickets()
  }, [user, fetchTickets])

  // Keep the list fresh when a moderator replies or changes a ticket status.
  useEffect(() => {
    if (!socket) return
    const onTicketUpdated = () => fetchTickets(false)
    socket.on('ticket:updated', onTicketUpdated)
    return () => socket.off('ticket:updated', onTicketUpdated)
  }, [socket, fetchTickets])

  const resetForm = () => {
    setCategory('')
    setDescription('')
    setLinks([''])
    setFormError('')
  }

  const openForm = () => {
    setFormError('')
    setShowForm(true)
  }

  const closeForm = () => {
    setShowForm(false)
    resetForm()
  }

  const updateLink = (index, value) => {
    setLinks((prev) => prev.map((link, i) => (i === index ? value : link)))
  }

  const addLink = () => {
    setLinks((prev) => (prev.length >= MAX_LINKS ? prev : [...prev, '']))
  }

  const removeLink = (index) => {
    setLinks((prev) => (prev.length === 1 ? [''] : prev.filter((_, i) => i !== index)))
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setFormError('')

    const trimmedDescription = description.trim()
    const cleanedLinks = links.map((link) => link.trim()).filter(Boolean)

    if (!category) {
      setFormError('Please choose a ticket category.')
      return
    }
    if (!trimmedDescription) {
      setFormError('Please describe the problem.')
      return
    }
    if (trimmedDescription.length > MAX_DESCRIPTION) {
      setFormError(`Description cannot exceed ${MAX_DESCRIPTION} characters.`)
      return
    }
    if (cleanedLinks.length > MAX_LINKS) {
      setFormError(`You can add up to ${MAX_LINKS} evidence links.`)
      return
    }
    for (const link of cleanedLinks) {
      let parsed
      try {
        parsed = new URL(link)
      } catch (error) {
        setFormError(`"${truncateText(link, 60)}" is not a valid URL.`)
        return
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        setFormError('Evidence links must start with http:// or https://.')
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await api.post('/tickets', {
        category,
        description: trimmedDescription,
        attachments: cleanedLinks,
      })
      toast.success('Support ticket created — a moderator will review it soon')
      resetForm()
      setShowForm(false)
      if (statusFilter !== 'all') setStatusFilter('all')
      navigate(`/support/${res.data._id}`)
    } catch (error) {
      const message = error.response?.data?.message || 'Could not create ticket'
      setFormError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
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
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Please log in to view or create support tickets
          </p>
          <Link to="/login" className="neo-btn-primary px-4 py-2 text-sm mt-2">
            Login
          </Link>
        </div>
      </div>
    )
  }

  const allCount = Object.values(counts).reduce((sum, count) => sum + count, 0)

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary-600 border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-white flex-shrink-0">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Help &amp; Support</h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Raise a support ticket and talk directly with our moderation team
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (showForm ? closeForm() : openForm())}
          className="neo-btn-primary px-4 py-2 text-sm"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Cancel' : 'New Ticket'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="neo-card p-5 space-y-4" noValidate>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Open a Support Ticket</h2>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Moderators are notified as soon as you submit
            </span>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border-2 border-red-300 text-sm font-medium text-red-700 dark:bg-red-900/20 dark:border-red-500/40 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="ticket-category"
              className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1.5 dark:text-stone-300"
            >
              Category
            </label>
            <select
              id="ticket-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="neo-input w-full px-3 py-2 text-sm"
            >
              <option value="">Select a category...</option>
              {TICKET_CATEGORIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="ticket-description"
                className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300"
              >
                Describe the problem
              </label>
              <span
                className={`text-xs ${
                  description.length > MAX_DESCRIPTION
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-stone-400 dark:text-stone-500'
                }`}
              >
                {description.length}/{MAX_DESCRIPTION}
              </span>
            </div>
            <textarea
              id="ticket-description"
              rows={5}
              value={description}
              maxLength={MAX_DESCRIPTION}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what happened, who was involved, and what outcome you are looking for..."
              className="neo-input w-full px-3 py-2 text-sm resize-y"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                Evidence links <span className="normal-case font-medium text-stone-400">(optional, up to {MAX_LINKS})</span>
              </span>
              {links.length < MAX_LINKS && (
                <button
                  type="button"
                  onClick={addLink}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add link
                </button>
              )}
            </div>

            {links.map((link, index) => (
              <div key={index} className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-stone-400 flex-shrink-0" />
                <input
                  type="text"
                  inputMode="url"
                  value={link}
                  onChange={(e) => updateLink(index, e.target.value)}
                  placeholder="https://example.com/screenshot"
                  className="neo-input flex-1 min-w-0 px-3 py-2 text-sm"
                  aria-label={`Evidence link ${index + 1}`}
                />
                {links.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLink(index)}
                    className="p-2 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 dark:text-stone-500 dark:hover:text-red-400 dark:hover:bg-red-900/20"
                    aria-label={`Remove evidence link ${index + 1}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}

            <p className="text-xs text-stone-500 dark:text-stone-400">
              Paste links to screenshots, chats, or transaction details. File uploads are not supported yet.
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={closeForm} disabled={submitting} className="neo-btn-secondary px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="neo-btn-primary px-4 py-2 text-sm disabled:opacity-60">
              {submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      )}

      <div className="flex gap-2 flex-wrap">
        {STATUS_FILTERS.map((filter) => {
          const count = filter.value === 'all' ? allCount : counts[filter.value] || 0
          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
              className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold transition-all ${
                statusFilter === filter.value
                  ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100'
                  : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600'
              }`}
            >
              {filter.label} ({count})
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="text-center py-16">
          <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
          <p className="text-stone-500 mt-4 dark:text-stone-400">Loading your tickets...</p>
        </div>
      ) : loadError ? (
        <ErrorState
          title="Could not load your tickets"
          message="Check your connection and try again."
          onRetry={() => fetchTickets()}
        />
      ) : tickets.length === 0 ? (
        <div className="neo-card text-center py-14 px-6 space-y-2">
          <LifeBuoy className="h-12 w-12 text-stone-300 mx-auto dark:text-stone-600" />
          <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            {statusFilter === 'all' ? 'No support tickets yet' : 'No tickets in this view'}
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {statusFilter === 'all'
              ? 'Having a problem with a transaction, your account, or another student? Open a ticket and a moderator will help.'
              : 'Try another status filter or open a new ticket.'}
          </p>
          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="neo-btn-secondary px-4 py-2 text-sm mt-2"
            >
              Show all tickets
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const statusMeta = getTicketStatus(ticket.status)
            const replyCount = ticket.messages?.length || 0

            return (
              <Link
                key={ticket._id}
                to={`/support/${ticket._id}`}
                className="neo-card neo-card-interactive block p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-200 text-stone-800 border border-stone-300 dark:bg-stone-700 dark:text-stone-200 dark:border-stone-600">
                      {getTicketCategoryLabel(ticket.category)}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getStatusColor(ticket.status)}`}>
                      {statusMeta.label}
                    </span>
                    <span className="text-xs font-semibold text-stone-400 dark:text-stone-500">
                      #{ticket._id.slice(-6).toUpperCase()}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                    <Clock className="h-3.5 w-3.5" />
                    Updated {formatDateTime(ticket.updatedAt)}
                  </span>
                </div>

                <p className="text-sm text-stone-700 dark:text-stone-300 break-words">
                  {truncateText(ticket.description, 180)}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5" />
                      {replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                    </span>
                    <span>
                      Assigned to: {ticket.assignedTo?.name || 'Awaiting a moderator'}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-primary-600 dark:text-primary-400">
                    View Ticket
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Support
