# Flow map: from source reading to verified decisions

A flow is one business action with an input and an expected result. The F numbers connect this map to the original requirements and code work packages. Read the [product overview](MASTER_PRODUCT_INTENT.md) for the whole journey and the [QA record](../engineering/LOCKED_SCOPE_QA.md) for what is actually verified.

| Flow | Trigger → outcome | Requirements |
|---|---|---|
| F01 Configuration | Load operator and credentials → validate settings or fail closed | R02,R20 |
| F02 Discovery | Source entry points → deduplicated location URLs, coverage report | R01 |
| F03 Extraction | Fetch pages → structured/raw facility records and parse errors | R01,R03 |
| F04 CRM read | Authenticate and paginate → complete account census | R02 |
| F05 Normalize | Raw snapshots → canonical records without loss of provenance | R03 |
| F06 Health gate | Check coverage, census, errors, matching and proposal mix → healthy/degraded/failed run; block unsupported absence | R12,R15 |
| F07 Candidate search | Canonical facility → plausible facility accounts across all CRM parents | R04 |
| F08 Identity resolution | Versioned weighted signals + raw evidence + history → ranked candidates, independent confidence dimensions, unknown/conflict flags and unresolved near ties | R04 |
| F09 Classification | Resolved or unresolved identity + observed source/CRM changes → unchanged/correction/create/duplicate/absence/ambiguous (no confident classification from unresolved identity) | R05 |
| F10 Policy | Resolved identity, historical relationships, discrepancy evidence and validated billing predicates → permissible grouped operation or blocked/ambiguous outcome | R08,R09 |
| F11 Proposal persistence | Operation + evidence → stable fingerprint, deduplicate decided records | R06,R10 |
| F12 Queue | Query/filter proposals → evidence and decision eligibility | R07,R15 |
| F13 AI advisory | Permitted evidence + prompt/model version → Gemini free-tier structured secondary/conflict/alternative analysis, reviewer suggestions, explanatory digest; validate references, cache valid result or non-AI fallback; never authority | R17 |
| F14 Human decision | Approve exact displayed revision → persist decision then initiate guarded execution; reject → durable decision and no write | R07,R10 |
| F15 Freshness check | Immutable authorized revision → re-read affected records and billing, validate freshness/policy or block | R08 |
| F16 Execute | Validated operation under account/proposal concurrency guard → persist checkpoint → perform allowed API write → record remote ID/result → verify | R08,R11 |
| F17 Multi-step transition | Create successor → persist ID → link protected predecessor → verify | R09,R11 |
| F18 Recover | Interrupted/unknown execution → inspect remote outcome, inspect checkpoints and escalate; automatic resumption is not implemented | R11,R13 |
| F19 Verify/audit | Remote reread and compare with intended operation → verified applied/partial/failed/unknown outcome and audit | R13 |
| F20 Timeline | Snapshots and verified events → observed facility/ownership history | R16 |
| F21 Analytics | SQL over run, proposal, decision and execution records → metrics, clear denominators and run comparison | R15 |
| F22 Run orchestration | Daily/manual/targeted trigger → scope-specific read-only pipeline (no autonomous approval) | R12,R22 |
| F23 Learning | Reviewer feedback separated from validated fixture labels → deterministic evaluation and optional Gemini-assisted patterns → proposed rule version and regression comparison → explicit analyst promotion | R18 |
| F24 API | Frontend action → validate, authorize, dispatch and return truthful status | R14 |
| F25 Ops | Installation, run, inspect, recover, test and explain | R19 |
| F26 Operator management | Select supported adapter and validate config → operator profile/version or validation failure | R21,R20 |
| F27 Selected bulk approval | Select exact eligible revisions → explicit preview → per-item decisions → independent revalidation and execution outcomes | R07,R08,R23 |
| F28 Proposal revision | Select alternative candidate or manually enter permitted proposed values with evidence/rationale → schema and policy validation → immutable revision → fresh review | R06,R10,R24 |
| F29 Rule configuration | Create draft → validate constraints → run benchmark → compare effects → explicitly promote version or retain prior version | R18,R26 |
| F30 Scoped reconciliation | Select operator/facility scope → collect scoped data with scope provenance → classify only supported observations; no global absence inference | R12,R22 |
| F31 Historical explorer | Select facility/time period → observed snapshots, revisions, decisions and verified events with timestamps and evidence | R16,R25 |

## When to stop
A partial crawl cannot justify mass absence actions. Approval applies to a fixed proposal revision, not a mutable intention. If the CRM preconditions change, stop and require a revised proposal and fresh decision. For a timed-out create, inspect the remote system rather than retry blindly. Record uncertainty explicitly. No batch authorization bypasses per-item validation or grants permission to a future revision. Targeted runs must not generate full-operator absence conclusions. Rule promotion only changes approved configurable settings, never hard safety policy.
