# Execution waves — proposed

Do not begin implementation before intent and contracts are resolved for the affected package.

1. **Contract foundation:** configuration, data schemas, source adapter and CRM interfaces, policy and API boundary. Create synthetic fixtures, establish tests and secret boundaries.
2. **Source/state:** split scraper, CRM reader, normalization, persistence and snapshots into isolated packages. Verify coverage and schemas independently.
3. **Reconciliation:** candidate matching, change classification, policy, proposal fingerprinting and run gates. Test deterministic output, duplicate vs historical ownership, and source incompleteness.
4. **Human decisions and execution:** durable revision-bound approval, revalidation, operation checkpoints, recovery and readback. Test all policy gates and unknown create outcomes before any live write.
5. **API and integration:** freeze OpenAPI, build endpoint adapters, produce mock data and handoff to frontend collaborator, verify contracts and end-to-end fake CRM.
6. **Operational enhancements:** scheduler, run health, history, SQL analytics, Gemini free-tier advisory integration and controlled learning. Core must remain functional offline.
7. **Release:** verify synthetic fixtures, then private authorized environment with reviewer decisions. Record actual results and discrepancies honestly.

**Scope gate:** Do not introduce new packages or product features beyond the confirmed scope. For M14, implement the single Gemini adapter with synthetic integration check, input safety gate, bounded requests and local fallback. Verify live credentials only when provided securely and within authorization; do not enable billing or send confidential/private inputs. No separate AI infrastructure or extra provider routing is required.

Dependencies: source/state → matching → classification → policy → proposal → decision → execution → audit. Frontend can work against frozen contracts before implementation finishes. Learning depends on reliable labels and versioned benchmark. No live scheduling until state durability and guards are verified.
