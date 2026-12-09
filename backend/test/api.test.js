// Calls the real Express app over HTTP, with the database layer replaced by
// an in-memory fake (so no Supabase project is needed).
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { mockFetch } = require('./setup');
const scans = require('../src/models/scanModel');
const app = require('../src/app');

let server;
let base;
let store;

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

beforeEach(() => {
  store = new Map();
  scans.countRecentScans = async (userId) => [...store.values()].filter((s) => s.user_id === userId).length;
  scans.createScan = async (userId, identifier, type) => {
    const id = `scan-${store.size + 1}-0000`;
    store.set(id, { user_id: userId, scan_id: id, identifier, identifier_type: type, status: 'IN_PROGRESS' });
    return id;
  };
  scans.completeScan = async (id, d) => Object.assign(store.get(id), {
    status: 'COMPLETED', results: d.results, recommendations: d.recommendations,
    risk_score: d.riskScore, risk_level: d.riskLevel, completedTips: [], created_at: new Date().toISOString(),
  });
  scans.failScan = async (id) => { store.get(id).status = 'FAILED'; };
  scans.getScan = async (userId, id) => {
    const s = store.get(id);
    if (!s || s.user_id !== userId) throw Object.assign(new Error('Scan not found.'), { status: 404 });
    return { ...s, demo: false };
  };
});

// Plain fetch to our own server (the test fakes only replace outside calls).
const realFetch = globalThis.fetch;
function call(path, { token = 'good-token', ...opts } = {}) {
  const headers = { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) };
  return realFetch(base + path, { ...opts, headers });
}
function withOutsideApis(routes) {
  mockFetch(routes);
  const fake = globalThis.fetch;
  globalThis.fetch = (url, opts) => (String(url).startsWith(base) ? realFetch(url, opts) : fake(url, opts));
}

test('health check needs no login', async () => {
  const res = await call('/api/health', { token: null });
  assert.equal(res.status, 200);
});

test('scans need a valid login', async () => {
  assert.equal((await call('/api/scans', { token: null })).status, 401);
  assert.equal((await call('/api/scans', { token: 'stolen' })).status, 401);
});

test('unknown routes give 404 JSON', async () => {
  const res = await call('/api/nope', { token: null });
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'Not found');
});

test('bad scan input gives 400 with a message', async () => {
  const res = await call('/api/scans', { method: 'POST', body: JSON.stringify({ type: 'EMAIL', identifier: 'nope' }) });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /valid email/);
});

test('email scan: scores findings and adds 2FA tip after a password leak', async () => {
  withOutsideApis({ xposedornot: [200, { ExposedBreaches: { breaches_details: [
    { breach: 'ForumB', xposed_data: 'Email addresses;Passwords', xposed_date: '2019' },
    { breach: 'ShopA', xposed_data: 'Email addresses;Phone numbers', xposed_date: '2021' },
  ] } }] });
  const res = await call('/api/scans', { method: 'POST', body: JSON.stringify({ type: 'EMAIL', identifier: 'me@x.com' }) });
  assert.equal(res.status, 201);
  const scan = await res.json();
  assert.equal(scan.risk_score, 35);
  assert.equal(scan.risk_level, 'MEDIUM');
  assert.deepEqual(scan.recommendations.map((t) => t.key), ['change_password', 'enable_2fa', 'watch_phishing']);
  assert.equal(scan.demo, false);
});

test('scan fails cleanly (502) when the breach source is down', async () => {
  withOutsideApis({ xposedornot: [503, {}] });
  const res = await call('/api/scans', { method: 'POST', body: JSON.stringify({ type: 'EMAIL', identifier: 'me@x.com' }) });
  assert.equal(res.status, 502);
  assert.match((await res.json()).error, /couldn’t reach/);
  assert.equal([...store.values()][0].status, 'FAILED');
});

test('daily scan limit gives 429', async () => {
  withOutsideApis({ 'api.github.com': [404, {}] });
  const body = JSON.stringify({ type: 'USERNAME', identifier: 'someone' });
  for (let i = 0; i < 3; i += 1) assert.equal((await call('/api/scans', { method: 'POST', body })).status, 201);
  const res = await call('/api/scans', { method: 'POST', body });
  assert.equal(res.status, 429);
});

test('PDF report downloads for your own scan only', async () => {
  withOutsideApis({ 'api.github.com': [200, { login: 'octo', name: 'Octo', updated_at: new Date().toISOString() }] });
  const scan = await (await call('/api/scans', { method: 'POST', body: JSON.stringify({ type: 'USERNAME', identifier: 'octo' }) })).json();

  const res = await call(`/api/scans/${scan.scan_id}/report.pdf`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString(), '%PDF');

  store.get(scan.scan_id).user_id = 'someone-else';
  assert.equal((await call(`/api/scans/${scan.scan_id}/report.pdf`)).status, 404);
});
