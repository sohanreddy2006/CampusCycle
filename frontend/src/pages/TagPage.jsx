import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Tag, ArrowLeft } from 'lucide-react'
import api from '../utils/api'
import ListingCard from '../components/listings/ListingCard'
import ErrorState from '../components/common/ErrorState'

function TagPage() {
  const { slug } = useParams()
  const [tag, setTag] = useState(null)
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetchTag()
  }, [slug])

  const fetchTag = async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await api.get(`/tags/${slug}`)
      setTag(res.data.tag)
      setListings(res.data.listings)
    } catch (err) {
      console.error('Error fetching tag:', err)
      if (err.response?.status === 404) {
        setTag(null)
      } else {
        setError(true)
      }
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto py-8 px-4 space-y-4">
        <div className="h-8 bg-stone-200 rounded w-48 animate-pulse dark:bg-stone-800" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="neo-card h-64 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto py-12 px-4">
        <ErrorState
          title="Could not load this tag"
          message="Check your connection and try again."
          onRetry={fetchTag}
        />
      </div>
    )
  }

  if (!tag) {
    return (
      <div className="max-w-7xl mx-auto py-12 px-4 text-center">
        <div className="neo-card max-w-md mx-auto p-8 space-y-3">
          <Tag className="h-14 w-14 text-stone-300 mx-auto dark:text-stone-600" />
          <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Tag not found</h2>
          <Link to="/browse" className="neo-btn-primary px-4 py-2 text-sm">
            Browse Listings
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 space-y-6">
      <Link to="/browse" className="neo-btn-secondary px-3.5 py-1.5 text-xs">
        <ArrowLeft className="h-4 w-4" />
        Back to Browse
      </Link>

      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 bg-primary-100 text-primary-800 border-2 border-stone-900 shadow-neo-sm rounded-xl flex items-center justify-center dark:bg-primary-500/20 dark:text-primary-300 dark:border-stone-600">
          <Tag className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-100">#{tag.name}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{listings.length} listings available</p>
        </div>
      </div>

      {listings.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {listings.map((listing) => (
            <ListingCard key={listing._id} listing={listing} />
          ))}
        </div>
      ) : (
        <div className="neo-card text-center py-16 space-y-3">
          <Tag className="h-14 w-14 text-stone-300 mx-auto dark:text-stone-600" />
          <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">No listings yet</h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">Be the first to list something with this tag!</p>
          <Link to="/create-listing" className="neo-btn-primary px-4 py-2 text-sm">
            Create Listing
          </Link>
        </div>
      )}
    </div>
  )
}

export default TagPage
