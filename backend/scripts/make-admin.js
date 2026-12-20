/**
 * Promote (or demote) a user to moderator / admin.
 *
 * Usage:
 *   npm run make:admin -- demo.arjun@anurag.edu.in
 *   npm run make:admin -- someone@gmail.com moderator
 *   npm run make:admin -- someone@gmail.com student
 */
const mongoose = require('mongoose');
const config = require('../config/config');
const User = require('../models/User');

const VALID_ROLES = ['student', 'moderator', 'admin'];

async function run() {
  const [email, requestedRole = 'admin'] = process.argv.slice(2);

  if (!email) {
    console.error('Usage: npm run make:admin -- <email> [student|moderator|admin]');
    process.exitCode = 1;
    return;
  }
  if (!VALID_ROLES.includes(requestedRole)) {
    console.error(`Invalid role "${requestedRole}". Use one of: ${VALID_ROLES.join(', ')}`);
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(config.MONGODB_URI);

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    console.error(`No user found with email: ${email}`);
    process.exitCode = 1;
    return;
  }

  const previousRole = user.role;
  user.role = requestedRole;
  await user.save();

  console.log(`${user.name} <${user.email}>: ${previousRole} -> ${user.role}`);
}

run()
  .catch((error) => {
    console.error('Failed to update role:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
