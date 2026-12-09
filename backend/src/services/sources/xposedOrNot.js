// Email → data breaches, via XposedOrNot (free, no API key).
// Endpoint: GET https://api.xposedornot.com/v1/breach-analytics?email=<email>
// Response shape checked on 22 Nov 2026: ExposedBreaches.breaches_details[]
// with breach, xposed_data ("Email addresses;Passwords;..."), xposed_date,
// password_risk, domain. Unknown emails return ExposedBreaches = null.
const env = require('../../config/env');

const PASSWORD_RISKS = ['plaintext', 'easytocrack', 'hardtocrack', 'stronghash'];
const CONTACT_FIELDS = ['Phone numbers', 'Physical addresses', 'Dates of birth'];

// Severity rule (team to confirm, see docs/backend-brief.md section 10):
//   passwords exposed            → HIGH,   tip change_password
//   phone / address / birth date → MEDIUM, tip watch_phishing
//   anything else                → LOW,    tip email_alias
function classify(b) {
  const fields = String(b.xposed_data || '').split(';').map((s) => s.trim()).filter(Boolean);
  const passwords = fields.includes('Passwords') || PASSWORD_RISKS.includes(String(b.password_risk).toLowerCase());
  if (passwords) return { severity: 'HIGH', tip: 'change_password', fields };
  if (fields.some((f) => CONTACT_FIELDS.includes(f))) return { severity: 'MEDIUM', tip: 'watch_phishing', fields };
  return { severity: 'LOW', tip: 'email_alias', fields };
}

const RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 };

async function checkBreaches(email) {
  const url = `https://api.xposedornot.com/v1/breach-analytics?email=${encodeURIComponent(email)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(env.sourceTimeoutMs) });
  if (res.status === 404) return { results: [], total: 0 };
  if (!res.ok) throw new Error(`XposedOrNot returned HTTP ${res.status}`);
  const body = await res.json();
  const breaches = body?.ExposedBreaches?.breaches_details || [];

  const findings = breaches.map((b) => {
    const c = classify(b);
    const year = b.xposed_date ? ` (${b.xposed_date})` : '';
    return {
      category: 'DATA_BREACH',
      severity: c.severity,
      title: c.severity === 'HIGH'
        ? `Password exposed in the ${b.breach} breach`
        : `Your email is in the ${b.breach} breach`,
      source: `XposedOrNot · ${b.breach}${year}`,
      exposed: c.fields.slice(0, 6),
      tip: c.tip,
      year: Number(b.xposed_date) || 0,
    };
  });

  // Keep the most serious, most recent ones so the app stays readable.
  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.year - a.year);
  return {
    results: findings.slice(0, env.maxBreachFindings).map(({ year, ...f }) => f),
    total: findings.length,
  };
}

module.exports = { checkBreaches };
