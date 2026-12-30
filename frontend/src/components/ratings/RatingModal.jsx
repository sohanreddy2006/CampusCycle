import { useState } from 'react'
import { Star, X, LoaderCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useEscapeKey } from '../../hooks/useEscapeKey'

function RatingModal({ reservation, counterpart, listingTitle, onClose, onRated }) {
  const [score, setScore] = useState(0)
  const [hovered, setHovered] = useState(0)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(false)

  useEscapeKey(() => {
    if (!loading) onClose()
  })

  const submit = async (e) => {
    e.preventDefault()
    if (!score) {
      toast.error('Pick a star rating first')
      return
    }
    setLoading(true)
    try {
      await api.post('/ratings', {
        reservationId: reservation._id,
        score,
        comment,
      })
      toast.success('Rating submitted — thank you!')
      if (onRated) onRated()
      onClose()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not submit rating')
    } finally {
      setLoading(false)
    }
  }

  const label = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][score] || ''

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-modal-title"
    >
      <form onSubmit={submit} className="neo-card w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="rating-modal-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">Rate your exchange</h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              How was dealing with <strong>{counterpart}</strong>?
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-lg border-2 border-stone-900 hover:bg-stone-100 dark:border-stone-600 dark:hover:bg-stone-800 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {listingTitle && (
          <p className="text-xs text-stone-500 dark:text-stone-400 truncate">Item: {listingTitle}</p>
        )}

        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setScore(value)}
              onMouseEnter={() => setHovered(value)}
              onMouseLeave={() => setHovered(0)}
              className="p-1"
              aria-label={`${value} star${value > 1 ? 's' : ''}`}
              aria-pressed={score === value}
            >
              <Star
                className={`h-8 w-8 transition-colors ${
                  value <= (hovered || score)
                    ? 'text-amber-500 fill-current'
                    : 'text-stone-300 dark:text-stone-600'
                }`}
              />
            </button>
          ))}
          <span className="ml-2 text-sm font-semibold text-stone-700 dark:text-stone-300" aria-live="polite">{label}</span>
        </div>

        <div>
          <label htmlFor="rating-comment" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">
            Comment (optional)
          </label>
          <textarea
            id="rating-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Optional: how did it go? Was the item as described?"
            className="neo-input w-full px-4 py-2.5 text-sm resize-none"
          />
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={onClose} disabled={loading} className="neo-btn-secondary flex-1 py-2.5 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={loading || !score} className="neo-btn-primary flex-1 py-2.5 text-sm disabled:opacity-50">
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />}
            {loading ? 'Submitting...' : 'Submit Rating'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default RatingModal
