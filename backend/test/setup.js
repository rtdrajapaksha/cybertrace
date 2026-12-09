// Shared test setup: dummy settings so the app can load without a real
// Supabase project, plus fakes for Supabase and outside APIs.
process.env.SUPABASE_URL = 'http://localhost:54321';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
process.env.MAX_SCANS_PER_DAY = '3';

const supabase = require('../src/config/supabaseClient');

// Token "good-token" belongs to a test user; any other token is rejected.
supabase.auth.getUser = async (token) => (token === 'good-token'
  ? { data: { user: { id: 'user-1', email: 'tester@example.com' } }, error: null }
  : { data: { user: null }, error: new Error('bad token') });

// audit_logs writes just succeed.
supabase.from = () => ({ insert: async () => ({ error: null }) });

// Replace fetch with canned answers keyed by URL text.
function mockFetch(routes) {
  globalThis.fetch = async (url) => {
    const hit = Object.entries(routes).find(([part]) => String(url).includes(part));
    if (!hit) throw new Error(`Unexpected fetch: ${url}`);
    const [status, body] = hit[1];
    return { status, ok: status >= 200 && status < 300, json: async () => body };
  };
}

module.exports = { mockFetch };
