import { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import toast from 'react-hot-toast'
import ListingCard from '../components/listings/ListingCard'
import ConfirmModal from '../components/modals/ConfirmModal'
import ErrorState from '../components/common/ErrorState'
import api from '../utils/api'
import { LISTING_TYPES, CONDITIONS } from '../utils/constants'

const PRICE_OPTIONS = [
  { label: 'Under ₹100', value: '100' },
  { label: 'Under ₹500', value: '500' },
  { label: 'Free', value: '0' },
]

function BrowseListings() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [pagination, setPagination] = useState({ totalPages: 1, currentPage: 1, total: 0 })
  const [showMobileFilters, setShowMobileFilters] = useState(false)
  const [domains, setDomains] = useState([])
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '')
  const [reserveTarget, setReserveTarget] = useState(null)
  const [reserving, setReserving] = useState(false)

  const activeType = searchParams.get('type') || ''
  const activeDomain = searchParams.get('domain') || ''
  const activeCondition = searchParams.get('condition') || ''
  const activeMaxPrice = searchParams.get('maxPrice') ?? ''
  const availableOnly = searchParams.get('status') !== 'all'

  useEffect(() => {
    fetchDomains()
  }, [])

  useEffect(() => {
    setSearchInput(searchParams.get('search') || '')
    fetchListings()
  }, [searchParams])

  const fetchDomains = async () => {
    try {
      const res = await api.get('/domains')
      if (Array.isArray(res.data)) setDomains(res.data)
    } catch (error) {
      console.error('Error fetching domains:', error)
    }
  }

  const fetchListings = async () => {
    setLoading(true)
    setError(false)
    try {
      const params = Object.fromEntries(searchParams)
      const res = await api.get('/listings', { params })
      setListings(res.data.listings)
      setPagination({
        totalPages: res.data.totalPages,
        currentPage: res.data.currentPage,
        total: res.data.total,
      })
    } catch (error) {
      console.error('Error fetching listings:', error)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  const updateParam = (key, value) => {
    const params = new URLSearchParams(searchParams)
    if (value !== '' && value !== null && value !== undefined) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    params.delete('page')
    setSearchParams(params)
  }

  const toggleParam = (key, value) => {
    const current = searchParams.get(key)
    updateParam(key, current === String(value) ? '' : String(value))
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    updateParam('search', searchInput.trim())
  }

  const clearFilters = () => {
    setSearchInput('')
    setSearchParams({})
    setShowMobileFilters(false)
  }

  const handlePageChange = (page) => {
    const params = new URLSearchParams(searchParams)
    params.set('page', page)
    setSearchParams(params)
  }

  const handleConfirmReserve = async () => {
    if (!reserveTarget) return
    setReserving(true)
    try {
      await api.post('/reservations', { listingId: reserveTarget._id, duration: '3' })
      toast.success('Item reserved for 3 days!')
      setReserveTarget(null)
      fetchListings()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to reserve item')
    } finally {
      setReserving(false)
    }
  }

  const activeDomainObj = domains.find((d) => String(d._id) === String(activeDomain))
  const hasAnyFilter =
    Boolean(activeType || activeDomain || activeCondition || activeMaxPrice !== '' || searchParams.get('search')) ||
    !availableOnly

  const renderSidebarContent = () => (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">Filters</h2>
        <button
          type="button"
          onClick={clearFilters}
          className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
        >
          Reset
        </button>
      </div>

      {/* Domain Checkboxes */}
      {domains.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Domain
          </div>
          <div className="space-y-1.5">
            {domains.map((d) => {
              const checked = String(activeDomain) === String(d._id)
              return (
                <label
                  key={d._id}
                  className="flex items-center gap-2.5 text-sm text-stone-700 cursor-pointer hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleParam('domain', d._id)}
                    className="h-4 w-4 rounded border-2 border-stone-900 text-primary-600 focus:ring-primary-500 dark:border-stone-500 dark:bg-stone-800"
                  />
                  <span className="truncate">{d.name}</span>
                </label>
              )
            })}
          </div>
        </div>
      )}

      {/* Condition Checkboxes */}
      <div className="space-y-2 pt-3 border-t border-stone-200 dark:border-stone-700">
        <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Condition
        </div>
        <div className="space-y-1.5">
          {CONDITIONS.slice(0, 4).map((c) => {
            const checked = activeCondition === c.value
            return (
              <label
                key={c.value}
                className="flex items-center gap-2.5 text-sm text-stone-700 cursor-pointer hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleParam('condition', c.value)}
                  className="h-4 w-4 rounded border-2 border-stone-900 text-primary-600 focus:ring-primary-500 dark:border-stone-500 dark:bg-stone-800"
                />
                <span>{c.label}</span>
              </label>
            )
          })}
        </div>
      </div>

      {/* Price Checkboxes */}
      <div className="space-y-2 pt-3 border-t border-stone-200 dark:border-stone-700">
        <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Price
        </div>
        <div className="space-y-1.5">
          {PRICE_OPTIONS.map((opt) => {
            const checked = activeMaxPrice === opt.value
            return (
              <label
                key={opt.value}
                className="flex items-center gap-2.5 text-sm text-stone-700 cursor-pointer hover:text-stone-900 dark:text-stone-300 dark:hover:text-white"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleParam('maxPrice', opt.value)}
                  className="h-4 w-4 rounded border-2 border-stone-900 text-primary-600 focus:ring-primary-500 dark:border-stone-500 dark:bg-stone-800"
                />
                <span>{opt.label}</span>
              </label>
            )
          })}
        </div>
      </div>

      {/* Availability Toggle */}
      <div className="space-y-2 pt-3 border-t border-stone-200 dark:border-stone-700">
        <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Availability
        </div>
        <div className="flex items-center gap-2.5 select-none">
          <button
            type="button"
            role="switch"
            aria-checked={availableOnly}
            aria-label="Available now only"
            onClick={() => updateParam('status', availableOnly ? 'all' : '')}
            className={`relative inline-flex h-5 w-9 items-center rounded-full border-2 border-stone-900 transition-colors dark:border-stone-500 ${
              availableOnly ? 'bg-primary-600' : 'bg-stone-300 dark:bg-stone-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white border border-stone-900 transition-transform ${
                availableOnly ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
          <span className="text-sm font-medium text-stone-700 dark:text-stone-300">Available Now</span>
        </div>
      </div>
    </div>
  )

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-4">
      {/* Minimal Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">
        <Link to="/browse" className="hover:text-primary-600 dark:hover:text-primary-400">
          Browse
        </Link>
        <span>/</span>
        <span className="text-stone-900 font-semibold dark:text-stone-100">
          {activeDomainObj ? activeDomainObj.name : 'All Items'}
        </span>
      </nav>

      {/* Search Bar + Sort Row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search listings"
            placeholder="Search listings, courses, tags, or #ece..."
            className="neo-input w-full pl-10 pr-4 py-2.5 text-sm"
          />
        </form>

        <div className="flex gap-2">
          <select
            value={searchParams.get('sort') || '-createdAt'}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort listings"
            className="neo-input px-3.5 py-2.5 text-sm font-medium flex-1 sm:w-44"
          >
            <option value="-createdAt">Newest first</option>
            <option value="createdAt">Oldest first</option>
            <option value="price">Price: Low to High</option>
            <option value="-price">Price: High to Low</option>
            <option value="-views">Most viewed</option>
          </select>

          <button
            type="button"
            onClick={() => setShowMobileFilters(!showMobileFilters)}
            className="lg:hidden neo-btn-secondary px-3.5 py-2.5 text-sm"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Type Filter Pills (with Neo-Campus shadow) + Results Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => updateParam('type', '')}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border-2 shadow-neo-sm dark:shadow-neo-dark-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all ${
              !activeType
                ? 'bg-primary-600 text-white border-stone-900 dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                : 'bg-white/85 backdrop-blur-sm text-stone-800 border-stone-900 hover:bg-stone-100/90 dark:bg-slate-800/80 dark:text-stone-200 dark:border-slate-700 dark:hover:bg-slate-700/90'
            }`}
          >
            All
          </button>
          {LISTING_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => updateParam('type', t.value)}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border-2 shadow-neo-sm dark:shadow-neo-dark-sm active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all ${
                activeType === t.value
                  ? 'bg-primary-600 text-white border-stone-900 dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                  : 'bg-white text-stone-800 border-stone-900 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-600 dark:hover:bg-stone-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <span className="text-xs sm:text-sm font-medium text-stone-500 dark:text-stone-400">
          {pagination.total} {pagination.total === 1 ? 'listing' : 'listings'} found
        </span>
      </div>

      {/* Mobile Filters Drawer */}
      {showMobileFilters && (
        <div className="lg:hidden neo-card p-5 relative">
          <button
            type="button"
            onClick={() => setShowMobileFilters(false)}
            className="absolute top-4 right-4 text-stone-500 hover:text-stone-900 dark:text-stone-400"
            aria-label="Close filters"
          >
            <X className="h-5 w-5" />
          </button>
          {renderSidebarContent()}
        </div>
      )}

      {/* Main Content: Visible Sidebar + 2-Col Item Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 neo-card p-5 sticky top-20">
          {renderSidebarContent()}
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="neo-card overflow-hidden animate-pulse">
                  <div className="h-44 bg-stone-200 dark:bg-stone-800" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-stone-200 rounded w-3/4 dark:bg-stone-800" />
                    <div className="h-4 bg-stone-200 rounded w-1/2 dark:bg-stone-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState
              title="Could not load listings"
              message="Check your connection and try again."
              onRetry={fetchListings}
            />
          ) : listings.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {listings.map((listing) => (
                  <ListingCard
                    key={listing._id}
                    listing={listing}
                    onReserve={(item) => setReserveTarget(item)}
                  />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-8">
                  {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`w-10 h-10 rounded-lg font-bold text-sm border-2 shadow-neo-sm dark:shadow-neo-dark-sm transition-all ${
                        page === Number(pagination.currentPage)
                          ? 'bg-primary-600 text-white border-stone-900 dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                          : 'bg-white border-stone-900 text-stone-700 hover:bg-stone-100 dark:bg-stone-800 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="neo-card text-center py-16 px-4 space-y-3">
              <Search className="h-14 w-14 text-stone-300 mx-auto dark:text-stone-600" />
              <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100">No listings found</h3>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                Try adjusting your filters or post a request if you need something specific.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                {hasAnyFilter && (
                  <button onClick={clearFilters} className="neo-btn-secondary px-4 py-2 text-sm">
                    Reset Filters
                  </button>
                )}
                <Link to="/create-request" className="neo-btn-primary px-4 py-2 text-sm">
                  Create Request
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(reserveTarget)}
        title="Confirm Reservation"
        message={
          reserveTarget
            ? `Reserve "${reserveTarget.title}" for 3 days? You can coordinate pickup in Messages right after.`
            : ''
        }
        confirmLabel="Reserve (3 Days)"
        variant="primary"
        loading={reserving}
        onConfirm={handleConfirmReserve}
        onCancel={() => setReserveTarget(null)}
      />
    </div>
  )
}

export default BrowseListings
