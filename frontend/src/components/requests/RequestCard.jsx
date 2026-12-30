import { Link, useNavigate } from 'react-router-dom'
import { Calendar, BadgeCheck } from 'lucide-react'
import { formatDate, getStatusColor, getTypeColor } from '../../utils/helpers'

function RequestCard({ request }) {
  const navigate = useNavigate()

  const handleTagClick = (e, tag) => {
    e.preventDefault()
    e.stopPropagation()
    navigate(`/tag/${encodeURIComponent(tag)}`)
  }

  return (
    <article className="neo-card-interactive p-5 flex flex-col relative">
      <div className="flex items-start justify-between mb-3">
        <div className="flex flex-wrap gap-1.5">
          <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getTypeColor(request.type)}`}>
            {request.type.charAt(0).toUpperCase() + request.type.slice(1)}
          </span>
          <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${getStatusColor(request.status)}`}>
            {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
          </span>
        </div>
      </div>

      <h3 className="font-display font-bold text-stone-900 mb-2 dark:text-stone-100">
        <Link
          to={`/request/${request._id}`}
          className="after:absolute after:inset-0 after:content-['']"
        >
          {request.title}
        </Link>
      </h3>

      {request.description && (
        <p className="text-sm text-stone-600 line-clamp-2 mb-3 dark:text-stone-400">{request.description}</p>
      )}

      <div className="flex flex-wrap gap-3 text-xs text-stone-500 mb-3 dark:text-stone-400">
        {request.requiredDate && (
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            Needed by {formatDate(request.requiredDate)}
          </span>
        )}
        {request.duration && (
          <span className="px-2 py-0.5 rounded bg-stone-100 border border-stone-300 text-stone-700 dark:bg-stone-800 dark:border-stone-600 dark:text-stone-300">
            Duration: {request.duration}
          </span>
        )}
      </div>

      {request.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {request.tags.slice(0, 4).map((tag, i) => (
            <button
              key={i}
              type="button"
              onClick={(e) => handleTagClick(e, tag)}
              className="relative z-10 text-xs font-semibold text-primary-800 bg-primary-100 border border-primary-300 px-2 py-0.5 rounded-full hover:bg-primary-200 dark:bg-primary-500/20 dark:text-primary-300 dark:border-primary-500/40"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      <div className="mt-auto pt-3 border-t border-stone-200 flex items-center justify-between dark:border-stone-700">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-full bg-primary-100 border border-stone-900 flex items-center justify-center flex-shrink-0 dark:bg-primary-500/20 dark:border-stone-600">
            {request.requester?.avatar ? (
              <img src={request.requester.avatar} alt="" className="w-full h-full rounded-full object-cover" />
            ) : (
              <span className="text-xs text-primary-800 font-bold dark:text-primary-300">
                {request.requester?.name?.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <span className="text-xs font-medium text-stone-700 flex items-center gap-1 truncate dark:text-stone-300">
            {request.requester?.name}
            {request.requester?.verified && <BadgeCheck className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400 flex-shrink-0" />}
          </span>
        </div>

        <span className="text-xs text-stone-400 dark:text-stone-500 flex-shrink-0">
          {formatDate(request.createdAt)}
        </span>
      </div>
    </article>
  )
}

export default RequestCard
