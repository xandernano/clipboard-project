# Map requirements to flows, code and tests

Use a requirement ID to find the related business flow and logical module. Read the [code map](MODULE_REGISTRY.md) to locate actual files, the [test guide](TEST_MASTER_PLAN.md) to find executable checks, and the [QA record](LOCKED_SCOPE_QA.md) for observed results and limits. This matrix preserves the original planned acceptance checks without implying every intended behavior passed.

| Requirements | Flows | Modules | Planned acceptance evidence |
|---|---|---|---|
| R01–R03 | F02–F05 | M02–M05,M07 | Complete discovery fixture; pagination; normalization preserves raw source |
| R04–R05 | F07–F09 | M08,M09 | Equivalent normalized values; rebrand and wrong-parent matches across all parents; missing vs contradictory evidence; near-tie alternatives; historical vs duplicate fixtures; deterministic versioned ranking |
| R06,R10 | F10–F11 | M10–M12 | Stable semantic fingerprint independent of run time; unchanged pending/decided suppression; separate evidence/confidence dimensions and hard execution eligibility |
| R07,R08 | F12,F14–F16 | M12,M13,M19 | Persist immutable exact-revision approval before any write; rejection no write; stale preconditions blocked; approval separate from verified result |
| R09,R11 | F17–F18 | M10,M13 | Protected predecessor/successor preservation; both/one-false predicate cases, unavailable billing block, stale billing revalidation; simulated partial/unknown create outcome, remote check and checkpoint recovery; overlapping execution guard; only still-valid approved remainder resumes |
| R12,R15 | F06,F21,F22 | M16,M17,M20 | Failed source blocks absence actions; recurring run config; metric correctness |
| R13,R16 | F19,F20 | M07,M18 | Remote verification against intended result; before/after, attempts, partial/unknown and observed event provenance |
| R14 | F24 | M19 | OpenAPI v0.1, SQLite schema and invented fixture validation; runtime contract tests |
| R17,R18 | F13,F23 | M14,M15 | Gemini free-tier structured output/evidence references validated; cache/version trace, synthetic integration, blocked data/missing key/quota/malformed response fallback; no authority; test labels vs feedback and human rule promotion|
| R19,R20 | F01,F25 | All | Reproducible local setup, runbook, secret scan and no private data |

| R21 | F26 | M01,M03,M19 | Supported adapter config is validated; no credentials in UI or public records |
| R22 | F22,F30 | M03,M04,M16,M20 | Targeted run cannot generate full-scope absence proposals |
| R23 | F27 | M11,M12,M13,M19 | Explicit selection/preview; mixed stale and eligible revisions handled independently |
| R24 | F28 | M08,M10,M11,M12,M19 | Manual allowed field input or alternative candidate validated with rationale; new immutable revision, no inherited approval; disallowed fields and references blocked |
| R25 | F31,F20 | M06,M07,M18,M19 | Observed timeline includes revisions and decisions, no fabricated date |
| R26 | F29,F23 | M01,M10,M15,M19 | Invalid weights/thresholds rejected; versioned matching fixture evaluation before promotion; safety gates immutable |
| R27 | All | All | Staged release acceptance and deferred capability labels |

When reporting a new result, record the command, commit, fixture, expected and observed result, and unresolved limitations.
