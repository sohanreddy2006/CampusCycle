import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  Calendar,
  BadgeCheck,
  Tag,
  ArrowLeft,
  Trash2,
  CircleCheckBig,
  Handshake,
  RotateCcw,
  Package,
  Sparkles,
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { formatDate, formatRupees, getStatusColor, getTypeColor } from '../utils/helpers'
import ConfirmModal from '../components/modals/ConfirmModal'

const errorMessage = (error, fallback) => error?.response?.data?.message || fallback

const listingPriceLabel = (listing) => {
  if (listing.type === 'donate') return 'Free'
  if (listing.type === 'lend') return 'Free Lend'
  if (listing.type === 'rent') return `${formatRupees(listing.rentPrice || listing.price)}/day`
  return formatRupees(listing.price)
}

function RequestDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [request, setRequest] = useState(null)
  const [matches, setMatches] = useState([])
  const [matchesLoading, setMatchesLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)

  useEffect(() => {
    setLoading(true)
    setMatchesLoading(true)
    setMatches([])
    fetchRequest()
    fetchMatches()
  }, [id])

  const fetchRequest = async () => {
    try {
      const res = await api.get(`/requests/${id}`)
      setRequest(res.data)
    } catch (error) {
      toast.error('Request not found')
      navigate('/requests')
    } finally {
      setLoading(false)
    }
  }

  const fetchMatches = async () => {
    try {
      const res = await api.get(`/requests/${id}/matches`)
      setMatches(res.data?.matches || [])
    } catch (error) {
      setMatches([])
    } finally {
      setMatchesLoading(false)
    }
  }

  const handleDelete = async () => {
    setDeleteLoading(true)
    try {
      await api.delete(`/requests/${request._id}`)
      toast.success('Request deleted')
      setShowDeleteModal(false)
      navigate('/requests')
    } catch (error) {
      toast.error(errorMessage(error, 'Failed to delete request'))
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleFulfill = async () => {
    setActionLoading('fulfill')
    try {
      const res = await api.put(`/requests/${request._id}/fulfill`, {})
      setRequest(res.data)
      toast.success('Request marked as fulfilled!')
      await fetchMatches()
    } catch (error) {
      toast.error(errorMessage(error, 'Failed to fulfill request'))
    } finally {
      setActionLoading(null)
    }
  }

  const handleMatch = async (listingId) => {
    setActionLoading(`match:${listingId}`)
    try {
      const res = await api.put(`/requests/${request._id}/match`, { listingId })
      setRequest(res.data)
      toast.success('Matched with listing! The owner has been notified.')
      await fetchMatches()
    } catch (error) {
      toast.error(errorMessage(error, 'Failed to match with this listing'))
    } finally {
      setActionLoading(null)
    }
  }

  const handleUnmatch = async () => {
    setActionLoading('unmatch')
    try {
      const res = await api.put(`/requests/${request._id}/unmatch`)
      setRequest(res.data)
      toast.success('Request reopened for matching')
      await fetchMatches()
    } catch (error) {
      toast.error(errorMessage(error, 'Failed to reopen request'))
    } finally {
      setActionLoading(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!request) return null

  const isOwner = user && request.requester?._id === user._id
  const canMatch = isOwner && ['active', 'matched'].includes(request.status)
  const canManage = isOwner && ['active', 'matched', 'fulfilled'].includes(request.status)
  const showMatches = ['active', 'matched'].includes(request.status)
  const matchedListingId = request.matchedListing?._id || null

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-5">
      <button
        onClick={() => navigate(-1)}
        className="neo-btn-secondary px-3.5 py-1.5 text-xs"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Requests
      </button>

      <div className="neo-card overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-100 via-stone-50 to-teal-100 p-6 border-b-2 border-stone-900 dark:from-amber-950/30 dark:via-stone-900 dark:to-teal-950/30 dark:border-stone-700">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className={`px-3 py-0.5 text-xs font-bold rounded-full ${getTypeColor(request.type)}`}>
              {request.type.charAt(0).toUpperCase() + request.type.slice(1)}
            </span>
            <span className={`px-3 py-0.5 text-xs font-bold rounded-full ${getStatusColor(request.status)}`}>
              {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">{request.title}</h1>
        </div>

        <div className="p-6 space-y-6">
          {request.description && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1.5 dark:text-stone-400">
                Description
              </h3>
              <p className="text-stone-700 whitespace-pre-wrap dark:text-stone-300">{request.description}</p>
            </div>
          )}

          {/* Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-stone-100 border border-stone-300 flex items-center gap-2 text-sm text-stone-700 dark:bg-stone-800 dark:border-stone-700 dark:text-stone-300">
              <Calendar className="h-4 w-4 text-primary-600 dark:text-primary-400" />
              {request.requiredDate ? `Needed by ${formatDate(request.requiredDate)}` : 'No deadline set'}
            </div>
            {request.duration && (
              <div className="p-3 rounded-lg bg-stone-100 border border-stone-300 text-sm text-stone-700 dark:bg-stone-800 dark:border-stone-700 dark:text-stone-300">
                Duration: <span className="font-semibold">{request.duration}</span>
              </div>
            )}
          </div>

          {/* Tags */}
          {request.tags?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2 dark:text-stone-400">
                Tags
              </h3>
              <div className="flex flex-wrap gap-2">
                {request.tags.map((tag, i) => (
                  <Link
                    key={i}
                    to={`/tag/${tag}`}
                    className="flex items-center gap-1 bg-primary-100 text-primary-900 border border-primary-300 px-3 py-1 rounded-full text-xs font-semibold hover:bg-primary-200 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40"
                  >
                    <Tag className="h-3 w-3" />
                    {tag}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Matched Listing */}
          {request.matchedListing && (
            <div className="bg-emerald-50 border-2 border-stone-900 rounded-xl p-4 dark:bg-emerald-900/20 dark:border-emerald-500/40">
              <div className="flex items-center gap-2 mb-1.5">
                <CircleCheckBig className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="font-bold text-emerald-900 dark:text-emerald-200">Matched with listing</h3>
              </div>
              <Link
                to={`/listing/${request.matchedListing._id}`}
                className="text-emerald-700 hover:underline font-semibold dark:text-emerald-300"
              >
                {request.matchedListing.title}
              </Link>
              {request.matchedListing.owner?.name && (
                <p className="text-xs text-emerald-800/80 mt-1 dark:text-emerald-300/80">
                  Listed by {request.matchedListing.owner.name}
                </p>
              )}
            </div>
          )}

          {/* Matching Listings */}
          {showMatches && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                  <h3 className="font-bold text-stone-900 dark:text-stone-100">Matching Listings</h3>
                  {!matchesLoading && matches.length > 0 && (
                    <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-primary-100 text-primary-800 border border-primary-300 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40">
                      {matches.length}
                    </span>
                  )}
                </div>
                <span className="text-xs text-stone-500 dark:text-stone-400">Live suggestions</span>
              </div>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Available listings in the same domain that fit {isOwner ? 'your request' : 'this request'}
                {request.category ? ` (${request.category})` : ''}.
                {canMatch && ' Confirm a match to let the owner know.'}
              </p>

              {matchesLoading ? (
                <div className="neo-card p-6 flex items-center justify-center gap-3 text-sm text-stone-500 dark:text-stone-400">
                  <div className="animate-spin h-5 w-5 border-2 border-primary-600 border-t-transparent rounded-full" />
                  Finding matches...
                </div>
              ) : matches.length === 0 ? (
                <div className="border-2 border-dashed border-stone-300 rounded-xl p-6 text-center dark:border-stone-700">
                  <Package className="h-9 w-9 text-stone-300 mx-auto mb-2 dark:text-stone-600" />
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    No matching listings right now.
                    {isOwner && " We'll notify you when a new listing matches this request."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {matches.map((listing) => {
                    const isMatchedListing = matchedListingId === listing._id
                    const matchingThis = actionLoading === `match:${listing._id}`
                    return (
                      <article
                        key={listing._id}
                        className={`border-2 rounded-xl overflow-hidden bg-white flex flex-col dark:bg-stone-800 ${
                          isMatchedListing
                            ? 'border-emerald-600 dark:border-emerald-400'
                            : 'border-stone-900 dark:border-stone-600'
                        }`}
                      >
                        <Link to={`/listing/${listing._id}`} className="block">
                          <div className="h-32 bg-stone-100 border-b-2 border-stone-900 dark:bg-stone-700 dark:border-stone-600 flex items-center justify-center overflow-hidden">
                            {listing.photos?.[0] ? (
                              <img
                                src={listing.photos[0]}
                                alt={listing.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="h-10 w-10 text-stone-400 dark:text-stone-500" />
                            )}
                          </div>
                        </Link>
                        <div className="p-3 flex-1 flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getTypeColor(listing.type)}`}>
                              {listing.type.charAt(0).toUpperCase() + listing.type.slice(1)}
                            </span>
                            {isMatchedListing && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40">
                                <CircleCheckBig className="h-3 w-3" />
                                Matched
                              </span>
                            )}
                          </div>
                          <Link
                            to={`/listing/${listing._id}`}
                            className="font-bold text-stone-900 hover:underline dark:text-stone-100"
                          >
                            {listing.title}
                          </Link>
                          <p className="text-xs text-stone-500 dark:text-stone-400">
                            {listing.domain?.name || 'Domain'}
                            {listing.category ? ` • ${listing.category}` : ''}
                          </p>
                          {listing.owner?.name && (
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              From {listing.owner.name}
                              {listing.owner?.verified && (
                                <BadgeCheck className="inline h-3.5 w-3.5 text-primary-600 ml-1 dark:text-primary-400" />
                              )}
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-2 mt-auto">
                            <span className="text-sm font-bold text-primary-600 dark:text-primary-400">
                              {listingPriceLabel(listing)}
                            </span>
                            {canMatch && (
                              <button
                                type="button"
                                onClick={() => handleMatch(listing._id)}
                                disabled={actionLoading !== null || isMatchedListing}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-stone-900 text-xs font-semibold shadow-neo-sm transition-colors ${
                                  isMatchedListing
                                    ? 'bg-emerald-100 text-emerald-900 cursor-default dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/50'
                                    : 'bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-60 dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                                }`}
                              >
                                {matchingThis ? (
                                  <>
                                    <span className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                    Matching...
                                  </>
                                ) : isMatchedListing ? (
                                  <>
                                    <CircleCheckBig className="h-3.5 w-3.5" />
                                    Matched
                                  </>
                                ) : (
                                  <>
                                    <Handshake className="h-3.5 w-3.5" />
                                    {request.status === 'matched' ? 'Switch to this listing' : 'Match with this listing'}
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* Requester Info */}
          <div className="bg-stone-100 border-2 border-stone-900 rounded-xl p-4 dark:bg-stone-800 dark:border-stone-600">
            <div className="flex items-center justify-between gap-3">
              <Link to={`/user/${request.requester?._id}`} className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full bg-primary-100 border-2 border-stone-900 flex items-center justify-center flex-shrink-0 dark:bg-primary-500/20 dark:border-stone-600">
                  {request.requester?.avatar ? (
                    <img src={request.requester.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <span className="text-lg text-primary-800 font-bold dark:text-primary-300">
                      {request.requester?.name?.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-stone-900 flex items-center gap-1 truncate dark:text-stone-100">
                    {request.requester?.name}
                    {request.requester?.verified && <BadgeCheck className="h-4 w-4 text-primary-600 dark:text-primary-400" />}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Posted {formatDate(request.createdAt)}
                  </p>
                </div>
              </Link>

              {!isOwner && user && request.status === 'active' && (
                <Link
                  to={`/messages?user=${request.requester?._id}`}
                  className="neo-btn-primary px-4 py-2 text-sm flex-shrink-0"
                >
                  I can help!
                </Link>
              )}
            </div>
          </div>

          {/* Owner Actions */}
          {canManage && (
            <div className="bg-primary-50 border-2 border-stone-900 rounded-xl p-4 space-y-3 dark:bg-primary-950/30 dark:border-primary-500/40">
              <h3 className="font-bold text-stone-900 dark:text-stone-100">Manage Request</h3>
              {request.status === 'fulfilled' ? (
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  This request has been fulfilled.
                  {request.matchedListing?.title ? ` Matched listing: ${request.matchedListing.title}.` : ''}
                </p>
              ) : (
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  {request.status === 'matched'
                    ? 'Fulfilled using the matched listing? Mark it fulfilled, or look again for another match.'
                    : 'Found what you needed? Mark the request as fulfilled.'}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {['active', 'matched'].includes(request.status) && (
                  <button
                    type="button"
                    onClick={handleFulfill}
                    disabled={actionLoading !== null}
                    className="neo-btn-primary px-3.5 py-2 text-sm disabled:opacity-60"
                  >
                    {actionLoading === 'fulfill' ? (
                      <>
                        <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        Fulfilling...
                      </>
                    ) : (
                      <>
                        <CircleCheckBig className="h-4 w-4" />
                        Mark as Fulfilled
                      </>
                    )}
                  </button>
                )}
                {request.status === 'matched' && (
                  <button
                    type="button"
                    onClick={handleUnmatch}
                    disabled={actionLoading !== null}
                    className="neo-btn-secondary px-3.5 py-2 text-sm disabled:opacity-60"
                  >
                    {actionLoading === 'unmatch' ? (
                      <>
                        <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        Reopening...
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-4 w-4" />
                        Looking Again
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  disabled={actionLoading !== null}
                  className="flex items-center gap-2 px-3.5 py-2 bg-red-600 text-white border-2 border-stone-900 shadow-neo-sm rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={showDeleteModal}
        title="Delete Request"
        message={`Are you sure you want to delete your request "${request.title}"?`}
        confirmLabel="Delete Request"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  )
}

export default RequestDetail
