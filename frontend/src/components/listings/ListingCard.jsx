import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MapPin, BadgeCheck, Heart, Package } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useAuth } from '../../context/AuthContext'
import { formatRupees, getStatusColor, getTypeColor } from '../../utils/helpers'

function ListingCard({ listing, onReserve }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [wishlisted, setWishlisted] = useState(Boolean(listing.isWishlisted))
  const [savingWishlist, setSavingWishlist] = useState(false)

  const isOwner = user && (listing.owner?._id === user._id || listing.owner === user._id)
  const canReserve = listing.status === 'available' && listing.type !== 'donate' && !isOwner

  const handleWishlistToggle = async (e) => {
    e.preventDefault()
    e.stopPropagation()

    if (!user) {
      toast.error('Please login to save items to your wishlist')
      return
    }
    if (savingWishlist) return

    setSavingWishlist(true)
    try {
      const res = await api.post(`/users/wishlist/${listing._id}`)
      setWishlisted(res.data.added)
      toast.success(res.data.added ? 'Saved to wishlist' : 'Removed from wishlist')
    } catch {
      toast.error('Could not update wishlist')
    } finally {
      setSavingWishlist(false)
    }
  }

  const handleTagClick = (e, tag) => {
    e.preventDefault()
    e.stopPropagation()
    navigate(`/tag/${encodeURIComponent(tag)}`)
  }

  const handleReserveClick = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user) {
      toast.error('Please login to reserve items')
      navigate('/login')
      return
    }
    if (onReserve) {
      onReserve(listing)
    } else {
      navigate(`/listing/${listing._id}`)
    }
  }

  return (
    <article className="neo-card-interactive overflow-hidden group flex flex-col relative">
      {/* Image area with hover-to-expand description */}
      <div className="relative h-44 bg-gradient-to-br from-teal-50/80 via-stone-50 to-amber-50/70 border-b-2 border-stone-900 overflow-hidden group/img dark:from-stone-800 dark:via-stone-800 dark:to-stone-900 dark:border-stone-700">
        {listing.photos?.[0] ? (
          <img
            src={listing.photos[0]}
            alt={listing.title}
            className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-stone-300 group-hover/img:scale-105 transition-transform duration-300 dark:text-stone-600">
            <Package className="h-14 w-14" strokeWidth={1.5} />
          </div>
        )}

        {/* Top badges */}
        <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
          <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getTypeColor(listing.type)}`}>
            {listing.type.charAt(0).toUpperCase() + listing.type.slice(1)}
          </span>
          <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getStatusColor(listing.status)}`}>
            {listing.status.charAt(0).toUpperCase() + listing.status.slice(1)}
          </span>
        </div>

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlistToggle}
          disabled={savingWishlist}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white border-2 border-stone-900 shadow-neo-sm flex items-center justify-center text-stone-700 hover:scale-105 transition-transform dark:bg-stone-900 dark:border-stone-600 dark:text-stone-200"
        >
          <Heart className={`h-4 w-4 ${wishlisted ? 'fill-red-500 text-red-500' : ''}`} />
        </button>

        {/* Description reveal on image hover */}
        {listing.description && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-stone-950/85 backdrop-blur-sm text-stone-100 p-3.5 translate-y-full opacity-0 group-hover/img:translate-y-0 group-hover/img:opacity-100 transition-all duration-200">
            <p className="text-xs leading-relaxed line-clamp-4">{listing.description}</p>
          </div>
        )}
      </div>

      {/* Compact Card Body (no resting description) */}
      <div className="p-4 flex-1 flex flex-col gap-2.5">
        <h3 className="font-display font-bold text-base text-stone-900 truncate group-hover:text-primary-600 transition-colors dark:text-stone-100 dark:group-hover:text-primary-400">
          <Link
            to={`/listing/${listing._id}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {listing.title}
          </Link>
        </h3>

        <div className="flex items-center justify-between gap-2">
          <div className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
            {listing.type === 'donate' ? (
              <span className="text-primary-600 dark:text-primary-400">Free</span>
            ) : listing.type === 'rent' ? (
              <span>
                {formatRupees(listing.rentPrice || listing.price)}
                <span className="text-xs font-medium text-stone-500 dark:text-stone-400">/day</span>
              </span>
            ) : listing.type === 'lend' ? (
              <span className="text-primary-600 dark:text-primary-400">Free Lend</span>
            ) : (
              <span>{formatRupees(listing.price)}</span>
            )}
          </div>

          {listing.condition && (
            <span className="text-xs font-medium text-stone-700 capitalize bg-stone-100 border border-stone-300 px-2.5 py-0.5 rounded-md dark:text-stone-300 dark:bg-stone-800 dark:border-stone-600">
              {listing.condition.replace('_', ' ')}
            </span>
          )}
        </div>

        {/* Tags Row + Location Below */}
        {(listing.tags?.length > 0 || listing.location) && (
          <div className="space-y-2">
            {listing.tags?.length > 0 && (
              <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                {listing.tags.slice(0, 3).map((tag, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={(e) => handleTagClick(e, tag)}
                    className="relative z-10 text-xs font-semibold text-primary-800 bg-primary-100 border border-primary-300 px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0 hover:bg-primary-200 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40 dark:hover:bg-primary-500/30"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            {listing.location && (
              <div className="text-xs text-stone-500 flex items-center gap-1 min-w-0 dark:text-stone-400">
                <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="truncate">{listing.location}</span>
              </div>
            )}
          </div>
        )}

        {/* Footer: Owner + Reserve CTA */}
        <div className="mt-auto pt-2.5 border-t border-stone-200 flex items-center justify-between gap-2 dark:border-stone-700">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-full bg-primary-100 border border-stone-900 flex items-center justify-center flex-shrink-0 dark:bg-primary-500/20 dark:border-stone-600">
              {listing.owner?.avatar ? (
                <img src={listing.owner.avatar} alt="" className="w-full h-full rounded-full object-cover" />
              ) : (
                <span className="text-xs text-primary-800 font-bold dark:text-primary-300">
                  {listing.owner?.name?.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-stone-700 flex items-center gap-1 truncate dark:text-stone-300">
              {listing.owner?.name}
              {listing.owner?.verified && (
                <BadgeCheck className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400 flex-shrink-0" />
              )}
            </span>
          </div>

          {canReserve ? (
            <button
              type="button"
              onClick={handleReserveClick}
              className="relative z-10 neo-btn-primary px-3 py-1 text-xs flex-shrink-0"
            >
              Reserve
            </button>
          ) : (
            <span className="neo-btn-secondary px-3 py-1 text-xs flex-shrink-0 pointer-events-none">
              View
            </span>
          )}
        </div>
      </div>
    </article>
  )
}

export default ListingCard
