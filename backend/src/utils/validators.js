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

// Scan ids are UUIDs. Anything else can't be a scan, so it's a 404 rather
// than a database error.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireScanId(req, res, next, id) {
  if (!UUID_PATTERN.test(id)) return res.status(404).json({ error: 'Scan not found.' });
  return next();
}

module.exports = { validateScanInput, requireScanId };
