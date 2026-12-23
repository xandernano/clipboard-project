// These types describe screen models after transport conversion. Generated backend wire types live in data/wire.ts.

/* PROVISIONAL TYPES. These describe what the prototype displays. They are not a backend contract.
   Replace them with types generated from the frozen OpenAPI document when it exists (see docs/INTEGRATION.md). */

export type Classification = 'unchanged' | 'correction' | 'create' | 'duplicate' | 'absent' | 'uncertain' | 'protected_transition';

/** What a person decided. Never implies that anything was written. */
export type DecisionState = 'pending' | 'approved' | 'rejected';

/** What the backend reports happened in the CRM. Only `verified` means the change was read back and confirmed. */
export type ExecutionState =
  | 'not_started' | 'awaiting' | 'revalidating' | 'executing' | 'verifying'
  | 'verified' | 'stale' | 'failed' | 'recovery_needed';

export type RunState = 'running' | 'completed' | 'degraded' | 'failed';
export type Severity = 'high' | 'medium' | 'low';
/** ISO 8601 timestamp, always UTC in the fixtures. */
export type Instant = string;

// An observed website record has its own source reference and time. It is not a writable account.
export interface WebsiteRecord {
  name: string; address: string; city: string; state: string; phone: string | null; care: string[];
  url: string; snapshotId: string; observedAt: Instant;
}

export type AccountRole = 'current' | 'historical' | 'duplicate' | 'candidate';
export interface CrmAccount {
  id: string; facilityId: string | null; name: string; parent: string; address: string; city: string; state: string;
  phone: string | null; care: string[]; role: AccountRole;
  /** Reported by the backend policy service. The client never works this out. */
  protectedHistory: boolean; lifetimeRevenue?: string | null; outstandingAR?: string | null; status?:string | null;
  observedAt: Instant;
}

export interface FieldComparison { field: string; crm: string | null; website: string | null; agrees: boolean; note?: string }
export interface Signal { id: string; label: string; detail: string; contribution: number; reference: string }
export interface Candidate { accountId: string; name: string; address: string; score: number; why: string }
export interface Change { field: string; before: string | null; after: string }
export interface Operation { id: string; verb: 'Update' | 'Create' | 'Link' | 'Merge' | 'Flag'; target: string; summary: string; changes: Change[] }
export interface PolicyResult { ruleId: string; version: string; outcome: 'allowed' | 'protected' | 'blocked'; explanation: string }

export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'unknown' | 'skipped';
export interface ExecutionStep { id: string; kind: 'check' | 'write' | 'readback'; label: string; state: StepState; at?: Instant; note?: string; recordId?: string }
export interface Execution { state: ExecutionState; steps: ExecutionStep[]; verifiedAt?: Instant; verifiedRecordId?: string; message?: string; correlationId?: string }

export interface Decision { state: DecisionState; revision: number; byRole?: string; at?: Instant; rationale?: string }
export interface Advisory { state: 'ready' | 'unavailable'; summary?: string; suggestion?: string; findings?: { kind: string; message: string; uncertain: boolean }[]; evidence?: { kind?: string; label: string; reference: string }[] }

export interface RefreshedRevision { revision: number; observedAt: Instant; whatChanged: Change[] }

export type ManualAction = 'update' | 'create' | 'transition';
export type ManualField = 'name' | 'address' | 'city' | 'state' | 'postal_code' | 'care_offerings' | 'parent_id' | 'status' | 'note' | 'successor_id' | 'duplicate_id';
export type ManualFields = Record<ManualField, string>;
export interface ManualAccount { id: string; name: string; parentId: string; parentName: string; isParent: boolean; protectedHistory: boolean; fields: ManualFields }
export interface ManualEdit { action: ManualAction; accountId: string; fields: ManualFields; accounts: ManualAccount[]; statuses: string[] }

// A proposal includes the revision, evidence, policy result, suggested operations, decision and execution. Keep those distinct.
export interface Proposal {
  manualEdit?: ManualEdit;
  previousApprovals?: { decisionId: string; revisionId: string; revision: number; at: string; rationale: string | null; execution: string; decision?: 'approved' | 'rejected' }[];
  id: string; revision: number; revisionId?: string; editableFields?: string[]; facilityId: string; facilityName: string; place: string; operatorId: string; runId: string;
  classification: Exclude<Classification, 'unchanged'>; severity: Severity;
  /** Weighted signal score, 0 to 100. A ranking aid, not a probability. */
  score: number;
  evidenceConfidence?: {identity:number|null; ownership:number|null; change:number|null};
  reason: string; explanation: string; observedAt: Instant;
  headlineChange: { label: string; before: string | null; after: string } | null;
  website: WebsiteRecord | null; accounts: CrmAccount[]; comparison: FieldComparison[];
  /** When more than one account is in question: the same comparison against each one, keyed by account ID. */
  candidateComparisons: Record<string, FieldComparison[]>;
  signals: Signal[]; conflicts: string[]; candidates: Candidate[];
  policy: PolicyResult; operations: Operation[]; preconditions: string[]; consequence: string;
  decision: Decision; execution: Execution; advisory: Advisory; refreshed?: RefreshedRevision;
}

export interface HistoryEvent {
  id: string; facilityId: string; at: Instant; kind: 'snapshot' | 'affiliation' | 'proposal' | 'decision' | 'execution';
  title: string; detail: string; reference?: string; proposalId?: string;
}

export interface Facility {
  id: string; name: string; address: string; city: string; state: string; operatorId: string;
  classification: Classification; quality: 'complete' | 'partial'; lastObservedAt: Instant | null;
  website: WebsiteRecord | null; accounts: CrmAccount[]; proposalIds: string[]; history: HistoryEvent[];
}

export interface RunCheck { label: string; ok: boolean; detail: string }
// Run state and coverage belong to the source ingestion, not to the separate execution status of individual proposals.
export interface Run {
  id: string; operatorId: string; trigger: 'schedule' | 'manual'; startedAt: Instant; endedAt: Instant | null; state: RunState;
  listedPages: number; readPages: number; facilitiesFound: number | null; crmAccounts: number | null; matched: number | null;
  proposals: Record<Exclude<Classification, 'unchanged'>, number> | null; pendingAfter: number | null;
  approved: number; rejected: number; verified: number; unresolved: number;
  checks: RunCheck[]; errors: { code: string; message: string; reference: string }[];
}

export interface AuditEvent {
  id: string; at: Instant; kind: 'proposal' | 'revision' | 'decision' | 'execution' | 'checkpoint' | 'error' | 'verified' | 'run';
  title: string; detail: string; actor: string; correlationId: string; policyVersion: string | null;
  proposalId?: string; revision?: number; runId?: string; before?: string | null; after?: string | null;
}

export interface RuleRevision {
  version: string; status: 'active' | 'candidate' | 'retired'; summary: string; createdAt: Instant;
  benchmark: { labelledCases: number; precision: number; recall: number; reviewRate: number }; config?: Record<string, unknown>; evaluationId?: string; evaluationPassed?: boolean; baselineBenchmark?: {precision:number; recall:number}; historicalAgreement?: {cases:number; baseline:number; candidate:number}; changes: string[];
}
export interface LabelledOutcome { id: string; proposalId: string; facilityName: string; predicted: string; decided: string; agrees: boolean; at: Instant }
export interface Learning { rules: RuleRevision[]; outcomes: LabelledOutcome[]; regressions: { label: string; active: number; candidate: number; of: number }[] }

export interface Operator {
  id: string; name: string; adapter: string; adapterVersion: string; adapterState: 'healthy' | 'degraded' | 'down';
  sourceUrl: string; listing: string; schedule: string; lastSuccessfulRunId: string; registeredAt: Instant; crmState: 'connected' | 'unreachable' | 'unknown';
}

export interface Overview {
  run: Run; facilities: Facility[]; proposals: Proposal[]; accountCount: number; websiteCount: number; recentRuns: Run[];
}

/** Every read carries where its data came from, so a view can label it and can tell complete from partial. */
export interface ReadMeta { asOf: Instant; runId: string; completeness: 'complete' | 'partial'; notice?: string; simulated?: true }
export interface Read<T> { data: T; meta: ReadMeta }
