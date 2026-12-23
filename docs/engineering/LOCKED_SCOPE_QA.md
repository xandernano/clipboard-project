# QA results and remaining release steps

## What passed

[GitHub Actions run 13](https://github.com/xandernano/clipboard-project/actions/runs/51241496181), commit b5a652a, completed successfully. All four jobs were checked, including the updated UI accent palette.

| Check | Observed result |
|---|---|
| Python backend | 42/42 unit tests; local HTTP/database readiness passed |
| TypeScript frontend | 43/43 local tests; production build and CI frontend job passed |
| Browser QA | Desktop/tablet/mobile, dark/light themes, isolated workflows and accessibility checks; 0 reported problems and 0 script errors |
| Browser to actual local Python API | Isolated seeded database; revision/rejection, protected write blocking, rule evaluation and promotion passed |

CI uses isolated invented records and no upstream credentials. See [how to run tests](TEST_MASTER_PLAN.md). Readiness is not proof of real CRM mutations.

## What the private read-only evidence showed

35 distinct site locations from 40 page requests, including one link visible only from the homepage (the directory shows 34 listings), and 121 CRM accounts. The parent is not counted as a location. After the normalization improvements, two offline replays of those previously captured observations yielded exactly 29 stored revisions:

| Classification | Count |
|---|---:|
| Field corrections | 9 |
| Direct parent changes | 4 |
| Duplicates | 7 |
| New accounts | 3 |
| Absent listings to review | 3 |
| Protected ownership transitions | 2 |
| Ambiguous identity | 1 |
| Total | 29 |

This is evidence of proposed changes, not a certification that every proposed match is correct. The real dataset and tokens remain private.

A separate temporary database rehearsal with a memory-only writer applied 28 eligible proposals as 30 isolated operations (each protected transition requires two). All 28 attempts were verified within the test adapter. A second pass left only the ambiguous pending revision; the temporary state was discarded. No remote writes were performed, and no real proposals were decided.

## Gemini evidence

Actual permitted synthetic requests to Gemini succeeded for connectivity/generation, proposal advice and run insights. Repeat requests reused cache IDs. An additional synthetic evaluation returned five valid findings, four linked to aggregate learning metrics. The active rule and decisions stayed unchanged. Local tests cover missing keys, 402/429, timeouts, invalid output/references, blocked payload and fallback. No raw CRM records were sent; no paid billing was enabled. See [Gemini setup](../learning/GEMINI_CONNECTION_SOP.md).

## Requirement-by-requirement record

Verified means the stated test boundary passed, not that every live outcome is correct. Partial/functional means the documented limitation remains.

| Requirement | Where to check / evidence | Result and limits |
|---|---|---|
| R01 | scraper.py; homepage and all advertised directory pages, detail fixtures; private read-only census 35 vs directory 34 | Verified read-only |
| R02 | crm_reader.py; checked pagination, identity, errors, authenticated read-only 121 accounts | Verified read-only |
| R03 | scraper.py, matching.py, reconciliation.py; original snapshots retained, normalization and unknown evidence states shown | Verified fixtures/private replay |
| R04 | matching.py, rules.py; cross-parent ranking, conflicts, historical and duplicate cases, thresholds and weights | Functional; not calibrated statistical precision |
| R05 | policy.py; classification tests and 29 private replay proposals | Verified classification behavior, human correctness review pending |
| R06 | reconciliation.py, queries.py; immutable plans, separate identity/ownership/change evidence; direct-observation indicators, not probabilities | Verified local contract; human evidence review pending |
| R07 | review.py, ProposalDetail, Queue; exact revisions, rejected/blocked safety; explicit individual confirmation retained in supplied UI | Verified fixture; deviation from one-click intent (confirmation is conservative) |
| R08 | execution.py; remote precondition and protected billing revalidation | Verified fake writer only; actual mutation withheld |
| R09 | two protected transitions in private replay; fake successor create/link, preserved fields | Verified fake writer only |
| R10 | repeat suppression, immutable revision/decision, post-approval absence note guard; protected split and rejection reruns | Verified fixtures plus private read-only replay |
| R11 | checkpoints, locks, stale blocks, no retry after unknown outcome | Partial: safe escalation, no automatic/resumable recovery UI; manual reconciliation required |
| R12 | daily cron example, partial source coverage, shared pipeline | Verified config/fixtures; schedule not installed |
| R13 | remote readback and before/after preservation, durable audit; timeline execution events | Verified fake writer only |
| R14 | OpenAPI, SQL, typed local request models, wire contract tests; structured safe error envelope | Verified tested routes; runtime OpenAPI auto-schema not identical to curated contract |
| R15 | run health, filters, analytics, audit, run comparisons | Verified core calculations/reads; not every filter combination tested |
| R16 | facility/ownership timeline with CRM/source snapshots, revisions, decisions and execution attempts | Verified local fixture and observed provenance |
| R17 | Gemini-only safe abstract payload, live synthetic proposal/run results, caching, optional daily digest, structured validation and fallback | Verified provider connection and proposal/run analysis; controlled-learning aggregate evaluation assistance also verified with synthetic metrics |
| R18 | reviewed outcomes separate from labels, deterministic version evaluation and explicit promotion | Verified synthetic evaluation; no validated real labels |
| R19 | README, documentation index, SOPs and QA/operating guides | Current guides consolidated; original records retained in Git history |
| R20 | keys environment-only; no credentials in QA workflow; .gitignore; no private raw inputs in public QA evidence | Verified current paths reviewed; no claim of exhaustive historical binary scan |
| R21 | supported adapter configuration, version checks and permitted configuration | Verified local API; one adapter, first enabled operator default in UI |
| R22 | daily/manual/targeted pipeline, partial coverage, no global absence for targeted runs | Verified local fixture and schedule config |
| R23 | explicit selected bulk UI and per-item outcome endpoint; disabled writes tested | Verified disabled/fake boundary; remote batch writes not tested |
| R24 | immutable field edits/alternative selection with rationale and allowlist, old approval blocked | Verified fixture/API; reviewer selection still requires judgment |
| R25 | snapshots, decisions, revision and execution events in observed timeline | Verified local fixtures; only observed dates, not historical truth |
| R26 | threshold and five weight values, finite/bounds/sum validation, comparison benchmark, explicit promotion | Verified fixture; baseline dataset small, not a real accuracy estimate |
| R27 | no new provider, infrastructure, unrelated CRM functionality or UI replacement | Scope maintained; unresolved items explicitly identified |


## Key limitations and release gate

- Website absence alone warrants Needs Review, not assumed closure. Matching scores and the small labeled fixture benchmark are not calibrated real-world accuracy.
- The interface retains a conservative individual confirmation. Manual recovery is investigation only; uncertain writes cannot be automatically retried or resumed.
- Curated OpenAPI and FastAPI runtime auto-schema are not identical; current route responses are tested. Upstream mutation request/response compatibility remains unverified.
- Daily cron configuration is supplied but not installed. One supported operator layout is implemented, and the first enabled operator is the default in the UI.
- Real write authorization, reviewer decisions, CRM readback, rerun and final demonstration are still separate release work. Keep CRM writes disabled until separately authorized and validated. No assessment CRM changes were made during QA.

Earlier checkpoints (8, 15, 26, 33 backend tests and 40/42 frontend tests) were intermediate progress, not conflicting latest results. They are available in [the previous repository version](https://github.com/xandernano/clipboard-project/tree/b5a652a52373ff6de25b856fb6a5f4941865e125/docs/engineering). The current report consolidates them without duplicating stale instructions.
