import test from 'node:test';
import assert from 'node:assert/strict';
import { LOGO_REVEAL_DURATION_MS, REDUCED_MOTION_REVEAL_MS, revealDurationMs, shouldSkipLogoReveal } from '../src/logo-reveal-model.mjs';

test('logo reveal lasts 2 seconds by default and degrades cleanly for reduced motion', () => {
  assert.equal(LOGO_REVEAL_DURATION_MS, 2000);
  assert.equal(revealDurationMs(false), 2000);
  assert.equal(revealDurationMs(true), REDUCED_MOTION_REVEAL_MS);
  assert.ok(revealDurationMs(true) < 600);
});

test('logo reveal bypasses immediately during triggered alarms or active SOS emergencies', () => {
  assert.equal(shouldSkipLogoReveal({ alarmTriggered: false, emergencyActive: false }), false);
  assert.equal(shouldSkipLogoReveal({ alarmTriggered: true, emergencyActive: false }), true);
  assert.equal(shouldSkipLogoReveal({ alarmTriggered: false, emergencyActive: true }), true);
  assert.equal(shouldSkipLogoReveal({ alarmTriggered: true, emergencyActive: true }), true);
  assert.equal(shouldSkipLogoReveal(), false);
});
