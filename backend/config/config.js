require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';

const parseOrigins = (value, fallback) =>
  String(value === undefined || value === '' ? fallback : value)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const config = {
  NODE_ENV,
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/campuscycle',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRE: process.env.JWT_EXPIRE || '7d',
  UNIVERSITY_EMAIL_DOMAIN: (process.env.UNIVERSITY_EMAIL_DOMAIN || '@university.edu').toLowerCase(),
  CORS_ORIGINS: parseOrigins(process.env.CORS_ORIGINS, 'http://localhost:3000,http://127.0.0.1:3000'),
  TRUST_PROXY: process.env.TRUST_PROXY || '',
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_MEDIA_BUCKET: process.env.SUPABASE_MEDIA_BUCKET || 'campuscycle-media',
  SUPABASE_VERIFICATION_BUCKET: process.env.SUPABASE_VERIFICATION_BUCKET || 'campuscycle-verification',
};

// Fail fast at startup instead of booting with insecure or missing configuration.
const validateConfig = () => {
  const missing = [];
  if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');

  if (config.NODE_ENV === 'production') {
    if (!process.env.MONGODB_URI) missing.push('MONGODB_URI');
    if (!process.env.SUPABASE_URL) missing.push('SUPABASE_URL');
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY');
    if (!process.env.CORS_ORIGINS) missing.push('CORS_ORIGINS');
  }

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (config.NODE_ENV === 'production' && config.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
  if (config.NODE_ENV === 'production' && config.CORS_ORIGINS.some((origin) => origin === '*')) {
    throw new Error('CORS_ORIGINS must list explicit origins in production');
  }
};

config.validateConfig = validateConfig;

module.exports = config;
