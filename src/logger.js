const winston = require('winston');
const Sentry = require('@sentry/node');

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'production',
    tracesSampleRate: 0.1
  });
}

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console()
  ]
});

// helper to capture exceptions to Sentry + log
function captureException(err, ctx = {}) {
  logger.error('Captured exception', { err: err?.message || err, ...ctx });
  if (process.env.SENTRY_DSN) Sentry.captureException(err);
}

logger.captureException = captureException;

module.exports = logger;
