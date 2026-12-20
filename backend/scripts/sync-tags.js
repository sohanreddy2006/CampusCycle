/**
 * Backfill Tag documents for tag strings used in listings and recompute counts.
 *
 * Listings store tags as plain lowercase strings. The Tag collection powers
 * tag pages and follow buttons, so every tag string needs a matching document.
 * Safe to run repeatedly.
 *
 * Usage: npm run sync:tags
 */
const mongoose = require('mongoose');
const config = require('../config/config');
const Listing = require('../models/Listing');
const Tag = require('../models/Tag');

const slugify = (name) => name.trim().toLowerCase().replace(/\s+/g, '-');

async function run() {
  await mongoose.connect(config.MONGODB_URI);
  console.log(`Connected to ${config.MONGODB_URI}`);

  const listings = await Listing.find({}, 'tags').lean();
  const counts = new Map();
  for (const listing of listings) {
    for (const raw of listing.tags || []) {
      const name = String(raw).trim().toLowerCase();
      if (!name) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }

  let created = 0;
  let updated = 0;

  for (const [name, count] of counts) {
    const slug = slugify(name);
    const existing = await Tag.findOne({ $or: [{ name }, { slug }] });
    if (!existing) {
      await Tag.create({ name, slug, count });
      created += 1;
    } else {
      if (existing.count !== count || existing.name !== name || existing.slug !== slug) {
        existing.name = name;
        existing.slug = slug;
        existing.count = count;
        await existing.save();
        updated += 1;
      }
    }
  }

  const total = await Tag.countDocuments();
  console.log('--- Tag sync summary ---');
  console.log(`Tag strings found in listings: ${counts.size}`);
  console.log(`Tag documents created:         ${created}`);
  console.log(`Tag documents updated:         ${updated}`);
  console.log(`Tag documents total:           ${total}`);
}

run()
  .catch((error) => {
    console.error('Tag sync failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
