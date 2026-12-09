const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mockFetch } = require('./setup');
const { checkBreaches } = require('../src/services/sources/xposedOrNot');
const { checkGithub } = require('../src/services/sources/githubProfile');

test('breaches: passwords HIGH, contact details MEDIUM, other LOW', async () => {
  mockFetch({
    xposedornot: [200, { ExposedBreaches: { breaches_details: [
      { breach: 'ShopA', xposed_data: 'Email addresses;Phone numbers', xposed_date: '2021' },
      { breach: 'ForumB', xposed_data: 'Email addresses;Passwords', xposed_date: '2019' },
      { breach: 'ListC', xposed_data: 'Email addresses;Names', xposed_date: '2020' },
    ] } }],
  });
  const { results, total } = await checkBreaches('a@b.com');
  assert.equal(total, 3);
  assert.deepEqual(results.map((r) => [r.severity, r.tip]),
    [['HIGH', 'change_password'], ['MEDIUM', 'watch_phishing'], ['LOW', 'email_alias']]);
  assert.match(results[0].title, /Password exposed in the ForumB breach/);
});

test('breaches: unknown email gives no findings', async () => {
  mockFetch({ xposedornot: [200, { ExposedBreaches: null }] });
  assert.equal((await checkBreaches('nobody@b.com')).results.length, 0);
  mockFetch({ xposedornot: [404, {}] });
  assert.equal((await checkBreaches('nobody@b.com')).results.length, 0);
});

test('breaches: keeps at most 10, most serious first', async () => {
  const many = Array.from({ length: 15 }, (_, i) => ({ breach: `B${i}`, xposed_data: 'Email addresses', xposed_date: String(2000 + i) }));
  many.push({ breach: 'Bad', xposed_data: 'Passwords', xposed_date: '2001' });
  mockFetch({ xposedornot: [200, { ExposedBreaches: { breaches_details: many } }] });
  const { results, total } = await checkBreaches('a@b.com');
  assert.equal(total, 16);
  assert.equal(results.length, 10);
  assert.equal(results[0].severity, 'HIGH');
});

test('breaches: server error throws so the scan can report it', async () => {
  mockFetch({ xposedornot: [500, {}] });
  await assert.rejects(checkBreaches('a@b.com'), /HTTP 500/);
});

test('github: profile with personal details is MEDIUM, plus email finding', async () => {
  mockFetch({ 'api.github.com': [200, {
    login: 'octo', name: 'Octo Cat', bio: 'Cat lover from Melbourne', location: 'Melbourne', email: 'o@c.com', updated_at: new Date().toISOString(),
  }] });
  const { results, profileText } = await checkGithub('octo');
  assert.equal(results[0].severity, 'MEDIUM');
  assert.ok(results[0].exposed.includes('Location'));
  assert.ok(results.some((r) => r.tip === 'hide_email_commits'));
  assert.equal(profileText, 'Cat lover from Melbourne'); // only the bio goes to the AI
});

test('github: unknown user gives no findings, old account is flagged inactive', async () => {
  mockFetch({ 'api.github.com': [404, {}] });
  assert.equal((await checkGithub('nobody-here')).results.length, 0);
  mockFetch({ 'api.github.com': [200, { login: 'old', updated_at: '2015-01-01T00:00:00Z' }] });
  const { results } = await checkGithub('old');
  assert.equal(results[0].severity, 'LOW');
  assert.ok(results.some((r) => r.tip === 'close_inactive'));
});
