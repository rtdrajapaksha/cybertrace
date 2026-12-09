// Server-side Supabase client using the service_role key.
// This key BYPASSES Row-Level Security, so every query in this backend
// must filter by the logged-in user's id itself.
const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

const supabase = createClient(env.supabaseUrl, env.serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

module.exports = supabase;
