/**
 * Create (or update the visibility of) the Supabase Storage buckets and run a
 * tiny upload/URL/delete round trip to verify credentials and bucket access.
 *
 * Usage:
 *   npm run setup:storage
 */
const storage = require('../utils/storage');

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

const BUCKET_SPECS = [
  { name: storage.BUCKETS.media, public: true },
  { name: storage.BUCKETS.verification, public: false },
];

async function ensureBucket(client, spec) {
  const { data: buckets, error: listError } = await client.storage.listBuckets();
  if (listError) {
    throw new Error(`Could not list buckets: ${listError.message}`);
  }
  const existing = buckets.find((bucket) => bucket.name === spec.name || bucket.id === spec.name);
  const visibility = spec.public ? 'public' : 'private';
  const options = {
    public: spec.public,
    fileSizeLimit: storage.MAX_IMAGE_SIZE_BYTES,
    allowedMimeTypes: storage.ALLOWED_IMAGE_MIME_TYPES,
  };

  if (!existing) {
    const { error } = await client.storage.createBucket(spec.name, options);
    if (error) {
      throw new Error(`Could not create bucket "${spec.name}": ${error.message}`);
    }
    console.log(`Created ${visibility} bucket: ${spec.name}`);
    return;
  }

  if (Boolean(existing.public) !== spec.public) {
    const { error } = await client.storage.updateBucket(spec.name, options);
    if (error) {
      throw new Error(`Could not update bucket "${spec.name}": ${error.message}`);
    }
    console.log(`Updated bucket visibility: ${spec.name} (${visibility})`);
    return;
  }

  console.log(`Bucket ready: ${spec.name} (${visibility})`);
}

async function verifyBucketRoundTrip(spec) {
  const path = storage.buildObjectPath(`healthcheck/${Date.now()}`, 'image/png');
  try {
    await storage.uploadObject({
      bucket: spec.name,
      path,
      buffer: PNG_1X1,
      contentType: 'image/png',
    });

    const url = spec.public
      ? storage.getPublicUrl(spec.name, path)
      : await storage.createSignedUrl(spec.name, path, 60);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`URL fetch failed with status ${response.status}`);
    }

    console.log(`Verified ${spec.public ? 'public' : 'signed'} URL access in ${spec.name}`);
  } finally {
    await storage.deleteObjects(spec.name, [path]);
  }
}

async function run() {
  if (!storage.isStorageConfigured()) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env');
    process.exitCode = 1;
    return;
  }

  const client = storage.getStorageClient();
  for (const spec of BUCKET_SPECS) {
    await ensureBucket(client, spec);
    await verifyBucketRoundTrip(spec);
  }
  console.log('Supabase Storage is ready.');
}

run().catch((error) => {
  console.error('Storage setup failed:', error.message);
  process.exitCode = 1;
});
