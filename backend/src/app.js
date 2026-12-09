// Express app (exported separately from server.js so Vercel can use it later).
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const { requireAuth } = require('./middleware/authMiddleware');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const scanRoutes = require('./routes/scanRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();

app.use(cors({ origin: env.allowedOrigins }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// One auth check, then the report route, then the scan routes.
app.use('/api/scans', requireAuth, reportRoutes, scanRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
