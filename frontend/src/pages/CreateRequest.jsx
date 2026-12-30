import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { X, Calendar } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { REQUEST_TYPES } from '../utils/constants'
import DomainSelect from '../components/common/DomainSelect'

function CreateRequest() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [domains, setDomains] = useState([])
  const [categories, setCategories] = useState([])

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'buy',
    requiredDate: '',
    duration: '',
    domain: '',
    category: '',
    tags: [],
  })

  const [tagInput, setTagInput] = useState('')
  const tagEnterRef = useRef(false)

  useEffect(() => {
    fetchDomains()
  }, [])

  useEffect(() => {
    if (formData.domain) {
      const domain = domains.find((d) => String(d._id) === String(formData.domain))
      setCategories(domain?.categories || [])
    }
  }, [formData.domain, domains])

  const fetchDomains = async () => {
    try {
      const res = await api.get('/domains')
      setDomains(res.data)
    } catch (error) {
      console.error('Error fetching domains:', error)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Enter') {
        // Ignore the implicit form submission this Enter key could trigger.
        tagEnterRef.current = true
        setTimeout(() => {
          tagEnterRef.current = false
        }, 0)
      }
      const tag = tagInput.trim().toLowerCase()
      if (tag && !formData.tags.includes(tag)) {
        setFormData((prev) => ({ ...prev, tags: [...prev.tags, tag] }))
      }
      setTagInput('')
    }
  }

  const preventTagEnterSubmit = (e) => {
    if (e.key === 'Enter' && e.target?.dataset?.tagInput === 'true') {
      e.preventDefault()
    }
  }

  const removeTag = (tagToRemove) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tagToRemove),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (tagEnterRef.current) {
      tagEnterRef.current = false
      return
    }

    if (!formData.title) {
      toast.error('Please enter what you need')
      return
    }

    if (!formData.domain) {
      toast.error('Please select a domain')
      return
    }

    setLoading(true)
    try {
      const res = await api.post('/requests', formData)
      toast.success('Request created successfully!')
      navigate(`/request/${res.data._id}`)
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create request')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">Create a Request</h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">Let other students know what resource you need</p>
      </div>

      <form onSubmit={handleSubmit} onKeyDownCapture={preventTagEnterSubmit} className="space-y-6">
        {/* Request Type */}
        <div className="neo-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">What do you need?</h2>

          <div className="grid grid-cols-3 gap-3">
            {REQUEST_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, type: type.value }))}
                aria-pressed={formData.type === type.value}
                className={`py-2.5 px-4 border-2 rounded-lg font-semibold text-sm transition-all ${
                  formData.type === type.value
                    ? 'bg-primary-600 text-white border-stone-900 shadow-neo-sm dark:bg-primary-500 dark:text-stone-950 dark:border-stone-950'
                    : 'bg-white border-stone-900 text-stone-700 hover:bg-stone-100 dark:bg-stone-800 dark:border-stone-600 dark:text-stone-300'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="request-title" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Item Name *</label>
            <input
              id="request-title"
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              className="neo-input w-full px-4 py-2.5 text-sm"
              placeholder="e.g., Arduino Uno, Lab Coat, Scientific Calculator"
              required
            />
          </div>

          <div>
            <label htmlFor="request-description" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Description</label>
            <textarea
              id="request-description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={3}
              className="neo-input w-full px-4 py-2.5 text-sm resize-none"
              placeholder="Any additional details about what you need..."
            />
          </div>
        </div>

        {/* Timing */}
        <div className="neo-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">When do you need it?</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="request-needed-by" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">
                <Calendar className="h-4 w-4 inline mr-1" aria-hidden="true" />
                Needed By
              </label>
              <input
                id="request-needed-by"
                type="date"
                name="requiredDate"
                value={formData.requiredDate}
                onChange={handleChange}
                className="neo-input w-full px-4 py-2 text-sm"
              />
            </div>

            {formData.type !== 'buy' && (
              <div>
                <label htmlFor="request-duration" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Duration</label>
                <input
                  id="request-duration"
                  type="text"
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  className="neo-input w-full px-4 py-2 text-sm"
                  placeholder="e.g., 2 weeks, 1 semester"
                />
              </div>
            )}
          </div>
        </div>

        {/* Category & Tags */}
        <div className="neo-card relative z-20 p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Category &amp; Tags</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="request-domain" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Domain *</label>
              <DomainSelect
                id="request-domain"
                ariaLabel="Domain"
                domains={domains}
                value={formData.domain}
                onChange={(val) => handleChange({ target: { name: 'domain', value: val } })}
                required
              />
            </div>

            <div>
              <label htmlFor="request-category" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Category</label>
              <select
                id="request-category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="neo-input w-full px-4 py-2 text-sm disabled:opacity-50"
                disabled={!formData.domain}
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="request-tags" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Tags</label>
            {formData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {formData.tags.map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 bg-primary-100 text-primary-900 border border-primary-300 px-3 py-1 rounded-full text-xs font-semibold dark:bg-primary-500/20 dark:text-primary-300"
                  >
                    #{tag}
                    <button type="button" onClick={() => removeTag(tag)} className="hover:opacity-75" aria-label={`Remove tag ${tag}`}>
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <input
              id="request-tags"
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              data-tag-input="true"
              className="neo-input w-full px-4 py-2 text-sm"
              placeholder="Type a tag and press Enter"
            />
            <p className="text-xs text-stone-500 mt-1 dark:text-stone-400">Helps others find your request</p>
          </div>
        </div>

        {/* Submit */}
        <div className="flex gap-4">
          <button type="button" onClick={() => navigate(-1)} className="neo-btn-secondary flex-1 py-3 px-4 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="neo-btn-primary flex-1 py-3 px-4 text-sm">
            {loading ? 'Creating...' : 'Create Request'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default CreateRequest
