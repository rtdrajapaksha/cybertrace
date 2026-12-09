// Runs the OSINT checks for one identifier and returns findings.
// A source that fails or times out is skipped (and reported in `warnings`)
// so one broken source never fails the whole scan.
const { checkBreaches } = require('./sources/xposedOrNot');
const { checkGithub } = require('./sources/githubProfile');
const { log } = require('../utils/logger');

// Hook for the AI personal-info detector (ai/pii-detector). Returns no
// findings until that model is trained and served.
async function analyseProfileText(_text) {
  return [];
}

async function safely(name, fn) {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    log('warn', `${name} check failed:`, e.message);
    return { ok: false, name };
  }
}

async function runChecks(identifier, type) {
  const results = [];
  const warnings = [];

  if (type === 'EMAIL') {
    const r = await safely('Breach', () => checkBreaches(identifier));
    if (r.ok) results.push(...r.value.results); else warnings.push('Breach check was unavailable.');
  }

  if (type === 'USERNAME') {
    const r = await safely('GitHub', () => checkGithub(identifier));
    if (r.ok) {
      results.push(...r.value.results);
      results.push(...await analyseProfileText(r.value.profileText));
    } else {
      warnings.push('GitHub check was unavailable.');
    }
  }

  // If every source failed, the scan can't be trusted: let the caller mark it FAILED.
  const sourcesTried = 1;
  if (warnings.length === sourcesTried) {
    throw Object.assign(new Error('We couldn’t reach the scan sources. Please try again in a minute.'), {
      status: 502, expose: true,
    });
  }

  return { results, warnings };
}

module.exports = { runChecks, analyseProfileText };
