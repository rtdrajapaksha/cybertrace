// Scan endpoints. See docs/backend-brief.md section 6 for the contract.
const scans = require('../models/scanModel');
const { runChecks } = require('../services/scanProcessingService');
const { calculateRiskScore, riskLevelFor } = require('../services/riskAssessmentService');
const { buildRecommendations, tipFor } = require('../services/recommendationService');
const { validateScanInput } = require('../utils/validators');
const { ApiError } = require('../middleware/errorHandler');
const { audit } = require('../utils/logger');
const env = require('../config/env');

async function createScan(req, res) {
  const input = validateScanInput(req.body);
  if (input.error) throw new ApiError(400, input.error);
  const userId = req.user.id;

  // Privacy: breach details are personal, so an email scan is only allowed for
  // the logged-in account's own (verified) email address. Usernames point to
  // public profiles, so any username can be checked.
  if (input.type === 'EMAIL' && input.identifier !== String(req.user.email || '').toLowerCase()) {
    throw new ApiError(403, 'For privacy, you can only scan the email address on your own account.');
  }

  if (await scans.countRecentScans(userId) >= env.maxScansPerDay) {
    throw new ApiError(429, `You can run ${env.maxScansPerDay} scans a day. Please try again tomorrow.`);
  }

  // If the user cancels, the app drops the connection: notice it so the
  // result isn't saved and doesn't turn up in their history later.
  let cancelled = false;
  res.on('close', () => { if (!res.writableEnded) cancelled = true; });

  const scanId = await scans.createScan(userId, input.identifier, input.type);
  try {
    const { results, warnings } = await runChecks(input.identifier, input.type);
    if (cancelled) {
      await scans.failScan(scanId);
      audit(userId, 'SCAN_CANCELLED', { scan_id: scanId });
      return;
    }
    const riskScore = calculateRiskScore(results);
    const recommendations = buildRecommendations(results);
    // Any leaked password also means: turn on two-factor authentication.
    if (results.some((r) => r.tip === 'change_password') && !recommendations.some((t) => t.key === 'enable_2fa')) {
      recommendations.splice(1, 0, tipFor('enable_2fa', 'HIGH'));
    }

    await scans.completeScan(scanId, {
      results, recommendations, riskScore, riskLevel: riskLevelFor(riskScore),
    });
    audit(userId, 'SCAN_COMPLETED', { scan_id: scanId, findings: results.length, warnings });

    const scan = await scans.getScan(userId, scanId);
    res.status(201).json({ ...scan, warnings });
  } catch (e) {
    await scans.failScan(scanId);
    audit(userId, 'SCAN_FAILED', { scan_id: scanId, error: e.message });
    throw e;
  }
}

async function listScans(req, res) {
  res.json(await scans.listScans(req.user.id));
}

async function getScan(req, res) {
  res.json(await scans.getScan(req.user.id, req.params.id));
}

async function deleteScan(req, res) {
  await scans.deleteScan(req.user.id, req.params.id);
  audit(req.user.id, 'SCAN_DELETED', { scan_id: req.params.id });
  res.status(204).end();
}

async function setTip(req, res) {
  const done = req.body?.done;
  if (typeof done !== 'boolean') throw new ApiError(400, 'Body must be { "done": true } or { "done": false }.');
  const scan = await scans.setTipDone(req.user.id, req.params.id, req.params.tipKey, done);
  audit(req.user.id, 'TIP_UPDATED', { scan_id: req.params.id, tip: req.params.tipKey, done });
  res.json(scan);
}

module.exports = { createScan, listScans, getScan, deleteScan, setTip };
