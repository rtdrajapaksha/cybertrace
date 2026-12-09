// Database access for scans. Every function takes userId and filters by it,
// because the service_role key bypasses Row-Level Security.
// Needs database/migrations/002_scan_details.sql to have been run.
const supabase = require('../config/supabaseClient');
const { tipFor } = require('../services/recommendationService');
const { ApiError } = require('../middleware/errorHandler');

const SCAN_COLUMNS = `scan_id, identifier, identifier_type, status, risk_score, risk_level, created_at, completed_at,
  scan_results (result_id, category, severity, title, description, source, exposed, tip_key, created_at),
  recommendations (recommendation_id, tip_key, priority, message, completed)`;

function check(error, what) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

// Database rows → the Scan object the app expects (docs/backend-brief.md §6).
function toScan(row) {
  const RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  const recs = (row.recommendations || [])
    .map((r) => tipFor(r.tip_key, r.priority) || {
      id: r.recommendation_id, key: r.tip_key || r.recommendation_id, priority: r.priority || 'LOW',
      title: r.message, rationale: '', steps: [], icon: 'bulb',
    })
    .sort((a, b) => RANK[a.priority] - RANK[b.priority]);
  return {
    scan_id: row.scan_id,
    identifier: row.identifier,
    identifier_type: row.identifier_type,
    status: row.status,
    risk_score: row.risk_score ?? 0,
    risk_level: row.risk_level ?? 'LOW',
    created_at: row.created_at,
    completed_at: row.completed_at,
    results: (row.scan_results || [])
      .sort((a, b) => RANK[a.severity] - RANK[b.severity])
      .map((r) => ({
        result_id: r.result_id,
        category: r.category,
        severity: r.severity,
        title: r.title || r.description,
        source: r.source,
        exposed: r.exposed || [],
        tip: r.tip_key,
      })),
    recommendations: recs,
    completedTips: (row.recommendations || []).filter((r) => r.completed).map((r) => r.tip_key),
    demo: false,
  };
}

async function createScan(userId, identifier, type) {
  const { data, error } = await supabase
    .from('scans')
    .insert({ user_id: userId, identifier, identifier_type: type, status: 'IN_PROGRESS' })
    .select('scan_id')
    .single();
  check(error, 'create scan');
  return data.scan_id;
}

// How many scans this user completed in the last 24 hours (for the daily
// limit). Cancelled and failed scans don't count.
async function countRecentScans(userId) {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error } = await supabase
    .from('scans').select('scan_id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('status', 'COMPLETED').gte('created_at', since);
  check(error, 'count scans');
  return count || 0;
}

async function completeScan(scanId, { results, recommendations, riskScore, riskLevel }) {
  if (results.length) {
    const { error } = await supabase.from('scan_results').insert(results.map((r) => ({
      scan_id: scanId,
      source: r.source,
      category: r.category,
      severity: r.severity,
      title: r.title,
      description: r.title,
      exposed: r.exposed,
      tip_key: r.tip,
    })));
    check(error, 'save results');
  }
  if (recommendations.length) {
    const { error } = await supabase.from('recommendations').insert(recommendations.map((t) => ({
      scan_id: scanId, message: t.title, tip_key: t.key, priority: t.priority,
    })));
    check(error, 'save recommendations');
  }
  const { error } = await supabase.from('scans').update({
    status: 'COMPLETED', risk_score: riskScore, risk_level: riskLevel, completed_at: new Date().toISOString(),
  }).eq('scan_id', scanId);
  check(error, 'complete scan');
}

async function failScan(scanId) {
  await supabase.from('scans').update({ status: 'FAILED', completed_at: new Date().toISOString() }).eq('scan_id', scanId);
}

async function getScan(userId, scanId) {
  const { data, error } = await supabase
    .from('scans').select(SCAN_COLUMNS)
    .eq('scan_id', scanId).eq('user_id', userId)
    .maybeSingle();
  check(error, 'get scan');
  if (!data) throw new ApiError(404, 'Scan not found.');
  return toScan(data);
}

async function listScans(userId) {
  const { data, error } = await supabase
    .from('scans').select(SCAN_COLUMNS)
    .eq('user_id', userId).eq('status', 'COMPLETED')
    .order('created_at', { ascending: false })
    .limit(100);
  check(error, 'list scans');
  return data.map(toScan);
}

async function deleteScan(userId, scanId) {
  const { data, error } = await supabase
    .from('scans').delete().eq('scan_id', scanId).eq('user_id', userId).select('scan_id');
  check(error, 'delete scan');
  if (!data.length) throw new ApiError(404, 'Scan not found.');
}

async function setTipDone(userId, scanId, tipKey, done) {
  await getScan(userId, scanId); // 404 if the scan isn't theirs
  const { data, error } = await supabase
    .from('recommendations').update({ completed: !!done })
    .eq('scan_id', scanId).eq('tip_key', tipKey).select('recommendation_id');
  check(error, 'update tip');
  if (!data.length) throw new ApiError(404, 'Tip not found for this scan.');
  return getScan(userId, scanId);
}

module.exports = { countRecentScans, createScan, completeScan, failScan, getScan, listScans, deleteScan, setTipDone, toScan };
