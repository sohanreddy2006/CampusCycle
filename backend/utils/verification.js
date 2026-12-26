// Normalizes the student-ID verification state. Legacy/seeded accounts that only
// carry the verified boolean are treated as approved.
const getVerificationState = (user) => {
  const verification = (user && user.verification) || {};
  let status = verification.status || 'unverified';
  if (user && user.verified && status !== 'pending' && status !== 'rejected') {
    status = 'approved';
  }
  return {
    status,
    verified: Boolean(user && user.verified),
    note: verification.note || '',
    submittedAt: verification.submittedAt || null,
    reviewedAt: verification.reviewedAt || null,
  };
};

module.exports = { getVerificationState };
