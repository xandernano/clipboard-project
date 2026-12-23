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
| Rule configuration | Display versioned rules; editing/promotion subject to discovery and permissions | F23 |
| AI insights | Clearly advisory summaries and secondary evidence; show availability and limitations | F13,F23 |
| Operator/configuration | Adapter and source metadata; no credential exposure | F01,F22 |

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

## Pending handoff details
For each feature, freeze requirements, roles, user journey, endpoint, typed schema, state transitions, errors, edge cases and acceptance tests. Deliver OpenAPI, fixtures, and an integration test plan before frontend implementation. This outline is not permission to invent endpoints.
