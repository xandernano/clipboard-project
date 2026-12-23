# Flow registry — initial architecture outline

Each flow will get inputs, outputs, dependencies, failure transitions, tests and an owner during detailed design.

| Flow | Trigger → outcome | Requirements |
|---|---|---|
| F01 Configuration | Load operator and credentials → validate settings or fail closed | R02,R20 |
| F02 Discovery | Source entry points → deduplicated location URLs, coverage report | R01 |
| F03 Extraction | Fetch pages → structured/raw facility records and parse errors | R01,R03 |
| F04 CRM read | Authenticate and paginate → complete account census | R02 |
| F05 Normalize | Raw snapshots → canonical records without loss of provenance | R03 |
| F06 Health gate | Check source completeness, counts and errors → healthy/degraded/failed run | R12,R15 |
| F07 Candidate search | Canonical facility → plausible account candidates | R04 |
| F08 Identity resolution | Candidate signals → ranked evidence and conflict flags | R04 |
| F09 Classification | Match results and source changes → unchanged/correction/create/duplicate/absence/ambiguous | R05 |
| F10 Policy | Classification, billing and account relationships → permissible proposed operation group | R08,R09 |
| F11 Proposal persistence | Operation + evidence → stable fingerprint, deduplicate decided records | R06,R10 |
| F12 Queue | Query/filter proposals → evidence and decision eligibility | R07,R15 |
| F13 AI advisory | Evidence only → optional explanation and recommendation, never authority | R17 |
| F14 Human decision | Approve or reject current revision → durable decision | R07,R10 |
| F15 Freshness check | Approved operation → retrieve live record, verify policy and preconditions | R08 |
| F16 Execute | Authorized validated operation → guarded API mutation and recorded result | R08,R11 |
| F17 Multi-step transition | Create successor → persist ID → link protected predecessor → verify | R09,R11 |
| F18 Recover | Interrupted/unknown execution → inspect remote outcome then safely resume or escalate | R11,R13 |
| F19 Verify/audit | Remote reread → before/after record and outcome | R13 |
| F20 Timeline | Snapshots and verified events → observed facility/ownership history | R16 |
| F21 Analytics | Run, proposal, decision and execution records → metrics and run comparison | R15 |
| F22 Schedule | Daily trigger → read-only pipeline (no autonomous approval) | R12 |
| F23 Learning | Labeled outcomes → evaluation report and proposed rule revision → analyst promotion | R18 |
| F24 API | Frontend action → validate, authorize, dispatch and return truthful status | R14 |
| F25 Ops | Installation, run, inspect, recover, test and explain | R19 |

## Critical flow guards
A partial crawl cannot justify mass absence actions. Approval applies to a fixed proposal revision, not a mutable intention. If the CRM preconditions change, stop and require a revised proposal and fresh decision. For a timed-out create, inspect the remote system rather than retry blindly. Record uncertainty explicitly.
