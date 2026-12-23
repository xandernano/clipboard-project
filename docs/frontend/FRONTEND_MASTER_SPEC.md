# Frontend master specification — discovery baseline

Status: draft, not an implementation-ready contract yet. This document will become the standalone handoff for a separate frontend coding collaborator. Use TypeScript; React + Vite is the proposed framework. Visual design remains independently authored. Do not implement the backend's business logic in the frontend.

## View inventory
| View | Purpose | Primary flows |
|---|---|---|
| Operations dashboard | Current run health, pending review count, outcome metrics and failure flags | F06,F21 |
| Review queue | Filter, sort, search and inspect proposals | F12 |
| Proposal detail | Source vs CRM evidence, candidate signals, policy reason, proposed changes, decision actions and verified outcome | F08,F10,F13–F19 |
| Facility explorer | Search physical identities and associated commercial accounts | F07,F20 |
| Ownership timeline | Observed current/historical relationships and evidence dates | F20 |
| Run history | Census, coverage, errors, health checks, classification counts and run deltas | F06,F21 |
| Audit history | Decisions, authorizations, operations, failures and verified deltas | F14,F18,F19 |
| Rule configuration | Draft versioned rules; validate, test, compare and explicitly promote subject to permissions | F23,F29 |
| AI insights | Clearly advisory summaries and secondary evidence; show availability and limitations | F13,F23 |
| Operator/configuration | Configure supported adapters; scope runs; no credential exposure | F01,F22,F26,F30 |

## Interaction contract principles
- Every read view supports loading, empty, failed and ready states.
- Every mutation displays exact intended changes and revision; explicit approval is necessary.
- Disable duplicate clicks while pending; backend still enforces idempotency.
- Never display approval as applied until backend verifies the operation.
- Display stale, rejected, partial, recovery-needed and applied states separately.
- Highlight conflicting evidence and billing preservation rather than collapsing all signals to a single confidence badge.
- Do not construct direct CRM API calls or expose bearer tokens. Frontend only calls our backend.
- Use synthetic typed mock fixtures before backend endpoints exist.
- Nontechnical language by default; provide expandable technical evidence and raw rules metadata.

## Confirmed Round 2 interactions
- Operator configuration: select adapter, input permitted source settings, validate, save version; display invalid config without exposing secrets.
- Run controls: daily schedule, manual full run, targeted operator/facility run. Show scope, completeness and targeted-run limitations.
- Queue bulk approval: select eligible revisions, review each operation in a confirmation preview, confirm selected items explicitly; display individual results, including stale/ineligible/failure. No blanket approval or automatic selection by score.
- Proposal revision: choose alternate CRM candidate or edit approved fields; show fresh preview and evidence, save a new revision for separate approval. Preserve prior revisions and decision history.
- Full observed timeline: source and CRM snapshots, ownership observations, proposal revisions, decisions, verified events. Show observations separately from effective dates.
- Rule workspace: versioned drafts, validation, test results and comparison, explicit promotion. No automatic tuning or editable bypass of billing/approval gates.
- All views are in phased product scope; no requirement to ship every enhancement in the first release.

## Pending handoff details
For each feature, freeze requirements, roles, user journey, endpoint, typed schema, state transitions, errors, edge cases and acceptance tests. Deliver OpenAPI, fixtures, and an integration test plan before frontend implementation. This outline is not permission to invent endpoints.

## Scope freeze and AI integration boundary
The existing view inventory and confirmed Round 2 interactions define the product ceiling. Refine only these features; do not add new views or unrelated platform capabilities. The backend will integrate Gemini free-tier for advisory summaries and recommendations within the existing AI insights/proposal detail views. Frontend does not call Gemini, store keys or send source data to Google. Display advisory availability, deterministic fallback, and provenance. Missing AI output never blocks review.

## Round 3 evidence display
Show a readable reason for the suggested identity and expandable deterministic signal scores, raw source/CRM values, normalized values where useful, missing and contradictory evidence, ranked alternatives and rule version. Distinguish identity, ownership and proposed-change confidence; label heuristic scores as scores rather than probabilities. Show hard execution eligibility separately from confidence. Historical commercial accounts must remain visibly distinct from duplicate records. Unresolved ties require reviewer selection and a new validated revision; no UI silently chooses a candidate. Gemini summaries remain advisory and must not obscure the original evidence. Exact DTOs remain pre-contract.

## Round 4 policy and advisory AI display
Show deterministic proposal classification, permitted changes, exact affected accounts and blocked reasons. Absence alone indicates uncertainty; protected historical account must remain distinct from its current successor, and missing or stale billing data blocks affected parent changes. Show grouped compatible fields and each operation of a protected transition. Clearly separate the authoritative deterministic classification/policy result from AI secondary evidence analysis, alternative comparisons, conflicts, investigation questions and suggested review action. Display disagreement for reviewer judgment; neither AI advice nor confidence activates approval. Learning displays optional AI analysis of evaluation results but never automatic rule changes or promotions. Exact operation/status DTOs await the contract.

## Round 5 approval and execution interaction
For an individual proposal, display exact operations and revision in the detail view before the explicit Approve action; do not add a redundant second approval modal. Selected bulk approval requires an explicit exact-selection preview and confirmation. Display the durable decision separately from live execution state, including revalidating, stale/blocked, executing, verifying, verified applied, failed/partial and recovery-needed. Rejection never displays an applied mutation. Stale revisions direct the reviewer to fresh evidence and a new decision, not automatic reapproval. Partial outcome shows completed and remaining steps plus evidence; do not supply blind retry or recreate controls. Show per-item bulk results and readback evidence. Exact API states and response types remain pending contract design.

## Round 6 manual entry and Gemini interaction
Proposal detail permits manual entry of allowed replacement field values as part of the revision workflow, with evidence/rationale and server-provided editable fields/validation errors. Display original source/CRM values unchanged; show manual values and a fresh operation preview, save a revised proposal, and request new approval. No standalone CRM editor or arbitrary parent ID, billing field, protected relationship or system-state editing. Use backend-validated account selection where relevant. Gemini-only advisory panel may generate/refresh analysis on demand, show evidence references, suggestions and uncertainty, reuse valid results, and show pending/unavailable/blocked output with deterministic non-AI explanation. Daily digest and learning insights use the same adapter; no local model, provider selector or browser API key. Tag suggestions advisory. Learning view separates feedback from validated labels and presents candidate version/test comparison for explicit human promotion. Exact DTOs remain pending.

## Round 7 application integration contract candidate
[OpenAPI v0.1](../../contracts/openapi.json), [synthetic fixtures](../../contracts/fixtures.json), [API contracts](API_CONTRACTS.md), and [SQL mapping](../product/DATA_ARCHITECTURE.md) now define the proposed local JSON boundary. Generate TypeScript types and use a mock transport now; swap in application HTTP transport after actual backend contract tests. The application base is local; upstream CRM API is not the frontend contract. Exact active endpoints are not implemented yet. A frontend must not invoke raw upstream URLs or assume API examples imply successful real writes.
