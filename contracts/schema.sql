-- Local SQLite storage. This schema holds observations, proposed changes, reviewer decisions and verified execution evidence.
-- It is not the remote CRM database; never put an upstream token or exported account data here.

-- Contract v0.1: proposed local SQLite schema; not a deployed migration.
PRAGMA foreign_keys = ON;
-- One local configuration per operator; subsequent runs refer back to this ID.
CREATE TABLE operators (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, adapter_key TEXT NOT NULL,
  config_json TEXT NOT NULL CHECK(json_valid(config_json)), config_version INTEGER NOT NULL CHECK(config_version > 0),
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
-- Immutable matching configurations and their evaluations. The partial unique index permits one active version.
CREATE TABLE rule_versions (
  id TEXT PRIMARY KEY, version INTEGER NOT NULL UNIQUE, status TEXT NOT NULL CHECK(status IN ('draft','evaluated','active','superseded')),
  config_json TEXT NOT NULL CHECK(json_valid(config_json)), evaluation_json TEXT CHECK(evaluation_json IS NULL OR json_valid(evaluation_json)),
  created_at TEXT NOT NULL, promoted_at TEXT
);
CREATE UNIQUE INDEX one_active_rule_version ON rule_versions(status) WHERE status='active';
-- Each invocation records its scope, source coverage, selected rule version, timing and metrics.
CREATE TABLE runs (
  id TEXT PRIMARY KEY, operator_id TEXT NOT NULL REFERENCES operators(id), rule_version_id TEXT NOT NULL REFERENCES rule_versions(id),
  trigger_kind TEXT NOT NULL CHECK(trigger_kind IN ('daily','manual','targeted')),
  scope_kind TEXT NOT NULL CHECK(scope_kind IN ('operator','facility')), scope_facility_id TEXT REFERENCES facilities(id),
  status TEXT NOT NULL CHECK(status IN ('queued','running','completed','degraded','failed')),
  coverage_state TEXT NOT NULL CHECK(coverage_state IN ('unknown','complete','partial','failed')),
  started_at TEXT, finished_at TEXT, created_at TEXT NOT NULL,
  metrics_json TEXT NOT NULL CHECK(json_valid(metrics_json)), errors_json TEXT NOT NULL CHECK(json_valid(errors_json)),
  CHECK((scope_kind='facility' AND scope_facility_id IS NOT NULL) OR (scope_kind='operator' AND scope_facility_id IS NULL))
);
-- Prevent overlapping queued/running ingestions for the same operator.
CREATE UNIQUE INDEX one_inflight_operator_run ON runs(operator_id) WHERE status IN ('queued','running');
-- Stable local facility identity independent of the CRM account or parent relationship.
CREATE TABLE facilities (
  id TEXT PRIMARY KEY, operator_id TEXT NOT NULL REFERENCES operators(id),
  canonical_key TEXT NOT NULL, canonical_json TEXT NOT NULL CHECK(json_valid(canonical_json)),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(operator_id,canonical_key)
);
-- Preserve the exact website observation for each run; canonical values are compared without losing original evidence.
CREATE TABLE source_snapshots (
  id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id), facility_id TEXT REFERENCES facilities(id),
  source_ref TEXT NOT NULL, observed_at TEXT NOT NULL, checksum TEXT NOT NULL,
  raw_json TEXT NOT NULL CHECK(json_valid(raw_json)), canonical_json TEXT NOT NULL CHECK(json_valid(canonical_json)),
  UNIQUE(run_id,source_ref)
);
-- Keep the raw and normalized CRM observations used to generate proposals. These stay in the local database.
CREATE TABLE crm_snapshots (
  id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id), account_id TEXT NOT NULL, observed_at TEXT NOT NULL,
  raw_json TEXT NOT NULL CHECK(json_valid(raw_json)), canonical_json TEXT NOT NULL CHECK(json_valid(canonical_json)),
  UNIQUE(run_id,account_id)
);
-- A facility can have a current account, historical accounts, duplicate copies and unresolved candidate identities.
CREATE TABLE account_links (
  id TEXT PRIMARY KEY, facility_id TEXT NOT NULL REFERENCES facilities(id), crm_snapshot_id TEXT NOT NULL REFERENCES crm_snapshots(id),
  account_id TEXT NOT NULL, relation TEXT NOT NULL CHECK(relation IN ('current','historical','duplicate','candidate','unknown')),
  observed_at TEXT NOT NULL, evidence_json TEXT NOT NULL CHECK(json_valid(evidence_json)),
  UNIQUE(facility_id,crm_snapshot_id,relation)
);
-- Track observed affiliation changes separately from an assumed date when an acquisition became effective.
CREATE TABLE ownership_observations (
  id TEXT PRIMARY KEY, facility_id TEXT NOT NULL REFERENCES facilities(id), operator_id TEXT NOT NULL REFERENCES operators(id),
  source_snapshot_id TEXT REFERENCES source_snapshots(id), crm_snapshot_id TEXT REFERENCES crm_snapshots(id),
  observed_at TEXT NOT NULL, effective_at TEXT, evidence_json TEXT NOT NULL CHECK(json_valid(evidence_json)),
  CHECK(source_snapshot_id IS NOT NULL OR crm_snapshot_id IS NOT NULL)
);
-- Persist candidates, ranking signals and conflicts so reviewers can inspect the evidence behind the match.
CREATE TABLE match_candidates (
  id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES runs(id), facility_id TEXT NOT NULL REFERENCES facilities(id),
  crm_snapshot_id TEXT NOT NULL REFERENCES crm_snapshots(id), score REAL CHECK(score IS NULL OR score BETWEEN 0 AND 1),
  rank INTEGER NOT NULL CHECK(rank > 0), signals_json TEXT NOT NULL CHECK(json_valid(signals_json)),
  conflicts_json TEXT NOT NULL CHECK(json_valid(conflicts_json)), UNIQUE(run_id,facility_id,crm_snapshot_id)
);
-- Stable proposal identity; the immutable revisions below hold changing evidence and intended operations.
CREATE TABLE proposals (
  id TEXT PRIMARY KEY, operator_id TEXT NOT NULL REFERENCES operators(id), facility_id TEXT REFERENCES facilities(id),
  created_at TEXT NOT NULL
);
-- A unique fingerprint prevents unchanged evidence/operations from producing another undecided revision.
CREATE TABLE proposal_revisions (
  id TEXT PRIMARY KEY, proposal_id TEXT NOT NULL REFERENCES proposals(id), predecessor_id TEXT REFERENCES proposal_revisions(id),
  run_id TEXT NOT NULL REFERENCES runs(id), rule_version_id TEXT NOT NULL REFERENCES rule_versions(id),
  revision_number INTEGER NOT NULL CHECK(revision_number > 0), fingerprint TEXT NOT NULL UNIQUE,
  classification TEXT NOT NULL CHECK(classification IN ('correction','reparent','create','duplicate','absence','protected_transition','ambiguous')),
  eligibility TEXT NOT NULL CHECK(eligibility IN ('eligible','blocked','review_required')),
  confidence_json TEXT NOT NULL CHECK(json_valid(confidence_json)),
  evidence_json TEXT NOT NULL CHECK(json_valid(evidence_json)), operation_json TEXT NOT NULL CHECK(json_valid(operation_json)),
  preconditions_json TEXT NOT NULL CHECK(json_valid(preconditions_json)),
  rationale TEXT, created_at TEXT NOT NULL, UNIQUE(proposal_id,revision_number)
);
-- Each exact revision can be decided once. Approval and rejection are preserved even if later observations change.
CREATE TABLE decisions (
  id TEXT PRIMARY KEY, revision_id TEXT NOT NULL UNIQUE REFERENCES proposal_revisions(id),
  decision TEXT NOT NULL CHECK(decision IN ('approve','reject')), actor_id TEXT NOT NULL,
  batch_id TEXT, rationale TEXT, decided_at TEXT NOT NULL
);
-- Execution is distinct from approval. Save real attempt status and errors without overwriting the decision.
CREATE TABLE execution_attempts (
  id TEXT PRIMARY KEY, decision_id TEXT NOT NULL REFERENCES decisions(id), attempt_number INTEGER NOT NULL CHECK(attempt_number > 0),
  status TEXT NOT NULL CHECK(status IN ('revalidating','blocked','executing','verifying','applied','failed','partial','recovery_needed')),
  started_at TEXT NOT NULL, finished_at TEXT, error_json TEXT CHECK(error_json IS NULL OR json_valid(error_json)),
  UNIQUE(decision_id,attempt_number)
);
-- Record each intended operation, verified remote identity and before/after proof. CHOW uses two dependent steps.
CREATE TABLE execution_steps (
  id TEXT PRIMARY KEY, decision_id TEXT NOT NULL REFERENCES decisions(id), attempt_id TEXT REFERENCES execution_attempts(id),
  ordinal INTEGER NOT NULL CHECK(ordinal > 0), operation_kind TEXT NOT NULL CHECK(operation_kind IN ('create','patch')),
  status TEXT NOT NULL CHECK(status IN ('planned','intent_recorded','unknown','remote_recorded','verified','failed')),
  remote_account_id TEXT, before_json TEXT CHECK(before_json IS NULL OR json_valid(before_json)),
  intended_json TEXT NOT NULL CHECK(json_valid(intended_json)),
  after_json TEXT CHECK(after_json IS NULL OR json_valid(after_json)), updated_at TEXT NOT NULL,
  UNIQUE(decision_id,ordinal)
);
-- Prevent competing approved operations from changing the same records concurrently; retain locks after uncertain outcomes.
CREATE TABLE execution_locks (
  resource_key TEXT PRIMARY KEY, decision_id TEXT NOT NULL REFERENCES decisions(id), acquired_at TEXT NOT NULL
);
-- Append traceable events about runs, decisions, rule changes and execution, with correlation IDs.
CREATE TABLE audit_events (
  id TEXT PRIMARY KEY, event_type TEXT NOT NULL, operator_id TEXT REFERENCES operators(id), run_id TEXT REFERENCES runs(id),
  proposal_revision_id TEXT REFERENCES proposal_revisions(id), decision_id TEXT REFERENCES decisions(id),
  correlation_id TEXT NOT NULL, happened_at TEXT NOT NULL, detail_json TEXT NOT NULL CHECK(json_valid(detail_json))
);
-- Cache advisory findings separately from decisions so model output cannot become authorization.
CREATE TABLE ai_analyses (
  id TEXT PRIMARY KEY, revision_id TEXT REFERENCES proposal_revisions(id), run_id TEXT REFERENCES runs(id),
  evidence_fingerprint TEXT NOT NULL, prompt_version TEXT NOT NULL, model TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','ready','unavailable','blocked','invalid')),
  result_json TEXT CHECK(result_json IS NULL OR json_valid(result_json)), created_at TEXT NOT NULL,
  CHECK(revision_id IS NOT NULL OR run_id IS NOT NULL),
  UNIQUE(evidence_fingerprint,prompt_version,model)
);
-- Historical decisions are review outcomes for evaluation; they are not automatically true identity labels.
CREATE TABLE feedback (
  id TEXT PRIMARY KEY, revision_id TEXT NOT NULL REFERENCES proposal_revisions(id),
  decision_id TEXT REFERENCES decisions(id), label_kind TEXT NOT NULL CHECK(label_kind IN ('review_outcome','verified_label')),
  label_json TEXT NOT NULL CHECK(json_valid(label_json)), created_at TEXT NOT NULL
);
-- Indexes support the frequent queries in the queue, timeline, run history and audit log.
CREATE INDEX runs_operator_created ON runs(operator_id,created_at);
CREATE INDEX revisions_proposal_number ON proposal_revisions(proposal_id,revision_number);
CREATE INDEX revisions_run ON proposal_revisions(run_id);
CREATE INDEX snapshots_account ON crm_snapshots(account_id,observed_at);
CREATE INDEX audit_correlation ON audit_events(correlation_id,happened_at);
CREATE INDEX ownership_facility ON ownership_observations(facility_id,observed_at);
