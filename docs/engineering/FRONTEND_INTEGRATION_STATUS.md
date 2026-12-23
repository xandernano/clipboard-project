# Frontend integration checkpoint

## Intent
Preserve the supplied React/TypeScript design, with a single source of truth: the local Python API backed by actual observations. The CRM is accessed only on the server. Never substitute example data in the normal application or claim that a change was applied without a verified remote readback.

## Implementation and gaps
| Workflow | Current implementation | Required next verification |
|---|---|---|
| Connection | GET /api/v1/health; local database readiness | Credentialed read-only CRM ping and census |
| Facilities and history | Imported view components | Actual snapshot and facility endpoints, observed history; do not equate CRM account with physical facility |
| Queue and evidence | Imported interactive views; test-only client | Map contract IDs, classifications, score scale, pagination and evidence |
| Review | View interactions tested in isolation | Exact revision, manual field proposal revision, alternative choice and selected bulk authorization |
| Execution | UI states in test harness | Protected billing checks, durable operation checkpoint, stale detection, remote readback |
| Runs | Imported views | Daily/manual/targeted job, coverage gates, persistence |
| Analytics/audit | Imported views | SQL-backed real metrics and event history |
| Advice and rules | Imported views | Gemini free API only; grounded notes, conflict analysis, suggestions, digest, feedback and version evaluation. No automated decisions. |

The normal application uses a fail-closed client while endpoint adapters are incomplete. The supplied visual fixtures exist in source solely for testing. User-facing text is plain language; there are no AI-branding badges or test switches in the normal application. Browser QA must use the explicit test entry; it is not a production build entry.

## Safety acceptance
- A failed or unavailable request must not display invented records.
- No external credentials in browser bundles, Git or CI logs.
- CI exercises test data and a local temporary database only. No assessment CRM write paths are permitted during QA.
- Human approval is a separate explicit event; the final data correction requires actual reviewer authorization after the implementation is validated.
