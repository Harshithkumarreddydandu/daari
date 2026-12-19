export const LOGO_REVEAL_DURATION_MS = 2000;
export const REDUCED_MOTION_REVEAL_MS = 450;

/**
 * Determine whether startup reveal must be bypassed immediately so an urgent alarm or SOS banner is never obscured.
 */
export function shouldSkipLogoReveal({ alarmTriggered = false, emergencyActive = false } = {}) {
  return Boolean(alarmTriggered || emergencyActive);
}

/**
 * Return the reveal duration bounded for standard or reduced-motion accessibility settings.
 */
export function revealDurationMs(reducedMotion = false) {
  return reducedMotion ? REDUCED_MOTION_REVEAL_MS : LOGO_REVEAL_DURATION_MS;
}
