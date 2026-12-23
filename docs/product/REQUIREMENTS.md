# Requirements: what the product must do

R01–R27 are the stable requirement IDs assigned during design. Core items make the reconciliation safe and useful; enhancements are the selected, scope-locked additions. Implementation and test status live in the [QA record](../engineering/LOCKED_SCOPE_QA.md).

| ID | Requirement | Tier |
|---|---|---|
| R01 | Discover all relevant facility pages and extract identity, address and care offerings | Core |
| R02 | Retrieve CRM accounts through authenticated, paginated, validated reads | Core |
| R03 | Normalize facility names and addresses while retaining raw evidence and transformations | Core |
| R04 | Resolve identities across all CRM parents using deterministic weighted multi-signal scoring, conflicts, candidate alternatives and historical-account distinctions | Core |
| R05 | Classify unchanged, field correction, direct re-parent, missing, duplicate, absent/uncertain, protected ownership transition and ambiguous records under deterministic policy | Core |
| R06 | Generate specific evidence-backed proposed operations with separate identity, ownership and change evidence/confidence; policy eligibility is a hard gate | Core |
| R07 | Show exact immutable revision/operation preview and persist explicit human authorization or rejection before execution | Core |
| R08 | Revalidate authorization, data freshness and billing-preservation policy before writes | Core |
| R09 | Preserve historical accounts during financially protected transitions | Core |
| R10 | Persist immutable revision decisions; suppress unchanged decided proposals using stable semantic fingerprints | Core |
| R11 | Make repeated execution and partial recovery safe with durable checkpoints, remote IDs, freshness/authority checks and simple concurrency controls | Core |
| R12 | Supply a configurable daily schedule and use common scoped pipeline; fail safely on incomplete sources | Core |
| R13 | Verify each applied operation by remote readback; retain revision, evidence, decision, attempts, operation and before/after states | Core |
| R14 | Expose typed, validated REST contracts for independent frontend | Core |
| R15 | Offer filtering, run health (coverage, errors, census, match and proposal mix), searchable audit and SQL-derived run comparisons/metrics | Enhancement |
| R16 | Show observed facility and ownership timeline | Enhancement |
| R17 | Integrate only an available Gemini Developer API free-tier model for optional secondary evidence analysis, conflict/alternative analysis, reviewer suggestions and explanations, digest and controlled-learning evaluation assistance, with safe payload filtering and deterministic fallback | Enhancement |
| R18 | Evaluate feedback against a versioned benchmark before rule promotion | Enhancement |
| R19 | Document installation, tests, assumptions and operating recovery | Core |
| R20 | Keep credentials and private source data out of public Git | Core |
| R21 | Register and configure supported operator adapters without exposing credentials | Selected enhancement |
| R22 | Provide scheduled, manual and explicitly scoped targeted runs; isolate coverage and absence logic by scope | Core + phased enhancement |
| R23 | Permit explicit selected bulk approvals of eligible fixed proposal revisions with per-item authorization and results | Selected enhancement |
| R24 | Select alternative candidate or manually enter permitted proposed field values with evidence/rationale; validate and create a new immutable proposal revision requiring fresh approval | Selected enhancement |
| R25 | Retain complete observed snapshots, ownership, proposal revisions, decisions and verified timeline provenance | Selected enhancement |
| R26 | Provide configurable matching weights and thresholds, versioning, validation, synthetic regression tests and explicit promotion while preserving hard invariants | Selected enhancement |
| R27 | Provide all confirmed workspace capabilities through prioritized releases without claiming deferred functionality is implemented | Phased |

The tiers describe delivery priority, not proof of completion.

## 3. Matching acceptance checks
- R03/R04: equivalent normalized forms match without modifying raw data; search accounts across all parents; exclude nonfacility corporate entities from facility matching. Missing attributes are represented as unknown. Contradictory strong location evidence and closely ranked candidates cannot be silently resolved.
- R04/R06: score components and alternative candidate ranking are reproducible for identical inputs/config; historical successor/predecessor relations are not automatically duplicates.
- R06/R07: expose separately labeled identity, ownership and change evidence/confidence, signal details and rule reason; eligibility is deterministic and not a confidence threshold. Reviewer revisions pass policy again.
- R26: fixed synthetic fixtures exercise rebrands, wrong parents, missing and conflicting evidence, near ties and genuine historical account relationships. Evaluate and record proposed weights before promotion. Numerical scores are not statistical probabilities absent calibration.

## 4. Business policy acceptance checks
- R05/R06: preserve unrelated attributes; only create after the cross-parent search rules out plausible existing matches. Group compatible corrections without conflicting independent writes.
- R05/R09: distinguish protected predecessor/successor from duplicate; recommend a legitimate survivor using evidence and history. Absence alone cannot prove closure/retirement.
- R08/R09: deterministically enforce both financial-protection predicates, validate required billing inputs, block unknown data and recheck before any ownership mutation. Preserve historical account except its required successor relationship.
- R17/R18: AI can flag inconsistencies and offer alternative analysis, investigation questions, recommendations, run insights and learning support. Test that generated content cannot set authoritative classification, eligibility, approval, mutate CRM, alter rules or promote versions. No confidential, sensitive or personal payload to unpaid service.

## 5. Review and execution acceptance checks
- R07/R08: explicit approval of a displayed eligible revision records authorization before execution (the current interface retains a conservative confirmation sheet); rejection causes no CRM write. Exact selected bulk revisions receive explicit human authorization; each receives its own guard and truthful outcome.
- R08/R11: stale/blocked execution and unknown create outcomes must stop without blind retry. Resume only unfinished operations covered by the immutable decision and still-valid preconditions; separate new work requires fresh approval.
- R10: unchanged material evidence and proposed operations produce the same decision fingerprint regardless of run time; re-running must not duplicate pending or decided records. Changed material evidence or operation creates a distinct revision, not a revived decision.
- R11/R13: durable operation IDs, recorded remote IDs and lifecycle checkpoints, simple database concurrency protection for overlapping affected accounts, remote readback and audit. An approval or successful transport status alone is not verified application.

## 6. Manual correction and Gemini acceptance checks
- R24: manually editable proposed values are allowlisted, type/schema/policy validated, evidence/rationale captured, and saved as an immutable revised proposal, not a CRM mutation. Preserve original source/CRM values. Reject disallowed IDs, billing fields, protected relationships and system state; parent/candidate selections use valid account references, not arbitrary identifiers. Revalidate before fresh approval and execution.
- R17: bounded on-demand and daily summary requests through Gemini free-tier only; validated structured responses cite supplied evidence and mark unknowns. Use safe trace metadata (model, prompt version, evidence fingerprint, status/results); reuse valid same-version output; no raw prohibited payload or key in output/logs. Test missing key, quota, timeout, invalid schema or evidence references and data-safety block. Deterministic non-model fallback is required, not a local model. Suggestions remain advisory.
- R18/R26: distinguish reviewer decisions from validated labels. Evaluate candidate rule versions against labeled fixtures and regression cases, show before/after metrics, and require explicit human promotion. Never silently update active matching rules or hard policy.

## Scope and integration acceptance constraints
- R27 is a ceiling: subsequent design decisions must refine, not expand, agreed capabilities. New scope requires explicit approval and recorded trade-off.
- R17 is a real integration requirement (not a placeholder). Validate the configured Gemini adapter with a permitted synthetic input, verify structured output is grounded in evidence, and test key absence, timeouts, quota limits, malformed/untrusted output and blocked data. Keep free-tier data restrictions, secret hygiene, and no-paid-billing policy. No CRM operations or rule promotion depend on model success.

Each check must be independently reproducible. See the [traceability map](../engineering/TRACEABILITY_MATRIX.md) for flows and tests, and the [QA record](../engineering/LOCKED_SCOPE_QA.md) for remaining limitations.
