import { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import api from '../utils/api'
import { formatDate, getStatusColor, truncateText } from '../utils/helpers'
import { getTicketCategoryLabel, getTicketStatus } from '../utils/constants'
import toast from 'react-hot-toast'
import {
  Shield,
  Users,
  Flag,
  Package,
  ArrowLeftRight,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  LoaderCircle,
  Search,
  Clock,
  XCircle,
  LifeBuoy,
  ChevronRight,
  BadgeCheck,
} from 'lucide-react'

const REPORT_ACTIONS = [
  { value: 'dismiss', label: 'Dismiss report' },
  { value: 'warn', label: 'Warn user' },
  { value: 'remove_content', label: 'Remove content' },
  { value: 'restrict', label: 'Restrict account' },
  { value: 'temp_suspend', label: 'Temporary suspension' },
  { value: 'perm_suspend', label: 'Permanent suspension' },
]

const REASON_LABELS = {
  harassment: 'Harassment / Abuse',
  threatening: 'Threatening Behavior',
  scam: 'Scam / Fraud',
  prohibited: 'Prohibited Content / Item',
  spam: 'Spam',
  inappropriate: 'Inappropriate Content',
  other: 'Other',
}

function StatCard({ label, value, hint, icon: Icon }) {
  return (
    <div className="neo-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-primary-600 dark:text-primary-400" />}
      </div>
      <div className="text-2xl font-extrabold text-stone-900 mt-1 dark:text-stone-100">{value ?? '—'}</div>
      {hint && <div className="text-xs text-stone-500 mt-0.5 dark:text-stone-400">{hint}</div>}
    </div>
  )
}

const DASHBOARD_TABS = ['overview', 'reports', 'tickets', 'verifications', 'users']

const VERIFICATION_FILTERS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
]

const VERIFICATION_STATUS_STYLES = {
  pending: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
  approved: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
  rejected: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-900/40 dark:text-red-300 dark:border-red-500/40',
}

const TICKET_FILTERS = [
  { id: 'open', label: 'Open' },
  { id: 'in_review', label: 'In Review' },
  { id: 'waiting_user', label: 'Waiting for User' },
  { id: 'waiting_action', label: 'Waiting for Action' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'closed', label: 'Closed' },
  { id: 'all', label: 'All' },
]

function Dashboard() {
  const { user, loading: authLoading } = useAuth()
  const socket = useSocket()
  const [searchParams, setSearchParams] = useSearchParams()
  const isModerator = Boolean(user && ['admin', 'moderator'].includes(user.role))
  const isAdmin = user?.role === 'admin'

  const [tab, setTab] = useState(() => {
    const param = searchParams.get('tab')
    return DASHBOARD_TABS.includes(param) ? param : 'overview'
  })

  const [stats, setStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(false)

  const [reportFilter, setReportFilter] = useState('pending')
  const [reports, setReports] = useState([])
  const [reportCounts, setReportCounts] = useState({})
  const [reportsLoading, setReportsLoading] = useState(false)
  const [resolveState, setResolveState] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const [userSearch, setUserSearch] = useState('')
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [suspendDays, setSuspendDays] = useState({})

  const [ticketFilter, setTicketFilter] = useState('open')
  const [ticketSearch, setTicketSearch] = useState('')
  const [tickets, setTickets] = useState([])
  const [ticketCounts, setTicketCounts] = useState({})
  const [ticketsLoading, setTicketsLoading] = useState(false)

  const [verificationFilter, setVerificationFilter] = useState('pending')
  const [verifications, setVerifications] = useState([])
  const [verificationCounts, setVerificationCounts] = useState({})
  const [verificationsLoading, setVerificationsLoading] = useState(false)
  const [verificationNotes, setVerificationNotes] = useState({})

  const changeTab = (id) => {
    setTab(id)
    const next = new URLSearchParams(searchParams)
    if (id === 'overview') next.delete('tab')
    else next.set('tab', id)
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    const param = searchParams.get('tab')
    const next = DASHBOARD_TABS.includes(param) ? param : 'overview'
    setTab((prev) => (prev === next ? prev : next))
  }, [searchParams])

  const fetchStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const res = await api.get('/admin/stats')
      setStats(res.data)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load stats')
    } finally {
      setStatsLoading(false)
    }
  }, [])

  const fetchReports = useCallback(async () => {
    setReportsLoading(true)
    try {
      const res = await api.get('/reports', { params: { status: reportFilter, limit: 50 } })
      setReports(res.data.reports || [])
      setReportCounts(res.data.counts || {})
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load reports')
    } finally {
      setReportsLoading(false)
    }
  }, [reportFilter])

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true)
    try {
      const res = await api.get('/admin/users', { params: { search: userSearch, limit: 50 } })
      setUsers(res.data.users || [])
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load users')
    } finally {
      setUsersLoading(false)
    }
  }, [userSearch])

  const fetchTickets = useCallback(async () => {
    setTicketsLoading(true)
    try {
      const res = await api.get('/tickets/all', {
        params: {
          status: ticketFilter,
          search: ticketSearch.trim() || undefined,
          limit: 50,
        },
      })
      setTickets(res.data.tickets || [])
      setTicketCounts(res.data.counts || {})
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load tickets')
    } finally {
      setTicketsLoading(false)
    }
  }, [ticketFilter, ticketSearch])

  const fetchVerifications = useCallback(async () => {
    setVerificationsLoading(true)
    try {
      const res = await api.get('/admin/verifications', { params: { status: verificationFilter } })
      setVerifications(res.data.verifications || [])
      setVerificationCounts(res.data.counts || {})
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load verifications')
    } finally {
      setVerificationsLoading(false)
    }
  }, [verificationFilter])

  useEffect(() => {
    if (isModerator && tab === 'overview') fetchStats()
  }, [isModerator, tab, fetchStats])

  useEffect(() => {
    if (isModerator && tab === 'reports') fetchReports()
  }, [isModerator, tab, fetchReports])

  useEffect(() => {
    if (!isModerator || tab !== 'users') return
    const timer = setTimeout(() => fetchUsers(), 300)
    return () => clearTimeout(timer)
  }, [isModerator, tab, fetchUsers])

  useEffect(() => {
    if (!isModerator || tab !== 'tickets') return
    const timer = setTimeout(() => fetchTickets(), 300)
    return () => clearTimeout(timer)
  }, [isModerator, tab, fetchTickets])

  useEffect(() => {
    if (!isModerator || tab !== 'verifications') return
    fetchVerifications()
  }, [isModerator, tab, fetchVerifications])

  // Keep the verification queue fresh as students submit or other staff review.
  useEffect(() => {
    if (!socket || !isModerator || tab !== 'verifications') return
    const onQueueUpdated = () => fetchVerifications()
    socket.on('verification:queue-updated', onQueueUpdated)
    return () => socket.off('verification:queue-updated', onQueueUpdated)
  }, [socket, isModerator, tab, fetchVerifications])

  // Keep the ticket queue counts fresh as students and other staff update tickets.
  useEffect(() => {
    if (!socket || !isModerator || tab !== 'tickets') return
    const onTicketUpdated = () => fetchTickets()
    socket.on('ticket:updated', onTicketUpdated)
    return () => socket.off('ticket:updated', onTicketUpdated)
  }, [socket, isModerator, tab, fetchTickets])

  const handleStartReview = async (reportId) => {
    setBusyId(reportId)
    try {
      await api.put(`/reports/${reportId}/review`)
      toast.success('Report marked under review')
      fetchReports()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not start review')
    } finally {
      setBusyId(null)
    }
  }

  const openResolve = (report) => {
    setResolveState({
      reportId: report._id,
      action: report.type === 'user' ? 'warn' : 'remove_content',
      durationDays: 7,
      decision: '',
    })
  }

  const handleResolveSubmit = async (e) => {
    e.preventDefault()
    if (!resolveState) return
    setBusyId(resolveState.reportId)
    try {
      await api.put(`/reports/${resolveState.reportId}/resolve`, {
        action: resolveState.action,
        durationDays: resolveState.durationDays,
        decision: resolveState.decision,
      })
      toast.success('Report resolved')
      setResolveState(null)
      fetchReports()
      fetchStats()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not resolve report')
    } finally {
      setBusyId(null)
    }
  }

  const handleRoleChange = async (userId, role) => {
    setBusyId(userId)
    try {
      await api.put(`/admin/users/${userId}/role`, { role })
      toast.success('Role updated')
      fetchUsers()
      if (user && String(user._id) === String(userId)) {
        toast.message('Reload to refresh your own permissions')
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update role')
    } finally {
      setBusyId(null)
    }
  }

  const handleSuspend = async (userId) => {
    const raw = suspendDays[userId]
    const days = Number(raw === undefined || raw === '' ? 7 : raw)
    setBusyId(userId)
    try {
      await api.put(`/admin/users/${userId}/suspend`, { days })
      toast.success(days > 0 ? `User suspended for ${days} day(s)` : 'User permanently suspended')
      fetchUsers()
      fetchStats()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not suspend user')
    } finally {
      setBusyId(null)
    }
  }

  const handleReviewVerification = async (userId, decision) => {
    setBusyId(userId)
    try {
      const note = (verificationNotes[userId] || '').trim()
      await api.put(`/admin/verifications/${userId}/${decision}`, { note })
      toast.success(decision === 'approve' ? 'Student verified' : 'Verification rejected')
      setVerificationNotes((prev) => {
        const next = { ...prev }
        delete next[userId]
        return next
      })
      fetchVerifications()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not review verification')
    } finally {
      setBusyId(null)
    }
  }

  const handleRestore = async (userId) => {
    setBusyId(userId)
    try {
      await api.put(`/admin/users/${userId}/restore`)
      toast.success('User restored')
      fetchUsers()
      fetchStats()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not restore user')
    } finally {
      setBusyId(null)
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
          <p className="text-sm text-stone-500 dark:text-stone-400">Please log in to access the dashboard</p>
          <Link to="/login" className="neo-btn-primary px-4 py-2 text-sm mt-2">
            Login
          </Link>
        </div>
      </div>
    )
  }

  if (!isModerator) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="neo-card p-8 max-w-md text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-xl bg-red-100 border-2 border-stone-900 flex items-center justify-center text-red-700 dark:bg-red-900/30 dark:border-red-500/40 dark:text-red-300">
            <Shield className="h-6 w-6" />
          </div>
          <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Not authorized</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            The moderation dashboard is only available to moderators and admins.
          </p>
          <Link to="/" className="neo-btn-primary inline-flex px-4 py-2 text-sm">
            Go Home
          </Link>
        </div>
      </div>
    )
  }

  const reportTabs = [
    { id: 'pending', label: 'Pending', count: reportCounts.pending || 0 },
    { id: 'under_review', label: 'Under Review', count: reportCounts.under_review || 0 },
    { id: 'resolved', label: 'Resolved', count: reportCounts.resolved || 0 },
    { id: 'dismissed', label: 'Dismissed', count: reportCounts.dismissed || 0 },
    { id: 'all', label: 'All', count: Object.values(reportCounts).reduce((a, b) => a + b, 0) },
  ]

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary-600 border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-white">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Moderation Dashboard</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Signed in as {user.name} · <span className="capitalize">{user.role}</span>
          </p>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          { id: 'overview', label: 'Overview', icon: Shield },
          { id: 'reports', label: 'Reports', icon: Flag },
          { id: 'tickets', label: 'Tickets', icon: LifeBuoy },
          { id: 'verifications', label: 'Verifications', icon: BadgeCheck },
          { id: 'users', label: 'Users', icon: Users },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => changeTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 font-semibold text-sm transition-all ${
              tab === t.id
                ? 'bg-primary-600 text-white border-stone-900 shadow-neo-sm dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                : 'bg-white text-stone-700 border-stone-900 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600'
            }`}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' && (
        statsLoading && !stats ? (
          <div className="text-center py-12">
            <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
          </div>
        ) : stats ? (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="font-bold text-stone-900 dark:text-stone-100">Reports</h2>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <StatCard label="Pending" value={stats.reports.pending} icon={AlertTriangle} />
                <StatCard label="Under Review" value={stats.reports.underReview} icon={Clock} />
                <StatCard label="Resolved" value={stats.reports.resolved} icon={CheckCircle2} />
                <StatCard label="Dismissed" value={stats.reports.dismissed} icon={XCircle} />
                <StatCard label="Total Reports" value={stats.reports.total} icon={Flag} />
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-bold text-stone-900 dark:text-stone-100">Users</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <StatCard label="Total Users" value={stats.users.total} icon={Users} />
                <StatCard label="Suspended" value={stats.users.suspended} hint={`${stats.users.restricted} restricted`} icon={Shield} />
                <StatCard label="New (7 days)" value={stats.users.new7d} icon={Users} />
                <StatCard label="Messages" value={stats.messages.total} icon={MessageSquare} />
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-bold text-stone-900 dark:text-stone-100">Support Tickets</h2>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                <StatCard label="Open" value={stats.tickets?.open} icon={LifeBuoy} />
                <StatCard label="In Review" value={stats.tickets?.inReview} icon={Clock} />
                <StatCard label="Waiting for User" value={stats.tickets?.waitingUser} icon={Clock} />
                <StatCard label="Waiting for Action" value={stats.tickets?.waitingAction} icon={Clock} />
                <StatCard label="Resolved" value={stats.tickets?.resolved} icon={CheckCircle2} hint="awaiting close or reopened" />
                <StatCard label="Closed" value={stats.tickets?.closed} icon={XCircle} hint={`${stats.tickets?.total ?? 0} total tickets`} />
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-bold text-stone-900 dark:text-stone-100">Marketplace</h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <StatCard label="Listings" value={stats.listings.total} hint={`${stats.listings.available} available · ${stats.listings.removed} removed`} icon={Package} />
                <StatCard label="Reservations" value={stats.reservations.total} icon={ArrowLeftRight} />
                <StatCard label="Completed Exchanges" value={stats.reservations.completed} icon={CheckCircle2} />
                <StatCard
                  label="Pending Work"
                  value={stats.reports.pending + stats.reports.underReview}
                  hint="open reports"
                  icon={Flag}
                />
              </div>
            </section>
          </div>
        ) : (
          <div className="neo-card p-6 text-center text-sm text-stone-500 dark:text-stone-400">
            No stats available.
          </div>
        )
      )}

      {/* Reports */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            {reportTabs.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReportFilter(f.id)}
                className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold transition-all ${
                  reportFilter === f.id
                    ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100'
                    : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600'
                }`}
              >
                {f.label} ({f.count})
              </button>
            ))}
          </div>

          {reportsLoading ? (
            <div className="text-center py-12">
              <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
            </div>
          ) : reports.length === 0 ? (
            <div className="neo-card p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              No reports in this view.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((report) => {
                const isClosed = report.status === 'resolved' || report.status === 'dismissed'
                const target = report.target
                const resolving = resolveState?.reportId === report._id

                return (
                  <div key={report._id} className="neo-card p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2 justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-200 text-stone-800 border border-stone-300 capitalize dark:bg-stone-700 dark:text-stone-200 dark:border-stone-600">
                          {report.type}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40">
                          {REASON_LABELS[report.reason] || report.reason}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getStatusColor(report.status)}`}>
                          {report.status.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {formatDate(report.createdAt)}
                      </span>
                    </div>

                    <div className="text-sm space-y-1">
                      <p className="text-stone-700 dark:text-stone-300">
                        <span className="font-semibold">Reported by:</span>{' '}
                        {report.reporter?.name || 'Unknown'}{' '}
                        {report.reporter?.email && (
                          <span className="text-stone-500 dark:text-stone-400">({report.reporter.email})</span>
                        )}
                      </p>

                      <div className="p-2.5 rounded-lg bg-stone-100 border border-stone-300 dark:bg-stone-800 dark:border-stone-700">
                        <div className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1 dark:text-stone-400">
                          Target
                        </div>
                        {!target ? (
                          <span className="text-stone-500 dark:text-stone-400">Target no longer exists</span>
                        ) : report.type === 'listing' ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/listing/${target._id}`}
                              className="font-semibold text-primary-600 hover:underline dark:text-primary-400"
                            >
                              {target.title}
                            </Link>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getStatusColor(target.status)}`}>
                              {target.status}
                            </span>
                          </div>
                        ) : report.type === 'message' ? (
                          <p className="text-stone-700 break-words dark:text-stone-300">
                            “{target.content}”
                          </p>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/user/${target._id}`}
                              className="font-semibold text-primary-600 hover:underline dark:text-primary-400"
                            >
                              {target.name}
                            </Link>
                            <span className="text-stone-500 dark:text-stone-400">{target.email}</span>
                            {!target.isActive && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
                                Suspended
                              </span>
                            )}
                            {target.restricted && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-300">
                                Restricted
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {report.explanation && (
                        <p className="text-stone-600 dark:text-stone-300">
                          <span className="font-semibold">Details:</span> {report.explanation}
                        </p>
                      )}
                    </div>

                    {report.history?.length > 0 && (
                      <div className="text-xs text-stone-500 space-y-1 dark:text-stone-400">
                        <div className="font-bold uppercase tracking-wider">History</div>
                        {report.history.map((h, i) => (
                          <div key={i}>
                            {formatDate(h.timestamp)} · {h.action}
                            {h.decision ? ` — ${h.decision}` : ''}
                            {h.moderator?.name ? ` (${h.moderator.name})` : ''}
                          </div>
                        ))}
                      </div>
                    )}

                    {!isClosed && !resolving && (
                      <div className="flex flex-wrap gap-2">
                        {report.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleStartReview(report._id)}
                            disabled={busyId === report._id}
                            className="neo-btn-secondary px-3 py-2 text-sm"
                          >
                            <Clock className="h-4 w-4" />
                            Start Review
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openResolve(report)}
                          className="neo-btn-primary px-3 py-2 text-sm"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Resolve / Dismiss
                        </button>
                      </div>
                    )}

                    {resolving && (
                      <form onSubmit={handleResolveSubmit} className="p-3 rounded-xl bg-stone-100 border-2 border-stone-900 space-y-3 dark:bg-stone-800 dark:border-stone-600">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="resolve-action" className="block text-xs font-bold text-stone-600 mb-1 dark:text-stone-300">
                              Action
                            </label>
                            <select
                              id="resolve-action"
                              value={resolveState.action}
                              onChange={(e) =>
                                setResolveState((prev) => ({ ...prev, action: e.target.value }))
                              }
                              className="neo-input w-full px-3 py-2 text-sm"
                            >
                              {REPORT_ACTIONS.filter(
                                (a) => report.type !== 'user' || a.value !== 'remove_content'
                              ).map((a) => (
                                <option key={a.value} value={a.value}>
                                  {a.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          {resolveState.action === 'temp_suspend' && (
                            <div>
                              <label htmlFor="resolve-days" className="block text-xs font-bold text-stone-600 mb-1 dark:text-stone-300">
                                Days
                              </label>
                              <input
                                id="resolve-days"
                                type="number"
                                min="1"
                                max="365"
                                value={resolveState.durationDays}
                                onChange={(e) =>
                                  setResolveState((prev) => ({ ...prev, durationDays: e.target.value }))
                                }
                                className="neo-input w-full px-3 py-2 text-sm"
                              />
                            </div>
                          )}
                        </div>
                        <div>
                          <label htmlFor="resolve-decision" className="block text-xs font-bold text-stone-600 mb-1 dark:text-stone-300">
                            Decision note (optional)
                          </label>
                          <input
                            id="resolve-decision"
                            type="text"
                            value={resolveState.decision}
                            onChange={(e) =>
                              setResolveState((prev) => ({ ...prev, decision: e.target.value }))
                            }
                            placeholder="Short note recorded in the report history"
                            className="neo-input w-full px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setResolveState(null)}
                            className="neo-btn-secondary px-3 py-2 text-sm"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={busyId === report._id}
                            className="neo-btn-primary px-3 py-2 text-sm"
                          >
                            {busyId === report._id ? 'Saving...' : 'Confirm'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tickets */}
      {tab === 'tickets' && (
        <div className="space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center gap-3 justify-between">
            <div className="flex gap-2 flex-wrap">
              {TICKET_FILTERS.map((f) => {
                const count =
                  f.id === 'all'
                    ? Object.values(ticketCounts).reduce((sum, value) => sum + value, 0)
                    : ticketCounts[f.id] || 0
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTicketFilter(f.id)}
                    aria-pressed={ticketFilter === f.id}
                    className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold transition-all ${
                      ticketFilter === f.id
                        ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100'
                        : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600'
                    }`}
                  >
                    {f.label} ({count})
                  </button>
                )
              })}
            </div>

            <div className="relative w-full xl:w-64">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                placeholder="Search tickets..."
                aria-label="Search tickets"
                className="neo-input w-full pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>

          {ticketsLoading && tickets.length === 0 ? (
            <div className="text-center py-12">
              <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="neo-card p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              No tickets in this view.
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((ticket) => {
                const statusMeta = getTicketStatus(ticket.status)
                const replyCount = ticket.messages?.length || 0

                return (
                  <div key={ticket._id} className="neo-card p-4 space-y-3">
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
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        Updated {formatDate(ticket.updatedAt)}
                      </span>
                    </div>

                    <p className="text-sm text-stone-700 dark:text-stone-300 break-words">
                      {truncateText(ticket.description, 200)}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-stone-500 dark:text-stone-400 space-y-0.5">
                        <div>
                          <span className="font-semibold text-stone-700 dark:text-stone-300">From:</span>{' '}
                          {ticket.user?.name || 'Unknown user'}
                          {ticket.user?.email ? ` (${ticket.user.email})` : ''}
                        </div>
                        <div>
                          <span className="font-semibold text-stone-700 dark:text-stone-300">Assigned:</span>{' '}
                          {ticket.assignedTo?.name || 'Unassigned'} · {replyCount}{' '}
                          {replyCount === 1 ? 'reply' : 'replies'}
                        </div>
                      </div>
                      <Link to={`/support/${ticket._id}`} className="neo-btn-secondary px-3 py-1.5 text-xs">
                        Open Ticket
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Verifications */}
      {tab === 'verifications' && (
        <div className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            {VERIFICATION_FILTERS.map((f) => {
              const count = f.id === 'all'
                ? (verificationCounts.all || 0)
                : (verificationCounts[f.id] || 0)
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setVerificationFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full border-2 text-xs font-semibold transition-all ${
                    verificationFilter === f.id
                      ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100'
                      : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600'
                  }`}
                >
                  {f.label} ({count})
                </button>
              )
            })}
          </div>

          {verificationsLoading && verifications.length === 0 ? (
            <div className="text-center py-12">
              <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
            </div>
          ) : verifications.length === 0 ? (
            <div className="neo-card p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              No verification submissions in this view.
            </div>
          ) : (
            <div className="space-y-3">
              {verifications.map((v) => {
                const isPending = v.status === 'pending'
                const busy = busyId === v.user._id
                return (
                  <div key={v.user._id} className="neo-card p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl border-2 border-stone-900 overflow-hidden flex-shrink-0 bg-stone-200 dark:border-stone-600 dark:bg-stone-800">
                          {v.user.avatar ? (
                            <img src={v.user.avatar} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-primary-100 text-primary-800 font-bold dark:bg-primary-500/20 dark:text-primary-300">
                              {v.user.name?.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/user/${v.user._id}`}
                              className="font-bold text-stone-900 hover:underline dark:text-stone-100"
                            >
                              {v.user.name}
                            </Link>
                            <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold capitalize ${VERIFICATION_STATUS_STYLES[v.status] || ''}`}>
                              {v.status}
                            </span>
                          </div>
                          <p className="text-sm text-stone-500 truncate dark:text-stone-400">{v.user.email}</p>
                          <p className="text-xs text-stone-500 dark:text-stone-400">
                            Submitted {v.submittedAt ? formatDate(v.submittedAt) : '—'}
                            {v.reviewedAt
                              ? ` · Reviewed ${formatDate(v.reviewedAt)}${v.reviewedBy?.name ? ` by ${v.reviewedBy.name}` : ''}`
                              : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    {v.documentUrl ? (
                      <div className="space-y-1">
                        <a href={v.documentUrl} target="_blank" rel="noreferrer" className="block w-fit" title="Open student ID in a new tab">
                          <img
                            src={v.documentUrl}
                            alt={`Student ID submitted by ${v.user.name}`}
                            className="max-h-44 max-w-full rounded-lg border-2 border-stone-900 object-contain bg-stone-100 dark:border-stone-600 dark:bg-stone-800"
                          />
                        </a>
                        <a
                          href={v.documentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
                        >
                          Open ID image in new tab
                        </a>
                      </div>
                    ) : (
                      <p className="text-xs text-stone-500 dark:text-stone-400">No ID image available.</p>
                    )}

                    {!isPending && v.note && (
                      <p className="text-sm text-stone-600 dark:text-stone-300">
                        <span className="font-semibold">Review note:</span> {v.note}
                      </p>
                    )}

                    {isPending && (
                      <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-700">
                        <input
                          type="text"
                          value={verificationNotes[v.user._id] || ''}
                          onChange={(e) =>
                            setVerificationNotes((prev) => ({ ...prev, [v.user._id]: e.target.value }))
                          }
                          maxLength={500}
                          placeholder="Optional note to the student (e.g. reason for rejection)"
                          aria-label={`Review note for ${v.user.name}`}
                          className="neo-input w-full px-3 py-2 text-sm"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewVerification(v.user._id, 'approve')}
                            disabled={busy}
                            className="neo-btn-primary px-3 py-2 text-sm"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {busy ? 'Saving...' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewVerification(v.user._id, 'reject')}
                            disabled={busy}
                            className="neo-btn-secondary px-3 py-2 text-sm text-red-700 dark:text-red-400"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search users"
              className="neo-input w-full pl-9 pr-4 py-2 text-sm"
            />
          </div>

          {usersLoading ? (
            <div className="text-center py-12">
              <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
            </div>
          ) : users.length === 0 ? (
            <div className="neo-card p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              No users found.
            </div>
          ) : (
            <div className="space-y-3">
              {users.map((u) => (
                <div key={u._id} className="neo-card p-4 flex flex-col md:flex-row md:items-center gap-3 justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-stone-900 dark:text-stone-100">{u.name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary-100 text-primary-900 border border-primary-300 capitalize dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40">
                        {u.role}
                      </span>
                      {!u.isActive && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-300 dark:bg-red-900/40 dark:text-red-300">
                          {u.suspendedUntil ? `Suspended until ${formatDate(u.suspendedUntil)}` : 'Suspended'}
                        </span>
                      )}
                      {u.restricted && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/40 dark:text-amber-300">
                          Restricted
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-stone-500 truncate dark:text-stone-400">{u.email}</p>
                    <p className="text-xs text-stone-500 mt-0.5 dark:text-stone-400">
                      Joined {formatDate(u.createdAt)} · {u.reputation?.completedExchanges || 0} exchanges ·{' '}
                      {u.reputation?.totalRatings || 0} reviews
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    {isAdmin && String(u._id) !== String(user._id) && (
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u._id, e.target.value)}
                        disabled={busyId === u._id}
                        className="neo-input px-2.5 py-1.5 text-xs"
                        aria-label={`Role for ${u.name}`}
                      >
                        <option value="student">student</option>
                        <option value="moderator">moderator</option>
                        <option value="admin">admin</option>
                      </select>
                    )}

                    {String(u._id) !== String(user._id) && u.isActive && (
                      <>
                        <input
                          type="number"
                          min="0"
                          max="365"
                          value={suspendDays[u._id] ?? 7}
                          onChange={(e) =>
                            setSuspendDays((prev) => ({ ...prev, [u._id]: e.target.value }))
                          }
                          className="neo-input w-16 px-2 py-1.5 text-xs"
                          title="Days (0 = permanent)"
                          aria-label={`Suspension days for ${u.name}`}
                        />
                        <button
                          type="button"
                          onClick={() => handleSuspend(u._id)}
                          disabled={busyId === u._id}
                          className="neo-btn-secondary px-3 py-1.5 text-xs text-red-700 dark:text-red-400"
                        >
                          Suspend
                        </button>
                      </>
                    )}

                    {(!u.isActive || u.restricted) && (
                      <button
                        type="button"
                        onClick={() => handleRestore(u._id)}
                        disabled={busyId === u._id}
                        className="neo-btn-primary px-3 py-1.5 text-xs"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default Dashboard
