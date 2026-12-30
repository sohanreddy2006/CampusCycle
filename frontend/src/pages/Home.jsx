import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  Search,
  ArrowRight,
  BookOpen,
  Cpu,
  LampDesk,
  Bike,
  Layers,
  Plus,
  Sparkles,
  GraduationCap,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import api from '../utils/api'
import ListingCard from '../components/listings/ListingCard'
import ErrorState from '../components/common/ErrorState'
import { getTypeColor } from '../utils/helpers'

function getDomainVisual(name = '') {
  const lower = name.toLowerCase()
  if (lower.includes('academic') || lower.includes('book')) {
    return {
      icon: BookOpen,
      shortLabel: 'Academics',
      cardTint: 'bg-blue-50/70 dark:bg-blue-950/25',
      iconBox: 'bg-blue-100 text-blue-900 dark:bg-blue-500/20 dark:text-blue-300',
      watermark: 'text-blue-500/25 dark:text-blue-400/20',
      subtitle: 'Books, calculators, lab gear',
    }
  }
  if (lower.includes('project') || lower.includes('electronic') || lower.includes('lab')) {
    return {
      icon: Cpu,
      shortLabel: 'Lab & Electronics',
      cardTint: 'bg-teal-50/80 dark:bg-teal-950/25',
      iconBox: 'bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-300',
      watermark: 'text-teal-600/25 dark:text-teal-400/20',
      subtitle: 'Arduino, Raspberry Pi, sensors',
    }
  }
  if (lower.includes('hostel') || lower.includes('life')) {
    return {
      icon: LampDesk,
      shortLabel: 'Hostel Essentials',
      cardTint: 'bg-rose-50/70 dark:bg-rose-950/25',
      iconBox: 'bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-300',
      watermark: 'text-rose-500/25 dark:text-rose-400/20',
      subtitle: 'Furniture, lamps, room gear',
    }
  }
  if (lower.includes('sport') || lower.includes('cycle') || lower.includes('fitness')) {
    return {
      icon: Bike,
      shortLabel: 'Cycles & Sports',
      cardTint: 'bg-emerald-50/70 dark:bg-emerald-950/25',
      iconBox: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300',
      watermark: 'text-emerald-600/25 dark:text-emerald-400/20',
      subtitle: 'Cycles, rackets, fitness gear',
    }
  }
  return {
    icon: Layers,
    shortLabel: 'Other Resources',
    cardTint: 'bg-amber-50/70 dark:bg-amber-950/25',
    iconBox: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300',
    watermark: 'text-amber-600/25 dark:text-amber-400/20',
    subtitle: 'Stationery, notes, misc',
  }
}

const fallbackDomains = [
  { name: 'Academics', search: 'Academics' },
  { name: 'Projects & Electronics', search: 'Electronics' },
  { name: 'Hostel & Campus Life', search: 'Hostel' },
  { name: 'Sports & Fitness', search: 'Cycle' },
  { name: 'Other Student Resources', search: '' },
]

function Home() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [heroSearch, setHeroSearch] = useState('')
  const [domains, setDomains] = useState([])
  const [recentListings, setRecentListings] = useState([])
  const [recentRequests, setRecentRequests] = useState([])
  const [loadingFeed, setLoadingFeed] = useState(true)
  const [feedError, setFeedError] = useState(false)

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true)
    setFeedError(false)
    const [domRes, listRes, reqRes] = await Promise.allSettled([
      api.get('/domains'),
      api.get('/listings', { params: { limit: 4, sort: '-createdAt' } }),
      api.get('/requests', { params: { limit: 2 } }),
    ])
    if (domRes.status === 'fulfilled' && Array.isArray(domRes.value.data)) {
      setDomains(domRes.value.data)
    }
    if (listRes.status === 'fulfilled' && Array.isArray(listRes.value.data?.listings)) {
      setRecentListings(listRes.value.data.listings.slice(0, 4))
    }
    if (reqRes.status === 'fulfilled' && Array.isArray(reqRes.value.data?.requests)) {
      setRecentRequests(reqRes.value.data.requests.slice(0, 2))
    }
    if (listRes.status === 'rejected' || reqRes.status === 'rejected') {
      setFeedError(true)
    }
    setLoadingFeed(false)
  }, [])

  useEffect(() => {
    loadFeed()
  }, [loadFeed])

  const handleHeroSearch = (e) => {
    e.preventDefault()
    const q = heroSearch.trim()
    navigate(q ? `/browse?search=${encodeURIComponent(q)}` : '/browse')
  }

  const domainCards = (domains.length > 0 ? domains.slice(0, 5) : fallbackDomains).map((d) => {
    const visual = getDomainVisual(d.name)
    return {
      id: d._id || d.name,
      name: d.name,
      shortLabel: visual.shortLabel,
      description: d.description || visual.subtitle,
      icon: visual.icon,
      cardTint: visual.cardTint,
      iconBox: visual.iconBox,
      watermark: visual.watermark,
      to: d._id
        ? `/browse?domain=${encodeURIComponent(d._id)}`
        : d.search
          ? `/browse?search=${encodeURIComponent(d.search)}`
          : '/browse',
    }
  })

  return (
    <div className="space-y-12 pb-8">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 pt-6">
        <div className="neo-card relative overflow-hidden bg-gradient-to-br from-teal-50 via-white to-amber-50 dark:from-teal-950/30 dark:via-stone-900 dark:to-amber-950/25">
          {/* Campus Watercolor Background (Light Mode) */}
          <img
            src="/hero-campus-bg.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none opacity-95 dark:hidden"
          />
          {/* Campus Twilight Background (Dark Mode) */}
          <img
            src="/hero-campus-bg-dark.jpg"
            alt=""
            aria-hidden="true"
            className="hidden dark:block absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none opacity-95"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-white/30 via-white/15 to-white/35 dark:from-stone-950/25 dark:via-stone-950/15 dark:to-stone-950/35 pointer-events-none"
          />

          <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-12 max-w-4xl mx-auto text-center space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-white border-2 border-stone-900 shadow-neo-sm text-stone-900 dark:bg-stone-800 dark:border-stone-600 dark:text-primary-300">
              <GraduationCap className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
              Verified University Campus Exchange
            </span>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Share, Rent &amp; Reuse Across{' '}
              <span className="text-primary-600 dark:text-primary-400">Campus</span>
            </h1>

            <p className="text-sm sm:text-base text-stone-600 max-w-2xl mx-auto dark:text-stone-300">
              Find the item you need first—then buy, rent, borrow, or claim it from verified students on campus.
            </p>

            {/* Instant Hero Search */}
            <form onSubmit={handleHeroSearch} className="max-w-2xl mx-auto flex flex-col sm:flex-row gap-2.5 pt-1">
              <div className="relative flex-1">
                <Search className="h-5 w-5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  aria-label="Search campus listings"
                  placeholder="Try 'Arduino', 'Calculator', or 'Hero Cycle'..."
                  className="neo-input w-full pl-11 pr-4 py-3 text-sm sm:text-base"
                />
              </div>
              <button type="submit" className="neo-btn-primary px-6 py-3 text-sm sm:text-base">
                Search Campus
              </button>
            </form>

            {/* Domain Quick Pills (Product-first, matching image) */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {domainCards.map((dom) => {
                const Icon = dom.icon
                return (
                  <Link
                    key={dom.id}
                    to={dom.to}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white text-stone-800 border-2 border-stone-900 shadow-neo-sm hover:bg-primary-50 hover:-translate-y-0.5 transition-all dark:bg-stone-800 dark:text-stone-200 dark:border-stone-600 dark:hover:bg-stone-700"
                  >
                    <Icon className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
                    {dom.shortLabel}
                  </Link>
                )
              })}
            </div>

            {!user && (
              <div className="pt-2 flex justify-center gap-3">
                <Link to="/register" className="neo-btn-secondary px-5 py-2 text-sm">
                  Join with University Email
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Browse by Domain (Matched Neo-Campus Vector Icons) */}
      <section className="max-w-7xl mx-auto px-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">Browse by Domain</h2>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
              Jump directly into academic or hostel categories
            </p>
          </div>
          <Link to="/browse" className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400 flex items-center gap-1">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {domainCards.map((domain) => {
            const IconComp = domain.icon
            return (
              <Link
                key={domain.id}
                to={domain.to}
                className={`neo-card-interactive p-4 relative overflow-hidden flex items-center justify-between gap-3 ${domain.cardTint}`}
              >
                <div className="space-y-2 relative z-10 min-w-0">
                  <div className={`w-10 h-10 rounded-lg border-2 border-stone-900 flex items-center justify-center dark:border-stone-600 ${domain.iconBox}`}>
                    <IconComp className="h-5 w-5" strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-stone-900 leading-snug dark:text-stone-100">
                      {domain.name}
                    </h3>
                    <p className="text-xs text-stone-600 mt-0.5 line-clamp-1 dark:text-stone-400">
                      {domain.description}
                    </p>
                  </div>
                </div>

                <IconComp
                  className={`h-14 w-14 flex-shrink-0 -mr-1 ${domain.watermark}`}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </Link>
            )
          })}
        </div>
      </section>

      {/* Latest on Campus */}
      <section className="max-w-7xl mx-auto px-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">Latest on Campus</h2>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
              Recently listed resources from verified students
            </p>
          </div>
          <Link to="/browse" className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400 flex items-center gap-1">
            Browse all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingFeed ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="neo-card overflow-hidden animate-pulse">
                <div className="h-44 bg-stone-200 dark:bg-stone-800" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 bg-stone-200 rounded w-3/4 dark:bg-stone-800" />
                  <div className="h-3 bg-stone-200 rounded w-1/2 dark:bg-stone-800" />
                </div>
              </div>
            ))}
          </div>
        ) : feedError ? (
          <ErrorState
            title="Could not load the latest campus activity"
            message="Check your connection and try again."
            onRetry={loadFeed}
          />
        ) : recentListings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentListings.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="neo-card p-8 text-center space-y-3">
            <Sparkles className="h-10 w-10 text-primary-600 mx-auto dark:text-primary-400" />
            <p className="text-stone-600 dark:text-stone-300 font-medium">
              No listings posted yet — be the first to share a resource!
            </p>
            <Link to="/create-listing" className="neo-btn-primary px-4 py-2 text-sm">
              <Plus className="h-4 w-4" />
              Post First Listing
            </Link>
          </div>
        )}
      </section>

      {/* Students Looking For (Compact Item-First Strip, no description) */}
      {recentRequests.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                Students Looking For
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
                Unmet demand you might already have in your hostel room
              </p>
            </div>
            <Link to="/create-request" className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400">
              + Post Request
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentRequests.map((request) => (
              <div
                key={request._id}
                className="neo-card p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getTypeColor(request.type)}`}>
                      {request.type.charAt(0).toUpperCase() + request.type.slice(1)}
                    </span>
                    <span className="text-xs text-stone-400 dark:text-stone-500">
                      {formatDistanceToNow(new Date(request.createdAt), { addSuffix: true })}
                    </span>
                  </div>

                  <Link
                    to={`/request/${request._id}`}
                    className="block font-display font-bold text-stone-900 truncate hover:text-primary-600 dark:text-stone-100 dark:hover:text-primary-400"
                  >
                    {request.title}
                  </Link>

                  <div className="text-xs text-stone-500 truncate dark:text-stone-400">
                    Requested by {request.requester?.name || 'Student'}
                    {request.tags?.length > 0 && (
                      <span className="ml-2 text-primary-700 font-medium dark:text-primary-400">
                        {request.tags.slice(0, 2).map((t) => `#${t}`).join(' ')}
                      </span>
                    )}
                  </div>
                </div>

                <Link
                  to={`/request/${request._id}`}
                  className="neo-btn-primary px-3.5 py-2 text-xs flex-shrink-0"
                >
                  I Have This
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default Home
