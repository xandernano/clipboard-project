# Delivery order: why the core came first

This is the original development sequence. Each wave relies on the previous one. The current application has progressed through integration; actual CRM release still needs an authorized review.

Core first; no new product features. Source-specific mapping and actual API contract verification remain gates for affected packages. See [work packages](WORK_PACKAGES.md) for bounded prompts and acceptance checks.

| Wave | Packages | Release gate |
|---|---|---|
| 0 Foundation | P01 settings and SQLite initialization | Offline versioned schema/secret-safe settings tests |
| 1 Read-only sources/state | P02 CRM adapter, P03 operator scraper and snapshots, P04 normalization | Full scoped reads, coverage health, raw/canonical validation; no writes |
| 2 Reconciliation | P05 identity matching, P06 classification/policy/proposals | Synthetic difficult cases; compare actual authorized read-only census privately; deterministic repeat |
| 3 Human decisions/execution | P07 decisions/revisions, P08 guarded execution/audit | All approval/billing/staleness/checkpoint/recovery tests against fake CRM; no live writes |
| 4 API integration | P09 FastAPI endpoints/contract tests | Local runtime JSON matches candidate OpenAPI, integrate frontend collaborator |
| 5 Operations and previously confirmed differentiators | P10 schedule/health/analytics/history, P11 Gemini and controlled learning/configuration | Recurring read-only runs, durable state, Gemini synthetic integration and offline fallback; evaluated rules explicitly promoted |
| 6 Release | P12 operational validation/handoff | Real reviewer decisions only after private adapter compatibility and safety gates; actual CRM readback, honest logs and SOP |

Dependency chain: P01 → P02/P03/P04 → P05 → P06 → P07 → P08 → P09. P10 draws on persisted run/review/audit state; P11 uses proposals, validated evidence and labels without controlling core. P12 depends on all applicable verification. During design the frontend used invented contract fixtures before runtime integration; no independent CRM or Gemini calls. The schedule remains a config example, not a live deployment. Do not create unnecessary services or infrastructure.
