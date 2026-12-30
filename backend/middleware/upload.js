const multer = require('multer');
const { MAX_IMAGE_SIZE_BYTES, isAllowedImageMime, detectImageMime } = require('../utils/storage');

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!isAllowedImageMime(file.mimetype)) {
      const error = new Error('Only JPG, PNG, WebP, or GIF images are allowed');
      error.status = 400;
      return cb(error);
    }
    cb(null, true);
  },
});

// Parses a single image field and returns JSON 400 errors instead of Multer's HTML errors.
const uploadSingleImage = (fieldName) => (req, res, next) => {
  imageUpload.single(fieldName)(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'Image must be 5 MB or smaller' });
      }
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({ message: `Expected image file in field "${fieldName}"` });
        }
        return res.status(400).json({ message: error.message });
      }
      return res.status(400).json({ message: error.message || 'Invalid image upload' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Image file is required' });
    }
    if (req.file.size === 0) {
      return res.status(400).json({ message: 'Image file is empty' });
    }
    const detectedMime = detectImageMime(req.file.buffer);
    if (!detectedMime) {
      return res.status(400).json({ message: 'File content is not a valid JPG, PNG, WebP, or GIF image' });
    }
    // Trust the detected type, not the client-supplied one, for the stored extension and content type.
    req.file.mimetype = detectedMime;
    next();
  });
};

module.exports = { uploadSingleImage };
