# Requirements baseline

Draft, pending detailed discovery and source contract verification.

| ID | Requirement | Tier |
|---|---|---|
| R01 | Discover all relevant facility pages and extract identity, address and care offerings | Core |
| R02 | Retrieve CRM accounts through authenticated, paginated, validated reads | Core |
| R03 | Normalize source records while retaining raw evidence | Core |
| R04 | Resolve identities across rebrands, address drift and duplicates | Core |
| R05 | Classify unchanged matches, corrections, missing records, duplicate candidates and absent listings | Core |
| R06 | Generate specific evidence-backed proposed operations | Core |
| R07 | Show evidence and accept explicit human review decisions | Core |
| R08 | Revalidate authorization, data freshness and billing-preservation policy before writes | Core |
| R09 | Preserve historical accounts during financially protected transitions | Core |
| R10 | Persist decisions; suppress identical decided proposals | Core |
| R11 | Make repeated execution and partial recovery safe | Core |
| R12 | Supply a daily schedule; fail safely on incomplete sources | Core |
| R13 | Verify applied changes and log their before/after states | Core |
| R14 | Expose typed, validated REST contracts for independent frontend | Core |
| R15 | Offer filtering, run health, searchable audit history and metrics | Enhancement |
| R16 | Show observed facility and ownership timeline | Enhancement |
| R17 | Integrate an available Gemini Developer API free-tier model for optional evidence explanations, advisory recommendations and digest, with safe payload filtering and deterministic fallback | Enhancement |
| R18 | Evaluate feedback against a versioned benchmark before rule promotion | Enhancement |
| R19 | Document installation, tests, assumptions and operating recovery | Core |
| R20 | Keep credentials and private source data out of public Git | Core |

| R21 | Register and configure supported operator adapters without exposing credentials | Planned enhancement |
| R22 | Provide scheduled, manual and explicitly scoped targeted runs; isolate coverage and absence logic by scope | Core + phased enhancement |
| R23 | Permit explicit selected bulk approvals of eligible fixed proposal revisions with per-item authorization and results | Planned enhancement |
| R24 | Select alternative candidate or revise eligible proposed fields; validate and create a new immutable proposal revision requiring fresh approval | Planned enhancement |
| R25 | Retain complete observed snapshots, ownership, proposal revisions, decisions and verified timeline provenance | Planned enhancement |
| R26 | Provide rule configuration, versioning, validation, synthetic regression tests and explicit promotion while preserving hard invariants | Planned enhancement |
| R27 | Provide all confirmed workspace capabilities through prioritized releases without claiming deferred functionality is implemented | Phased |

Tier assignments for newly confirmed functionality are proposed; exact release sequencing remains open.

## Scope and integration acceptance constraints
- R27 is a ceiling: subsequent design decisions must refine, not expand, agreed capabilities. New scope requires explicit approval and recorded trade-off.
- R17 is a real integration requirement (not a placeholder). Validate the configured Gemini adapter with a permitted synthetic input, verify structured output is grounded in evidence, and test key absence, timeouts, quota limits, malformed/untrusted output and blocked data. Keep free-tier data restrictions, secret hygiene, and no-paid-billing policy. No CRM operations or rule promotion depend on model success.

Acceptance checks must be specific and independently reproducible. This baseline is not a claim of implementation or a copy of a private assessment rubric.
