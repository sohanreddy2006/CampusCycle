import { useState, useEffect } from 'react'
import { Heart, Tag, Clock, Package, Trash2, Star, ClipboardList, ArrowRight } from 'lucide-react'
import api from '../../utils/api'
import ErrorState from '../common/ErrorState'
import { formatDate, formatRupees, getStatusColor, getTypeColor } from '../../utils/helpers'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'

function ProfileTabs({ userId }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') || 'listings'
  const [activeTab, setActiveTab] = useState(initialTab)
  const [listings, setListings] = useState([])
  const [requests, setRequests] = useState([])
  const [wishlist, setWishlist] = useState([])
  const [following, setFollowing] = useState([])
  const [history, setHistory] = useState([])
  const [ratings, setRatings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const tabs = [
    { id: 'listings', label: 'My Listings', icon: Package },
    { id: 'requests', label: 'My Requests', icon: ClipboardList },
    { id: 'wishlist', label: 'Wishlist', icon: Heart },
    { id: 'following', label: 'Following', icon: Tag },
    { id: 'history', label: 'History', icon: Clock },
    { id: 'reviews', label: 'Reviews', icon: Star },
  ]

  useEffect(() => {
    const paramTab = searchParams.get('tab')
    if (paramTab && tabs.some((t) => t.id === paramTab)) {
      setActiveTab(paramTab)
    }
  }, [searchParams])

  useEffect(() => {
    fetchData()
  }, [activeTab])

  const handleTabChange = (tabId) => {
    setActiveTab(tabId)
    setSearchParams({ tab: tabId }, { replace: true })
  }

  const fetchData = async () => {
    setLoading(true)
    setError(false)
    try {
      switch (activeTab) {
        case 'listings': {
          const listingsRes = await api.get('/users/me/listings')
          setListings(listingsRes.data)
          break
        }
        case 'requests': {
          const requestsRes = await api.get('/requests/my')
          setRequests(requestsRes.data)
          break
        }
        case 'wishlist': {
          const wishlistRes = await api.get('/users/me/wishlist')
          setWishlist(wishlistRes.data)
          break
        }
        case 'following': {
          const followingRes = await api.get('/users/me/following')
          setFollowing(followingRes.data)
          break
        }
        case 'history': {
          const historyRes = await api.get('/users/me/history')
          setHistory(historyRes.data)
          break
        }
        case 'reviews': {
          if (!userId) break
          const ratingsRes = await api.get(`/ratings/user/${userId}`)
          setRatings(ratingsRes.data)
          break
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  const renderListings = (items) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((listing) => (
        <Link key={listing._id} to={`/listing/${listing._id}`} className="neo-card-interactive overflow-hidden">
          <div className="h-40 bg-stone-100 border-b-2 border-stone-900 dark:bg-stone-800 dark:border-stone-700">
            {listing.photos?.[0] ? (
              <img src={listing.photos[0]} alt={listing.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-stone-400 dark:text-stone-500">
                <Package className="h-12 w-12" />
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
  )

  const removeFromWishlist = async (listingId) => {
    try {
      const res = await api.post(`/users/wishlist/${listingId}`)
      setWishlist((prev) => prev.filter((item) => item._id !== listingId))
      window.dispatchEvent(
        new CustomEvent('wishlist:changed', {
          detail: { count: Array.isArray(res.data.wishlist) ? res.data.wishlist.length : undefined },
        })
      )
      toast.success('Removed from wishlist')
    } catch (error) {
      toast.error('Could not remove item')
    }
  }

  const renderRequests = () => (
    <div className="space-y-3">
      {requests.map((request) => (
        <Link
          key={request._id}
          to={`/request/${request._id}`}
          className="neo-card-interactive p-4 flex items-start gap-3"
        >
          <div className="w-10 h-10 rounded-lg bg-amber-100 border-2 border-stone-900 flex items-center justify-center flex-shrink-0 dark:bg-amber-500/20 dark:border-stone-600">
            <ClipboardList className="h-5 w-5 text-amber-800 dark:text-amber-300" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getTypeColor(request.type)}`}>
                {request.type.charAt(0).toUpperCase() + request.type.slice(1)}
              </span>
              <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getStatusColor(request.status)}`}>
                {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
              </span>
            </div>
            <h3 className="font-bold text-stone-900 truncate dark:text-stone-100">{request.title}</h3>
            <p className="text-xs text-stone-500 mt-1 dark:text-stone-400">
              {request.domain?.name || 'No domain'}
              {request.category ? ` • ${request.category}` : ''}
              {request.requiredDate ? ` • Needed by ${formatDate(request.requiredDate)}` : ''}
            </p>
            {request.matchedListing?.title && (
              <p className="text-xs text-emerald-700 font-semibold mt-1 truncate dark:text-emerald-300">
                Matched: {request.matchedListing.title}
              </p>
            )}
          </div>
          <ArrowRight className="h-4 w-4 text-stone-400 flex-shrink-0 mt-1 dark:text-stone-500" />
        </Link>
      ))}
    </div>
  )

  const renderWishlist = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {wishlist.map((listing) => (
        <div key={listing._id} className="neo-card-interactive overflow-hidden relative">
          <Link to={`/listing/${listing._id}`} className="block">
            <div className="h-40 bg-stone-100 border-b-2 border-stone-900 dark:bg-stone-800 dark:border-stone-700">
              {listing.photos?.[0] ? (
                <img src={listing.photos[0]} alt={listing.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-stone-400 dark:text-stone-500">
                  <Package className="h-12 w-12" />
                </div>
              )}
            </div>
            <div className="p-4">
              <h3 className="font-bold text-stone-900 truncate dark:text-stone-100">{listing.title}</h3>
              <p className="text-sm font-bold text-primary-600 mt-1 dark:text-primary-400">
                {listing.type === 'donate'
                  ? 'Free'
                  : listing.type === 'lend'
                    ? 'Free Lend'
                    : formatRupees(listing.price)}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => removeFromWishlist(listing._id)}
            className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/95 border-2 border-stone-900 text-red-600 shadow-neo-sm hover:bg-red-50 dark:bg-slate-900/95 dark:border-slate-600 dark:text-red-400"
            aria-label={`Remove ${listing.title} from wishlist`}
            title="Remove from wishlist"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )

  const renderFollowing = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {following.map((tag) => (
        <Link key={tag._id} to={`/tag/${tag.slug}`} className="neo-card-interactive p-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-primary-100 text-primary-800 border-2 border-stone-900 rounded-lg flex items-center justify-center dark:bg-primary-500/20 dark:text-primary-300 dark:border-stone-600">
            <Tag className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-stone-900 dark:text-stone-100">#{tag.name}</h3>
            <p className="text-sm text-stone-500 dark:text-stone-400">{tag.count} listings</p>
          </div>
        </Link>
      ))}
    </div>
  )

  const renderHistory = () => (
    <div className="space-y-3">
      {history.map((listing) => (
        <div key={listing._id} className="neo-card p-4 flex items-center gap-4">
          <div className="w-16 h-16 bg-stone-100 border-2 border-stone-900 rounded-lg overflow-hidden flex-shrink-0 dark:bg-stone-800 dark:border-stone-600">
            {listing.photos?.[0] ? (
              <img src={listing.photos[0]} alt={listing.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-stone-400 dark:text-stone-500">
                <Package className="h-6 w-6" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-stone-900 truncate dark:text-stone-100">{listing.title}</h3>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {listing.type.charAt(0).toUpperCase() + listing.type.slice(1)} • {formatDate(listing.updatedAt)}
            </p>
          </div>
          <span className={`px-3 py-1 text-xs font-bold rounded-full ${getStatusColor(listing.status)}`}>
            {listing.status.charAt(0).toUpperCase() + listing.status.slice(1)}
          </span>
        </div>
      ))}
    </div>
  )

  const renderReviews = () => (
    <div className="space-y-3">
      {ratings.map((rating) => (
        <div key={rating._id} className="neo-card p-4 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-primary-100 border-2 border-stone-900 flex items-center justify-center flex-shrink-0 overflow-hidden dark:bg-primary-500/20 dark:border-stone-600">
                {rating.from?.avatar ? (
                  <img src={rating.from.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-sm font-bold text-primary-800 dark:text-primary-300">
                    {rating.from?.name?.charAt(0).toUpperCase() || '?'}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-stone-900 truncate dark:text-stone-100">
                  {rating.from?.name || 'Student'}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">{formatDate(rating.createdAt)}</p>
              </div>
            </div>
            <div className="flex items-center gap-0.5 flex-shrink-0">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-4 w-4 ${
                    star <= rating.score
                      ? 'text-amber-500 fill-current'
                      : 'text-stone-300 dark:text-stone-600'
                  }`}
                />
              ))}
            </div>
          </div>
          {rating.comment && (
            <p className="text-sm text-stone-700 dark:text-stone-300">{rating.comment}</p>
          )}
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
  )

  const renderEmpty = (message) => (
    <div className="neo-card text-center py-12">
      <Package className="h-12 w-12 text-stone-300 mx-auto mb-3 dark:text-stone-600" />
      <p className="text-stone-500 dark:text-stone-400">{message}</p>
    </div>
  )

  const renderContent = () => {
    if (loading) {
      return (
        <div className="text-center py-12">
          <div className="animate-spin h-8 w-8 border-4 border-primary-600 border-t-transparent rounded-full mx-auto" />
          <p className="text-stone-500 mt-4 dark:text-stone-400">Loading...</p>
        </div>
      )
    }

    if (error) {
      return (
        <ErrorState
          title="Could not load your profile data"
          message="Check your connection and try again."
          onRetry={fetchData}
        />
      )
    }

    switch (activeTab) {
      case 'listings':
        return listings.length > 0 ? renderListings(listings) : renderEmpty('No listings yet')
      case 'requests':
        return requests.length > 0 ? renderRequests() : renderEmpty('No requests yet')
      case 'wishlist':
        return wishlist.length > 0 ? renderWishlist() : renderEmpty('No items in wishlist')
      case 'following':
        return following.length > 0 ? renderFollowing() : renderEmpty('Not following any tags')
      case 'history':
        return history.length > 0 ? renderHistory() : renderEmpty('No transaction history')
      case 'reviews':
        return ratings.length > 0 ? renderReviews() : renderEmpty('No reviews yet')
      default:
        return null
    }
  }

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => handleTabChange(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 font-semibold text-sm whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-primary-600 text-white border-stone-900 shadow-neo-sm dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                : 'bg-white text-stone-700 border-stone-900 hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600 dark:hover:bg-stone-700'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {renderContent()}
    </div>
  )
}

export default ProfileTabs
