// Loads settings from backend/.env, falling back to the repo-root .env.
// Crashes early with a clear message if a required value is missing.
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../../.env'), quiet: true });
dotenv.config({ path: path.join(__dirname, '../../../.env'), quiet: true });

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  throw new Error(`Missing ${missing.join(', ')}. Copy backend/.env.example to backend/.env and fill it in.`);
}

module.exports = {
  supabaseUrl: process.env.SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  port: Number(process.env.PORT) || 4000,
  allowedOrigins: (process.env.ALLOWED_ORIGIN || 'http://localhost:8081').split(',').map((s) => s.trim()),
  sourceTimeoutMs: 8000,
  maxBreachFindings: 10,
  // Each user may start this many scans per 24 hours (protects the free APIs).
  maxScansPerDay: Number(process.env.MAX_SCANS_PER_DAY) || 10,
  // Optional: the AI personal-info detector (ai/pii-detector/serve.py).
  piiServiceUrl: (process.env.PII_SERVICE_URL || '').replace(/\/$/, ''),
};
