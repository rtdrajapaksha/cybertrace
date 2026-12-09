// Scan service.
//
// Real mode (EXPO_PUBLIC_API_URL is set): runScan() asks the CyberTrace
// backend, which checks real sources and saves the scan in Supabase.
// Demo mode (no API URL): runScan() simulates a scan with sample findings.
// The same identifier always gives the same demo results.
import { calculateRiskScore, riskLevelFor } from '../utils/riskScoring';
import { buildRecommendations } from '../utils/recommendations';
import { Platform } from 'react-native';
import { API_ENABLED, apiJson, apiRequest } from '../lib/api';

export const DEMO_MODE = !API_ENABLED;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,30}$/;

export function validateIdentifier(value, type) {
  const v = value.trim();
  if (!v) return type === 'EMAIL' ? 'Enter an email address to scan.' : 'Enter a username to scan.';
  if (type === 'EMAIL' && !EMAIL_PATTERN.test(v)) return 'That doesn’t look like a valid email address.';
  if (type === 'USERNAME' && !USERNAME_PATTERN.test(v)) {
    return 'Usernames are 3–30 characters: letters, numbers, dots, dashes or underscores.';
  }
  return null;
}

// The checks a scan really runs: emails are checked against data breaches,
// usernames against public profiles (GitHub). Demo mode follows the same steps.
const SCORE_STEP = { key: 'score', label: 'Calculating your risk score', icon: 'speedometer' };
export function scanStepsFor(type) {
  return type === 'EMAIL'
    ? [{ key: 'breach', label: 'Checking data breaches', icon: 'lock-open' }, SCORE_STEP]
    : [{ key: 'profile', label: 'Checking public profiles (GitHub)', icon: 'people' }, SCORE_STEP];
}

// Sample findings. Source names are generic on purpose: this is demo data.
// Email scans give breach findings and username scans give profile findings,
// the same kinds the real scanner returns.
const POOL = [
  { for: 'EMAIL', category: 'DATA_BREACH', severity: 'HIGH', tip: 'change_password',
    title: 'Password exposed in a forum leak', source: 'Gaming forum leak · 2019',
    exposed: ['Email', 'Password (hashed)', 'Username'] },
  { for: 'EMAIL', category: 'DATA_BREACH', severity: 'HIGH', tip: 'enable_2fa',
    title: 'Email found in a credential list', source: 'Combined credential list · 2023',
    exposed: ['Email', 'Password'] },
  { for: 'EMAIL', category: 'DATA_BREACH', severity: 'MEDIUM', tip: 'watch_phishing',
    title: 'Contact details in a shop breach', source: 'Online store breach · 2021',
    exposed: ['Email', 'Phone number', 'Postal address'] },
  { for: 'EMAIL', category: 'DATA_BREACH', severity: 'LOW', tip: 'email_alias',
    title: 'Email in a mailing list leak', source: 'Marketing list leak · 2020',
    exposed: ['Email', 'Name'] },
  { for: 'USERNAME', category: 'SOCIAL_MEDIA', severity: 'MEDIUM', tip: 'private_profile',
    title: 'Public profile on a photo app', source: 'Photo-sharing platform',
    exposed: ['Full name', 'Photos', 'Location tags'] },
  { for: 'USERNAME', category: 'SOCIAL_MEDIA', severity: 'MEDIUM', tip: 'vary_usernames',
    title: 'Same username on 6 sites', source: 'Username search',
    exposed: ['Username', 'Linked accounts'] },
  { for: 'USERNAME', category: 'SOCIAL_MEDIA', severity: 'LOW', tip: 'hide_email_commits',
    title: 'Public developer profile', source: 'Code-hosting site',
    exposed: ['Username', 'Email in commits'] },
  { for: 'USERNAME', category: 'SOCIAL_MEDIA', severity: 'LOW', tip: 'close_inactive',
    title: 'Old account still active', source: 'Discussion forum · last active 2018',
    exposed: ['Username', 'Old posts'] },
];

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFindings(identifier, type) {
  const seed = hash(identifier.toLowerCase());
  const eligible = POOL.filter((f) => f.for === type);
  let picked = eligible.filter((_, i) => (seed >> i) & 1);
  if (picked.length < 2) picked = eligible.slice(0, 2 + (seed % 3));
  return picked.map((f, i) => ({
    result_id: `${seed}-${i}`,
    category: f.category,
    severity: f.severity,
    title: f.title,
    source: f.source,
    exposed: f.exposed,
    tip: f.tip,
  }));
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// onProgress(stepIndex, percent) is called as the scan moves along.
// Pass an object with { cancelled: true } as `signal` to stop early.
export async function runScan(options) {
  return DEMO_MODE ? runDemoScan(options) : runRealScan(options);
}

// The backend does all checks in one request, so the progress bar moves on a
// timer (slowing down near the end) until the answer arrives.
async function runRealScan({ identifier, type, onProgress, signal }) {
  const steps = scanStepsFor(type);
  let finished = false;
  const controller = new AbortController(); // lets Cancel really stop the request
  const request = apiJson('/api/scans', {
    method: 'POST', body: { identifier: identifier.trim(), type }, signal: controller.signal,
  }).finally(() => { finished = true; });
  request.catch(() => {}); // handled below

  let percent = 0;
  while (!finished) {
    if (signal?.cancelled) {
      controller.abort();
      throw new Error('cancelled');
    }
    await wait(120);
    percent = Math.min(percent + (percent < 60 ? 3 : percent < 85 ? 1 : 0.2), 95);
    onProgress?.(Math.min(Math.floor(percent / (100 / steps.length)), steps.length - 1), Math.round(percent));
  }
  const scan = await request;
  if (signal?.cancelled) throw new Error('cancelled');
  onProgress?.(steps.length - 1, 100);
  await wait(300);
  return scan;
}

async function runDemoScan({ identifier, type, onProgress, signal }) {
  const startedAt = new Date().toISOString();
  const steps = scanStepsFor(type);
  const ticks = Math.round(40 / steps.length);
  for (let step = 0; step < steps.length; step += 1) {
    for (let tick = 1; tick <= ticks; tick += 1) {
      if (signal?.cancelled) throw new Error('cancelled');
      await wait(110);
      onProgress?.(step, Math.round(((step * ticks + tick) / (steps.length * ticks)) * 100));
    }
  }

  const results = pickFindings(identifier.trim(), type);
  const riskScore = calculateRiskScore(results);
  return {
    scan_id: `demo-${Date.now()}`,
    identifier: identifier.trim(),
    identifier_type: type,
    status: 'COMPLETED',
    risk_score: riskScore,
    risk_level: riskLevelFor(riskScore),
    created_at: startedAt,
    completed_at: new Date().toISOString(),
    results,
    recommendations: buildRecommendations(results),
    completedTips: [],
    demo: true,
  };
}

// Keep the backend in step when a real (non-demo) scan changes on this device.
// Failures are ignored: the change is still saved on the device.
export function syncTip(scan, tipKey, done) {
  if (scan.demo || DEMO_MODE) return;
  apiJson(`/api/scans/${scan.scan_id}/tips/${tipKey}`, { method: 'PATCH', body: { done } }).catch(() => {});
}

export function syncDelete(scan) {
  if (scan.demo || DEMO_MODE) return;
  apiJson(`/api/scans/${scan.scan_id}`, { method: 'DELETE' }).catch(() => {});
}

// Real scans saved in Supabase (newest first). Empty in demo mode.
export async function fetchSavedScans() {
  if (DEMO_MODE) return [];
  return apiJson('/api/scans');
}

export const CAN_DOWNLOAD_PDF = Platform.OS === 'web';

// Downloads the backend's PDF report for a real scan (web only for now).
export async function downloadReportPdf(scan) {
  const res = await apiRequest(`/api/scans/${scan.scan_id}/report.pdf`);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = `cybertrace-report-${scan.scan_id.slice(0, 8)}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
