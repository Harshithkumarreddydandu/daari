import { loadSafetyOrigin } from './safety-api';
import { resolveTravelOrigin } from './travel-origin.mjs';

async function resolveOriginInternal(strict: boolean) {
  const envOrigin = process.env.EXPO_PUBLIC_DAARI_API_URL || '';
  if (envOrigin.trim()) {
    try {
      return resolveTravelOrigin(envOrigin);
    } catch (error) {
      if (strict) throw error;
      return '';
    }
  }
  try {
    return resolveTravelOrigin('', await loadSafetyOrigin());
  } catch (error) {
    if (strict) throw error;
    return '';
  }
}

/**
 * Resolve the public travel backend HTTPS origin independent of `SafetyCloud` enrollment or disconnect state.
 */
export async function loadTravelOrigin() {
  return resolveOriginInternal(false);
}

/**
 * Call a public `/api/travel/*` endpoint without attaching private `SafetyCloud` bearer credentials.
 */
export async function travelApi(route: string, body?: unknown, method = body === undefined ? 'GET' : 'POST') {
  if (!/^\/api\/travel\//.test(route)) throw Error('Invalid travel endpoint.');
  const base = await resolveOriginInternal(true);
  if (!base.startsWith('https://')) throw Error('Travel backend: Not connected. Configure an HTTPS API URL.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(base + route, {
      method,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = await response.json();
    if (!response.ok) throw Object.assign(Error(data.error || 'Travel service unavailable.'), { status: response.status });
    return data;
  } finally {
    clearTimeout(timer);
  }
}
