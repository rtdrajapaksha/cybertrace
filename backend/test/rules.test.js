const { test } = require('node:test');
const assert = require('node:assert/strict');
require('./setup');
const { validateScanInput } = require('../src/utils/validators');
const { calculateRiskScore, riskLevelFor } = require('../src/services/riskAssessmentService');
const { buildRecommendations } = require('../src/services/recommendationService');

test('validateScanInput accepts good input and normalises email case', () => {
  assert.deepEqual(validateScanInput({ type: 'EMAIL', identifier: ' Me@Example.com ' }),
    { identifier: 'me@example.com', type: 'EMAIL' });
  assert.deepEqual(validateScanInput({ type: 'USERNAME', identifier: 'octo_cat' }),
    { identifier: 'octo_cat', type: 'USERNAME' });
});

test('validateScanInput rejects bad input', () => {
  assert.ok(validateScanInput({ type: 'PHONE', identifier: 'x' }).error);
  assert.ok(validateScanInput({ type: 'EMAIL', identifier: '' }).error);
  assert.ok(validateScanInput({ type: 'EMAIL', identifier: 'not-an-email' }).error);
  assert.ok(validateScanInput({ type: 'USERNAME', identifier: 'ab' }).error);
  assert.ok(validateScanInput({ type: 'USERNAME', identifier: 'has space' }).error);
  assert.ok(validateScanInput(undefined).error);
});

test('risk score: HIGH 25, MEDIUM 10, LOW 5, capped at 100', () => {
  assert.equal(calculateRiskScore([]), 0);
  assert.equal(calculateRiskScore([{ severity: 'HIGH' }, { severity: 'MEDIUM' }, { severity: 'LOW' }]), 40);
  assert.equal(calculateRiskScore(Array(5).fill({ severity: 'HIGH' })), 100);
});

test('risk level boundaries', () => {
  assert.equal(riskLevelFor(0), 'LOW');
  assert.equal(riskLevelFor(24), 'LOW');
  assert.equal(riskLevelFor(25), 'MEDIUM');
  assert.equal(riskLevelFor(50), 'HIGH');
  assert.equal(riskLevelFor(75), 'CRITICAL');
});

test('recommendations: one per tip, highest severity wins, sorted', () => {
  const recs = buildRecommendations([
    { tip: 'email_alias', severity: 'LOW' },
    { tip: 'change_password', severity: 'HIGH' },
    { tip: 'email_alias', severity: 'MEDIUM' },
  ]);
  assert.deepEqual(recs.map((r) => [r.key, r.priority]), [['change_password', 'HIGH'], ['email_alias', 'MEDIUM']]);
  assert.ok(recs[0].title && recs[0].steps.length);
});
