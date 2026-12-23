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
See INTENT_REGISTRY. Round 2 is confirmed below. Next discovery concerns identity and matching signals.

## 2026-12-22 — Documentation and coordination
- D09 Accepted: All documentation is role-neutral, SOP-oriented, and includes nontechnical procedures as well as technical implementation/line-level change guidance when code exists. See the documentation standard.
- D10 Accepted as coordination boundary: A mock-backed frontend design may proceed before API integration; production interfaces and unresolved functional behavior remain subject to discovery and contract verification.

## 2026-12-22 — Round 2: operational functionality

| Decision | Status | Reasoning / trade-off | Intent / requirements |
|---|---|---|---|
| D11 Configurable operator adapters | Accepted | Reuse adapter contracts; avoid arbitrary-site crawling | INT-017/R21 |
| D12 Daily, manual and targeted runs | Accepted | Recurring reconciliation and targeted investigation; scope provenance prevents false absence | INT-018/R22 |
| D13 Individual and explicit selected bulk approval | Accepted | Reduce repetitive decisions without sacrificing per-revision human authorization | INT-019/R23 |
| D14 Reviewer edits and alternative matches | Accepted | Correct bad proposals without bypassing validation; immutable revisions preserve audit | INT-020/R24 |
| D15 Complete observed timeline | Accepted | Explain what was observed, decided and verified over time; storage grows | INT-021/R25 |
| D16 Rule configuration workspace | Accepted | Make rules inspectable/changeable without hidden drift; versioned testing and promotion | INT-025/R26 |
| D17 All planned capabilities, phased | Accepted | Deliver a sound core before optional breadth | INT-022/R27 |

Exact batch eligibility, editable fields, configuration permissions, schema and release order remain to be specified. These are confirmed capabilities, not implementation claims.

## 2026-12-22 — Scope freeze and provider boundary
- D18 Accepted (INT-026/R27): Freeze the agreed product scope. Later rounds resolve behavior and technical contracts only; no unrequested expansion. New scope requires explicit approval and a documented trade-off. Prefer a simple, safe implementation and defer elaboration that does not support core acceptance or a confirmed differentiator.
- D19 Accepted (INT-027/R17): Implement a real Gemini Developer API free-tier adapter for evidence explanations, advisory recommendations and summaries within M14. The deterministic core works independently. Use backend-only credentials, permitted non-confidential inputs and local fallback. No paid billing, extra providers, direct CRM access, or AI authority. Google's free usage and data terms are checked at integration time; official terms prohibit transmitting sensitive, confidential and personal information to unpaid services.

## 2026-12-22 — Round 3: matching architecture
D20 (INT-023; R03,R04,R06,R07,R26; F05,F07,F08,F09): Accept all nine matching design decisions. Search all CRM parents; deterministic weighted signals with independent conflict flags; preserve original fields during normalization; present ranked alternatives and unresolved near ties; separate identity, ownership and change confidence from hard execution eligibility; distinguish missing evidence from contradictory evidence; distinguish historical accounts from duplicate commercial records; version and test configurable thresholds; present plain-language and expandable signal evidence with advisory Gemini summaries. No scope expansion. Numeric weights, thresholds, exact field mappings and candidate eligibility details require source-contract verification and fixture tests rather than invented calibration.

## 2026-12-22 — Round 4: classification and AI authority boundary
D21 (INT-028; R05,R06,R08,R09): Accept all eight policy recommendations and precedence: evidence-only corrections, legitimate duplicate survivor with historical/financial context, absence alone prompts review, creation follows complete cross-parent search, compatible grouped changes, hard billing protection before ownership change, unresolved evidence is reviewed, and missing/invalid required billing data blocks parent mutations. Confirmed policy rules are deterministic and source-specific implementation mappings require authorized verification.
D22 (INT-029; R17,R18): Reaffirm Gemini beyond summaries: permitted secondary evidence and conflict/alternative analysis, reviewer recommendations and investigation questions, run insights and assistance evaluating learning outcomes. No authority to match/classify, approve, change rules, promote versions, or mutate CRM. Deterministic evaluation and explicit human approval/promotion remain mandatory. No new feature scope or provider.

## 2026-12-22 — Round 5: approval, guarded execution and recovery
D23 (INT-030; R07,R08,R10,R11,R13,R23): Accept all ten recommendations. Individual approve on an exact displayed revision persists an immutable decision and initiates guarded execution without a redundant second confirmation; selected bulk approvals explicitly authorize listed eligible revisions, with per-item checks and results. Verify live preconditions and billing before mutations. Stable semantic fingerprints suppress unchanged decided proposals. Durable operation checkpoints and remote IDs prevent blind repeats. Inspect actual outcomes and resume only unfinished, still-valid authorized operations; otherwise escalate for fresh review. Serialize conflicting operations via simple database constraints/locking. Verify through remote readback and maintain complete audit. No new features or distributed execution infrastructure. Final enum and endpoint contracts remain open.

## 2026-12-22 — Round 6: Gemini-only advisory integration and proposal manual entry
D24 (INT-027,INT-029,INT-031; R17,R18,R26): All ten recommendations accepted. Sole model provider is Gemini Developer API free tier; no other API, local model, or paid billing. Bounded on-demand and daily digest calls, reuse valid output, schema-validate structured responses/evidence references and mark uncertainty. Log safe version/status provenance. Maintain deterministic non-model fallback. Distinguish reviewer feedback from validated labels; compare candidate rule configurations against versioned fixtures and regression checks before explicit human promotion. No new AI infrastructure.
D25 (INT-020/R24/F28): Manual entry of permitted proposed field values is part of the existing revision workflow, not a general CRM editor. Capture evidence/rationale, preserve original values, validate types/references and policy, create immutable revised proposal and require fresh approval. No direct editing of billing/system/protected historical fields or bypass of legitimate relationship selection. Assessment does not explicitly require manual editing; it is an aligned confirmed differentiator already within scope.

## 2026-12-22 — Round 7: technical stack and contracts
D26 (INT-015,INT-016,INT-032): Accept modular Python/FastAPI/Pydantic, direct sqlite3 SQL, HTTPX/Beautiful Soup/RapidFuzz/Pytest, React/Vite/TypeScript and generated contract types. Localhost only, constrained origins, backend-only credentials, shared pipeline, typed errors, no additional infrastructure. SQL and application OpenAPI v0.1 candidate artifacts created and checked with synthetic fixtures. A read-only private connector reconnaissance established authenticated identity/list connectivity and observed pagination/account response shape; upstream docs do not fully specify JSON write body/response schema, so live write mapping remains unverified. Do not include private upstream URLs/schema or raw responses in public Git or assert a functioning app before implementation.

## 2026-12-22 — Round 8: operations and implementation gate
D27 (INT-033; R12,R15,R22): Confirm common pipeline for all run scopes, configurable daily schedule as documentation/config only, run-health gates and SQLite reporting, optional Gemini digest with independent run success, and safe failure investigation. Planning stops expanding scope. Proceed with verified bounded implementation packages.
D28: Foundation uses Python standard library for settings and SQLite initialization plus compatible offline unittest cases; Pytest was not installed in the execution environment, so actual verification uses unittest. No dependencies needed for the first package. The application CLI initializes local state, not a reconciliation run.
