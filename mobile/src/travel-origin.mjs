import { serverOrigin } from './server-origin.mjs';

/**
 * Resolve the HTTPS base origin for public `/api/travel/*` requests.
 * Prefers the build-configured origin so disconnecting `SafetyCloud` does not break routing or hospital directory lookup.
 * @param {string} [envOrigin]
 * @param {string} [savedOrigin]
 */
export function resolveTravelOrigin(envOrigin = '', savedOrigin = '') {
  const configured = serverOrigin(envOrigin);
  if (configured) return configured;
  return serverOrigin(savedOrigin);
}
