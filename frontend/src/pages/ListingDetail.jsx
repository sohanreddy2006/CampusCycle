import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  MapPin,
  BadgeCheck,
  Heart,
  MessageCircle,
  Calendar,
  Tag,
  ChevronLeft,
  ChevronRight,
  Edit,
  Trash2,
  Clock,
  XCircle,
  Share2,
  Maximize2,
  X,
  Package,
  ArrowRight,
  ShieldCheck,
  Flag,
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { formatDate, formatRupees, getStatusColor, getTypeColor } from '../utils/helpers'
import TagFollowButton from '../components/tags/TagFollowButton'
import ConfirmModal from '../components/modals/ConfirmModal'
import ReportModal from '../components/modals/ReportModal'
import ErrorState from '../components/common/ErrorState'
import { useEscapeKey } from '../hooks/useEscapeKey'

function ListingDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [listing, setListing] = useState(null)
  const [relatedListings, setRelatedListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [currentPhoto, setCurrentPhoto] = useState(0)
  const [descExpanded, setDescExpanded] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [wishlist, setWishlist] = useState(false)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [confirmState, setConfirmState] = useState(null) // 'delete' | 'cancel_reservation' | null
  const [reportOpen, setReportOpen] = useState(false)

  useEscapeKey(() => setLightboxOpen(false), lightboxOpen)

  useEffect(() => {
    setCurrentPhoto(0)
    setDescExpanded(false)
    setRelatedListings([])
    fetchListing()
  }, [id])

  const fetchListing = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await api.get(`/listings/${id}`)
      const data = res.data
      setListing(data)
      if (typeof data.isWishlisted === 'boolean') {
        setWishlist(data.isWishlisted)
      }

      const domainId = data.domain?._id || data.domain
      if (domainId) {
        try {
          const relRes = await api.get('/listings', { params: { domain: domainId, limit: 6 } })
          const items = Array.isArray(relRes.data?.listings) ? relRes.data.listings : []
          setRelatedListings(items.filter((item) => item._id !== data._id).slice(0, 4))
        } catch {
          // non-blocking
        }
      }
    } catch (error) {
      const status = error.response?.status
      setListing(null)
      setLoadError(
        status === 404
          ? 'This listing may have been removed or is no longer available.'
          : 'Could not load this listing. Check your connection and try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    setDeleteLoading(true)
    try {
      await api.delete(`/listings/${listing._id}`)
      toast.success('Listing deleted')
      setConfirmState(null)
      navigate('/')
    } catch (error) {
      toast.error('Failed to delete listing')
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleStatusChange = async (status) => {
    try {
      const res = await api.put(`/listings/${listing._id}/status`, { status })
      setListing(res.data)
      toast.success(`Listing marked as ${status}`)
    } catch (error) {
      toast.error('Failed to update status')
    }
  }

  const handleWishlist = async () => {
    try {
      const res = await api.post(`/users/wishlist/${listing._id}`)
      setWishlist(res.data.added)
      const count = Array.isArray(res.data.wishlist) ? res.data.wishlist.length : undefined
      window.dispatchEvent(new CustomEvent('wishlist:changed', { detail: { count } }))
      toast.success(res.data.added ? 'Added to wishlist' : 'Removed from wishlist')
    } catch (error) {
      toast.error('Please login to use wishlist')
    }
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success('Listing link copied!')
    } catch {
      toast.error('Could not copy link')
    }
  }

  const handleReserve = async () => {
    if (!user) {
      toast.error('Please login to reserve')
      return
    }
    try {
      await api.post('/reservations', { listingId: listing._id, duration: '3' })
      toast.success('Item reserved! You have 3 days to complete the exchange.')
      fetchListing()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to reserve')
    }
  }

  const handleCancelReservation = async () => {
    setCancelLoading(true)
    try {
      const reservationsRes = await api.get(`/reservations/listing/${listing._id}`)
      const reservation = reservationsRes.data.find((r) => r.status === 'active' || r.status === 'pending')
      if (reservation) {
        await api.put(`/reservations/${reservation._id}/cancel`)
        toast.success('Reservation cancelled')
        setConfirmState(null)
        fetchListing()
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to cancel reservation')
    } finally {
      setCancelLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!listing) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 space-y-4">
        <ErrorState
          title="Listing unavailable"
          message={loadError || 'This listing could not be loaded.'}
          onRetry={fetchListing}
        />
        <div className="text-center">
          <Link to="/browse" className="text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400">
            Browse other listings
          </Link>
        </div>
      </div>
    )
  }

  const isOwner = user && listing.owner?._id === user._id
  const isReservedByUser =
    user && listing.reservedBy && (listing.reservedBy._id === user._id || listing.reservedBy === user._id)
  const hasLongDescription = (listing.description?.length || 0) > 180
  const domainId = listing.domain?._id || listing.domain
  const tagRefByName = Object.fromEntries((listing.tagRefs || []).map((t) => [t.name, t]))
  const slugForTag = (tag, tagRef) =>
    tagRef?.slug || String(tag).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

  return (
    <div className="max-w-5xl mx-auto py-6 px-4 space-y-5">
      {/* Breadcrumb + Share */}
      <div className="flex items-center justify-between gap-3">
        <nav className="flex items-center gap-1.5 text-sm text-stone-500 min-w-0 dark:text-stone-400">
          <Link to="/browse" className="hover:text-primary-600 font-medium dark:hover:text-primary-400">
            Browse
          </Link>
          <span>/</span>
          {listing.domain?.name && (
            <>
              <Link
                to={`/browse?domain=${encodeURIComponent(domainId)}`}
                className="hover:text-primary-600 truncate dark:hover:text-primary-400"
              >
                {listing.domain.name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-stone-900 font-semibold truncate dark:text-stone-100">{listing.title}</span>
        </nav>

        <div className="flex items-center gap-2 flex-shrink-0">
          {user && !isOwner && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="neo-btn-secondary px-3 py-1.5 text-xs text-red-700 dark:text-red-400"
            >
              <Flag className="h-3.5 w-3.5" />
              Report
            </button>
          )}
          <button type="button" onClick={handleShare} className="neo-btn-secondary px-3 py-1.5 text-xs">
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Photos */}
        <div className="lg:col-span-6 flex flex-col">
          <div className="neo-card aspect-[4/3] lg:aspect-auto lg:flex-1 min-h-[260px] lg:min-h-[320px] relative overflow-hidden bg-stone-100 dark:bg-slate-800">
            {listing.photos?.length > 0 ? (
              <>
                <img
                  src={listing.photos[currentPhoto]}
                  alt={listing.title}
                  onClick={() => setLightboxOpen(true)}
                  className="w-full h-full object-cover cursor-zoom-in"
                />
                {listing.photos.length > 1 && (
                  <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-950/75 text-white">
                    Photo {currentPhoto + 1} / {listing.photos.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-3 right-3 p-1.5 rounded-lg bg-white/90 border-2 border-stone-900 shadow-neo-sm text-stone-900 hover:bg-white dark:bg-slate-900/90 dark:border-slate-600 dark:text-stone-100"
                  aria-label="Zoom image"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                {listing.photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCurrentPhoto((prev) => (prev > 0 ? prev - 1 : listing.photos.length - 1))}
                      aria-label="Previous photo"
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 bg-white/90 border-2 border-stone-900 rounded-full hover:bg-white dark:bg-slate-800/90 dark:border-slate-600"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentPhoto((prev) => (prev < listing.photos.length - 1 ? prev + 1 : 0))}
                      aria-label="Next photo"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 bg-white/90 border-2 border-stone-900 rounded-full hover:bg-white dark:bg-slate-800/90 dark:border-slate-600"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-stone-300 dark:text-stone-600">
                <Package className="h-20 w-20" strokeWidth={1.25} />
              </div>
            )}
          </div>

          {listing.photos?.length > 1 && (
            <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
              {listing.photos.map((photo, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setCurrentPhoto(i)}
                  aria-label={`View photo ${i + 1} of ${listing.photos.length}`}
                  aria-current={i === currentPhoto ? 'true' : undefined}
                  className={`w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-all ${
                    i === currentPhoto
                      ? 'border-primary-600 shadow-neo-sm dark:border-primary-400'
                      : 'border-stone-300 opacity-65 hover:opacity-100 dark:border-slate-700'
                  }`}
                >
                  <img src={photo} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details Card */}
        <div className="lg:col-span-6 neo-card p-4 sm:p-5 space-y-3 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getTypeColor(listing.type)}`}>
                  {listing.type.charAt(0).toUpperCase() + listing.type.slice(1)}
                </span>
                <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getStatusColor(listing.status)}`}>
                  {listing.status.charAt(0).toUpperCase() + listing.status.slice(1)}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">{listing.title}</h1>
            </div>

            {user && !isOwner && (
              <button
                type="button"
                onClick={handleWishlist}
                aria-pressed={wishlist}
                className={`p-2 rounded-lg border-2 transition-all ${
                  wishlist
                    ? 'bg-red-50 border-stone-900 text-red-600 shadow-neo-sm dark:bg-red-900/30 dark:border-red-500 dark:text-red-400'
                    : 'border-stone-900 text-stone-600 hover:bg-stone-100 dark:border-slate-600 dark:text-stone-300 dark:hover:bg-slate-800'
                }`}
                aria-label="Toggle wishlist"
              >
                <Heart className={`h-4 w-4 ${wishlist ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>

          <div className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
            {listing.type === 'donate' ? (
              <span className="text-primary-600 dark:text-primary-400">Free</span>
            ) : listing.type === 'rent' ? (
              <span className="text-primary-600 dark:text-primary-400">
                {formatRupees(listing.rentPrice || listing.price)}
                <span className="text-sm font-medium text-stone-500 dark:text-stone-400">/day</span>
              </span>
            ) : listing.type === 'lend' ? (
              <span className="text-primary-600 dark:text-primary-400">Available to Lend</span>
            ) : (
              <span className="text-primary-600 dark:text-primary-400">{formatRupees(listing.price)}</span>
            )}
          </div>

          {listing.description && (
            <div className="space-y-1">
              <p
                className={`text-sm text-stone-600 whitespace-pre-wrap leading-relaxed dark:text-stone-300 ${
                  !descExpanded && hasLongDescription ? 'line-clamp-3' : ''
                }`}
              >
                {listing.description}
              </p>
              {hasLongDescription && (
                <button
                  type="button"
                  onClick={() => setDescExpanded((prev) => !prev)}
                  className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  {descExpanded ? 'Show less' : 'more...'}
                </button>
              )}
            </div>
          )}

          <div className={`grid gap-2.5 ${listing.location ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div className="p-2.5 rounded-lg bg-stone-100/80 border border-stone-300 dark:bg-slate-800/70 dark:border-slate-700">
              <div className="text-xs text-stone-500 dark:text-stone-400">Listed</div>
              <div className="text-sm font-semibold text-stone-900 flex items-center gap-1.5 mt-0.5 dark:text-stone-100">
                <Calendar className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
                {formatDate(listing.createdAt)}
              </div>
            </div>
            {listing.location && (
              <div className="p-2.5 rounded-lg bg-stone-100/80 border border-stone-300 dark:bg-slate-800/70 dark:border-slate-700">
                <div className="text-xs text-stone-500 dark:text-stone-400">Campus Pickup</div>
                <div className="text-sm font-semibold text-stone-900 flex items-center gap-1.5 mt-0.5 dark:text-stone-100 truncate">
                  <MapPin className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400 flex-shrink-0" />
                  <span className="truncate">{listing.location}</span>
                </div>
              </div>
            )}
          </div>

          {listing.deposit > 0 && (
            <div className="bg-amber-50 border-2 border-stone-900 rounded-lg p-3 dark:bg-amber-900/20 dark:border-amber-500/40">
              <p className="text-sm text-amber-900 dark:text-amber-200">
                <strong>Refundable deposit required:</strong> {formatRupees(listing.deposit)}
              </p>
            </div>
          )}

          {/* Owner Info */}
          <div className="bg-stone-100/80 border-2 border-stone-900 rounded-xl p-3 dark:bg-slate-800/80 dark:border-slate-700">
            <div className="flex items-center justify-between gap-3">
              <Link to={`/user/${listing.owner?._id}`} className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-primary-100 border-2 border-stone-900 flex items-center justify-center flex-shrink-0 dark:bg-primary-500/20 dark:border-slate-600">
                  {listing.owner?.avatar ? (
                    <img src={listing.owner.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <span className="text-sm text-primary-800 font-bold dark:text-primary-300">
                      {listing.owner?.name?.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900 flex items-center gap-1 truncate dark:text-stone-100">
                    {listing.owner?.name}
                    {listing.owner?.verified && <BadgeCheck className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400 flex-shrink-0" />}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    ★{' '}
                    {listing.owner?.reputation?.rating > 0
                      ? (listing.owner.reputation.rating / listing.owner.reputation.totalRatings).toFixed(1)
                      : 'New seller'}
                  </p>
                </div>
              </Link>

              <Link
                to={`/user/${listing.owner?._id}`}
                className="text-xs font-semibold text-primary-600 hover:underline flex-shrink-0 dark:text-primary-400"
              >
                View Profile
              </Link>
            </div>
          </div>

          {/* Reserve & Message Actions for non-owners */}
          {!isOwner && user && (
            <div className={`grid gap-2.5 ${listing.status === 'available' && listing.type !== 'donate' ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {listing.status === 'available' && listing.type !== 'donate' && (
                <button type="button" onClick={handleReserve} className="neo-btn-primary py-2.5 px-3 text-sm">
                  <Clock className="h-4 w-4" />
                  Reserve (3 Days)
                </button>
              )}
              <Link
                to={`/messages?user=${listing.owner?._id}&listing=${listing._id}`}
                className="neo-btn-secondary py-2.5 px-3 text-sm"
              >
                <MessageCircle className="h-4 w-4" />
                Message Seller
              </Link>
            </div>
          )}

          {/* Reservation Status */}
          {listing.status === 'reserved' && (
            <div className="bg-amber-50 border-2 border-stone-900 rounded-xl p-4 space-y-3 dark:bg-amber-900/20 dark:border-amber-500/40">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-700 dark:text-amber-300" />
                <span className="font-bold text-amber-900 dark:text-amber-200">This item is currently reserved</span>
              </div>
              {listing.reservedUntil && (
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  Reserved until {formatDate(listing.reservedUntil)}
                </p>
              )}
              {listing.reservedBy && (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-amber-200 border border-stone-900 flex items-center justify-center">
                      {listing.reservedBy.avatar ? (
                        <img src={listing.reservedBy.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <span className="text-sm text-amber-900 font-bold">
                          {listing.reservedBy.name?.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-amber-900 dark:text-amber-200">
                      Reserved by <strong>{listing.reservedBy.name}</strong>
                    </span>
                  </div>
                  {isOwner && (
                    <Link
                      to={`/messages?user=${listing.reservedBy._id}&listing=${listing._id}`}
                      className="neo-btn-secondary px-3 py-1 text-xs"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Message
                    </Link>
                  )}
                </div>
              )}
              {isReservedByUser && (
                <button
                  type="button"
                  onClick={() => setConfirmState('cancel_reservation')}
                  disabled={cancelLoading}
                  className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-red-100 border-2 border-stone-900 text-red-800 rounded-lg text-sm font-semibold hover:bg-red-200 disabled:opacity-50 dark:bg-red-900/40 dark:border-red-500/50 dark:text-red-300"
                >
                  <XCircle className="h-4 w-4" />
                  {cancelLoading ? 'Cancelling...' : 'Cancel Reservation'}
                </button>
              )}
            </div>
          )}

          {/* Owner Actions */}
          {isOwner && (
            <div className="bg-primary-50 border-2 border-stone-900 rounded-xl p-4 space-y-3 dark:bg-primary-950/30 dark:border-primary-500/40">
              <h3 className="font-bold text-stone-900 dark:text-stone-100">Manage Listing</h3>
              <div className="flex flex-wrap gap-2">
                <Link to={`/edit-listing/${listing._id}`} className="neo-btn-secondary px-3 py-2 text-sm">
                  <Edit className="h-4 w-4" />
                  Edit
                </Link>
                {listing.status === 'available' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStatusChange('sold')}
                      className="neo-btn-primary px-3 py-2 text-sm"
                    >
                      Mark as Sold
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange('reserved')}
                      className="px-3 py-2 bg-amber-400 text-stone-900 border-2 border-stone-900 shadow-neo-sm rounded-lg text-sm font-semibold hover:bg-amber-300 dark:bg-amber-400/90 dark:text-stone-950 dark:border-amber-300"
                    >
                      Mark as Reserved
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmState('delete')}
                  className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white border-2 border-stone-900 shadow-neo-sm rounded-lg text-sm font-semibold hover:bg-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            </div>
          )}

          {/* Tags */}
          {listing.tags?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2 dark:text-stone-400">
                Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {listing.tags.map((tag, i) => {
                  const tagRef = tagRefByName[tag]
                  return (
                    <div key={i} className="flex items-center gap-1">
                      <Link
                        to={`/tag/${slugForTag(tag, tagRef)}`}
                        className="flex items-center gap-1 bg-primary-100 text-primary-900 border border-primary-300 px-3 py-1 rounded-full text-xs font-semibold hover:bg-primary-200 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40"
                      >
                        <Tag className="h-3 w-3" />
                        {tag}
                      </Link>
                      {user && tagRef && <TagFollowButton tag={tagRef} />}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Campus Safety Tip */}
      <div className="bg-amber-50/90 border-2 border-stone-900 rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm text-amber-950 shadow-neo-sm dark:bg-amber-950/30 dark:border-amber-500/40 dark:text-amber-200">
        <ShieldCheck className="h-4 w-4 text-amber-700 dark:text-amber-400 flex-shrink-0" />
        <span>
          <strong>Campus Safety Tip:</strong> Always meet in public campus areas (Hostel Common Room, Library, or Canteen) to inspect and exchange items.
        </span>
      </div>

      {/* Recommendations Section (Same Domain) */}
      {relatedListings.length > 0 && (
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
              Similar Items {listing.domain?.name ? `in ${listing.domain.name}` : 'on Campus'}
            </h2>
            <Link
              to={domainId ? `/browse?domain=${encodeURIComponent(domainId)}` : '/browse'}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary-600 hover:underline dark:text-primary-400"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {relatedListings.map((item) => (
              <Link
                key={item._id}
                to={`/listing/${item._id}`}
                className="neo-card-interactive p-3 flex items-center gap-3 min-w-0"
              >
                <div className="w-14 h-14 rounded-lg bg-stone-100 border border-stone-300 overflow-hidden flex items-center justify-center flex-shrink-0 dark:bg-slate-800 dark:border-slate-700">
                  {item.photos?.[0] ? (
                    <img src={item.photos[0]} alt={item.title} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="h-6 w-6 text-stone-400 dark:text-stone-500" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <h3 className="text-sm font-bold text-stone-900 truncate dark:text-stone-100">
                    {item.title}
                  </h3>
                  <div className="text-xs font-extrabold text-primary-600 dark:text-primary-400">
                    {item.type === 'donate'
                      ? 'Free'
                      : item.type === 'lend'
                        ? 'Free Lend'
                        : item.type === 'rent'
                          ? `${formatRupees(item.rentPrice || item.price)}/day`
                          : formatRupees(item.price)}
                  </div>
                  {item.location && (
                    <div className="text-[11px] text-stone-500 flex items-center gap-1 truncate dark:text-stone-400">
                      <MapPin className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </div>
                  )}
                </div>

                <span className="neo-btn-secondary px-2.5 py-1 text-xs flex-shrink-0">
                  View
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Image Lightbox */}
      {lightboxOpen && listing.photos?.[currentPhoto] && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Photo ${currentPhoto + 1} of ${listing.photos.length}: ${listing.title}`}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-lg bg-white border-2 border-stone-900 text-stone-900 dark:bg-slate-800 dark:border-slate-600 dark:text-stone-100"
            aria-label="Close photo viewer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <img
            src={listing.photos[currentPhoto]}
            alt={listing.title}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-xl border-2 border-stone-700 object-contain"
          />
        </div>
      )}

      {/* Confirm Modals */}
      <ConfirmModal
        isOpen={confirmState === 'delete'}
        title="Delete Listing"
        message={`Are you sure you want to permanently delete "${listing.title}"?`}
        confirmLabel="Delete Listing"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setConfirmState(null)}
      />
      <ConfirmModal
        isOpen={confirmState === 'cancel_reservation'}
        title="Cancel Reservation"
        message="Are you sure you want to release your reservation on this item?"
        confirmLabel="Cancel Reservation"
        loading={cancelLoading}
        onConfirm={handleCancelReservation}
        onCancel={() => setConfirmState(null)}
      />

      {reportOpen && (
        <ReportModal
          type="listing"
          targetId={listing._id}
          targetLabel={listing.title}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  )
}

export default ListingDetail
