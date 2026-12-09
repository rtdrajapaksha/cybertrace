// Console logging plus audit_logs rows (FR-20).
// Audit writes never throw: a logging failure must not break a request.

function log(level, ...args) {
  const line = `[${new Date().toISOString()}] ${level.toUpperCase()}`;
  (level === 'error' ? console.error : console.log)(line, ...args);
}

async function audit(userId, action, details = {}) {
  // Required lazily so the logger can load before the Supabase client.
  const supabase = require('../config/supabaseClient');
  const { error } = await supabase.from('audit_logs').insert({ user_id: userId || null, action, details });
  if (error) log('error', `audit_logs insert failed (${action}):`, error.message);
}

module.exports = { log, audit };
