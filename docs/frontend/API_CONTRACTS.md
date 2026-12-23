# Application API contract v0.1 — implementation candidate

> Historical contract baseline. Runtime integration is implemented; consult [current acceptance audit](../engineering/LOCKED_SCOPE_QA.md) for verified endpoints, deviations and remaining gates.

The machine-readable [OpenAPI](../../contracts/openapi.json) defines the **local application** API; it is intentionally distinct from the upstream CRM JSON. [Synthetic fixtures](../../contracts/fixtures.json) are validated against schema components. The backend is not implemented yet; runtime endpoint testing and any remaining cross-field contract checks are release gates.

## Endpoint families
| Method and route (relative to /api/v1) | Meaning | Flow |
|---|---|---|
| GET /health | Local readiness and Gemini config availability | F01,F25 |
| GET/POST /operators; PATCH /operators/{operator_id} | List/create/update supported operator config | F26 |
| GET/POST /runs; GET /runs/{run_id} | List/start read-only run, get scope/health/progress | F06,F22,F30 |
| GET /facilities; GET /facilities/{facility_id}; GET /facilities/{facility_id}/timeline | Facility, observed relationships and history | F07,F20,F31 |
| GET /proposals; GET /proposals/{proposal_id}; POST /proposals/{proposal_id}/revisions | Filter evidence, inspect immutable revision, validate manual/alternative proposal | F11,F12,F28 |
| POST /decisions; POST /decisions/bulk-approve | Exact revision decisions and selected bulk approval with per-item results | F14,F27 |
| GET /executions/{decision_id} | Execution/verification/checkpoint state; no blind retry control | F15–F19 |
| GET /analytics; GET /audit | Operational metrics and filtered audit events | F19,F21 |
| POST /ai/analyses; GET /ai/analyses/{analysis_id} | Gemini advisory request/result or deterministic fallback | F13 |
| GET/POST /rules; POST /rules/{version_id}/evaluate; POST /rules/{version_id}/promote | Rule draft, evaluate, explicitly promote | F23,F29 |

## Wire conventions
Stable opaque text IDs, UTC ISO 8601 timestamps, explicit nullable fields and consistent snake_case JSON. Page envelope is {data,pagination:{page,page_size,total}} for local API lists; it is not the upstream list envelope. Confidence values are bounded heuristic scores, not calibrated probabilities. The frontend must use types from OpenAPI rather than independently recreate DTOs.

HTTP 201 denotes a locally created record/decision, not CRM application; 202 denotes accepted work, not completion. Use GET to observe status. Typed errors include code, message, safe details and correlation ID. 409 for stale version/precondition/conflicting execution; 422 for invalid field/input/policy; 503 for unavailable core dependency. A missing AI service returns advisory fallback, not failed core review. Error detail is not raw upstream response and must not expose credentials or private data.

## Cross-field and service guards
- Queue runs are read-only; facility scope requires a valid facility belonging to selected operator; no global absence inference from targeted/partial runs.
- A revision must target the currently eligible expected revision, preserve original observations and validate allowed field edits, account references, rationale and evidence. Required editable fields and operation eligibility are determined by the backend.
- Approval must target a displayed immutable revision; persistent authorization precedes guarded writes. Stale/ineligible revisions blocked; per-item bulk authorization/outcomes, no bulk engine bypass. Rejection creates no remote mutation.
- Execution step ordinals and dependency references are validated, remote record IDs are opaque, unknown create outcomes not retried blindly. Actual upstream wire payload is built only in the private connector mapping.
- AI request must specify exactly one supported context (proposal revision or run); input privacy gate and output reference validation enforced, no provider key on frontend.
- Rule evaluation and promotion require the current expected active version, successful current evaluation identifier, explicit rationale and immutable hard policy gates.
- Config JSON and allowed field names are adapter/rule-specific, server validated with no secret exposure. API DTOs for these vary by supported configuration; do not treat generic JSON fields as free-form authority.

## Provenance and SQL
See DATA_ARCHITECTURE for DTO-to-table mapping. The source schema and local wire schema are distinct; field types and upstream write mapping must be validated inside the connector. Public fixture data uses fictitious opaque IDs and example.test references.

## Verification baseline
SQLite DDL initialized in memory (18 tables, foreign_keys enabled, integrity_check OK). All 18 named synthetic fixtures validated using JSON Schema; all OpenAPI component references resolved. OpenAPI-level fixture checks are not runtime route tests, migration tests, service authorization tests or external write verification.
