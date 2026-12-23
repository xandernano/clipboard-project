# Integration QA checkpoint

> Historical planning/checkpoint record. For current evidence, consult [Locked-scope acceptance audit](LOCKED_SCOPE_QA.md). Planned-status wording below describes the baseline when this document was authored.

- Live read-only source census: 35 locations, 40 pages, complete.
- Authenticated read-only CRM census: 121 accounts. Field aliases verified from JSON keys; no CRM mutations.
- Local replay after normalization corrections: 29 proposals (13 corrections/reparents, 3 creates, 7 duplicates, 3 absences, 2 protected transitions, 1 ambiguous match).
- Local API responses validated against the agreed OpenAPI types: operators, runs, facilities, proposals, audit, rules, analytics, proposal detail and facility detail.
- 33 backend tests and 42 frontend tests passed locally. Browser QA initially found a development-server dependency reload error (zero accessibility or overflow findings); static test compilation now succeeds. CI browser integration uses a separate SQLite database seeded with invented test-only data and the real production frontend transport.
- Write-back is disabled by default and no upstream mutation was tested. Gemini provider is configured only when a private free-tier key/model are supplied; mocked transport verifies validation and non-authority. Actual model connectivity not yet verified.
- Deliberate conservative decision: website absence proposes Needs Review, not confirmed closure. One same-city/name conflict remains ambiguous. No proposal has been decided in the assessment CRM.
- Scope gap: full real-world accuracy is not certified; operator configuration, reviewer edits, bulk approval, rule promotion, and audit controls require further browser interaction QA. Manual recovery is intentionally blocked rather than automatically retried. Caller must review remote write shape before enabling live writes.
