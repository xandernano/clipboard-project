// Common React data access. A view reads through the injected client, so tests can exercise the same UI without real accounts.

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Read, ReadMeta } from '../domain/types';
import type { ReconciliationClient, SimulationControls } from './client';

// Only the test client has scenario controls; production uses the same read interface without them.
type Client = ReconciliationClient & Partial<SimulationControls>;
const Ctx = createContext<Client | null>(null);
export const ClientProvider = ({ client, children }: { client: Client; children: ReactNode }) => <Ctx value={client}>{children}</Ctx>;
export function useClient() { const c = useContext(Ctx); if (!c) throw new Error('ClientProvider is missing'); return c; }

export type ReadState<T> = { status: 'loading' } | { status: 'error'; error: Error; retry: () => void } | { status: 'ready'; data: T; meta: ReadMeta };

/** Reads once, then again whenever the client reports a change. A refresh keeps the current data on screen. Retry repeats a read, never a write. */
export function useRead<T>(key: string, get: (c: ReconciliationClient) => Promise<Read<T>>): ReadState<T> {
  const client = useClient();
  const [held, setHeld] = useState<{ key: string; state: ReadState<T> }>({ key, state: { status: 'loading' } });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => { setHeld({ key, state: { status: 'loading' } }); setAttempt((n) => n + 1); }, [key]);
  useEffect(() => {
    // Ignore superseded replies and replies for an unmounted view. Otherwise a slow old request can overwrite newer evidence.
    let live = true, turn = 0;
    const load = () => {
      const mine = ++turn;
      if (client.settings?.().readMode === 'loading') setHeld({ key, state: { status: 'loading' } });
      get(client).then((r) => { if (live && mine === turn) setHeld({ key, state: { status: 'ready', ...r } }); }, (error: Error) => { if (live && mine === turn) setHeld({ key, state: { status: 'error', error, retry } }); });
    };
    // After a decision or config change, ask the client for fresh local state. Never repeat the mutation itself.
    load(); const off = client.subscribe(load);
    return () => { live = false; off(); };
    // `get` is an inline function at every call site; `key` stands for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, key, attempt, retry]);
  return held.key === key ? held.state : { status: 'loading' };
}
export function useSimulation() {
  const c = useClient();
  return useSyncExternalStore(c.subscribe.bind(c), () => c.settings?.() ?? null);
}
