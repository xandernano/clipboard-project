# Design decision log

This record explains what was chosen and why. IDs D01–D28 preserve the original eight rounds (agreed December 22, 2026). D29 onward record observed implementation differences and maintenance. The [original decision file](https://github.com/xandernano/clipboard-project/blob/b5a652a52373ff6de25b856fb6a5f4941865e125/docs/product/DECISION_LOG.md) retains the earlier wording; the scope has not expanded.

## Round 1 — Product direction

| ID | Decision | Reason and trade-off |
|---|---|---|
| D01 | Reusable ownership platform, first operator only | Shared policy rather than a one-off cleanup script |
| D02 | Rebuild from scratch | Understand code and avoid inheriting unverified behavior |
| D03 | Separate backend and frontend | Clear API lets each part develop independently; a single-language UI would be simpler but less transferable |
| D04 | TypeScript frontend | Typed integration; a project choice, not an employer mandate |
| D05 | Python/FastAPI/SQLite | Practice Python and SQL without extra infrastructure; finalized in Round 7 |
| D06 | Advisory AI and controlled learning | Helpful evidence without granting model authority |
| D07 | Public sanitized repository | Make design and tests auditable without exposing private data |
| D08 | Core first, selected enhancements next | Avoid overdevelopment |

D09: Use role-neutral, human-readable SOPs, including code explanations and safe exercises. D10: Permit a test-fixture-backed frontend before API integration; no sample fallback in normal operation.

## Round 2 — Operational scope

| ID | Decision | Why |
|---|---|---|
| D11 | Configurable supported operators (R21) | Share adapter structure without arbitrary website automation |
| D12 | Daily, manual and targeted runs (R22) | Keep evidence current and investigate a specific facility; targeted runs cannot prove global absence |
| D13 | Individual and explicitly selected bulk decisions (R23) | Save reviewer time without bypassing authorization |
| D14 | Alternative match and manual proposed fields (R24) | Correct bad evidence without direct CRM editing; save a new revision |
| D15 | Complete observed timeline (R25) | Explain what was observed, decided and verified; storage grows |
| D16 | Versioned rule editor (R26) | Test a change before promoting it |
| D17 | Phased, confirmed workspace features (R27) | Core reliability before optional breadth |

D18: Freeze the scope. Any net-new capability needs explicit approval and an identified trade-off. D19: Gemini Developer API free tier only; backend-only keys, permitted abstract input and deterministic fallback. No paid or alternative provider.

## Round 3 — Matching

D20: Search across every CRM parent, normalize without losing originals, score multiple signals, flag contradictions and missing evidence, rank alternatives, keep historical accounts distinct from duplicates, and separate identity from ownership/change evidence and write eligibility. Thresholds and weights are versioned and evaluated. Scores are not probabilities. (R03/R04/R06/R07/R26; F05/F07/F08/F09.)

## Round 4 — Policy and AI authority

D21: Correct only supported fields; choose a legitimate duplicate survivor; treat absence as a review signal, not closure; create only after population search; group compatible changes; protect historical billing and block uncertain ownership moves. (R05/R06/R08/R09.)

D22: Gemini may analyze secondary evidence, alternatives and conflicts, recommend investigation, summarize runs and help evaluate feedback. It may never decide identity/classification, approve, write, change or promote rules. (R17/R18.)

## Round 5 — Approval and execution

D23: Record an exact revision decision before writing. Re-read current account data and billing, suppress unchanged decisions with stable fingerprints, record per-step checkpoints and remote IDs, prevent conflicting operations, verify readback, and report each bulk outcome separately. Inspect unknown results, never blindly replay a create; recovery must be within recorded authorization. The original direction preferred a single confirmation, but the integrated UI retains a second confirmation for safety; unknown outcomes stop for manual investigation rather than automatic resume. (R07/R08/R10/R11/R13/R23.)

## Round 6 — Gemini and manual revision

D24: Gemini only, no paid billing or local models. Bounded on-demand/daily requests, cache valid output, verify JSON and evidence references, keep safe trace data, and fall back to deterministic evidence. Compare candidate rules on labeled fixtures; historical decisions are feedback, not ground truth. Explicit human promotion only. No training, retrieval or extra model infrastructure.

D25: Manual field entry is part of the existing revision workflow, not general CRM editing. Keep original evidence, validate permitted fields/references and require rationale and fresh review. Billing, system fields and protected links are not editable.

## Round 7 — Technical contract

D26: Select Python/FastAPI/Pydantic, direct SQLite SQL, HTTPX, originally Beautiful Soup/RapidFuzz/Pytest, and TypeScript/React/Vite. Local API and SQL contract candidate created and checked with invented data. Backend-only secrets and localhost access. Actual reads verified privately; upstream write bodies/response shapes not fully specified. Implementation choices below reflect what shipped.

## Round 8 — Operations

D27: Common read-only pipeline, daily configuration (not installed), targeted/manual runs, health gates, SQLite reporting and optional independent Gemini digest. No auto-approval or scope expansion. D28: Foundation uses standard library SQLite and unittest; local config/source readiness are separate from network connectivity.

## Implementation and documentation decisions

| ID | Decision | Why and remaining limit |
|---|---|---|
| D29 | Use HTMLParser, difflib.SequenceMatcher and unittest rather than additional parser/matcher dependencies | Smaller, tested implementation; matching is a heuristic, not calibrated probability |
| D30 | Use Needs Review for absent listings | A single website cannot establish closure or legal transfer |
| D31 | Keep second individual confirmation; stop unknown execution for manual inspection | Avoid accidental writes; do not claim resumable recovery |
| D32 | Maintain typed frontend wire models aligned to curated OpenAPI | Current runtime auto-document and curated OpenAPI differ; tests check existing routes, generated types not claimed |
| D33 | Test Gemini only with synthetic or permitted aggregate evidence | Actual free-tier generation verified; project billing status still verified in AI Studio; no raw CRM data sent |
| D34 | Rose and lemon accents, retain contrast-adjusted text and distinct warning/error states | Palette change only; no data-flow change |
| D35 | Consolidate repeated handoff files and stale checkpoints into current readable guides | Earlier design and checkpoint records remain in Git history. Keep all requirement/flow IDs, work packages and important QA evidence; no feature deletion |

| D36 | Verify acknowledgements by remote readback, require unique new account identity, and keep the exact historical revision visible | The upstream documentation omits mutation response shapes. Isolated HTTP tests prove the adapter behavior, not real mutation compatibility. |
| D37 | Fingerprint plausible ambiguity evidence only; fail scheduled runs on incomplete coverage | Unrelated corrections must not reopen unchanged decisions, but material changes must still trigger review. |

For current evidence and unresolved work, see the [QA record](../engineering/LOCKED_SCOPE_QA.md).
