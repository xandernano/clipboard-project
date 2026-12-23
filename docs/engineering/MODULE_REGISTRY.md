# Module registry

Proposed logical Python modules in one deployable app; names are not frozen file paths yet.

| Module | Responsibility | Flow |
|---|---|---|
| M01 Configuration | Settings, credentials, rule versions | F01 |
| M02 CRM client | Auth, pagination, transport and response validation | F04,F15–F19 |
| M03 Operator adapter | Source-specific discovery/extraction contract | F02,F03 |
| M04 Scraper | Crawl, coverage and parsing | F02,F03 |
| M05 Normalization | Canonical names, addresses, offerings | F05 |
| M06 Persistence | SQLite schema, transactions, constraints | F11,F14,F19 |
| M07 Snapshots | Source/CRM provenance and observed history | F03–F06,F20 |
| M08 Entity resolution | Candidates, signals, ranking | F07,F08 |
| M09 Change detection | Compare canonical source, CRM and history | F09 |
| M10 Policy | Allowed correction, duplication, ownership actions | F10,F15 |
| M11 Proposals | Operation groups, revisions, fingerprint | F11 |
| M12 Decisions | Authorization and durable review state | F14 |
| M13 Execution | Guarded writes, checkpoints, recovery | F15–F19 |
| M14 AI | Advisory evidence summaries | F13 |
| M15 Learning | Labeled outcomes, evaluation and version promotion | F23 |
| M16 Run health | Coverage gates and anomalies | F06 |
| M17 Analytics | SQL reporting and trends | F21 |
| M18 Audit | Immutable event history and verification | F19,F20 |
| M19 Application API | Typed request/response contracts | F24 |
| M20 Orchestration | Runs and scheduling | F22,F25 |

Each module package will define inputs, outputs, allowed edits, dependencies, tests, risks, and handoff artifacts. No service can bypass M12/M13 to write to CRM.
