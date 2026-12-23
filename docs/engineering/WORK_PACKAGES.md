# How the work was divided

Each P-number identifies a development package from the original plan. The table records the work assigned and the expected test, not a claim that every test or recovery feature is complete.

All coding packages use the documentation SOP, frozen scope and existing requirement/flow IDs. Each package must report exact edited paths, test command/results, limitations, safe modification instructions, and contract changes. Do not use confidential inputs in public fixtures, modify unrelated paths or claim unverified outcomes. Review gates are required before integration. These packages share one Python service. See the [code map](MODULE_REGISTRY.md) for actual files.

| Package | Modules | Prompt / acceptance gate |
|---|---|---|
| P01 Foundation | M01,M06 | Implement environment settings, SQLite connect/atomic init and CLI; reject unsupported/unversioned DB and secrets in repr; test initial schema, repeat, rollback, FK; no network. |
| P02 CRM reader | M02 | Implement typed transport/auth, identity/list/detail reads, checked pagination, upstream canonical mapping via permitted private configuration; fake API error/null/pagination tests; no writes yet. |
| P03 Source capture | M03,M04,M07 | Adapter discovery/extraction and snapshots; test homepage-only links, malformed pages, partial coverage, scoped runs; no CRM mutations. |
| P04 Normalize | M05,M06 | Normalize identities, addresses and offerings, store raw and canonical provenance; test equivalent values/unknowns, repository transactions. |
| P05 Match | M08 | Implement deterministic candidate generation/versioned scoring, conflict evidence, historical and near ties; synthetic fixture evaluation. |
| P06 Policy/proposals | M09,M10,M11 | Classify unchanged/corrections/create/duplicate/absence/CHOW/ambiguous with supported field operations, validated billing predicates and stable semantic fingerprint; fail closed for incomplete data. |
| P07 Decisions | M12,M11 | Immutable review revisions, allowed manual edits and alternative candidates, individual/reject/selected bulk authorization, stale and duplicate click tests; no direct CRM editor. |
| P08 Guarded execution/audit | M13,M18,M02 | Re-read approved exact revision and billing guards, durable step checkpoints/unknown create inspection, operation concurrency and remote readback; simulate all failure paths before any real writes. |
| P09 API | M19 | Implement existing OpenAPI routes with typed Pydantic DTOs, pagination, safe errors, constrained localhost origins; contract tests and update generated artifact if actual verified changes needed. |
| P10 Ops/history/analytics | M16,M17,M20,M07,M18,M19 | Common read-only scoped pipeline and schedule configuration, coverage gates, SQLite run metrics/history, fault visibility; no live scheduled deployment or autonomous approval. |
| P11 Gemini/learning | M14,M15,M01,M19 | One configured Gemini free-tier adapter, safe permitted payload, structured validated advice, non-model fallback, evidence cache, labels/evaluation/rule promotion. Synthetic-only live model test if allowed key available. |
| P12 Release | All | End-to-end fake CRM, authorized private adapter/read-only reconciliation, reviewer approval of exact operations only, verified outcomes and SOP; no blind live writes. |

## Integration rules used during development
See the [delivery order](EXECUTION_WAVES.md). Do not parallelize file ownership collisions; freeze inputs/outputs first. Tests precede live integrations. No extra packages or feature creep; scope prioritization favors core. The [learning roadmap](../learning/LEARNING_ROADMAP.md) links actual source and practical exercises. The [QA record](LOCKED_SCOPE_QA.md) lists tested limits. 
