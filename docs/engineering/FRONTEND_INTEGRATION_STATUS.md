# Frontend integration status

> Historical planning/checkpoint record. For current evidence, consult [Locked-scope acceptance audit](LOCKED_SCOPE_QA.md). Planned-status wording below describes the baseline when this document was authored.

The normal React/TypeScript entrypoint uses LiveReconciliationClient and local REST schemas generated from contracts/openapi.json. No fictional production data. A test-only entry exists for UI tests.

| Workflow | Implementation | Verification |
|---|---|---|
| Connection | Local health, upstream read-only census and account reads | Local read-only and isolated HTTP tests passed |
| Facilities/history | SQL-backed source and CRM snapshot projections | Contract validated with actual private census |
| Queue/evidence | Real proposal revisions, classifications, comparisons, billing values, candidates, filters | Contract validation, unit tests |
| Review | Exact revision approve/reject, manual field and candidate edits, explicitly selected bulk approval | Offline revision/decision and UI interactions; write disabled |
| Execution | Freshness, CHOW, duplicate, lock, intent and read-back checks | Fake adapter only; no upstream mutation tests |
| Runs | Manual/targeted, daily CLI and cron example, count guard | Live read-only census and isolation tests |
| Analytics/audit | Local run/decision metrics and event history | API contract verification; trend quality depends on observations |
| Advisory | Gemini-only evidence analysis and run digest endpoint, draft/evaluate/promote controls | Fake provider and synthetic regression tests; free-tier key required for actual provider |
| Operator | Config registration/versioned source settings | Local API integration; one initial operator expected |

Do not claim end-to-end write verification, measured matching precision, or free-tier model connectivity. The final assessment correction requires a separate user-directed review and authorization after live mutation compatibility is validated. No external record was changed during development.
