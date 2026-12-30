import { useState, useEffect, useRef } from 'react'
import { ShieldCheck, Clock, XCircle, Upload, LoaderCircle, BadgeCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import ErrorState from '../common/ErrorState'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { formatDate } from '../../utils/helpers'
import {
  IMAGE_ACCEPT,
  validateImageFile,
  buildImageFormData,
  imageUploadConfig,
} from '../../utils/upload'

const STATUS_META = {
  approved: {
    label: 'Verified',
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
    iconBox: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
    Icon: BadgeCheck,
  },
  pending: {
    label: 'Pending review',
    badge: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
    iconBox: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    Icon: Clock,
  },
  rejected: {
    label: 'Rejected',
    badge: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-900/40 dark:text-red-300 dark:border-red-500/40',
    iconBox: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
    Icon: XCircle,
  },
  unverified: {
    label: 'Not verified',
    badge: 'bg-stone-200 text-stone-700 border-stone-300 dark:bg-stone-700 dark:text-stone-200 dark:border-stone-600',
    iconBox: 'bg-stone-200 text-stone-600 dark:bg-stone-700 dark:text-stone-300',
    Icon: ShieldCheck,
  },
}

function VerificationCard() {
  const { user, updateUser } = useAuth()
  const socket = useSocket()
  const [state, setState] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(false)
    ;(async () => {
      try {
        const res = await api.get('/users/me/verification')
        if (cancelled) return
        setState(res.data)
        if (typeof res.data.verified === 'boolean' && res.data.verified !== user?.verified) {
          updateUser({ verified: res.data.verified })
        }
      } catch (error) {
        if (!cancelled) {
          setState(null)
          setLoadError(true)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  useEffect(() => {
    if (!socket) return
    const onVerificationUpdated = (payload) => {
      if (!payload?.status) return
      setState((prev) => ({ ...(prev || {}), ...payload }))
      if (typeof payload.verified === 'boolean') {
        updateUser({ verified: payload.verified })
      }
      if (payload.status === 'approved') {
        toast.success('Your student ID has been verified!')
      }
    }
    socket.on('verification:updated', onVerificationUpdated)
    return () => socket.off('verification:updated', onVerificationUpdated)
  }, [socket, updateUser])

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const validationError = validateImageFile(file)
    if (validationError) {
      toast.error(validationError)
      return
    }

    setUploading(true)
    try {
      const res = await api.post('/users/me/verification', buildImageFormData(file), imageUploadConfig)
      setState(res.data)
      updateUser({ verified: res.data.verified })
      toast.success('Student ID submitted for verification')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not submit student ID')
    } finally {
      setUploading(false)
    }
  }

  const status = state?.status || 'unverified'
  const meta = STATUS_META[status] || STATUS_META.unverified
  const StatusIcon = meta.Icon
  const canSubmit = !loading && state && (status === 'unverified' || status === 'rejected')

  return (
    <div className="neo-card p-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={`w-11 h-11 rounded-xl border-2 border-stone-900 flex items-center justify-center flex-shrink-0 dark:border-stone-600 ${meta.iconBox}`}>
            <StatusIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Student Verification</h2>
            {loading ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">Checking your verification status...</p>
            ) : (
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {status === 'approved' && (
                  <>
                    Your student ID is verified.
                    {state?.reviewedAt ? ` Approved ${formatDate(state.reviewedAt)}.` : ''}
                  </>
                )}
                {status === 'pending' && (
                  <>
                    Submitted {state?.submittedAt ? formatDate(state.submittedAt) : 'recently'} and waiting for a moderator
                    to review your student ID.
                  </>
                )}
                {status === 'rejected' && (
                  <>
                    Your last submission was rejected
                    {state?.reviewedAt ? ` on ${formatDate(state.reviewedAt)}` : ''}. You can upload a new photo below.
                  </>
                )}
                {status === 'unverified' && (
                  'Upload a photo of your college student ID to get a verified badge on your profile.'
                )}
              </p>
            )}
          </div>
        </div>

        {!loading && state && (
          <span className={`self-start px-3 py-1 rounded-full border text-xs font-bold whitespace-nowrap ${meta.badge}`}>
            {meta.label}
          </span>
        )}
      </div>

      {!loading && loadError && (
        <div className="mt-4">
          <ErrorState
            compact
            title="Could not load verification status"
            message="Check your connection and try again."
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      )}

      {!loading && state && (
        <div className="mt-4 space-y-4">
          {status === 'rejected' && state.note && (
            <div className="p-3 rounded-xl bg-red-50 border-2 border-red-200 text-sm text-red-800 dark:bg-red-900/20 dark:border-red-500/30 dark:text-red-300">
              <span className="font-semibold">Moderator note:</span> {state.note}
            </div>
          )}

          {status === 'pending' ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              We'll notify you here and in your notifications once your ID has been reviewed.
            </p>
          ) : status === 'approved' ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {state.note ? `Moderator note: ${state.note}` : 'Your verified badge is now visible on your profile.'}
            </p>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              {canSubmit && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="neo-btn-primary px-4 py-2 text-sm self-start"
                >
                  {uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploading ? 'Uploading...' : status === 'rejected' ? 'Upload new student ID' : 'Upload student ID'}
                </button>
              )}
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Your ID photo is stored privately and only visible to moderators for review. JPG, PNG, WebP or GIF · max 5 MB.
              </p>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      )}
    </div>
  )
}

export default VerificationCard
