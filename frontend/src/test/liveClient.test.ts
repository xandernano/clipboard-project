import { describe, expect, it } from 'vitest';
import { LiveReconciliationClient } from '../data/liveClient';
describe('production client safety', () => {
  it('does not return fabricated records or decisions when a workflow is unavailable', async () => {
    const client = new LiveReconciliationClient();
    await expect(client.proposals()).rejects.toThrow('not connected');
    await expect(client.facilities()).rejects.toThrow('not connected');
    await expect(client.decide({ proposalId: 'test', revision: 1, decision: 'approved' })).rejects.toThrow('No CRM records were changed');
  });
});
