/**
 * Merge duplicate conversations that share the same participant pair.
 *
 * - Oldest conversation is kept.
 * - Messages from duplicates are moved to the keeper.
 * - Latest lastMessage/lastMessageAt is preserved.
 * - Duplicate conversations are deleted.
 * - The deterministic pair `key` is set on the keeper.
 *
 * Safe to run repeatedly: a second run reports 0 merges.
 *
 * Usage: npm run dedupe:conversations
 */
const mongoose = require('mongoose');
const config = require('../config/config');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

const pairKey = (participants) =>
  participants.map((p) => p.toString()).sort().join('_');

const messageTime = (c) => new Date(c.lastMessageAt || c.updatedAt || 0).getTime();

async function run() {
  await mongoose.connect(config.MONGODB_URI);
  console.log(`Connected to ${config.MONGODB_URI}`);

  // Make sure the unique index exists before we touch data.
  await Conversation.syncIndexes();

  const conversations = await Conversation.find({}).sort({ createdAt: 1 });
  const groups = new Map();

  for (const conversation of conversations) {
    if (!conversation.participants || conversation.participants.length < 2) continue;
    const key = pairKey(conversation.participants);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(conversation);
  }

  let mergedMessages = 0;
  let deletedConversations = 0;
  let keysUpdated = 0;
  let groupsMerged = 0;

  for (const [key, list] of groups) {
    const [keeper, ...duplicates] = list; // oldest first

    if (keeper.key !== key) {
      keeper.key = key;
      keysUpdated += 1;
    }

    if (duplicates.length > 0) {
      groupsMerged += 1;
      let latest = keeper;

      for (const duplicate of duplicates) {
        const moved = await Message.updateMany(
          { conversation: duplicate._id },
          { $set: { conversation: keeper._id } }
        );
        mergedMessages += moved.modifiedCount;

        if (messageTime(duplicate) > messageTime(latest)) latest = duplicate;
        if (!keeper.listing && duplicate.listing) keeper.listing = duplicate.listing;

        await Conversation.deleteOne({ _id: duplicate._id });
        deletedConversations += 1;
      }

      if (latest !== keeper) {
        keeper.lastMessage = latest.lastMessage;
        keeper.lastMessageAt = latest.lastMessageAt;
      }
    }

    await keeper.save();
  }

  const remaining = await Conversation.countDocuments();
  console.log('--- Dedupe summary ---');
  console.log(`Conversation groups scanned: ${groups.size}`);
  console.log(`Duplicate groups merged:    ${groupsMerged}`);
  console.log(`Messages moved:             ${mergedMessages}`);
  console.log(`Duplicate threads removed:  ${deletedConversations}`);
  console.log(`Keys set/updated:           ${keysUpdated}`);
  console.log(`Conversations remaining:    ${remaining}`);
}

run()
  .catch((error) => {
    console.error('Dedupe failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
