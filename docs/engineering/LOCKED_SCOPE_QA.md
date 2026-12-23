# Locked-scope acceptance audit

This is an implementation status record, not a new feature plan. The original eight rounds, master intent, requirements and flow registry remain preserved. No live CRM mutations are permitted during development/QA. Status: verified means the stated test boundary passed; partial means functionality exists but a documented gap remains.

| Requirement | Evidence and source | Acceptance status |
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
| R19 | README, documentation index, SOPs and QA/operating guides | Verified 46 prior referenced docs/config files fetched; this index and secret SOP update current status |
| R20 | keys environment-only; no credentials in QA workflow; .gitignore; no private raw inputs in public QA evidence | Verified current paths reviewed; no claim of exhaustive historical binary scan |
| R21 | supported adapter configuration, version checks and allowlisted config | Verified local API; one adapter, first enabled operator default in UI |
| R22 | daily/manual/targeted pipeline, partial coverage, no global absence for targeted runs | Verified local fixture and schedule config |
| R23 | explicit selected bulk UI and per-item outcome endpoint; disabled writes tested | Verified disabled/fake boundary; remote batch writes not tested |
| R24 | immutable field edits/alternative selection with rationale and allowlist, old approval blocked | Verified fixture/API; reviewer selection still requires judgment |
| R25 | snapshots, decisions, revision and execution events in observed timeline | Verified local fixtures; only observed dates, not historical truth |
| R26 | threshold and five weight values, finite/bounds/sum validation, comparison benchmark, explicit promotion | Verified fixture; baseline dataset small, not a real accuracy estimate |
| R27 | no new provider, infrastructure, unrelated CRM functionality or UI replacement | Scope maintained; unresolved items explicitly identified |

## Latest evidence
- Previous CI run 51237752532: all four jobs passed (backend, frontend, browser layout/accessibility, browser-to-service transport), before this audit's additions.
- This audit: 42 Python tests and 43 TypeScript tests passed locally, production build passed. Re-run CI after these changes. Expanded browser transport job on run 51240272218 passed local revision/rejection, rule evaluation/promotion and blocked approval; latest commit reruns all jobs.
- Private **offline replay** of previously authorized read-only observations: 35 locations, 121 accounts, 29 revisions after two runs; 9 field corrections, 4 direct reparent proposals, 7 duplicates, 3 new, 3 absences, 2 protected transitions, 1 ambiguous. Zero decisions and execution attempts. This does not certify correctness of each match or assess remote mutation behavior.
- Real free-tier Gemini synthetic ping, proposal advice, run insights and controlled-learning analysis succeeded; repeated cached results reused IDs. 402/429/timeout/invalid response and blocked-input behavior are tested locally. No raw CRM data sent; no paid billing enabled.

## Decisions and implementation deviations
- Classify verified absence as Needs Review, do not assert closure from one website. If the same absence note and status already exist, no new operation.
- Current implementation uses Python standard library HTMLParser and difflib.SequenceMatcher rather than Beautiful Soup and RapidFuzz named in early architecture. Maintain measured behavior and avoid introducing extra dependencies at this late QA stage. Matching score is a heuristic, not probability.
- A second explicit individual confirmation exists in supplied frontend. This is safer than an accidental write, but deviates from the locked single-click intent. No hidden or automatic approval.
- Rule benchmark is a limited synthetic regression set; review-outcome agreement is diagnostic, not ground truth. No automatic rule promotions.
- The backend deliberately does not retry unknown remote writes. After any partial operation stop and follow maintainer recovery instructions; actual remote response shape, safe manual recovery and final assessment outcomes remain unverified.
- Free-tier model selection is locally configurable and must be confirmed in AI Studio. No credentials in GitHub or CI, no external CRM tests performing mutations.

## Release gate
Do not claim the assessment corrected until the authorized reviewer has verified actual evidence, explicitly approved correct revisions, read back all operations and re-run the pipeline. Complete user-owned screen recording and honest time accounting. Continue reviewing with CRM_WRITES_ENABLED=false until separately authorized.

## Private isolated execution rehearsal
Replayed the saved private census in temporary SQLite and used a memory-only writer (no HTTP transport, no remote CRM authorization). The first pass applied 28 eligible proposals with 30 in-memory operations: 9 corrections, 4 reparent, 7 duplicate, 3 create, 3 absence and 2 protected transitions (two operations each). All 28 attempts verified, no recovery states. The second pass contained only the one ambiguous pending revision. Temporary database discarded. The assessment CRM was not touched. This verifies orchestration and semantic idempotency, not live API request/response compatibility or the correctness of human approvals. This is QA, not a submission review.

## Controlled learning provider check
A synthetic run with evaluated aggregate rule metrics produced five valid Gemini findings; four cited learning_metrics. No reviewer notes, identifiers, records or rule settings sent. Active rule remained unchanged and decisions stayed zero. The frontend shows baseline versus candidate precision/recall from the synthetic benchmark and historical agreement counts separately. These are not ground truth or real-world accuracy.
