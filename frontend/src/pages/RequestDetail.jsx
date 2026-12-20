import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Calendar, BadgeCheck, Tag, ArrowLeft, Trash2, CircleCheckBig } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { formatDate, getStatusColor, getTypeColor } from '../utils/helpers'
import ConfirmModal from '../components/modals/ConfirmModal'

function RequestDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)

  useEffect(() => {
    fetchRequest()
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

  const handleDelete = async () => {
    setDeleteLoading(true)
    try {
      await api.delete(`/requests/${request._id}`)
      toast.success('Request deleted')
      setShowDeleteModal(false)
      navigate('/requests')
    } catch (error) {
      toast.error('Failed to delete request')
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleFulfill = async () => {
    try {
      const res = await api.put(`/requests/${request._id}/fulfill`, {})
      setRequest(res.data)
      toast.success('Request marked as fulfilled!')
    } catch (error) {
      toast.error('Failed to fulfill request')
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
            </div>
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
          {isOwner && request.status === 'active' && (
            <div className="bg-primary-50 border-2 border-stone-900 rounded-xl p-4 space-y-3 dark:bg-primary-950/30 dark:border-primary-500/40">
              <h3 className="font-bold text-stone-900 dark:text-stone-100">Manage Request</h3>
              <div className="flex flex-wrap gap-2">
                <button onClick={handleFulfill} className="neo-btn-primary px-3.5 py-2 text-sm">
                  <CircleCheckBig className="h-4 w-4" />
                  Mark as Fulfilled
                </button>
                <button
                  onClick={() => setShowDeleteModal(true)}
                  className="flex items-center gap-2 px-3.5 py-2 bg-red-600 text-white border-2 border-stone-900 shadow-neo-sm rounded-lg text-sm font-semibold hover:bg-red-700"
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
