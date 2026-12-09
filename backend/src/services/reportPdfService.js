// Builds the downloadable privacy report (FR: export report as PDF).
// Takes a Scan object (models/scanModel.js toScan) and returns a PDF Buffer.
const PDFDocument = require('pdfkit');
const { RISK_COPY, CATEGORY_COPY, SEVERITY_POINTS } = require('./riskAssessmentService');

const GREEN = '#1F9D55';
const GREY = '#555555';
const LEVEL_COLOUR = { LOW: '#1F9D55', MEDIUM: '#C27C0E', HIGH: '#D9480F', CRITICAL: '#C92A2A' };

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' });
}

function heading(doc, text) {
  doc.moveDown(1).font('Helvetica-Bold').fontSize(14).fillColor('black').text(text);
  doc.moveDown(0.3);
}

function buildReportPdf(scan, preparedFor) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: 'CyberTrace Privacy Report' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const copy = RISK_COPY[scan.risk_level] || RISK_COPY.LOW;
    const done = new Set(scan.completedTips || []);

    // Title
    doc.font('Helvetica-Bold').fontSize(22).fillColor(GREEN).text('CyberTrace Privacy Report');
    doc.font('Helvetica').fontSize(10).fillColor(GREY).text(`Generated ${formatDate(new Date().toISOString())}`);

    // Summary
    heading(doc, 'Summary');
    doc.font('Helvetica-Bold').fontSize(28).fillColor(LEVEL_COLOUR[scan.risk_level] || GREEN)
      .text(`${scan.risk_score}/100  ${copy.label}`);
    doc.font('Helvetica').fontSize(11).fillColor('black').text(copy.summary);
    doc.moveDown(0.5).fontSize(10).fillColor(GREY);
    if (preparedFor) doc.text(`Prepared for: ${preparedFor}`);
    doc.text(`Scanned: ${scan.identifier} (${String(scan.identifier_type).toLowerCase()})`);
    doc.text(`Scan date: ${formatDate(scan.completed_at || scan.created_at)}`);
    doc.text(`Findings: ${scan.results.length}   Tips done: ${done.size} of ${scan.recommendations.length}`);

    // Findings
    heading(doc, 'Findings');
    if (!scan.results.length) {
      doc.font('Helvetica').fontSize(11).fillColor('black').text('Nothing was found in the sources we checked.');
    }
    scan.results.forEach((r, i) => {
      const category = CATEGORY_COPY[r.category]?.label || 'Other';
      doc.font('Helvetica-Bold').fontSize(11).fillColor('black')
        .text(`${i + 1}. ${r.title}`, { continued: true })
        .font('Helvetica').fillColor(LEVEL_COLOUR[r.severity] || GREY)
        .text(`   ${r.severity} (+${SEVERITY_POINTS[r.severity] || 0} pts)`);
      doc.fontSize(9).fillColor(GREY).text(`${category} · ${r.source}`);
      if (r.exposed?.length) doc.text(`Exposed: ${r.exposed.join(', ')}`);
      doc.moveDown(0.4);
    });

    // Recommendations
    heading(doc, 'Recommended actions');
    scan.recommendations.forEach((t, i) => {
      doc.font('Helvetica-Bold').fontSize(11).fillColor('black')
        .text(`${i + 1}. ${t.title}${done.has(t.key) ? '  (done)' : ''}`);
      doc.font('Helvetica').fontSize(9).fillColor(GREY).text(`${t.priority} priority. ${t.rationale || ''}`);
      (t.steps || []).forEach((s) => doc.text(`•  ${s}`, { indent: 12 }));
      doc.moveDown(0.4);
    });

    // Footer note
    doc.moveDown(1).font('Helvetica-Oblique').fontSize(8).fillColor(GREY).text(
      'CyberTrace checks publicly available sources only. Scores use a rule-based model: '
      + 'HIGH +25, MEDIUM +10, LOW +5, capped at 100.',
    );
    doc.end();
  });
}

module.exports = { buildReportPdf };
