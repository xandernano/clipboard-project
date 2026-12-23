import type { Health } from './generatedHealth';

export async function getBackendHealth(baseUrl: string, request: typeof fetch = fetch): Promise<Health> {
  const base = new URL(baseUrl);
  if (!['localhost', '127.0.0.1'].includes(base.hostname) || base.protocol !== 'http:' ||
      base.username || base.password || base.search || base.hash || base.pathname.replace(/\/$/, '') !== '/api/v1') {
    throw new Error('Expected a local application API base URL.');
  }
  const r = await request(base.toString().replace(/\/$/, '') + '/health', {
    method: 'GET', headers: { Accept: 'application/json' }, credentials: 'omit',
  });
  if (!r.ok) throw new Error('Local backend health check failed.');
  const body: unknown = await r.json();
  if (typeof body !== 'object' || body === null) throw new Error('Invalid health response.');
  const value = body as Record<string, unknown>;
  if (!['ok', 'degraded'].includes(String(value.status)) ||
      !['ready', 'unavailable'].includes(String(value.database)) ||
      typeof value.gemini_configured !== 'boolean') throw new Error('Invalid health response.');
  return value as unknown as Health;
}
