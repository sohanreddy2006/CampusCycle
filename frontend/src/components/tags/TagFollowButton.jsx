import { useState } from 'react'
import { Tag, Check } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useAuth } from '../../context/AuthContext'

function TagFollowButton({ tag, onToggle }) {
  const { user } = useAuth()
  const [isFollowing, setIsFollowing] = useState(
    tag.followers?.includes(user?._id) || false
  )
  const [followersCount, setFollowersCount] = useState(tag.count || 0)
  const [loading, setLoading] = useState(false)

  const handleToggle = async (e) => {
    e.preventDefault()
    e.stopPropagation()

    if (!user) {
      toast.error('Please login to follow tags')
      return
    }

    setLoading(true)
    try {
      const res = await api.post(`/tags/${tag._id}/follow`)
      setIsFollowing(res.data.followed)
      setFollowersCount(res.data.followersCount)
      toast.success(res.data.followed ? 'Tag followed!' : 'Tag unfollowed')
      if (onToggle) onToggle(tag._id, res.data.followed)
    } catch (error) {
      toast.error('Failed to follow tag')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
        isFollowing
          ? 'bg-primary-600 text-white border-stone-900 dark:bg-primary-500 dark:text-stone-950'
          : 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-600 dark:hover:bg-stone-700'
      } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      {isFollowing ? (
        <>
          <Check className="h-3 w-3" />
          Following
        </>
      ) : (
        <>
          <Tag className="h-3 w-3" />
          Follow
        </>
      )}
    </button>
  )
}

export default TagFollowButton
