import { validPoint } from './alarm-engine.mjs';

export const MAP_DISPLAY_MAX_ACCURACY_METERS = 2000;

/** Reject malformed/future samples before they can replace a valid stream position. */
export function acceptLocationFix(previous, incoming, now = Date.now()) {
  if (
    !Number.isFinite(now) ||
    !incoming ||
    !validPoint(incoming.coords) ||
    !Number.isFinite(incoming.timestamp) ||
    incoming.timestamp <= 0 ||
    incoming.timestamp > now + 5000
  ) {
    return false;
  }
  return !previous || incoming.timestamp >= previous.timestamp;
}

/**
 * A fresh reported GPS/indoor fix for displaying the user's live blue dot and accuracy circle;
 * never invents a position and stays separate from the stricter arrival-alarm fix gate.
 */
export function liveMapPosition(fix, now = Date.now()) {
  if (
    !acceptLocationFix(null, fix, now) ||
    now - fix.timestamp > 30000 ||
    !Number.isFinite(fix.coords.accuracy) ||
    fix.coords.accuracy < 0 ||
    fix.coords.accuracy > MAP_DISPLAY_MAX_ACCURACY_METERS
  ) {
    return null;
  }
  return {
    point: { latitude: fix.coords.latitude, longitude: fix.coords.longitude },
    coordinate: /** @type {[number, number]} */ ([fix.coords.longitude, fix.coords.latitude]),
    accuracyMeters: fix.coords.accuracy,
    timestamp: fix.timestamp,
    mocked: fix.mocked === true,
  };
}

/**
 * @param {unknown} fix
 * @param {{enabled?:boolean,ready?:boolean,previous?:{latitude:number,longitude:number}|null}} [options]
 * @param {number} [now]
 */
export function followLocationTarget(fix, { enabled = true, ready = true, previous = null } = {}, now = Date.now()) {
  if (!enabled || !ready) return null;
  const position = liveMapPosition(fix, now);
  if (!position) return null;
  if (previous && previous.latitude === position.point.latitude && previous.longitude === position.point.longitude) {
    return null;
  }
  return { point: position.point, center: position.coordinate, ...(!previous ? { zoom: 15 } : {}) };
}
