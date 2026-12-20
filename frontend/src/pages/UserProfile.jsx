import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../utils/api'
import { formatDate, formatRupees, getStatusColor, getTypeColor } from '../utils/helpers'
import ReportModal from '../components/modals/ReportModal'
import {
  BadgeCheck,
  Star,
  Package,
  MessageCircle,
  Flag,
  LoaderCircle,
  Calendar,
  ArrowLeft,
} from 'lucide-react'

function UserProfile() {
  const { id } = useParams()
  const { user: me, loading: authLoading } = useAuth()
  const navigate = useNavigate()

  const [profile, setProfile] = useState(null)
  const [listings, setListings] = useState([])
  const [ratings, setRatings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reportOpen, setReportOpen] = useState(false)

  useEffect(() => {
    if (me && String(me._id) === String(id)) {
      navigate('/profile', { replace: true })
    }
  }, [me, id, navigate])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const [profileRes, listingsRes, ratingsRes] = await Promise.all([
          api.get(`/users/${id}`),
          api.get(`/users/${id}/listings`),
          api.get(`/ratings/user/${id}`),
        ])
        if (cancelled) return
        setProfile(profileRes.data)
        setListings(Array.isArray(listingsRes.data) ? listingsRes.data : [])
        setRatings(Array.isArray(ratingsRes.data) ? ratingsRes.data : [])
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || 'User not found')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  if (authLoading || loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="neo-card p-8 space-y-3">
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">User not found</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{error || 'This profile does not exist.'}</p>
          <Link to="/browse" className="neo-btn-primary inline-flex px-4 py-2 text-sm">
            Browse Resources
          </Link>
        </div>
      </div>
    )
  }

  const avgRating =
    profile.reputation?.totalRatings > 0
      ? (profile.reputation.rating / profile.reputation.totalRatings).toFixed(1)
      : '0.0'
  const isSelf = me && String(me._id) === String(profile._id)
  const visibleListings = listings.filter((l) => l.status !== 'removed')

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-primary-600 dark:text-stone-300 dark:hover:text-primary-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      {/* Profile header */}
      <div className="neo-card overflow-hidden">
        <div className="bg-gradient-to-r from-primary-600 via-teal-500 to-amber-400 h-24 border-b-2 border-stone-900 dark:border-stone-700" />
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between -mt-10 gap-4">
            <div className="flex items-end gap-4">
              <div className="w-20 h-20 rounded-2xl border-2 border-stone-900 bg-stone-200 overflow-hidden shadow-neo-sm dark:border-stone-600 dark:bg-stone-800">
                {profile.avatar ? (
                  <img src={profile.avatar} alt={profile.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-primary-100 text-primary-800 text-2xl font-bold dark:bg-primary-500/20 dark:text-primary-300">
                    {profile.name?.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="mb-0.5">
                <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2 dark:text-stone-100">
                  <span className="truncate">{profile.name}</span>
                  {profile.verified && <BadgeCheck className="h-5 w-5 text-primary-600 dark:text-primary-400 flex-shrink-0" />}
                </h1>
                <p className="text-stone-500 text-sm capitalize dark:text-stone-400">{profile.role}</p>
              </div>
            </div>

            {me && !isSelf && (
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <Link to={`/messages?user=${profile._id}`} className="neo-btn-primary px-3.5 py-2 text-sm">
                  <MessageCircle className="h-4 w-4" />
                  Message
                </Link>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="neo-btn-secondary px-3.5 py-2 text-sm text-red-700 dark:text-red-400"
                >
                  <Flag className="h-4 w-4" />
                  Report
                </button>
              </div>
            )}
          </div>

          {profile.bio && <p className="mt-4 text-sm text-stone-700 dark:text-stone-300">{profile.bio}</p>}

          <div className="mt-4 flex flex-wrap gap-4 text-sm text-stone-500 dark:text-stone-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              Joined {formatDate(profile.createdAt)}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-stone-200 dark:border-stone-700">
            <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
              <div className="flex items-center justify-center gap-1 text-amber-500 mb-0.5">
                <Star className="h-4 w-4 fill-current" />
                <span className="text-lg font-bold text-stone-900 dark:text-stone-100">{avgRating}</span>
              </div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Rating</p>
            </div>
            <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
              <div className="text-lg font-bold text-stone-900 mb-0.5 dark:text-stone-100">{profile.reputation?.listings || 0}</div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Listings</p>
            </div>
            <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
              <div className="text-lg font-bold text-stone-900 mb-0.5 dark:text-stone-100">{profile.reputation?.completedExchanges || 0}</div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Exchanges</p>
            </div>
            <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
              <div className="text-lg font-bold text-stone-900 mb-0.5 dark:text-stone-100">{profile.reputation?.totalRatings || 0}</div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Reviews</p>
            </div>
          </div>
        </div>
      </div>

      {/* Listings */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
          Listings {visibleListings.length > 0 && `(${visibleListings.length})`}
        </h2>
        {visibleListings.length === 0 ? (
          <div className="neo-card p-8 text-center text-sm text-stone-500 dark:text-stone-400">
            No active listings from this user.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleListings.map((listing) => (
              <Link key={listing._id} to={`/listing/${listing._id}`} className="neo-card-interactive overflow-hidden">
                <div className="h-36 bg-stone-100 border-b-2 border-stone-900 dark:bg-stone-800 dark:border-stone-700">
                  {listing.photos?.[0] ? (
                    <img src={listing.photos[0]} alt={listing.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-400 dark:text-stone-500">
                      <Package className="h-10 w-10" />
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getTypeColor(listing.type)}`}>
                      {listing.type.charAt(0).toUpperCase() + listing.type.slice(1)}
                    </span>
                    <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getStatusColor(listing.status)}`}>
                      {listing.status.charAt(0).toUpperCase() + listing.status.slice(1)}
                    </span>
                  </div>
                  <h3 className="font-bold text-stone-900 truncate dark:text-stone-100">{listing.title}</h3>
                  <p className="text-sm font-bold text-primary-600 dark:text-primary-400">
                    {listing.type === 'donate'
                      ? 'Free'
                      : listing.type === 'lend'
                        ? 'Free Lend'
                        : listing.type === 'rent'
                          ? `${formatRupees(listing.rentPrice || listing.price)}/day`
                          : formatRupees(listing.price)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Reviews */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
          Reviews {ratings.length > 0 && `(${ratings.length})`}
        </h2>
        {ratings.length === 0 ? (
          <div className="neo-card p-8 text-center text-sm text-stone-500 dark:text-stone-400">
            No reviews yet.
          </div>
        ) : (
          <div className="space-y-3">
            {ratings.map((rating) => (
              <div key={rating._id} className="neo-card p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-stone-900 truncate dark:text-stone-100">
                      {rating.from?.name || 'Student'}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{formatDate(rating.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= rating.score ? 'text-amber-500 fill-current' : 'text-stone-300 dark:text-stone-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {rating.comment && <p className="text-sm text-stone-700 dark:text-stone-300">{rating.comment}</p>}
                {rating.listing?.title && (
                  <Link
                    to={`/listing/${rating.listing._id}`}
                    className="inline-block text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
                  >
                    on {rating.listing.title}
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {reportOpen && (
        <ReportModal
          type="user"
          targetId={profile._id}
          targetLabel={profile.name}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  )
}

export default UserProfile
