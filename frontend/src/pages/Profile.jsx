import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ProfileCard from '../components/profile/ProfileCard'
import ProfileEdit from '../components/profile/ProfileEdit'
import ProfileTabs from '../components/profile/ProfileTabs'
import VerificationCard from '../components/profile/VerificationCard'
import { LoaderCircle } from 'lucide-react'

function Profile() {
  const { user, loading, updateUser } = useAuth()
  const [showEditModal, setShowEditModal] = useState(false)

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <LoaderCircle className="h-8 w-8 text-primary-600 animate-spin" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="neo-card p-8 text-center space-y-3">
          <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Not Logged In</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">Please log in to view your profile</p>
          <Link to="/login" className="neo-btn-primary px-4 py-2 text-sm">
            Login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-8">
      <ProfileCard user={user} onEdit={() => setShowEditModal(true)} />

      <VerificationCard />

      <ProfileTabs userId={user._id} />

      {showEditModal && (
        <ProfileEdit
          user={user}
          onClose={() => setShowEditModal(false)}
          onUpdate={(updatedUser) => updateUser(updatedUser)}
        />
      )}
    </div>
  )
}

export default Profile
