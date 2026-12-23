# Data architecture — draft conceptual model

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
| Proposal revision | Specific intended operation(s) | Stable fingerprint, predecessor revision, evidence, policy version and expected preconditions |
| Decision | Explicit human authorization/rejection | Proposal revision, reviewer, timestamp, rationale and optional explicit batch correlation |
| Execution attempt/step | Authorized side effect and outcome | Decision, sequence, checkpoint, remote ID, status |
| Audit event | Append-only observation of activity | Correlation ID, event type, before/after or evidence reference |
| Rule version/evaluation | Versioned matching policy and proposed learning change | Draft/config version, benchmark, metrics, reviewer and promotion status |

## Source-of-truth boundaries
CRM owns actual commercial records, billing, and applied account relationships. The external source is evidence about listings; local SQL stores observed snapshots, proposals, decisions and execution state. Do not manufacture missing historical ownership dates. Financially protected historical accounts are not automatically presumed duplicates.

## Integrity
Foreign keys, uniqueness on immutable proposal identity and operation checkpoints, persisted revision IDs, and transactional decisions. Never include secrets or actual source data in public fixtures. Concrete schema, field types and migrations are pending detailed design.
