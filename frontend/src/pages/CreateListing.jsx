import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { X, Plus, MapPin, LoaderCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { LISTING_TYPES, CONDITIONS, CAMPUS_LOCATIONS } from '../utils/constants'
import DomainSelect from '../components/common/DomainSelect'
import {
  IMAGE_ACCEPT,
  MAX_LISTING_PHOTOS,
  validateImageFile,
  buildImageFormData,
  imageUploadConfig,
} from '../utils/upload'

function CreateListing() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = Boolean(id)
  const [loading, setLoading] = useState(false)
  const [domains, setDomains] = useState([])
  const [selectedDomain, setSelectedDomain] = useState(null)
  const [categories, setCategories] = useState([])

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'sell',
    price: '',
    rentPrice: '',
    rentDuration: '',
    deposit: '',
    condition: 'good',
    availability: '',
    domain: '',
    category: '',
    subcategory: '',
    tags: [],
    location: '',
    photos: [],
  })

  const [tagInput, setTagInput] = useState('')
  const tagEnterRef = useRef(false)
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const photoInputRef = useRef(null)
  const newUploadsRef = useRef(new Set())

  useEffect(() => {
    fetchDomains()
  }, [])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await api.get(`/listings/${id}`)
        if (cancelled) return
        const l = res.data
        setFormData({
          title: l.title || '',
          description: l.description || '',
          type: l.type || 'sell',
          price: l.price ?? '',
          rentPrice: l.rentPrice ?? '',
          rentDuration: l.rentDuration || '',
          deposit: l.deposit ?? '',
          condition: l.condition || 'good',
          availability: l.availability || '',
          domain: l.domain?._id || l.domain || '',
          category: l.category || '',
          subcategory: l.subcategory || '',
          tags: l.tags || [],
          location: l.location || '',
          photos: l.photos || [],
        })
      } catch (error) {
        toast.error('Could not load listing')
        navigate('/')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id, navigate])

  useEffect(() => {
    if (formData.domain) {
      const domain = domains.find((d) => String(d._id) === String(formData.domain))
      setSelectedDomain(domain)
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

  const handlePhotoSelect = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0) return

    const remaining = MAX_LISTING_PHOTOS - formData.photos.length
    if (remaining <= 0) {
      toast.error(`You can add up to ${MAX_LISTING_PHOTOS} photos`)
      return
    }
    if (files.length > remaining) {
      toast.error(`You can add up to ${MAX_LISTING_PHOTOS} photos (${remaining} slot${remaining === 1 ? '' : 's'} left)`)
    }

    setUploadingPhotos(true)
    try {
      for (const file of files.slice(0, remaining)) {
        const validationError = validateImageFile(file)
        if (validationError) {
          toast.error(`${file.name}: ${validationError}`)
          continue
        }
        try {
          const res = await api.post('/listings/photos', buildImageFormData(file), imageUploadConfig)
          const url = res.data.url
          newUploadsRef.current.add(url)
          setFormData((prev) => ({ ...prev, photos: [...prev.photos, url] }))
        } catch (error) {
          toast.error(error.response?.data?.message || `Could not upload ${file.name}`)
        }
      }
    } finally {
      setUploadingPhotos(false)
    }
  }

  const handleRemovePhoto = (photo) => {
    setFormData((prev) => ({
      ...prev,
      photos: prev.photos.filter((p) => p !== photo),
    }))
    if (newUploadsRef.current.has(photo)) {
      newUploadsRef.current.delete(photo)
      api.delete('/listings/photos', { data: { url: photo } }).catch(() => {})
    }
  }

  const handleCancel = async () => {
    const pendingUploads = [...newUploadsRef.current]
    newUploadsRef.current.clear()
    if (pendingUploads.length > 0) {
      await Promise.allSettled(
        pendingUploads.map((url) => api.delete('/listings/photos', { data: { url } }))
      )
    }
    navigate(-1)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (tagEnterRef.current) {
      tagEnterRef.current = false
      return
    }

    if (!formData.title || !formData.description || !formData.type) {
      toast.error('Please fill in all required fields')
      return
    }

    if (!formData.domain) {
      toast.error('Please select a domain')
      return
    }

    if ((formData.type === 'sell' || formData.type === 'rent') && !formData.price) {
      toast.error('Please set a price in ₹')
      return
    }

    setLoading(true)
    try {
      const res = isEdit
        ? await api.put(`/listings/${id}`, formData)
        : await api.post('/listings', formData)
      newUploadsRef.current.clear()
      toast.success(isEdit ? 'Listing updated successfully!' : 'Listing created successfully!')
      navigate(`/listing/${res.data._id}`)
    } catch (error) {
      toast.error(error.response?.data?.message || `Failed to ${isEdit ? 'update' : 'create'} listing`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100">
          {isEdit ? 'Edit Campus Resource' : 'Post a Campus Resource'}
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          {isEdit
            ? 'Update the details of your listing'
            : 'Sell, rent, lend, or donate items to verified students'}
        </p>
      </div>

      <form onSubmit={handleSubmit} onKeyDownCapture={preventTagEnterSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="neo-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Basic Information</h2>

          <div>
            <label htmlFor="listing-title" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Title *</label>
            <input
              id="listing-title"
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              className="neo-input w-full px-4 py-2.5 text-sm"
              placeholder="e.g., Casio fx-991EX Calculator, Arduino Uno Kit"
              required
            />
          </div>

          <div>
            <label htmlFor="listing-description" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Description *</label>
            <textarea
              id="listing-description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={4}
              className="neo-input w-full px-4 py-2.5 text-sm resize-none"
              placeholder="Describe condition, included accessories, and usage..."
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Photos</label>
            <div className="flex gap-2.5 flex-wrap">
              {formData.photos.map((photo, i) => (
                <div key={`${photo}-${i}`} className="relative w-20 h-20">
                  <img src={photo} alt={`Listing photo ${i + 1}`} className="w-full h-full object-cover rounded-lg border-2 border-stone-900" />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(photo)}
                    className="absolute -top-2 -right-2 w-5 h-5 bg-red-600 text-white rounded-full flex items-center justify-center border border-stone-900"
                    aria-label={`Remove photo ${i + 1}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={uploadingPhotos || formData.photos.length >= MAX_LISTING_PHOTOS}
                className="w-20 h-20 border-2 border-dashed border-stone-400 rounded-lg flex items-center justify-center text-stone-400 hover:border-primary-600 hover:text-primary-600 disabled:opacity-50 disabled:cursor-not-allowed dark:border-stone-600 dark:text-stone-500"
                aria-label="Add photos"
              >
                {uploadingPhotos ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <Plus className="h-6 w-6" />}
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </div>
            <p className="text-xs text-stone-500 mt-1.5 dark:text-stone-400">
              JPG, PNG, WebP or GIF · up to {MAX_LISTING_PHOTOS} photos ({formData.photos.length}/{MAX_LISTING_PHOTOS}) · max 5 MB each
            </p>
          </div>
        </div>

        {/* Listing Type & Price */}
        <div className="neo-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Listing Type &amp; Pricing (₹)</h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {LISTING_TYPES.map((type) => (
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {(formData.type === 'sell' || formData.type === 'rent') && (
              <div>
                <label htmlFor="listing-price" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Price (₹) *</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-stone-500 dark:text-stone-400">₹</span>
                  <input
                    id="listing-price"
                    type="number"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    className="neo-input w-full pl-8 pr-4 py-2 text-sm"
                    placeholder="0"
                    min="0"
                    step="1"
                    required
                  />
                </div>
              </div>
            )}

            {formData.type === 'rent' && (
              <>
                <div>
                  <label htmlFor="listing-rent-price" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Rent Price / Day (₹)</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-stone-500 dark:text-stone-400">₹</span>
                    <input
                      id="listing-rent-price"
                      type="number"
                      name="rentPrice"
                      value={formData.rentPrice}
                      onChange={handleChange}
                      className="neo-input w-full pl-8 pr-4 py-2 text-sm"
                      placeholder="0"
                      min="0"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="listing-rent-duration" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Duration</label>
                  <input
                    id="listing-rent-duration"
                    type="text"
                    name="rentDuration"
                    value={formData.rentDuration}
                    onChange={handleChange}
                    className="neo-input w-full px-4 py-2 text-sm"
                    placeholder="e.g., 1 week, 1 semester"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="listing-condition" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Condition *</label>
              <select
                id="listing-condition"
                name="condition"
                value={formData.condition}
                onChange={handleChange}
                className="neo-input w-full px-4 py-2 text-sm"
              >
                {CONDITIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            {formData.type === 'rent' && (
              <div>
                <label htmlFor="listing-deposit" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Refundable Deposit (₹)</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-stone-500 dark:text-stone-400">₹</span>
                  <input
                    id="listing-deposit"
                    type="number"
                    name="deposit"
                    value={formData.deposit}
                    onChange={handleChange}
                    className="neo-input w-full pl-8 pr-4 py-2 text-sm"
                    placeholder="0"
                    min="0"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Domain & Category */}
        <div className="neo-card relative z-20 p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Category</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="listing-domain" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Domain *</label>
              <DomainSelect
                id="listing-domain"
                ariaLabel="Domain"
                domains={domains}
                value={formData.domain}
                onChange={(val) => handleChange({ target: { name: 'domain', value: val } })}
                required
              />
            </div>

            <div>
              <label htmlFor="listing-category" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Category</label>
              <select
                id="listing-category"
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

            <div>
              <label htmlFor="listing-subcategory" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Subcategory</label>
              <select
                id="listing-subcategory"
                name="subcategory"
                value={formData.subcategory}
                onChange={handleChange}
                className="neo-input w-full px-4 py-2 text-sm disabled:opacity-50"
                disabled={!formData.category}
              >
                <option value="">Select subcategory</option>
                {categories
                  .find((c) => c.name === formData.category)
                  ?.items?.map((item) => (
                    <option key={item.slug} value={item.name}>{item.name}</option>
                  ))}
              </select>
            </div>
          </div>
        </div>

        {/* Tags & Location */}
        <div className="neo-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Tags &amp; Pickup Location</h2>

          <div>
            <label htmlFor="listing-tags" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">Tags</label>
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
              id="listing-tags"
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              data-tag-input="true"
              className="neo-input w-full px-4 py-2 text-sm"
              placeholder="Type a tag and press Enter"
            />
            <p className="text-xs text-stone-500 mt-1 dark:text-stone-400">Press Enter or comma to add tag</p>
          </div>

          <div>
            <label htmlFor="listing-location" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-300">
              <MapPin className="h-4 w-4 inline mr-1" aria-hidden="true" />
              Pickup Location
            </label>
            <select id="listing-location" name="location" value={formData.location} onChange={handleChange} className="neo-input w-full px-4 py-2 text-sm">
              <option value="">Select pickup location</option>
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Submit */}
        <div className="flex gap-4">
          <button type="button" onClick={handleCancel} disabled={loading || uploadingPhotos} className="neo-btn-secondary flex-1 py-3 px-4 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={loading} className="neo-btn-primary flex-1 py-3 px-4 text-sm">
            {loading ? (isEdit ? 'Saving...' : 'Creating...') : isEdit ? 'Save Changes' : 'Create Listing'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default CreateListing
