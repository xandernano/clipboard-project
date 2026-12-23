# What can go wrong?

This table gives an analyst the reason for each safety check. K01–K13 identify the original risks. Read the QA record before assuming a mitigation is fully verified.

| ID | Hazard | Mitigation | Verification |
|---|---|---|---|
| K01 | Partial scrape resembles facility disappearance | Coverage gate, fail closed for absence | Synthetic broken links and zero/dropped pages |
| K02 | Rebrand resembles create plus orphan | Multi-signal matching and conflict evidence | Rebrand fixture |
| K03 | Historic account treated as duplicate | Model separate commercial accounts and ownership | Protected historical successor fixture |
| K04 | Wrong billing-preservation decision | Policy gate before proposal and immediately before mutation | Boundary and stale-billing tests |
| K05 | Decision races or stale evidence | Immutable revision, durable authorization and fresh preconditions | Concurrent/stale tests |
| K06 | Unknown create outcome or partial multi-operation write | Checkpoint + remote lookup; escalate uncertainty | Timeout and interrupted transition tests |
| K07 | Duplicate accounts after rerun | Stable fingerprints, remote readback and idempotency | Two-run and retry tests |
| K08 | AI hallucination or policy drift | Advisory-only, evidence attribution, versioned benchmark/promotion | Offline AI failure and policy invariants |
| K09 | Credentials or data leak | Local config, ignored artifacts, sanitized public fixtures | Repository scan before publish |
| K10 | Overengineering | Freeze existing scope; core before enhancements; require explicit trade-off for new features | Release checklist |
| K11 | Unverified claims | Report observed tests and limitations, not generated claims | Independent review |
| K12 | Frontend/backend contract drift | Freeze OpenAPI and fixtures; contract tests | Integration suite |

| K13 | Free-tier AI data disclosure or quota outage | Restrict payload to permitted non-confidential inputs, backend-only keys, bounded calls and deterministic local fallback | Synthetic Gemini integration, blocked input, missing key and quota-limit tests |

See [current QA](../engineering/LOCKED_SCOPE_QA.md) for verified boundaries. The remote mutation and manual recovery paths still require separate authorized validation.
