import { useState, useRef } from 'react'
import { X, Camera, LoaderCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../utils/api'
import { useEscapeKey } from '../../hooks/useEscapeKey'
import {
  IMAGE_ACCEPT,
  validateImageFile,
  buildImageFormData,
  imageUploadConfig,
} from '../../utils/upload'

function ProfileEdit({ user, onClose, onUpdate }) {
  const [formData, setFormData] = useState({
    name: user.name || '',
    bio: user.bio || '',
    phone: user.phone || '',
  })
  const [avatar, setAvatar] = useState(user.avatar || '')
  const [loading, setLoading] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef(null)

  useEscapeKey(() => {
    if (!loading && !uploadingAvatar) onClose()
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleAvatarSelect = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const validationError = validateImageFile(file)
    if (validationError) {
      toast.error(validationError)
      return
    }

    setUploadingAvatar(true)
    try {
      const res = await api.post('/users/avatar', buildImageFormData(file), imageUploadConfig)
      setAvatar(res.data.avatar || '')
      onUpdate(res.data)
      toast.success('Avatar updated')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update avatar')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const res = await api.put('/users/profile', formData)
      toast.success('Profile updated successfully')
      onUpdate(res.data)
      onClose()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-edit-title"
    >
      <div className="neo-card w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b-2 border-stone-900 dark:border-stone-700">
          <h2 id="profile-edit-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">Edit Profile</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={loading || uploadingAvatar}
            className="p-1.5 hover:bg-stone-100 rounded-lg text-stone-600 dark:text-stone-400 dark:hover:bg-stone-800 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex justify-center">
            <div className="relative">
              <div className="w-20 h-20 rounded-2xl border-2 border-stone-900 bg-stone-200 overflow-hidden dark:border-stone-600 dark:bg-stone-800">
                {avatar ? (
                  <img src={avatar} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-primary-100 text-primary-800 text-2xl font-bold dark:bg-primary-500/20 dark:text-primary-300">
                    {user.name?.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute -bottom-1 -right-1 p-1.5 bg-primary-600 text-white border-2 border-stone-900 rounded-full hover:bg-primary-700 disabled:opacity-60"
                aria-label="Change avatar"
              >
                {uploadingAvatar ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                onChange={handleAvatarSelect}
                className="hidden"
              />
            </div>
          </div>
          <p className="text-center text-xs text-stone-500 dark:text-stone-400">
            {uploadingAvatar ? 'Uploading avatar...' : 'Click the camera to change your avatar (max 5 MB)'}
          </p>

          <div>
            <label htmlFor="profile-name" className="block text-sm font-semibold text-stone-700 mb-1 dark:text-stone-300">Name</label>
            <input
              id="profile-name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="neo-input w-full px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="profile-bio" className="block text-sm font-semibold text-stone-700 mb-1 dark:text-stone-300">Bio</label>
            <textarea
              id="profile-bio"
              name="bio"
              value={formData.bio}
              onChange={handleChange}
              rows={3}
              maxLength={500}
              className="neo-input w-full px-3 py-2 text-sm resize-none"
              placeholder="Tell fellow students about yourself..."
            />
            <p className="text-xs text-stone-500 mt-1 dark:text-stone-400">{formData.bio.length}/500</p>
          </div>

          <div>
            <label htmlFor="profile-phone" className="block text-sm font-semibold text-stone-700 mb-1 dark:text-stone-300">Phone</label>
            <input
              id="profile-phone"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="neo-input w-full px-3 py-2 text-sm"
              placeholder="+91 XXXXX XXXXX"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} disabled={loading} className="neo-btn-secondary flex-1 px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={loading || uploadingAvatar} className="neo-btn-primary flex-1 px-4 py-2 text-sm">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ProfileEdit
