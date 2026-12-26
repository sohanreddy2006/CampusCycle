export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif'
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_LISTING_PHOTOS = 5

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export const validateImageFile = (file) => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Only JPG, PNG, WebP, or GIF images are allowed'
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image must be 5 MB or smaller'
  }
  return null
}

export const buildImageFormData = (file) => {
  const formData = new FormData()
  formData.append('image', file)
  return formData
}

// Overrides the api instance JSON default so axios sends the FormData as multipart.
export const imageUploadConfig = {
  headers: { 'Content-Type': 'multipart/form-data' },
}
