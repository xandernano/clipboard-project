# QA results and remaining release steps

## What passed

[GitHub Actions run 14](https://github.com/xandernano/clipboard-project/actions/runs/51243780810), commit 1ca0dd9, completed successfully before the final audit fixes. The final audit subsequently passed the expanded local suites below. Check the [latest Actions run](https://github.com/xandernano/clipboard-project/actions) against the revision you use.

| Check | Observed result |
|---|---|
| Python backend | 49/49 unit tests, including HTTP write-adapter and rerun regressions; previous CI readiness passed |
| TypeScript frontend | 46/46 local tests and production build passed; previous CI frontend job passed |
| Browser QA | Previous CI: desktop/tablet/mobile, dark/light themes, isolated workflows and accessibility checks; 0 reported problems and 0 script errors |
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

## Final end-to-end rehearsal

A second isolated rehearsal used the saved read-only census with an invented HTTP endpoint, a temporary database, the actual application API and the actual write adapter. It exercised the same request mapping and readback code used by the review session.

- 28 eligible proposals were approved in the rehearsal and all 28 were verified against the isolated HTTP service (25 PATCH and 5 POST requests).
- One ambiguous proposal was rejected in the rehearsal because the street addresses conflicted. This is not an instruction to reject the real case without checking it.
- Both protected predecessor accounts retained their original fields except the authorized successor link.
- Reconciliation then returned zero pending proposals, 28 approvals and one rejection. The temporary state was discarded and no real proposal was decided.

The rehearsal exposed a defect: unrelated account changes could cause a rejected ambiguous proposal to appear again. Fingerprints now depend on plausible competing matches rather than unrelated ranked alternatives. Regression tests confirm both suppression of unchanged decisions and renewed review when material evidence changes. The final audit also hardened mutation acknowledgements and account-ID verification, added exact historical revision navigation and made incomplete daily runs exit with a failure status. All remote mutations in this rehearsal were intercepted by an isolated HTTP transport. The real CRM received none.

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
| R08 | execution.py; remote precondition and protected billing revalidation | Verified isolated HTTP adapter and policy; actual mutation withheld |
| R09 | two protected transitions in private replay; isolated HTTP successor create/link, preserved fields | Verified isolated HTTP adapter and readback; actual mutation withheld |
| R10 | repeat suppression, immutable revision/decision, post-approval absence note guard; protected split and rejection reruns | Verified fixtures plus complete isolated HTTP rehearsal with zero pending after decisions |
| R11 | checkpoints, locks, stale blocks, no retry after unknown outcome | Partial: safe escalation, no automatic/resumable recovery UI; manual reconciliation required |
| R12 | daily cron example, partial source coverage, shared pipeline | Verified config/fixtures; schedule not installed |
| R13 | remote readback and before/after preservation, durable audit; timeline execution events | Verified isolated HTTP adapter and readback; actual mutation withheld |
| R14 | OpenAPI, SQL, typed local request models, wire contract tests; structured safe error envelope | Verified tested routes; runtime OpenAPI auto-schema not identical to curated contract |
| R15 | run health, filters, analytics, audit, run comparisons | Verified core calculations/reads; not every filter combination tested |
| R16 | facility/ownership timeline with CRM/source snapshots, revisions, decisions and execution attempts | Verified local fixture and observed provenance |
| R17 | Gemini-only safe abstract payload, live synthetic proposal/run results, caching, optional daily digest, structured validation and fallback | Verified provider connection and proposal/run analysis; controlled-learning aggregate evaluation assistance also verified with synthetic metrics |
| R18 | reviewed outcomes separate from labels, deterministic version evaluation and explicit promotion | Verified synthetic evaluation; no validated real labels |
| R19 | README, documentation index, SOPs and QA/operating guides | Current guides consolidated; original records retained in Git history |
| R20 | keys environment-only; no credentials in QA workflow; .gitignore; no private raw inputs in public QA evidence | Verified current paths reviewed; no claim of exhaustive historical binary scan |
| R21 | supported adapter configuration, version checks and permitted configuration | Verified local API; one adapter, first enabled operator default in UI |
| R22 | daily/manual/targeted pipeline, partial coverage, no global absence for targeted runs | Verified local fixture and schedule config |
| R23 | explicit selected bulk UI and per-item outcome endpoint; disabled writes tested | Verified disabled/isolated boundary; actual remote batch writes not tested |
| R24 | immutable field edits/alternative selection with rationale and allowlist, old approval blocked | Verified fixture/API; reviewer selection still requires judgment |
| R25 | snapshots, decisions, revision and execution events in observed timeline | Verified local fixtures; only observed dates, not historical truth |
| R26 | threshold and five weight values, finite/bounds/sum validation, comparison benchmark, explicit promotion | Verified fixture; baseline dataset small, not a real accuracy estimate |
| R27 | no new provider, infrastructure, unrelated CRM functionality or UI replacement | Scope maintained; unresolved items explicitly identified |


## Key limitations and release gate

- Website absence alone warrants Needs Review, not assumed closure. Matching scores and the small labeled fixture benchmark are not calibrated real-world accuracy.
- The interface retains a conservative individual confirmation. Manual recovery is investigation only; uncertain writes cannot be automatically retried or resumed.
- Curated OpenAPI and FastAPI runtime auto-schema are not identical; current route responses are tested. Upstream mutation request/response compatibility remains unverified.
- Daily cron configuration is supplied but not installed. One supported operator layout is implemented, and the first enabled operator is the default in the UI.
- The only remaining assessment work is an authorized human review session, actual write/readback verification, a final rerun and submission. The first real write is also the upstream compatibility gate: stop if its response or readback is uncertain. Follow the [final review checklist](../learning/OPERATE_AND_WALKTHROUGH.md#final-authorized-review-session). No assessment CRM changes were made during QA.

Earlier checkpoints (8, 15, 26, 33 backend tests and 40/42 frontend tests) were intermediate progress, not conflicting latest results. They are available in [the previous repository version](https://github.com/xandernano/clipboard-project/tree/b5a652a52373ff6de25b856fb6a5f4941865e125/docs/engineering). The current report consolidates them without duplicating stale instructions.
