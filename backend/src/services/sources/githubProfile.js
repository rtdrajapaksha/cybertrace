// Username → public GitHub profile, via GitHub's public REST API.
// GET https://api.github.com/users/<username>  (404 = no such user).
// Without a token GitHub allows about 60 requests/hour per IP; set
// GITHUB_TOKEN in .env to raise that.
const env = require('../../config/env');

const YEARS = 365 * 24 * 3600 * 1000;

async function checkGithub(username) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'CyberTrace-scanner' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
    headers, signal: AbortSignal.timeout(env.sourceTimeoutMs),
  });
  if (res.status === 404) return { results: [], profileText: '', login: username };
  if (!res.ok) throw new Error(`GitHub returned HTTP ${res.status}`);
  const u = await res.json();

  const results = [];
  const personal = [
    u.name && 'Full name', u.location && 'Location', u.company && 'Employer', u.blog && 'Website',
  ].filter(Boolean);

  results.push({
    category: 'SOCIAL_MEDIA',
    severity: personal.length ? 'MEDIUM' : 'LOW',
    title: personal.length ? 'Public GitHub profile shows personal details' : 'Public GitHub profile found',
    source: `GitHub · @${u.login}`,
    exposed: ['Username', ...personal],
    tip: 'private_profile',
  });

  if (u.email) {
    results.push({
      category: 'SOCIAL_MEDIA',
      severity: 'LOW',
      title: 'Email address visible on GitHub',
      source: `GitHub · @${u.login}`,
      exposed: ['Email'],
      tip: 'hide_email_commits',
    });
  }

  const lastActive = Date.parse(u.updated_at || u.created_at || '');
  if (lastActive && Date.now() - lastActive > 3 * YEARS) {
    results.push({
      category: 'SOCIAL_MEDIA',
      severity: 'LOW',
      title: 'GitHub account looks inactive',
      source: `GitHub · @${u.login} · last updated ${String(u.updated_at).slice(0, 4)}`,
      exposed: ['Username', 'Old activity'],
      tip: 'close_inactive',
    });
  }

  // Free-text bio for the AI personal-info detector (ai/pii-detector). Name,
  // company and location are already reported above, so only the bio is sent.
  const profileText = u.bio || '';
  return { results, profileText, login: u.login };
}

module.exports = { checkGithub };
