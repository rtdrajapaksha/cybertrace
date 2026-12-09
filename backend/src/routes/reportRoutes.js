// /api/scans/:id/report.pdf. Needs a logged-in user (requireAuth in app.js).
const { Router } = require('express');
const c = require('../controllers/reportController');

const router = Router();

router.get('/:id/report.pdf', c.downloadReport);

module.exports = router;
