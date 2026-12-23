# Test master plan — phased

> Historical planning/checkpoint record. For current evidence, consult [Locked-scope acceptance audit](LOCKED_SCOPE_QA.md). Planned-status wording below describes the baseline when this document was authored.

| Gate | Planned verification |
|---|---|
| Foundation | Safe local config, SQLite schema/version/restart/rollback, FK/uniqueness |
| Ingestion | Complete discovery including nonlisting links, extraction, pagination, unknown fields; partial source blocks false absence |
| Matching | Normalization, same-address rebrand, different address/name collision, wrong parent, historical vs true duplicate, missing/contradictory evidence |
| Policy | Missing/create, grouped correction, duplicate survivor, absence review, CHOW protection and billing unknown/changed |
| Decisions | Revision immutability, manual input validation, rejection/no writes, fresh approval, selected batch results, unchanged repeat suppression |
| Execution | Fake CRM transport, protected transition, interrupted/unknown create, durable checkpoint, stale billing, conflicting concurrent action, remote readback |
| Contracts | Pydantic/OpenAPI/schema consistency, API error/status shapes, fixture-based frontend contract |
| Operations | Daily config only, scoped run persistence, failure gates, SQL denominators, run delta and audit |
| Gemini | Synthetic structured response validation, unsafe payload/no key/timeouts/quota, offline non-model fallback, advisory-only output |
| Learning | Feedback vs validated labels, regression comparison, explicit promotion and hard gate immutability |
| Release | End-to-end mock; read-only private data validation; real writes only via explicit exact-revision approval; verified results and rerun |

P01 actual evidence is recorded in VERIFICATION_REPORT. All other gates are planned, not claimed as passed.
