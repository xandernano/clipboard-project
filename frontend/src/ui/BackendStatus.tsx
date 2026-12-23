// Displays local service readiness, not a promise that the upstream CRM or model provider is reachable.

import { useEffect, useState } from 'react';
import { getBackendHealth } from '../data/backendHealth';

export function BackendStatus() {
  const base = import.meta.env.VITE_LOCAL_API_BASE_URL as string | undefined;
  const [status, setStatus] = useState('Checking connection…');
  useEffect(() => {
    if (!base) return;
    let active = true;
    getBackendHealth(base).then(h => {
      if (active) setStatus(h.status === 'ok' && h.database === 'ready'
        ? 'Local service connected'
        : 'Local service needs attention');
    }, () => { if (active) setStatus('Local service unavailable'); });
    return () => { active = false; };
  }, [base]);
  return base ? <p className="simline" role="status">{status}</p> : null;
}
