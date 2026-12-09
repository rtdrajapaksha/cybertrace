// COPIED from frontend/src/utils/riskScoring.js (report pseudocode 4.2.6).
// Keep both identical. If a rule changes, change both and note it in the report.
const SEVERITY_POINTS = { HIGH: 25, MEDIUM: 10, LOW: 5 };
const SEVERITY_ORDER = ['HIGH', 'MEDIUM', 'LOW'];

function calculateRiskScore(results) {
  const total = results.reduce((sum, r) => sum + (SEVERITY_POINTS[r.severity] || 0), 0);
  return Math.min(total, 100);
}

function riskLevelFor(score) {
  if (score >= 75) return 'CRITICAL';
  if (score >= 50) return 'HIGH';
  if (score >= 25) return 'MEDIUM';
  return 'LOW';
}

const RISK_COPY = {
  LOW: { label: 'Low risk', summary: 'Your public footprint is small. Keep it that way with a few good habits.' },
  MEDIUM: { label: 'Medium risk', summary: 'Some of your information is public. A few quick fixes will lower your risk.' },
  HIGH: { label: 'High risk', summary: 'Important details about you are exposed. Work through the tips below soon.' },
  CRITICAL: { label: 'Critical risk', summary: 'Sensitive information is exposed in several places. Start with the top tips now.' },
};

const CATEGORY_COPY = {
  DATA_BREACH: { label: 'Data breaches', icon: 'lock-open', tone: 'peach' },
  SOCIAL_MEDIA: { label: 'Social media', icon: 'people', tone: 'lavender' },
  PUBLIC_RECORD: { label: 'Public records', icon: 'document-text', tone: 'sky' },
};

module.exports = { SEVERITY_POINTS, SEVERITY_ORDER, calculateRiskScore, riskLevelFor, RISK_COPY, CATEGORY_COPY };
