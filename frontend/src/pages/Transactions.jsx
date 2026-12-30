import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../utils/api'
import { formatDate, formatRupees, getStatusColor } from '../utils/helpers'
import RatingModal from '../components/ratings/RatingModal'
import ConfirmModal from '../components/modals/ConfirmModal'
import ErrorState from '../components/common/ErrorState'
import toast from 'react-hot-toast'
import {
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  Star,
  LoaderCircle,
  ArrowLeftRight,
  Inbox,
} from 'lucide-react'

function Transactions() {
  const { user, loading: authLoading, loadUser } = useAuth()
  const [tab, setTab] = useState('outgoing')
  const [reservations, setReservations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [ratingTarget, setRatingTarget] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)

  const fetchReservations = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const endpoint = tab === 'outgoing' ? '/reservations/my' : '/reservations/received'
      const res = await api.get(endpoint)
      setReservations(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError('Could not load your transactions')
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    if (user) fetchReservations()
  }, [user, fetchReservations])

  const completeReservation = async (reservation) => {
    setActionLoading(true)
    try {
      await api.put(`/reservations/${reservation._id}/complete`)
      toast.success('Exchange completed — you can now rate each other')
      fetchReservations()
      loadUser()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not complete exchange')
    } finally {
      setActionLoading(false)
    }
  }

  const cancelReservation = async () => {
    if (!cancelTarget) return
    setActionLoading(true)
    try {
      await api.put(`/reservations/${cancelTarget._id}/cancel`)
      toast.success('Reservation cancelled')
      setCancelTarget(null)
      fetchReservations()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel reservation')
    } finally {
      setActionLoading(false)
    }
  }

  const counterpartOf = (reservation) =>
    tab === 'outgoing' ? reservation.listing?.owner : reservation.user

  const priceOf = (listing) => {
    if (!listing) return ''
    if (listing.type === 'donate') return 'Free'
    if (listing.type === 'lend') return 'Free Lend'
    if (listing.type === 'rent') return `${formatRupees(listing.rentPrice || listing.price)}/day`
    return formatRupees(listing.price)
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
          <p className="text-sm text-stone-500 dark:text-stone-400">Please log in to view your transactions</p>
          <Link to="/login" className="neo-btn-primary px-4 py-2 text-sm mt-2">
            Login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary-600 border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-white">
          <ArrowLeftRight className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Transactions</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Reservations, completed exchanges, and ratings
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('outgoing')}
          className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 font-semibold text-sm transition-all ${
            tab === 'outgoing'
              ? 'bg-primary-600 text-white border-stone-900 shadow-neo-sm dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
              : 'bg-white text-stone-700 border-stone-900 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600'
          }`}
        >
          <Package className="h-4 w-4" />
          My Reservations
        </button>
        <button
          type="button"
          onClick={() => setTab('incoming')}
          className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 font-semibold text-sm transition-all ${
            tab === 'incoming'
              ? 'bg-primary-600 text-white border-stone-900 shadow-neo-sm dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
              : 'bg-white text-stone-700 border-stone-900 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600'
          }`}
        >
          <Inbox className="h-4 w-4" />
          Requests on My Items
        </button>
      </div>

      {loading ? (
        <div className="text-center py-16">
          <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin mx-auto" />
          <p className="text-stone-500 mt-4 dark:text-stone-400">Loading transactions...</p>
        </div>
      ) : error ? (
        <ErrorState title="Could not load your transactions" message={error} onRetry={fetchReservations} />
      ) : reservations.length === 0 ? (
        <div className="neo-card text-center py-14 px-6">
          <ArrowLeftRight className="h-12 w-12 text-stone-300 mx-auto mb-3 dark:text-stone-600" />
          <p className="text-stone-500 dark:text-stone-400">
            {tab === 'outgoing'
              ? 'No reservations yet — reserve an item from a listing to get started.'
              : 'No one has reserved your listings yet.'}
          </p>
          <Link to="/browse" className="neo-btn-primary inline-flex px-4 py-2 text-sm mt-4">
            Browse Resources
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {reservations.map((reservation) => {
            const listing = reservation.listing
            const counterpart = counterpartOf(reservation)
            const isCompleted = reservation.status === 'completed'
            const isActive = reservation.status === 'active'

            return (
              <div key={reservation._id} className="neo-card p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-lg bg-stone-100 border-2 border-stone-900 overflow-hidden flex items-center justify-center flex-shrink-0 dark:bg-stone-800 dark:border-stone-600">
                    {listing?.photos?.[0] ? (
                      <img src={listing.photos[0]} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Package className="h-7 w-7 text-stone-400 dark:text-stone-500" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {listing ? (
                          <Link
                            to={`/listing/${listing._id}`}
                            className="font-bold text-stone-900 hover:text-primary-600 truncate block dark:text-stone-100 dark:hover:text-primary-400"
                          >
                            {listing.title}
                          </Link>
                        ) : (
                          <span className="font-bold text-stone-500 dark:text-stone-400">Listing removed</span>
                        )}
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          {tab === 'outgoing' ? 'Seller' : 'Reserved by'}: {counterpart?.name || 'Unknown'}
                        </p>
                      </div>
                      <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full flex-shrink-0 ${getStatusColor(reservation.status)}`}>
                        {reservation.status.charAt(0).toUpperCase() + reservation.status.slice(1)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
                      {listing && (
                        <span className="font-bold text-primary-600 dark:text-primary-400">{priceOf(listing)}</span>
                      )}
                      {isActive && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Expires {formatDate(reservation.expiresAt)}
                        </span>
                      )}
                      {isCompleted && (
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Completed {formatDate(reservation.updatedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {isActive && tab === 'incoming' && (
                    <>
                      <button
                        type="button"
                        onClick={() => completeReservation(reservation)}
                        disabled={actionLoading}
                        className="neo-btn-primary px-3 py-2 text-sm"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Complete Exchange
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(reservation)}
                        disabled={actionLoading}
                        className="neo-btn-secondary px-3 py-2 text-sm text-red-700 dark:text-red-400"
                      >
                        <XCircle className="h-4 w-4" />
                        Decline
                      </button>
                    </>
                  )}

                  {isActive && tab === 'outgoing' && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(reservation)}
                      disabled={actionLoading}
                      className="neo-btn-secondary px-3 py-2 text-sm text-red-700 dark:text-red-400"
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel Reservation
                    </button>
                  )}

                  {isCompleted && !reservation.hasRated && (
                    <button
                      type="button"
                      onClick={() => setRatingTarget(reservation)}
                      className="neo-btn-primary px-3 py-2 text-sm"
                    >
                      <Star className="h-4 w-4" />
                      Rate {counterpart?.name?.split(' ')[0] || 'counterpart'}
                    </button>
                  )}

                  {isCompleted && reservation.hasRated && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      <Star className="h-4 w-4 fill-current" />
                      Rated
                    </span>
                  )}

                  {counterpart?._id && (
                    <Link
                      to={`/messages?user=${counterpart._id}${listing ? `&listing=${listing._id}` : ''}`}
                      className="neo-btn-secondary px-3 py-2 text-sm"
                    >
                      Message
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {ratingTarget && (
        <RatingModal
          reservation={ratingTarget}
          counterpart={
            (tab === 'outgoing' ? ratingTarget.listing?.owner?.name : ratingTarget.user?.name) || 'your counterpart'
          }
          listingTitle={ratingTarget.listing?.title}
          onClose={() => setRatingTarget(null)}
          onRated={() => {
            fetchReservations()
            loadUser()
          }}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(cancelTarget)}
        title={tab === 'incoming' ? 'Decline Reservation' : 'Cancel Reservation'}
        message={
          tab === 'incoming'
            ? 'Decline this reservation and make your listing available again?'
            : 'Cancel your reservation and release the item?'
        }
        confirmLabel={tab === 'incoming' ? 'Decline' : 'Cancel Reservation'}
        loading={actionLoading}
        onConfirm={cancelReservation}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}

export default Transactions
