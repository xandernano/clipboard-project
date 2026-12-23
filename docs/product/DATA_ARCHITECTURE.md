# Data architecture: records, tables and relationships

SQLite keeps the observations, proposals and decisions that the local application needs to remember. JSON is the format for structured values and API messages; it is not a replacement for a relational database. Use this guide to understand where each kind of information belongs.

| Entity | Meaning | Identity and relationships |
|---|---|---|
| Operator | External organization | Stable internal ID; supported source adapter and versioned config |
| Run | Reconciliation attempt | Operator, trigger, explicit full/targeted scope, timestamps, coverage and status |
| Source snapshot | Captured external evidence | Run, URL/source ID, observed time, checksum |
| CRM snapshot | Captured CRM representation | Run, remote account ID, observed time |
| Facility | Physical location identity | Canonical key and evidence; distinct from account |
| Account reference | CRM commercial account | Remote account ID; parent, lifecycle and financial observations |
| Ownership observation | Observed affiliation at a point in time | Facility, operator, observed source and confidence |
| Match candidate | Possible identity relation | Facility, remote account, signal vector and conflicts |
| Proposal revision | Specific intended operation(s) | Stable semantic fingerprint independent of run timestamps, predecessor revision, evidence, policy version and expected preconditions |
| Decision | Explicit human authorization/rejection | Immutable proposal revision, reviewer, decision type, timestamp, rationale and optional exact-selection batch correlation |
| Execution attempt/step | Authorized side effect and outcome | Decision, unique logical operation/step ID, attempt sequence, durable checkpoint, remote ID, status, verified before/after reference |
| Audit event | Append-only observation of activity | Correlation ID, event type, before/after or evidence reference |
| Rule version/evaluation | Versioned matching policy and proposed learning change | Draft/config version, benchmark, metrics, reviewer and promotion status |

## Source-of-truth boundaries
CRM owns actual commercial records, billing, and applied account relationships. The external source is evidence about listings; local SQL stores observed snapshots, proposals, decisions and execution state. Do not manufacture missing historical ownership dates. Financially protected historical accounts are not automatically presumed duplicates.

## Keep decisions separate from execution
Keep human decision state independent of execution/verification state. Conceptual decision: pending, approved, rejected (revision frozen). Conceptual execution: not-started, revalidating, blocked/stale, running, recovery-needed, verifying, verified-applied, failed/partial/unknown. The exact state values are defined in the tracked local schema and API; approval is never synonymous with successful application. Affected-account and revision concurrency constraints must prevent overlapping operations. Unknown outcome is a durable checkpoint rather than permission to repeat a create.

## Integrity
Foreign keys, uniqueness on immutable proposal identity and operation checkpoints, persisted revision IDs, and transactional decisions. Never include secrets or actual source data in public fixtures. The current schema is version 1. Initialization refuses unsupported or unversioned nonempty files rather than silently migrating them.

## SQL tables and API data
[SQL schema v0.1](../../contracts/schema.sql) defines the local tables with foreign keys, JSON validity constraints and explicit relation/status values. App-level DTOs are defined in [OpenAPI](../../contracts/openapi.json), with synthetic examples in [fixtures](../../contracts/fixtures.json). SQLite JSON TEXT columns store validated, structured semantic payloads; identifiers, relationships, execution states and timestamps use explicit columns and keys. JSON fields must be parsed and validated at the Python repository/service boundary; never pass raw upstream payloads through the public application API. Local state is a read/decision/audit model, not a replicated authoritative CRM or general CRM editor.

| SQL group | Application DTO/domain | Mapping |
|---|---|---|
| operators | Operator, OperatorConfig | config_json validated by supported adapter, never returns secrets |
| rule_versions | RuleVersion | config_json and evaluation_json; promotion constraints |
| runs | Run | scope, coverage, trigger, metrics_json and errors_json |
| facilities, source_snapshots | Facility, FacilityFields, Evidence | canonical_json mapped to typed fields; raw JSON retained privately |
| crm_snapshots, account_links, ownership_observations, match_candidates | Account, Candidate, Signal, TimelineEvent | remote account IDs opaque; observations and evidence separated |
| proposals, proposal_revisions | Proposal, ProposalDetail, Operation | immutable revisions, confidence/evidence/operation/preconditions JSON; decision/execution projections from related tables |
| decisions, execution_attempts, execution_steps, execution_locks | Decision, Execution, Step | distinct decision/exec state; durable attempt/checkpoint data |
| audit_events | AuditEvent | correlation IDs and details, append-only service |
| ai_analyses, feedback | AIAnalysis, rule evaluation | safe trace/result, reviewer feedback separated from validated labels |

The schema is initialized by database.py and exercised by the local pipeline and API tests. SQL foreign keys alone cannot enforce cross-record authority, same-operator scope, proposal eligibility, or recovery safety; services enforce and test those invariants. No source credentials, real records, provider keys or private source URLs enter public schema/fixtures.

## Learn more

Follow [the database lesson](../learning/P01_FOUNDATION_SOP.md) and [SQL query lesson](../learning/P06_P07_PIPELINE_SOP.md) to inspect a disposable database. The [QA record](../engineering/LOCKED_SCOPE_QA.md) explains which integration checks are verified.
