import { useState } from 'react'
import { Flag, X, LoaderCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { REPORT_REASONS } from '../../utils/constants'
import { useEscapeKey } from '../../hooks/useEscapeKey'

function ReportModal({ type, targetId, targetLabel, onClose }) {
  const [reason, setReason] = useState('')
  const [explanation, setExplanation] = useState('')
  const [loading, setLoading] = useState(false)

  useEscapeKey(() => {
    if (!loading) onClose()
  })

  const submit = async (e) => {
    e.preventDefault()
    if (!reason) {
      toast.error('Please choose a reason')
      return
    }
    setLoading(true)
    try {
      await api.post('/reports', {
        type,
        targetId,
        reason,
        explanation,
      })
      toast.success('Report submitted — moderators will review it')
      onClose()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not submit report')
    } finally {
      setLoading(false)
    }
  }

  const typeLabel = type === 'listing' ? 'listing' : type === 'message' ? 'message' : 'user'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <form onSubmit={submit} className="neo-card w-full max-w-md p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="report-modal-title" className="text-lg font-bold text-stone-900 flex items-center gap-2 dark:text-stone-100">
              <Flag className="h-5 w-5 text-red-600 dark:text-red-400" aria-hidden="true" />
              Report {typeLabel}
            </h2>
            {targetLabel && (
              <p className="text-sm text-stone-500 truncate dark:text-stone-400">{targetLabel}</p>
            )}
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

        <div>
          <label htmlFor="report-reason" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">
            Reason *
          </label>
          <select
            id="report-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="neo-input w-full px-4 py-2.5 text-sm"
            required
            autoFocus
          >
            <option value="">Select a reason</option>
            {REPORT_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="report-explanation" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">
            What happened? (optional)
          </label>
          <textarea
            id="report-explanation"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Give moderators any details that help them review this report."
            className="neo-input w-full px-4 py-2.5 text-sm resize-none"
          />
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={onClose} disabled={loading} className="neo-btn-secondary flex-1 py-2.5 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="neo-btn-primary flex-1 py-2.5 text-sm disabled:opacity-50">
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
            {loading ? 'Submitting...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default ReportModal
