const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { mockFetch } = require('./setup');
const env = require('../src/config/env');
const { analyseProfileText } = require('../src/services/sources/piiDetector');
const { runChecks } = require('../src/services/scanProcessingService');

const GITHUB_USER = [200, { login: 'liam', bio: 'Call me on 0412 345 678', updated_at: new Date().toISOString() }];

afterEach(() => { env.piiServiceUrl = ''; });

test('AI detector: turns found details into one finding, most serious type sets severity', async () => {
  env.piiServiceUrl = 'http://pii.test';
  mockFetch({ 'pii.test/detect': [200, { entities: [
    { label: 'NAME', text: 'Liam Perera' }, { label: 'PHONE', text: '0412 345 678' }, { label: 'NAME', text: 'Liam' },
  ] }] });
  const [finding, ...rest] = await analyseProfileText('Liam Perera. Call me on 0412 345 678', 'GitHub · @liam');
  assert.equal(rest.length, 0);
  assert.equal(finding.severity, 'HIGH');
  assert.deepEqual(finding.exposed, ['Full name', 'Phone number']);
  assert.equal(finding.source, 'GitHub · @liam · AI detector');
  assert.equal(finding.tip, 'remove_public_info');
});

test('AI detector: nothing found, no text or not configured gives no findings', async () => {
  assert.deepEqual(await analyseProfileText('Liam from Melbourne', 'GitHub · @liam'), []); // not configured
  env.piiServiceUrl = 'http://pii.test';
  mockFetch({ 'pii.test/detect': [200, { entities: [] }] });
  assert.deepEqual(await analyseProfileText('I like cats', 'GitHub · @liam'), []);
  assert.deepEqual(await analyseProfileText('', 'GitHub · @liam'), []);
});

test('username scan includes the AI finding', async () => {
  env.piiServiceUrl = 'http://pii.test';
  mockFetch({ 'api.github.com': GITHUB_USER, 'pii.test/detect': [200, { entities: [{ label: 'PHONE', text: '0412 345 678' }] }] });
  const { results, warnings } = await runChecks('liam', 'USERNAME');
  assert.ok(results.some((r) => r.title === 'AI found personal details in your public profile'));
  assert.deepEqual(warnings, []);
});

test('username scan still completes if the AI detector is down', async () => {
  env.piiServiceUrl = 'http://pii.test';
  mockFetch({ 'api.github.com': GITHUB_USER, 'pii.test/detect': [500, {}] });
  const { results, warnings } = await runChecks('liam', 'USERNAME');
  assert.ok(results.length > 0);
  assert.deepEqual(warnings, ['AI detector was unavailable.']);
});
