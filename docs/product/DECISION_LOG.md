# Decision log

## 2026-12-22 — Initial design decisions

| Decision | Status | Rationale | Alternative / trade-off |
|---|---|---|---|
| D01 Reusable platform | Accepted | Future adapters should share reconciliation policies | One-off script is quicker but tightly coupled |
| D02 Clean rebuild | Accepted | Understand implementation and avoid inheriting unverified behavior | Refactoring could save time but source is not verified |
| D03 Backend/frontend split | Accepted | Independent parallel development via contracts | Single-language app simpler, less transferable front-end contract |
| D04 TypeScript frontend | Proposed technical choice | Typed request/response integration and web app skills | JavaScript also viable; no employer mandate |
| D05 Python/FastAPI/SQLite | Proposed | Demonstrate Python/SQL and typed APIs without multi-service infrastructure | Final dependencies after discovery |
| D06 AI advisory, controlled learning | Accepted | Explain and recommend while retaining determinism and accountability | Autonomous model decisions not permitted |
| D07 Public sanitation | Accepted | Auditability without disclosing credentials or private data | Keep source-specific configuration and evaluation results private |
| D08 Progressive delivery | Accepted | Sound core before advanced workspace capabilities | Avoid overengineering a time-bounded project |

## Outstanding decisions
See INTENT_REGISTRY. The next discovery round concerns operator registration, run triggers, review authorization, revisions, history, and workspace scope.

## 2026-12-22 — Documentation and coordination
- D09 Accepted: All documentation is role-neutral, SOP-oriented, and includes nontechnical procedures as well as technical implementation/line-level change guidance when code exists. See the documentation standard.
- D10 Accepted as coordination boundary: A mock-backed frontend design may proceed before API integration; production interfaces and unresolved functional behavior remain subject to discovery and contract verification.
