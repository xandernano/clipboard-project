// In-memory client for QA. It never calls the CRM or the production backend; the live entry point does not instantiate it.

/* A local stand-in for the backend. It keeps state in memory and makes no network request of any kind.
   Every outcome it reports is simulated. */
import type { AuditEvent, ExecutionStep, Proposal, Read, Run } from '../../domain/types';
import { NotFound, RevisionConflict, type DecisionInput, type ReconciliationClient, type SimulationControls, type SimulationSettings } from '../client';
import { buildFixtures, LATEST_RUN, NOW, stepsFor, type Fixtures } from './fixtures';

const DEFAULTS: SimulationSettings = { readMode: 'normal', nextOutcome: 'verified', advisoryAvailable: true, stepMs: 1100 };
const DEGRADED = 'The latest data covers part of the source. Counts may be low, and a missing facility is not evidence that it closed.';

// The same client contract lets tests cover decisions, conflicts and execution feedback through real React screens.
export class MockReconciliationClient implements ReconciliationClient, SimulationControls {
  private db: Fixtures = buildFixtures();
  private sim: SimulationSettings;
  private listeners = new Set<() => void>();
  private started = Date.now();
  private epoch = 0;
  private seq = 0;

  constructor(settings: Partial<SimulationSettings> = {}, private readLatencyMs = 260) { this.sim = { ...DEFAULTS, ...settings }; }

  subscribe(l: () => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  private emit() { this.listeners.forEach((l) => l()); }
  private now() { return new Date(NOW + (Date.now() - this.started)).toISOString(); }
  private wait(ms: number) { return new Promise<void>((r) => setTimeout(r, ms)); }

  settings() { return this.sim; }
  configure(patch: Partial<SimulationSettings>) { this.sim = { ...this.sim, ...patch }; this.emit(); }
  reset() { this.epoch++; this.db = buildFixtures(); this.sim = { ...DEFAULTS, stepMs: this.sim.stepMs }; this.emit(); }

  private async read<T>(get: () => T, empty?: () => T): Promise<Read<T>> {
    const mode = this.sim.readMode;
    if (mode === 'loading') return new Promise(() => {});
    if (this.readLatencyMs) await this.wait(this.readLatencyMs);
    if (mode === 'error') throw new Error('The workspace service did not answer.');
    const data = mode === 'empty' && empty ? empty() : get();
    return { data: structuredClone(data), meta: { asOf: this.db.runs.find((r) => r.state !== 'running')?.endedAt ?? this.now(), runId: LATEST_RUN, completeness: mode === 'degraded' ? 'partial' : 'complete', notice: mode === 'degraded' ? DEGRADED : undefined, simulated: true } };
  }
  private view(p: Proposal): Proposal { return this.sim.advisoryAvailable ? p : { ...p, advisory: { state: 'unavailable' } }; }
  private mustFind(id: string) { const p = this.db.proposals.find((x) => x.id === id); if (!p) throw new NotFound(`Proposal ${id}`); return p; }

  overview() {
    return this.read(() => {
      const { facilities, proposals, runs } = this.db;
      return { run: runs.find((r) => r.state !== 'running')!, facilities, proposals, recentRuns: runs, websiteCount: facilities.filter((f) => f.website).length, accountCount: new Set(facilities.flatMap((f) => f.accounts.map((a) => a.id))).size };
    });
  }
  proposals() { return this.read(() => this.db.proposals.map((p) => this.view(p)), () => []); }
  proposal(id: string) { return this.read(() => this.view(this.mustFind(id))); }
  facilities() { return this.read(() => this.db.facilities, () => []); }
  facility(id: string) { return this.read(() => { const f = this.db.facilities.find((x) => x.id === id); if (!f) throw new NotFound(`Facility ${id}`); return f; }); }
  runs() { return this.read(() => this.db.runs, () => []); }
  run(id: string) { return this.read(() => { const r = this.db.runs.find((x) => x.id === id); if (!r) throw new NotFound(`Run ${id}`); return r; }); }
  audit() { return this.read(() => this.db.audit, () => []); }
  learning() { return this.read(() => this.db.learning, () => ({ rules: [], outcomes: [], regressions: [] })); }
  operator() { return this.read(() => this.db.operator); }

  private log(e: Omit<AuditEvent, 'id' | 'at'>) { this.db.audit.unshift({ id: `evt_sim_${++this.seq}`, at: this.now(), ...e }); }
  private patch(id: string, fn: (p: Proposal) => Proposal) { this.db.proposals = this.db.proposals.map((p) => (p.id === id ? fn(p) : p)); this.emit(); }

  async revert(proposal: Proposal, rationale?: string) {
    await this.wait(this.readLatencyMs);
    const p = this.mustFind(proposal.id);
    if (p.decision.state !== 'approved' && p.decision.state !== 'rejected') throw new Error('Only an approved or rejected proposal can be reverted.');
    const revision = p.revision + 1;
    const rejected = p.decision.state === 'rejected';
    this.log({ kind: 'revision', title: rejected ? 'Rejection cancelled' : 'Approval reverted', detail: `${p.facilityName}: ${rationale || (rejected ? 'Rejection cancelled.' : 'Approval reverted.')}`, actor: 'Reviewer', correlationId: p.execution.correlationId ?? '', policyVersion: p.policy.version, proposalId: p.id, revision, runId: p.runId });
    this.patch(p.id, (x) => ({ ...x, revision, revisionId: `${x.id}_r${revision}`, decision: { state: 'pending', revision }, execution: { state: 'not_started', steps: [] }, previousApprovals: x.previousApprovals }));
    return structuredClone(this.mustFind(proposal.id));
  }
  // Model the exact-revision decision rule before entering the fake execution flow. This is for UI testing only.
  async decide({ proposalId, revision, decision, rationale }: DecisionInput) {
    await this.wait(this.readLatencyMs);
    const p = this.mustFind(proposalId);
    if (p.revision !== revision) throw new RevisionConflict(revision, p.revision);
    if (p.decision.state !== 'pending') throw new Error(`Revision ${revision} already has a decision.`);
    if (decision === 'approved' && p.policy.outcome === 'blocked') throw new Error('Policy does not permit this proposal to be approved.');
    const cor = `cor_sim_${++this.seq}`, at = this.now();
    this.log({ kind: 'decision', title: decision === 'approved' ? 'Revision approved' : 'Revision rejected', detail: `${p.facilityName}: ${rationale || (decision === 'approved' ? `permission to execute revision ${revision}.` : 'no reason given.')}`, actor: 'Reviewer role', correlationId: cor, policyVersion: p.policy.version, proposalId, revision, runId: p.runId });
    const fac = this.db.facilities.find((f) => f.id === p.facilityId);
    fac?.history.push({ id: `${fac.id}_s${this.seq}`, facilityId: fac.id, at, kind: 'decision', title: `Revision ${revision} ${decision}`, detail: rationale || 'Recorded in this session.', reference: p.id, proposalId: p.id });
    this.patch(proposalId, (x) => ({ ...x, decision: { state: decision, revision, byRole: 'Reviewer', at, rationale: rationale || undefined },
      execution: decision === 'approved' ? { state: 'awaiting', steps: stepsFor(x.operations), correlationId: cor, message: 'Approved and waiting for execution to begin. Nothing has been written.' } : x.execution }));
    if (decision === 'approved') void this.execute(proposalId, cor);
    return structuredClone(this.mustFind(proposalId));
  }

  /** Plays the backend's part: check, write each operation, read back. Stops truthfully at the first problem. */
  private async execute(id: string, cor: string) {
    const outcome = this.sim.nextOutcome, epoch = this.epoch, tick = () => this.wait(this.sim.stepMs);
    const step = (i: number, s: Partial<ExecutionStep>) => this.patch(id, (p) => ({ ...p, execution: { ...p.execution, steps: p.execution.steps.map((x, k) => (k === i ? { ...x, ...s } : x)) } }));
    const set = (e: Partial<Proposal['execution']>) => this.patch(id, (p) => ({ ...p, execution: { ...p.execution, ...e } }));
    const skipFrom = (i: number) => this.patch(id, (p) => ({ ...p, execution: { ...p.execution, steps: p.execution.steps.map((x, k) => (k >= i ? { ...x, state: 'skipped' } : x)) } }));
    const alive = () => epoch === this.epoch;
    const p0 = this.mustFind(id), audit = (kind: AuditEvent['kind'], title: string, detail: string, extra: Partial<AuditEvent> = {}) => this.log({ kind, title, detail: `${p0.facilityName}: ${detail}`, actor: 'Execution service', correlationId: cor, policyVersion: p0.policy.version, proposalId: id, revision: p0.revision, runId: p0.runId, ...extra });

    await tick(); if (!alive()) return;
    step(0, { state: 'running' }); set({ state: 'revalidating', message: 'Checking that the live record still matches what was reviewed.' });
    await tick(); if (!alive()) return;
    if (outcome === 'failed') { step(0, { state: 'failed', at: this.now(), note: 'The CRM did not answer after 3 read attempts.' }); skipFrom(1); audit('error', 'Step failed', 'the CRM did not answer. Nothing was written.'); set({ state: 'failed', message: 'Execution stopped before the first write. The CRM is unchanged.' }); return; }
    if (outcome === 'stale') {
      const f = p0.operations[0]?.changes[0]; step(0, { state: 'failed', at: this.now(), note: `${f?.field ?? 'A field'} changed in the CRM after this revision was reviewed.` }); skipFrom(1);
      audit('error', 'Revision is out of date', 'the live record changed after review. Nothing was written.');
      this.patch(id, (p) => ({ ...p, refreshed: { revision: p.revision + 1, observedAt: this.now(), whatChanged: [{ field: 'Phone in the CRM', before: p.accounts[0]?.phone ?? null, after: '555-0199' }] }, execution: { ...p.execution, state: 'stale', message: `The live record no longer matches revision ${p.revision}. Nothing was written.` } })); return;
    }
    step(0, { state: 'done', at: this.now() }); audit('checkpoint', 'Preconditions held', 'the live record matches the reviewed revision.');
    set({ state: 'executing', message: 'Writing the approved changes. None of them count as applied yet.' });
    const n = p0.operations.length;
    for (let i = 0; i < n; i++) {
      step(i + 1, { state: 'running' }); await tick(); if (!alive()) return;
      if (outcome === 'partial' && i === n - 1) {
        step(i + 1, { state: 'unknown', at: this.now(), note: 'The request timed out. It may or may not have been applied.' }); skipFrom(i + 2); audit('error', 'Outcome unknown', 'a write timed out. The remote record has to be inspected.');
        set({ state: 'recovery_needed', message: n > 1 ? `${n - 1} of ${n} writes confirmed, and 1 is unknown. The remote record has to be inspected before anything else is sent.` : 'The write may or may not have been applied. The remote record has to be inspected before anything else is sent.' }); return;
      }
      const o = p0.operations[i]!, recordId = o.target.startsWith('acct_') ? o.target : `acct_0${9000 + this.seq}`;
      step(i + 1, { state: 'done', at: this.now(), recordId }); audit('checkpoint', 'Write confirmed by the CRM', o.summary);
    }
    step(n + 1, { state: 'running' }); set({ state: 'verifying', message: 'The writes were sent. They do not count as applied until they are read back.' });
    await tick(); if (!alive()) return;
    step(n + 1, { state: 'done', at: this.now() });
    audit('verified', 'Change verified by readback', p0.operations.map((o) => o.summary).join('. '), { before: p0.headlineChange?.before, after: p0.headlineChange?.after });
    const rec = this.mustFind(id).execution.steps.find((s) => s.recordId)?.recordId;
    const fac = this.db.facilities.find((f) => f.id === p0.facilityId);
    fac?.history.push({ id: `${fac.id}_s${++this.seq}`, facilityId: fac.id, at: this.now(), kind: 'execution', title: 'Sample change verified', detail: 'Read back and compared.', reference: cor, proposalId: id });
    set({ state: 'verified', verifiedAt: this.now(), verifiedRecordId: rec, message: `The change was read back from the CRM and matches revision ${p0.revision}.` });
  }

  // A refreshed mock revision is pending again; the previous decision does not authorize the new version.
  async openRefreshedRevision(id: string) {
    await this.wait(this.readLatencyMs);
    const p = this.mustFind(id); if (!p.refreshed) throw new Error('There is no refreshed revision.');
    const next = p.refreshed.revision, phone = p.refreshed.whatChanged.find((c) => c.field.startsWith('Phone'))?.after;
    this.log({ kind: 'revision', title: `Revision ${next} opened for review`, detail: `${p.facilityName}: the earlier approval does not carry over.`, actor: 'Reviewer role', correlationId: p.execution.correlationId ?? '', policyVersion: p.policy.version, proposalId: id, revision: next, runId: p.runId });
    const swap = (o: Proposal['operations'][number]) => ({ ...o, changes: o.changes.map((c) => (c.field === 'Phone' && phone ? { ...c, before: phone } : c)) });
    this.patch(id, (x) => ({ ...x, revision: next, refreshed: undefined, observedAt: x.refreshed!.observedAt, decision: { state: 'pending', revision: next }, operations: x.operations.map(swap), headlineChange: x.headlineChange?.label === 'Phone' && phone ? { ...x.headlineChange, before: phone } : x.headlineChange,
      comparison: x.comparison.map((c) => (c.field === 'Phone' && phone ? { ...c, crm: phone, agrees: c.website === phone } : c)), accounts: x.accounts.map((a, i) => (i === 0 && phone ? { ...a, phone } : a)), execution: { state: 'not_started', steps: stepsFor(x.operations) } }));
    return structuredClone(this.mustFind(id));
  }

  // Generate an isolated fake run for browser tests. No scheduling or remote account change takes place.
  async startRun() {
    await this.wait(this.readLatencyMs);
    const last = this.db.runs.find((r) => r.state === 'completed')!, epoch = this.epoch;
    const running = this.db.runs.find((r) => r.state === 'running'); if (running) return structuredClone(running);
    const run: Run = { ...structuredClone(last), id: `run_1222_m${++this.seq}`, trigger: 'manual', startedAt: this.now(), endedAt: null, state: 'running', readPages: 0, facilitiesFound: null, crmAccounts: null, matched: null, proposals: null, pendingAfter: null, approved: 0, rejected: 0, verified: 0, unresolved: 0, checks: [], errors: [] };
    this.db.runs = [run, ...this.db.runs]; this.log({ kind: 'run', title: 'Manual run started', detail: 'Read-only. A run cannot approve or write anything.', actor: 'Operator role', correlationId: `cor_${run.id}`, policyVersion: null, runId: run.id }); this.emit();
    void (async () => {
      const put = (x: Partial<Run>) => { this.db.runs = this.db.runs.map((r) => (r.id === run.id ? { ...r, ...x } : r)); this.emit(); };
      for (let i = 1; i <= 8; i++) { await this.wait(this.sim.stepMs / 2); if (epoch !== this.epoch) return; put({ readPages: Math.round((run.listedPages * i) / 8) }); }
      const count = (s: Proposal['decision']['state']) => this.db.proposals.filter((p) => p.decision.state === s).length;
      put({ ...last, id: run.id, trigger: 'manual', startedAt: run.startedAt, endedAt: this.now(), pendingAfter: count('pending'), approved: 0, rejected: 0, verified: 0, unresolved: 0 });
      this.log({ kind: 'run', title: 'Run completed', detail: `${last.facilitiesFound} facilities read. No new proposals. Decided proposals were not raised again.`, actor: 'Reconciliation service', correlationId: `cor_${run.id}`, policyVersion: null, runId: run.id }); this.emit();
    })();
    return structuredClone(run);
  }
}
