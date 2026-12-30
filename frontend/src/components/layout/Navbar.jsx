import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom'
import {
  Recycle,
  Bell,
  Heart,
  MessageCircle,
  User,
  Plus,
  Menu,
  X,
  LogOut,
  Sun,
  Moon,
  ChevronDown,
  BookOpen,
  Cpu,
  Home as HomeIcon,
  Bike,
  Package,
  BadgeCheck,
  LayoutGrid,
  ArrowLeftRight,
  Shield,
  LifeBuoy,
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { useTheme } from '../../context/ThemeContext'
import api from '../../utils/api'

const ACADEMIC_KEYWORDS = ['academic', 'project', 'electronic', 'book', 'lab']

function isAcademicDomain(domainName = '') {
  const lower = domainName.toLowerCase()
  return ACADEMIC_KEYWORDS.some((kw) => lower.includes(kw))
}

function getDomainNavIcon(name = '') {
  const lower = name.toLowerCase()
  if (lower.includes('academic') || lower.includes('book')) return BookOpen
  if (lower.includes('project') || lower.includes('electronic') || lower.includes('lab')) return Cpu
  if (lower.includes('hostel') || lower.includes('life')) return HomeIcon
  if (lower.includes('sport') || lower.includes('cycle') || lower.includes('fitness')) return Bike
  return Package
}

function getShortDomainLabel(name = '') {
  const lower = name.toLowerCase()
  if (lower.includes('academic')) return 'Academics'
  if (lower.includes('project') || lower.includes('electronic')) return 'Electronics & Kits'
  if (lower.includes('hostel')) return 'Hostel Essentials'
  if (lower.includes('sport') || lower.includes('cycle')) return 'Cycles & Sports'
  if (lower.includes('other')) return 'Other'
  return name
}

function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [openMenu, setOpenMenu] = useState(null) // 'academics' | 'non-academics' | 'profile' | null
  const [domains, setDomains] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [wishlistCount, setWishlistCount] = useState(0)
  const [msgUnread, setMsgUnread] = useState(0)
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const socket = useSocket()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const navRef = useRef(null)

  const isBrowsePage = location.pathname === '/browse'
  const activeDomainParam = searchParams.get('domain') || ''

  useEffect(() => {
    fetchDomains()
  }, [])

  // Close any open navigation menus after route changes.
  useEffect(() => {
    setMobileMenuOpen(false)
    setOpenMenu(null)
  }, [location.pathname, location.search])

  // Keep the wishlist badge in sync immediately after a toggle anywhere in the app.
  useEffect(() => {
    const onWishlistChanged = (event) => {
      const count = event.detail?.count
      if (typeof count === 'number') setWishlistCount(count)
      else fetchWishlistCount()
    }
    window.addEventListener('wishlist:changed', onWishlistChanged)
    return () => window.removeEventListener('wishlist:changed', onWishlistChanged)
  }, [])

  // Local fallback when a socket event cannot reach the Navbar (e.g. offline socket).
  useEffect(() => {
    const onNotificationsChanged = (event) => {
      const count = event.detail?.unread
      if (typeof count === 'number') setUnreadCount(count)
      else fetchUnreadCount()
    }
    const onMessagesChanged = () => fetchMsgUnread()
    window.addEventListener('notifications:changed', onNotificationsChanged)
    window.addEventListener('messages:changed', onMessagesChanged)
    return () => {
      window.removeEventListener('notifications:changed', onNotificationsChanged)
      window.removeEventListener('messages:changed', onMessagesChanged)
    }
  }, [])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [])

  useEffect(() => {
    if (user) {
      fetchUnreadCount()
      fetchWishlistCount()
      fetchMsgUnread()
      const interval = setInterval(() => {
        fetchUnreadCount()
        fetchWishlistCount()
        fetchMsgUnread()
      }, 30000)
      return () => clearInterval(interval)
    }
  }, [user])

  useEffect(() => {
    if (socket) {
      const refreshMsgUnread = () => fetchMsgUnread()
      socket.on('message:new', refreshMsgUnread)
      socket.on('message:read', refreshMsgUnread)
      const refreshNotifications = () => fetchUnreadCount()
      const applyNotificationCount = (payload) => {
        if (typeof payload?.unread === 'number') setUnreadCount(payload.unread)
        else fetchUnreadCount()
      }
      socket.on('notification:new', refreshNotifications)
      socket.on('notification:read', applyNotificationCount)
      socket.on('notification:read-all', applyNotificationCount)
      socket.on('notification:deleted', applyNotificationCount)
      socket.on('connect', refreshNotifications)
      return () => {
        socket.off('message:new', refreshMsgUnread)
        socket.off('message:read', refreshMsgUnread)
        socket.off('notification:new', refreshNotifications)
        socket.off('notification:read', applyNotificationCount)
        socket.off('notification:read-all', applyNotificationCount)
        socket.off('notification:deleted', applyNotificationCount)
        socket.off('connect', refreshNotifications)
      }
    }
  }, [socket])

  const fetchDomains = async () => {
    try {
      const res = await api.get('/domains')
      if (Array.isArray(res.data)) setDomains(res.data)
    } catch {
      // fallback items used below
    }
  }

  const fetchUnreadCount = async () => {
    try {
      const res = await api.get('/notifications/unread-count')
      setUnreadCount(res.data.count)
    } catch {
      // silent
    }
  }

  const fetchWishlistCount = async () => {
    try {
      const res = await api.get('/users/me/wishlist/count')
      setWishlistCount(res.data.count)
    } catch {
      // silent
    }
  }

  const fetchMsgUnread = async () => {
    try {
      const res = await api.get('/conversations/unread-count')
      setMsgUnread(res.data.count)
    } catch {
      // silent
    }
  }

  const academicDomains =
    domains.length > 0
      ? domains.filter((d) => isAcademicDomain(d.name))
      : [
          { _id: null, name: 'Academics', subtitle: 'Books, calculators, lab gear', to: '/browse?search=Academics' },
          { _id: null, name: 'Projects & Electronics', subtitle: 'Arduino, sensors, kits', to: '/browse?search=Electronics' },
        ]

  const nonAcademicDomains =
    domains.length > 0
      ? domains.filter((d) => !isAcademicDomain(d.name))
      : [
          { _id: null, name: 'Hostel & Campus Life', subtitle: 'Room essentials, furniture', to: '/browse?search=Hostel' },
          { _id: null, name: 'Sports & Fitness', subtitle: 'Cycles, rackets, gear', to: '/browse?search=Cycle' },
          { _id: null, name: 'Other Student Resources', subtitle: 'Stationery, miscellaneous', to: '/browse' },
        ]

  const allQuickDomains =
    domains.length > 0
      ? domains.slice(0, 4)
      : [...academicDomains, ...nonAcademicDomains.slice(0, 2)]

  const getDomainLink = (d) => (d._id ? `/browse?domain=${encodeURIComponent(d._id)}` : d.to || '/browse')

  const navLinkClass = ({ isActive }) =>
    `px-3 py-1.5 text-sm font-semibold rounded-lg border-2 transition-all whitespace-nowrap ${
      isActive
        ? 'bg-primary-100 text-primary-900 border-stone-900 shadow-neo-sm dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-400'
        : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-100 dark:text-stone-300 dark:hover:text-white dark:hover:bg-stone-800'
    }`

  const firstName = user?.name?.split(' ')[0] || 'Account'

  return (
    <nav
      ref={navRef}
      className="sticky top-0 z-40 bg-white/75 backdrop-blur-md border-b-2 border-stone-900 dark:bg-slate-950/75 dark:border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Brand + Navigation */}
          <div className="flex items-center gap-4 min-w-0">
            <Link to="/" onClick={() => setOpenMenu(null)} className="flex items-center gap-2.5 group flex-shrink-0">
              <span className="w-9 h-9 rounded-lg bg-primary-600 border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-white group-hover:-translate-y-0.5 transition-transform dark:border-stone-950">
                <Recycle className="h-5 w-5" />
              </span>
              <span className="font-display text-xl font-bold tracking-tight text-stone-900 dark:text-white">
                Campus<span className="text-primary-600 dark:text-primary-400">Cycle</span>
              </span>
            </Link>

            {isBrowsePage ? (
              /* Direct domain links on Browse page (search bar removed for extra room) */
              <div className="hidden lg:flex items-center gap-1 overflow-x-auto">
                {allQuickDomains.map((d) => {
                  const active = d._id && activeDomainParam === String(d._id)
                  return (
                    <Link
                      key={d._id || d.name}
                      to={getDomainLink(d)}
                      className={`px-2.5 py-1.5 text-sm font-semibold rounded-lg border-2 transition-all whitespace-nowrap ${
                        active
                          ? 'bg-primary-100 text-primary-900 border-stone-900 shadow-neo-sm dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-400'
                          : 'border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-100 dark:text-stone-300 dark:hover:text-white dark:hover:bg-stone-800'
                      }`}
                    >
                      {getShortDomainLabel(d.name)}
                    </Link>
                  )
                })}
                <NavLink to="/requests" className={navLinkClass}>
                  Requests
                </NavLink>
              </div>
            ) : (
              /* Academics & Non-Academics split dropdowns on other pages */
              <div className="hidden lg:flex items-center gap-1">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'academics' ? null : 'academics')}
                    aria-expanded={openMenu === 'academics'}
                    aria-haspopup="true"
                    className={`flex items-center gap-1 px-3 py-1.5 text-sm font-semibold rounded-lg border-2 transition-all whitespace-nowrap ${
                      openMenu === 'academics'
                        ? 'bg-primary-100 text-primary-900 border-stone-900 shadow-neo-sm dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-400'
                        : 'border-transparent text-stone-700 hover:text-stone-900 hover:bg-stone-100 dark:text-stone-300 dark:hover:text-white dark:hover:bg-stone-800'
                    }`}
                  >
                    <BookOpen className="h-4 w-4 text-primary-600 dark:text-primary-400" />
                    Academics
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openMenu === 'academics' ? 'rotate-180' : ''}`} />
                  </button>

                  {openMenu === 'academics' && (
                    <div className="absolute left-0 mt-2 w-72 neo-card p-2 z-50 space-y-1">
                      <div className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                        Academic Domains
                      </div>
                      {academicDomains.map((d) => {
                        const Icon = getDomainNavIcon(d.name)
                        return (
                          <Link
                            key={d._id || d.name}
                            to={getDomainLink(d)}
                            onClick={() => setOpenMenu(null)}
                            className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                          >
                            <div className="w-8 h-8 rounded-lg bg-primary-100 text-primary-800 border border-stone-900 flex items-center justify-center flex-shrink-0 dark:bg-primary-500/20 dark:text-primary-300 dark:border-stone-600">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-stone-900 truncate dark:text-stone-100">{d.name}</div>
                              {d.subtitle && <div className="text-xs text-stone-500 truncate dark:text-stone-400">{d.subtitle}</div>}
                            </div>
                          </Link>
                        )
                      })}
                      <div className="pt-1 border-t border-stone-200 dark:border-stone-700">
                        <Link
                          to="/browse"
                          onClick={() => setOpenMenu(null)}
                          className="flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-primary-600 hover:bg-stone-100 rounded-lg dark:text-primary-400 dark:hover:bg-stone-800"
                        >
                          <LayoutGrid className="h-3.5 w-3.5" />
                          Browse All Resources →
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'non-academics' ? null : 'non-academics')}
                    aria-expanded={openMenu === 'non-academics'}
                    aria-haspopup="true"
                    className={`flex items-center gap-1 px-3 py-1.5 text-sm font-semibold rounded-lg border-2 transition-all whitespace-nowrap ${
                      openMenu === 'non-academics'
                        ? 'bg-amber-100 text-stone-900 border-stone-900 shadow-neo-sm dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400'
                        : 'border-transparent text-stone-700 hover:text-stone-900 hover:bg-stone-100 dark:text-stone-300 dark:hover:text-white dark:hover:bg-stone-800'
                    }`}
                  >
                    <Bike className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Campus &amp; Non-Academic
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openMenu === 'non-academics' ? 'rotate-180' : ''}`} />
                  </button>

                  {openMenu === 'non-academics' && (
                    <div className="absolute left-0 mt-2 w-72 neo-card p-2 z-50 space-y-1">
                      <div className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                        Non-Academic Domains
                      </div>
                      {nonAcademicDomains.map((d) => {
                        const Icon = getDomainNavIcon(d.name)
                        return (
                          <Link
                            key={d._id || d.name}
                            to={getDomainLink(d)}
                            onClick={() => setOpenMenu(null)}
                            className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                          >
                            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-900 border border-stone-900 flex items-center justify-center flex-shrink-0 dark:bg-amber-500/20 dark:text-amber-300 dark:border-stone-600">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-stone-900 truncate dark:text-stone-100">{d.name}</div>
                              {d.subtitle && <div className="text-xs text-stone-500 truncate dark:text-stone-400">{d.subtitle}</div>}
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>

                <NavLink to="/requests" onClick={() => setOpenMenu(null)} className={navLinkClass}>
                  Requests
                </NavLink>
              </div>
            )}
          </div>

          {/* Right: Actions + User Pill */}
          <div className="hidden lg:flex items-center gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border-2 border-stone-900 bg-white/80 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800/85 dark:text-stone-200 dark:hover:bg-slate-700"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle dark mode"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <>
                {['admin', 'moderator'].includes(user.role) && (
                  <Link
                    to="/dashboard"
                    title="Moderation Dashboard"
                    aria-label="Moderation Dashboard"
                    className="relative p-2 rounded-lg border-2 border-transparent hover:border-stone-900 hover:bg-amber-50 text-amber-700 dark:text-amber-300 dark:hover:border-stone-600 dark:hover:bg-stone-800"
                  >
                    <Shield className="h-5 w-5" aria-hidden="true" />
                  </Link>
                )}

                <Link
                  to="/notifications"
                  title="Notifications"
                  aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                  className="relative p-2 rounded-lg border-2 border-transparent hover:border-stone-900 hover:bg-stone-100 text-stone-700 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800"
                >
                  <Bell className="h-5 w-5" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 bg-red-500 border border-stone-900 rounded-full text-[11px] font-bold text-white flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>

                <Link
                  to="/messages"
                  title="Messages"
                  aria-label={msgUnread > 0 ? `Messages (${msgUnread} unread)` : 'Messages'}
                  className="relative p-2 rounded-lg border-2 border-transparent hover:border-stone-900 hover:bg-stone-100 text-stone-700 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  {msgUnread > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 bg-red-500 border border-stone-900 rounded-full text-[11px] font-bold text-white flex items-center justify-center">
                      {msgUnread > 9 ? '9+' : msgUnread}
                    </span>
                  )}
                </Link>

                <Link
                  to="/transactions"
                  title="Transactions"
                  aria-label="Transactions"
                  className="relative p-2 rounded-lg border-2 border-transparent hover:border-stone-900 hover:bg-stone-100 text-stone-700 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800"
                >
                  <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
                </Link>

                <Link
                  to="/support"
                  title="Help & Support"
                  aria-label="Help and Support"
                  className="relative p-2 rounded-lg border-2 border-transparent hover:border-stone-900 hover:bg-stone-100 text-stone-700 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800"
                >
                  <LifeBuoy className="h-5 w-5" aria-hidden="true" />
                </Link>

                <Link to="/create-listing" className="neo-btn-primary px-3.5 py-1.5 text-sm flex-shrink-0">
                  <Plus className="h-4 w-4" />
                  Post
                </Link>

                {/* User Name Pill + Account Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
                    className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border-2 border-stone-900 bg-white/85 shadow-neo-sm hover:bg-stone-100 transition-all dark:bg-slate-800/85 dark:border-slate-700 dark:hover:bg-slate-700"
                    aria-label="Account menu"
                    aria-expanded={openMenu === 'profile'}
                    aria-haspopup="true"
                  >
                    <div className="w-7 h-7 rounded-full bg-primary-100 border border-stone-900 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20 dark:border-stone-500">
                      {user.avatar ? (
                        <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-bold text-primary-800 dark:text-primary-300">
                          {user.name?.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-semibold text-stone-900 max-w-[110px] truncate dark:text-stone-100">
                      {firstName}
                    </span>
                    <ChevronDown className={`h-3.5 w-3.5 text-stone-500 transition-transform ${openMenu === 'profile' ? 'rotate-180' : ''}`} />
                  </button>

                  {openMenu === 'profile' && (
                    <div className="absolute right-0 mt-2 w-80 neo-card p-3 z-50 space-y-2">
                      <div className="p-3 rounded-xl bg-stone-100 border-2 border-stone-900 flex items-center gap-3 dark:bg-stone-800 dark:border-stone-600">
                        <div className="w-12 h-12 rounded-full bg-primary-100 border-2 border-stone-900 flex items-center justify-center overflow-hidden flex-shrink-0 dark:bg-primary-500/20 dark:border-stone-500">
                          {user.avatar ? (
                            <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-lg font-bold text-primary-800 dark:text-primary-300">
                              {user.name?.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm text-stone-900 truncate flex items-center gap-1 dark:text-stone-100">
                            {user.name}
                            {user.verified && <BadgeCheck className="h-4 w-4 text-primary-600 dark:text-primary-400 flex-shrink-0" />}
                          </div>
                          <div className="text-xs text-stone-500 truncate dark:text-stone-400">{user.email}</div>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-100 text-primary-900 border border-primary-300 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40 capitalize">
                            {user.verified ? 'Verified Student' : user.role || 'Student'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        {['admin', 'moderator'].includes(user.role) && (
                          <Link
                            to="/dashboard"
                            onClick={() => setOpenMenu(null)}
                            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
                          >
                            <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            Moderation Dashboard
                          </Link>
                        )}
                        <Link
                          to="/profile"
                          onClick={() => setOpenMenu(null)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
                        >
                          <User className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                          Manage your Profile
                        </Link>
                        <Link
                          to="/transactions"
                          onClick={() => setOpenMenu(null)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
                        >
                          <ArrowLeftRight className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                          My Transactions
                        </Link>
                        <Link
                          to="/support"
                          onClick={() => setOpenMenu(null)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
                        >
                          <LifeBuoy className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                          Help &amp; Support
                        </Link>
                        <Link
                          to="/profile?tab=wishlist"
                          onClick={() => setOpenMenu(null)}
                          className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
                        >
                          <span className="flex items-center gap-3">
                            <Heart className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                            Saved Wishlist
                          </span>
                          {wishlistCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-primary-100 text-primary-900 dark:bg-primary-500/20 dark:text-primary-300">
                              {wishlistCount}
                            </span>
                          )}
                        </Link>
                      </div>

                      <div className="pt-1.5 border-t border-stone-200 dark:border-stone-700">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu(null)
                            logout()
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
                        >
                          <LogOut className="h-4 w-4" />
                          Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="neo-btn-secondary px-3.5 py-1.5 text-sm">
                  Login
                </Link>
                <Link to="/register" className="neo-btn-primary px-3.5 py-1.5 text-sm">
                  Register
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            className="lg:hidden p-2 rounded-lg border-2 border-stone-900 text-stone-800 dark:border-stone-600 dark:text-stone-200"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t-2 border-stone-900 bg-white dark:bg-stone-900 dark:border-stone-700 max-h-[calc(100vh-4rem)] overflow-y-auto"
        >
          <div className="px-4 py-3 space-y-3">
            {user && (
              <div className="p-3 rounded-xl bg-stone-100 border-2 border-stone-900 flex items-center gap-3 dark:bg-stone-800 dark:border-stone-600">
                <div className="w-10 h-10 rounded-full bg-primary-100 border border-stone-900 flex items-center justify-center font-bold text-primary-800 dark:bg-primary-500/20 dark:text-primary-300">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-stone-900 truncate dark:text-stone-100">{user.name}</div>
                  <div className="text-xs text-stone-500 truncate dark:text-stone-400">{user.email}</div>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">Academics</div>
              {academicDomains.map((d) => (
                <Link
                  key={d._id || d.name}
                  to={getDomainLink(d)}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  {d.name}
                </Link>
              ))}
            </div>

            <div className="space-y-1">
              <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">Campus &amp; Non-Academic</div>
              {nonAcademicDomains.map((d) => (
                <Link
                  key={d._id || d.name}
                  to={getDomainLink(d)}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  {d.name}
                </Link>
              ))}
            </div>

            <div className="border-t border-stone-200 dark:border-stone-700 pt-2 space-y-1">
              <Link
                to="/requests"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
              >
                Requests
              </Link>
              <button
                type="button"
                onClick={toggleTheme}
                className="block w-full text-left px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
              >
                {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              </button>
            </div>

            {user ? (
              <div className="space-y-1.5 pt-1">
                <Link
                  to="/create-listing"
                  onClick={() => setMobileMenuOpen(false)}
                  className="neo-btn-primary w-full py-2 text-sm"
                >
                  + Post Resource
                </Link>
                <Link
                  to="/messages"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Messages {msgUnread > 0 && `(${msgUnread})`}
                </Link>
                <Link
                  to="/transactions"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Transactions
                </Link>
                <Link
                  to="/support"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Help &amp; Support
                </Link>
                {['admin', 'moderator'].includes(user.role) && (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-amber-700 hover:bg-stone-100 rounded-lg dark:text-amber-300 dark:hover:bg-stone-800"
                  >
                    Moderation Dashboard
                  </Link>
                )}
                <Link
                  to="/notifications"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Notifications {unreadCount > 0 && `(${unreadCount})`}
                </Link>
                <Link
                  to="/profile?tab=wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Wishlist {wishlistCount > 0 && `(${wishlistCount})`}
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 rounded-lg dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    logout()
                  }}
                  className="block w-full text-left px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 rounded-lg dark:text-red-400 dark:hover:bg-stone-800"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="neo-btn-secondary py-2 text-sm"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="neo-btn-primary py-2 text-sm"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}

export default Navbar
