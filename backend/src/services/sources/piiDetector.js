// Sends public profile text to the AI personal-info detector
// (ai/pii-detector/serve.py) and turns what it finds into one finding.
// Optional: if PII_SERVICE_URL isn't set, scans run without it.
const env = require('../../config/env');

const LABELS = {
  NAME: 'Full name',
  EMAIL: 'Email',
  PHONE: 'Phone number',
  DOB: 'Date of birth',
  ADDRESS: 'Home address',
  EMPLOYER: 'Employer',
  SCHOOL: 'School',
  LOCATION: 'Location',
};
// Details someone could use to find or impersonate you count for more.
const HIGH = ['PHONE', 'ADDRESS', 'DOB'];
const MEDIUM = ['EMAIL', 'EMPLOYER', 'SCHOOL', 'LOCATION'];

function severityFor(types) {
  if (types.some((t) => HIGH.includes(t))) return 'HIGH';
  if (types.some((t) => MEDIUM.includes(t))) return 'MEDIUM';
  return 'LOW';
}

// Returns the detector's entities: [{ label, text }].
async function detectPii(text) {
  const res = await fetch(`${env.piiServiceUrl}/detect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(env.sourceTimeoutMs),
  });
  if (!res.ok) throw new Error(`PII detector returned HTTP ${res.status}`);
  const body = await res.json();
  return Array.isArray(body.entities) ? body.entities : [];
}

// text: the public profile text; source: where it came from, e.g. "GitHub · @octo".
async function analyseProfileText(text, source) {
  if (!env.piiServiceUrl || !text) return [];
  const entities = await detectPii(text);
  const types = [...new Set(entities.map((e) => e.label).filter((l) => LABELS[l]))];
  if (!types.length) return [];

  return [{
    category: 'SOCIAL_MEDIA',
    severity: severityFor(types),
    title: 'AI found personal details in your public profile',
    source: `${source} · AI detector`,
    exposed: types.map((t) => LABELS[t]),
    tip: 'remove_public_info',
  }];
}

module.exports = { analyseProfileText, severityFor };
