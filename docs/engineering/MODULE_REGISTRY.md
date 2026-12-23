# Module registry

Proposed logical Python modules in one deployable app; names are not frozen file paths yet.

| Module | Responsibility | Flow |
|---|---|---|
| M01 Configuration | Settings, credentials, operator config, rule versions | F01,F26,F29 |
| M02 CRM client | Auth, pagination, transport and response validation | F04,F15–F19 |
| M03 Operator adapter | Source-specific discovery/extraction contract | F02,F03,F26,F30 |
| M04 Scraper | Crawl, coverage and parsing | F02,F03 |
| M05 Normalization | Canonical names/addresses/offerings; preserve raw values and transformation evidence | F05 |
| M06 Persistence | SQLite schema, transactions, constraints | F11,F14,F19 |
| M07 Snapshots | Source/CRM provenance and observed history | F03–F06,F20 |
| M08 Entity resolution | Cross-parent facility candidates, versioned deterministic weighted signals, unknown/conflict flags, ranked alternatives and historical account context | F07,F08 |
| M09 Change detection | Compare canonical source, CRM and history | F09 |
| M10 Policy | Deterministic classification and policy precedence; ownership and billing gates; compatible operation groups | F10,F15 |
| M11 Proposals | Operation groups, validated alternative candidate/manual field revisions, fingerprint | F11,F28 |
| M12 Decisions | Immutable revision authorization, decision fingerprint suppression, individual/selected-bulk decisions | F14,F27 |
| M13 Execution | Guarded writes, freshness and concurrency checks, durable checkpoints, remote readback and authorized recovery | F15–F19 |
| M14 AI | Gemini free-tier only: bounded request, structured evidence-grounded secondary/conflict analysis, recommendations, digest, safe trace and non-model fallback | F13 |
| M15 Learning | Reviewer feedback vs validated labels, rule drafts, benchmark/regression comparison and explicit version promotion | F23,F29 |
| M16 Run health | Coverage gates and anomalies | F06 |
| M17 Analytics | SQL reporting and trends | F21 |
| M18 Audit | Immutable event history and verification | F19,F20,F31 |
| M19 Application API | Typed request/response contracts | F24 |
| M20 Orchestration | Scoped runs and scheduling | F22,F25,F30 |

Each module package will define inputs, outputs, allowed edits, dependencies, tests, risks, and handoff artifacts. No service can bypass M12/M13 to write to CRM.

## Implementation status
P01 foundation implements the settings portion of M01 and versioned local schema initialization/base connection portion of M06. Remaining M01/M06 service config models, repositories and queries are not implemented yet. Other modules remain planned.

P02: M02 read-only transport, account pagination and normalization implemented and tested offline. M19 local /health implemented; other endpoints remain planned. The CRM writer is not present.
