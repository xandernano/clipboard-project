import type { ReconciliationClient, DecisionInput } from './client';

/** Unimplemented operations fail closed. Never substitute example data or claim a write succeeded. */
export class LiveReconciliationClient implements ReconciliationClient {
  private async unavailable(): Promise<never> {
    throw new Error('This workflow is not connected yet. No CRM records were changed.');
  }
  overview = () => this.unavailable();
  proposals = () => this.unavailable();
  proposal = (_id: string) => this.unavailable();
  facilities = () => this.unavailable();
  facility = (_id: string) => this.unavailable();
  runs = () => this.unavailable();
  run = (_id: string) => this.unavailable();
  audit = () => this.unavailable();
  learning = () => this.unavailable();
  operator = () => this.unavailable();
  decide = (_input: DecisionInput) => this.unavailable();
  openRefreshedRevision = (_id: string) => this.unavailable();
  startRun = () => this.unavailable();
  subscribe = (_listener: () => void) => () => {};
}
