// Exercise only the local readiness contract using injected fetch. Invalid bases and malformed responses must not be reported as healthy.

import { describe, it, expect, vi } from 'vitest';
import { getBackendHealth } from '../data/backendHealth';

describe('local backend health contract', () => {
  const base = 'http://127.0.0.1:8000/api/v1';
  it('uses only the local health endpoint and matches the contract', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ status: 'ok', database: 'ready', gemini_configured: false }), { status: 200 }));
    expect(await getBackendHealth(base, fetcher as typeof fetch)).toEqual({ status: 'ok', database: 'ready', gemini_configured: false });
    expect(fetcher).toHaveBeenCalledWith(base + '/health', expect.objectContaining({ method: 'GET', credentials: 'omit' }));
  });
  it('rejects nonlocal or malformed bases without a request', async () => {
    const fetcher = vi.fn();
    await expect(getBackendHealth('https://example.test/api/v1', fetcher)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('does not report malformed responses as healthy', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));
    await expect(getBackendHealth(base, fetcher as typeof fetch)).rejects.toThrow('Invalid health response');
  });
});
