const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const config = require('../config/config');

// Public bucket for listing photos and avatars; private bucket for student IDs.
const BUCKETS = {
  media: config.SUPABASE_MEDIA_BUCKET || 'campuscycle-media',
  verification: config.SUPABASE_VERIFICATION_BUCKET || 'campuscycle-verification',
};

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const IMAGE_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const ALLOWED_IMAGE_MIME_TYPES = Object.keys(IMAGE_MIME_TYPES);

const isStorageConfigured = () => Boolean(config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY);

const getStorageClient = () => {
  if (!isStorageConfigured()) {
    const error = new Error('Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.');
    error.status = 503;
    throw error;
  }
  return createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
};

const extensionForMime = (mimeType) => IMAGE_MIME_TYPES[String(mimeType || '').toLowerCase()];

const isAllowedImageMime = (mimeType) => Boolean(extensionForMime(mimeType));

// Identifies the real image type from its magic bytes (client-declared MIME types can be forged).
const detectImageMime = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) return null;
  const startsWith = (bytes, offset = 0) =>
    buffer.length >= offset + bytes.length && bytes.every((byte, index) => buffer[offset + index] === byte);

  if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (buffer.length >= 6) {
    const gifHeader = buffer.subarray(0, 6).toString('ascii');
    if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') return 'image/gif';
  }
  if (
    buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
};

// Builds a storage object path under a safe prefix, e.g. "listings/<userId>/<uuid>.jpg".
// Future chat image uploads use the same helper: buildObjectPath(`chat/${conversationId}`, mimeType).
const buildObjectPath = (prefix, mimeType) => {
  const segments = String(prefix || '').split('/').filter(Boolean);
  const isSafe = segments.length > 0
    && segments.every((segment) => /^[a-zA-Z0-9_-]+$/.test(segment));
  if (!isSafe) {
    throw new Error('Invalid storage path prefix');
  }
  const extension = extensionForMime(mimeType);
  if (!extension) {
    throw new Error('Unsupported image type');
  }
  return `${segments.join('/')}/${crypto.randomUUID()}.${extension}`;
};

const listingPhotoPath = (userId, mimeType) => buildObjectPath(`listings/${userId}`, mimeType);
const avatarPath = (userId, mimeType) => buildObjectPath(`avatars/${userId}`, mimeType);
const verificationDocumentPath = (userId, mimeType) => buildObjectPath(`verification/${userId}`, mimeType);

const assertKnownBucket = (bucket) => {
  if (!Object.values(BUCKETS).includes(bucket)) {
    throw new Error('Unknown storage bucket');
  }
};

const uploadObject = async ({ bucket, path, buffer, contentType, cacheControl = '3600' }) => {
  assertKnownBucket(bucket);
  if (!path) {
    throw new Error('Storage object path is required');
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Uploaded file is empty');
  }
  const { data, error } = await getStorageClient().storage
    .from(bucket)
    .upload(path, buffer, {
      contentType,
      cacheControl,
      upsert: false,
    });
  if (error || !data) {
    const uploadError = new Error(error?.message || 'Failed to upload file to storage');
    uploadError.status = 502;
    throw uploadError;
  }
  return data.path;
};

const deleteObjects = async (bucket, paths) => {
  assertKnownBucket(bucket);
  const list = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
  if (list.length === 0) return;
  const { error } = await getStorageClient().storage.from(bucket).remove(list);
  if (error) {
    const deleteError = new Error(error.message || 'Failed to delete file from storage');
    deleteError.status = 502;
    throw deleteError;
  }
};

const publicUrlPrefix = (bucket) => {
  assertKnownBucket(bucket);
  return `${String(config.SUPABASE_URL || '').replace(/\/+$/, '')}/storage/v1/object/public/${bucket}/`;
};

// Returns the object path for a URL that belongs to our public bucket, else null.
const storagePathFromPublicUrl = (bucket, url) => {
  if (!isStorageConfigured() || typeof url !== 'string') return null;
  const prefix = publicUrlPrefix(bucket);
  if (!url.startsWith(prefix)) return null;
  const path = url.slice(prefix.length);
  return path && !path.includes('..') ? path : null;
};

const getPublicUrl = (bucket, path) => {
  assertKnownBucket(bucket);
  const { data } = getStorageClient().storage.from(bucket).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error('Could not build public URL');
  }
  return data.publicUrl;
};

// Best-effort removal of public objects. Only objects under allowedPrefix are touched
// so a request body can never delete another user's media.
const deletePublicUrls = async (bucket, urls, allowedPrefix) => {
  if (!isStorageConfigured()) return;
  const paths = (Array.isArray(urls) ? urls : [urls])
    .map((url) => storagePathFromPublicUrl(bucket, url))
    .filter((path) => path && path.startsWith(allowedPrefix));
  if (paths.length === 0) return;
  try {
    await deleteObjects(bucket, paths);
  } catch (error) {
    console.error('Storage cleanup failed:', error.message);
  }
};

const createSignedUrl = async (bucket, path, expiresIn = 300) => {
  assertKnownBucket(bucket);
  const { data, error } = await getStorageClient().storage
    .from(bucket)
    .createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) {
    const signError = new Error(error?.message || 'Failed to create signed URL');
    signError.status = 502;
    throw signError;
  }
  return data.signedUrl;
};

module.exports = {
  BUCKETS,
  MAX_IMAGE_SIZE_BYTES,
  ALLOWED_IMAGE_MIME_TYPES,
  isStorageConfigured,
  getStorageClient,
  extensionForMime,
  isAllowedImageMime,
  detectImageMime,
  buildObjectPath,
  listingPhotoPath,
  avatarPath,
  verificationDocumentPath,
  uploadObject,
  deleteObjects,
  publicUrlPrefix,
  storagePathFromPublicUrl,
  deletePublicUrls,
  getPublicUrl,
  createSignedUrl,
};
