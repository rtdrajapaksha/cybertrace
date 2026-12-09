// FR-12: every /api route (except health) needs the user's Supabase token:
//   Authorization: Bearer <access_token>
// On success, req.user = the Supabase user (req.user.id is their user_id).
const supabase = require('../config/supabaseClient');
const { audit } = require('../utils/logger');

async function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Not logged in.' });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    audit(null, 'AUTH_FAILED', { path: req.originalUrl });
    return res.status(401).json({ error: 'Your session has expired. Log in again.' });
  }
  req.user = data.user;
  return next();
}

module.exports = { requireAuth };
