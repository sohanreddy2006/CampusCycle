import { Mail, Phone, Calendar, BadgeCheck, Edit, Star } from 'lucide-react'
import { formatDate } from '../../utils/helpers'

function ProfileCard({ user, onEdit }) {
  const avgRating =
    user.reputation?.totalRatings > 0
      ? (user.reputation.rating / user.reputation.totalRatings).toFixed(1)
      : '0.0'

  return (
    <div className="neo-card overflow-hidden">
      <div className="bg-gradient-to-r from-primary-600 via-teal-500 to-amber-400 h-32 border-b-2 border-stone-900 dark:border-stone-700" />

      <div className="px-6 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between -mt-12 gap-4">
          <div className="flex items-end gap-4">
            <div className="w-24 h-24 rounded-2xl border-2 border-stone-900 bg-stone-200 overflow-hidden shadow-neo-sm dark:border-stone-600 dark:bg-stone-800">
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-primary-100 text-primary-800 text-3xl font-bold dark:bg-primary-500/20 dark:text-primary-300">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="mb-1">
              <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2 dark:text-stone-100">
                {user.name}
                {user.verified && <BadgeCheck className="h-6 w-6 text-primary-600 dark:text-primary-400" />}
              </h1>
              <p className="text-stone-500 text-sm capitalize dark:text-stone-400">{user.role}</p>
            </div>
          </div>

          <button onClick={onEdit} className="neo-btn-secondary px-4 py-2 text-sm self-start sm:self-auto">
            <Edit className="h-4 w-4" />
            Edit Profile
          </button>
        </div>

        {user.bio && <p className="mt-4 text-sm text-stone-700 dark:text-stone-300">{user.bio}</p>}

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-stone-500 dark:text-stone-400">
          <span className="flex items-center gap-1.5">
            <Mail className="h-4 w-4" />
            {user.email}
          </span>
          {user.phone && (
            <span className="flex items-center gap-1.5">
              <Phone className="h-4 w-4" />
              {user.phone}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" />
            Joined {formatDate(user.createdAt)}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-stone-200 dark:border-stone-700">
          <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
            <div className="flex items-center justify-center gap-1 text-amber-500 mb-0.5">
              <Star className="h-4 w-4 fill-current" />
              <span className="text-lg font-bold text-stone-900 dark:text-stone-100">{avgRating}</span>
            </div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Rating</p>
          </div>
          <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
            <div className="text-lg font-bold text-stone-900 mb-0.5 dark:text-stone-100">{user.reputation?.listings || 0}</div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Listings</p>
          </div>
          <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
            <div className="text-lg font-bold text-stone-900 mb-0.5 dark:text-stone-100">{user.reputation?.completedExchanges || 0}</div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Exchanges</p>
          </div>
          <div className="p-3 rounded-xl bg-stone-100 border border-stone-300 text-center dark:bg-stone-800 dark:border-stone-700">
            <div className="text-lg font-bold text-stone-900 mb-0.5 dark:text-stone-100">{user.reputation?.totalRatings || 0}</div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Reviews</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProfileCard
