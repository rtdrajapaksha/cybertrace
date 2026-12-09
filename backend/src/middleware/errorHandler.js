// Turns errors into JSON the app can show: { "error": "message" }.
const { log } = require('../utils/logger');

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) log('error', err.stack || err.message);
  res.status(status).json({
    // 5xx details stay in the server log unless the error is marked safe to show.
    error: status >= 500 && !err.expose ? 'Something went wrong on the server. Please try again.' : err.message,
  });
}

module.exports = { ApiError, notFound, errorHandler };
