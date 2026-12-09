// GET /api/scans/:id/report.pdf: the scan as a downloadable PDF.
const scans = require('../models/scanModel');
const { buildReportPdf } = require('../services/reportPdfService');
const { audit } = require('../utils/logger');

async function downloadReport(req, res) {
  const scan = await scans.getScan(req.user.id, req.params.id); // 404 if not theirs
  const pdf = await buildReportPdf(scan, req.user.email);
  audit(req.user.id, 'REPORT_DOWNLOADED', { scan_id: scan.scan_id });
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="cybertrace-report-${scan.scan_id.slice(0, 8)}.pdf"`,
  });
  res.send(pdf);
}

module.exports = { downloadReport };
