// The client interface keeps React views independent of the transport. The live adapter owns API details, while tests inject a stand-in.

import type { Advisory, AuditEvent, Facility, Learning, Operator, Overview, Proposal, Read, Run } from '../domain/types';

/* The only door between the views and any data. Views import this interface, never an implementation.
   Method names describe UI actions; liveClient.ts maps them to actual API routes. */
export interface ReconciliationClient {
  overview(): Promise<Read<Overview>>;
  proposals(): Promise<Read<Proposal[]>>;
  proposal(id: string, revisionId?: string): Promise<Read<Proposal>>;
  facilities(): Promise<Read<Facility[]>>;
  facility(id: string): Promise<Read<Facility>>;
  runs(): Promise<Read<Run[]>>;
  run(id: string): Promise<Read<Run>>;
  audit(): Promise<Read<AuditEvent[]>>;
  learning(): Promise<Read<Learning>>;
  operator(): Promise<Read<Operator>>;

  /** Records a decision against one exact revision. Rejects with `RevisionConflict` if that revision is no longer current. */
  decide(input: DecisionInput): Promise<Proposal>;
  /** Makes the refreshed revision of a stale proposal the one under review. The previous decision does not carry over. */
  openRefreshedRevision(proposalId: string): Promise<Proposal>;
  /** Starts a read-only run for the operator or selected facility. */
  startRun(facilityId?:string): Promise<Run>;
  registerOperator?(name:string,url:string):Promise<void>;
  updateOperator?(id:string,version:number,url:string):Promise<void>;

  /** Creates a new revision for review. Rule and operator edits also stay local. */
  revise?(proposal: Proposal, alternative: string | null, edits: {field:string;value:unknown}[], rationale:string): Promise<void>;
  bulkApprove?(revisionIds:string[]): Promise<string>;
  requestAdvice?(proposal:Proposal):Promise<void>;
  requestRunAdvice?(runId:string):Promise<Advisory>;
  draftRule?(base:string,config:Record<string,unknown>,rationale:string):Promise<void>;
  evaluateRule?(id:string):Promise<void>;
  promoteRule?(id:string,active:string,evaluation:string,rationale:string):Promise<void>;
  /** Notify views after changes. The returned function removes the listener. */
  subscribe(listener: () => void): () => void;
}

export interface DecisionInput { proposalId: string; revision: number; revisionId?: string; decision: 'approved' | 'rejected'; rationale?: string }

export class RevisionConflict extends Error {
  constructor(readonly expected: number, readonly current: number) {
    super(`Revision ${expected} is no longer current. Revision ${current} is under review.`);
    this.name = 'RevisionConflict';
  }
}
export class NotFound extends Error { constructor(what: string) { super(`${what} was not found.`); this.name = 'NotFound'; } }

/** Isolated browser-test controls. The live client does not implement these methods. */
export type ReadMode = 'normal' | 'loading' | 'empty' | 'degraded' | 'error';
export type NextOutcome = 'verified' | 'stale' | 'partial' | 'failed';
export interface SimulationSettings { readMode: ReadMode; nextOutcome: NextOutcome; advisoryAvailable: boolean; stepMs: number }
export interface SimulationControls {
  settings(): SimulationSettings;
  configure(patch: Partial<SimulationSettings>): void;
  reset(): void;
}
