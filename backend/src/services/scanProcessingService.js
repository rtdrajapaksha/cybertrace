// Runs the OSINT checks for one identifier and returns findings.
// A source that fails or times out is skipped (and reported in `warnings`)
// so one broken source never fails the whole scan.
const { checkBreaches } = require('./sources/xposedOrNot');
const { checkGithub } = require('./sources/githubProfile');
const { analyseProfileText } = require('./sources/piiDetector');
const { log } = require('../utils/logger');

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
  let failedSources = 0;

  if (type === 'EMAIL') {
    const r = await safely('Breach', () => checkBreaches(identifier));
    if (r.ok) results.push(...r.value.results);
    else { failedSources += 1; warnings.push('Breach check was unavailable.'); }
  }

  if (type === 'USERNAME') {
    const r = await safely('GitHub', () => checkGithub(identifier));
    if (r.ok) {
      results.push(...r.value.results);
      // The AI detector is an extra: if it's down, the scan still completes.
      const ai = await safely('PII detector', () => analyseProfileText(r.value.profileText, `GitHub · @${r.value.login}`));
      if (ai.ok) results.push(...ai.value); else warnings.push('AI detector was unavailable.');
    } else {
      failedSources += 1;
      warnings.push('GitHub check was unavailable.');
    }
  }

  // If every source failed, the scan can't be trusted: let the caller mark it FAILED.
  const sourcesTried = 1;
  if (failedSources === sourcesTried) {
    throw Object.assign(new Error('We couldn’t reach the scan sources. Please try again in a minute.'), {
      status: 502, expose: true,
    });
  }

  return { results, warnings };
}

module.exports = { runChecks };
