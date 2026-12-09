// Same rules as frontend/src/services/scanService.js (validateIdentifier).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,30}$/;

function validateScanInput(body) {
  const identifier = typeof body?.identifier === 'string' ? body.identifier.trim() : '';
  const type = body?.type;
  if (type !== 'EMAIL' && type !== 'USERNAME') return { error: 'type must be EMAIL or USERNAME.' };
  if (!identifier) return { error: type === 'EMAIL' ? 'Enter an email address to scan.' : 'Enter a username to scan.' };
  if (type === 'EMAIL' && !EMAIL_PATTERN.test(identifier)) return { error: 'That doesn’t look like a valid email address.' };
  if (type === 'USERNAME' && !USERNAME_PATTERN.test(identifier)) {
    return { error: 'Usernames are 3–30 characters: letters, numbers, dots, dashes or underscores.' };
  }
  return { identifier: type === 'EMAIL' ? identifier.toLowerCase() : identifier, type };
}

module.exports = { validateScanInput };
