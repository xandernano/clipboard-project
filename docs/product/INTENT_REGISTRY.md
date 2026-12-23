# Confirmed intentions

These IDs capture the decisions agreed during the eight design rounds. They are a historical record of intent rather than claims about the current build. See the [decision log](DECISION_LOG.md) for reasons and implementation differences.

| ID | Status | Intent |
|---|---|---|
| INT-001 | Confirmed | Reusable ownership reconciliation platform |
| INT-002 | Confirmed | One initial operator; generic adapter boundary |
| INT-003 | Confirmed | Rebuild from scratch |
| INT-004 | Confirmed | Technical and nontechnical users |
| INT-005 | Confirmed | Comprehensive reconciliation workspace |
| INT-006 | Confirmed | AI explanations, secondary evidence, recommendations and controlled learning |
| INT-007 | Confirmed | Graded core plus selected production-quality differentiators |
| INT-008 | Confirmed | Build and explain the backend with verified code and tests |
| INT-009 | Confirmed | Frontend implemented by separate collaborator |
| INT-010 | Confirmed | Exhaustive contract-driven frontend specification |
| INT-011 | Confirmed | Public repository with sanitized records |
| INT-012 | Confirmed | Teach operators and developers how to understand and safely change the backend |
| INT-013 | Confirmed | Agree interfaces before implementation; keep work small and independently test it |
| INT-014 | Confirmed | Explicit human authorization for every CRM mutation |
| INT-015 | Confirmed | Modular Python/FastAPI, Pydantic, SQLite with direct sqlite3 SQL, HTTPX, Beautiful Soup, RapidFuzz and Pytest |
| INT-016 | Confirmed | TypeScript React/Vite frontend, generated types from application OpenAPI |
| INT-017 | Confirmed | Configurable operator adapters, with registration/configuration controls |
| INT-018 | Confirmed | Daily, manual full-scope and targeted reconciliation runs |
| INT-019 | Confirmed | Individual decisions and explicit approval of selected eligible revisions in bulk |
| INT-020 | Confirmed | Select alternative candidate and manually enter permitted proposed field values with evidence/rationale, validation, fresh immutable revision and approval |
| INT-021 | Confirmed | Complete observed timeline: snapshots, ownership, proposals and decisions |
| INT-022 | Confirmed | All planned workspace features, prioritized by development phase |
| INT-023 | Confirmed | Deterministic multi-signal candidate scoring across all CRM parents; conflict-aware, ranked alternatives, historical account distinctions, versioned thresholds and explainable evidence |
| INT-024 | Partial | Application OpenAPI/SQL v0.1 candidate and state names drafted; final integration verification and upstream write payloads remain unverified |
| INT-025 | Confirmed | Rule configuration workspace with versioning, validation and testing before promotion |
| INT-026 | Confirmed | Freeze feature scope to the existing agreed product capabilities; no expansion during discovery or implementation without an explicit trade-off and approval |
| INT-027 | Confirmed | Gemini Developer API free-tier is the sole AI provider; no local model, other API or paid billing; preserve deterministic operation and safe data handling |
| INT-028 | Confirmed | Deterministic classification and policy precedence, conservative absence/duplicates, grouped corrections, absolute financial protection and missing-billing block |
| INT-029 | Confirmed | Gemini performs secondary evidence analysis, conflict analysis, advisory reviewer recommendations and assists controlled learning, never authoritative decisions or writes |
| INT-030 | Confirmed | Immutable revision authorization, immediate guarded execution, freshness checks, decision and execution idempotency, scoped recovery, per-item batch outcomes, concurrency controls and verified audit |
| INT-031 | Confirmed | Gemini advisory requests on demand/daily digest, validated structured output, evidence references, versioned traceability and deterministic non-AI fallback; controlled learning via evaluated version proposals and human promotion |
| INT-032 | Confirmed | Local modular architecture, direct SQL transactions, typed REST contracts, consistent errors, durable run state, restricted local origins and backend-only secrets |
| INT-033 | Confirmed | Configurable daily read-only schedule, common scoped run pipeline, run-health gates, SQL analytics, Gemini advisory digest and safe recovery |

Actual default settings and implementation choices are described in the [matching guide](MATCHING_SPEC.md) and [QA record](../engineering/LOCKED_SCOPE_QA.md). Upstream mutation compatibility remains unverified.

## Change control
Append dated decisions and rationale to the [decision log](DECISION_LOG.md); do not silently convert proposals into confirmed choices. Map changed intentions to requirements, flows, modules and acceptance tests.
