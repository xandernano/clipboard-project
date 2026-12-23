# View and interaction inventory

**Purpose:** list every view, control and state, and trace each to the flow registry. **Audience:** designers, developers. **Status:** implemented on mock data unless marked otherwise.

## Map
```
Dashboard ──► Review queue ──► Proposal ──► Facility ──► Ownership history
    │              ▲               │            │
    │              └── filters kept └──► Audit log ◄── Run detail ◄── Runs
    └──► Analytics        Advice and rules        Operator
```

| View | Address | Flows | Tier |
|---|---|---|---|
| Dashboard | `/` | F06, F21 | Core |
| Review queue | `/queue` | F11, F12, F14 | Core |
| Proposal | `/proposals/:id` | F08 to F19 | Core |
| Facilities, facility record | `/facilities`, `/facilities/:id` | F07, F20 | Core |
| Ownership history | `/history` | F20 | Enhancement |
| Runs, run detail | `/runs`, `/runs/:id` | F06, F21, F22 | Core |
| Audit log | `/audit` | F14, F18, F19 | Core |
| Analytics | `/analytics` | F21 | Enhancement |
| Advice and rules | `/learning` | F13, F23 | Enhancement, read-only |
| Operator | `/operator` | F01, F22 | Read-only |

## Controls
| View | Control | Result | Changes data |
|---|---|---|---|
| Dashboard | Facility tile | Opens its proposal, or its record when nothing differs | No |
| Dashboard | Any count | Opens the queue with that filter | No |
| Review queue | Decision, type, execution, signals, run, operator, search, sort | Changes what is listed. Kept in the address and on return from a proposal | No |
| Proposal | Account switch (uncertain matches and duplicates) | Compares the listing with a different account | No |
| Proposal | Approve revision N, then confirm | Records an approval of that revision. The mock then plays execution | Mock only |
| Proposal | Reject, then confirm | Records a rejection, with an optional reason | Mock only |
| Proposal | Review revision N (after a stale stop) | Puts the refreshed revision under review with no decision | Mock only |
| Runs | Start a read-only run | Starts a pretend run. **Proposed, not confirmed** | Mock only |
| Audit log | Event | Shows IDs, policy version, before and after | No |
| Everywhere | Theme | Saved in this browser | Display only |
| Everywhere | Simulation | Sets what the mock answers. **Prototype only, remove before release** | Mock only |

## States
Every view passes its read through `ReadView`, so all share: loading, error with a safe retry, partial data, ready and not found. Empty states are written per view.

| Execution state | Shown as | Example |
|---|---|---|
| No execution | Empty track | `prp_4102` |
| Waiting to execute | First step pulsing | `prp_4112` |
| Checking, writing, reading back | Step in progress | `prp_4113`, or approve any proposal |
| Verified | Full track, record ID, before and after, time | `prp_4110` |
| Out of date | Stopped, with the refreshed revision offered | `prp_4107` |
| Failed | Stopped, nothing written | `prp_4114` |
| Recovery needed | Confirmed and unknown steps listed, no retry | `prp_4108` |

## Brief scenarios and where to find them
Unchanged account: any outlined dashboard tile. Rebrand: `prp_4101`. Wrong parent: `prp_4102`. Missing location: `prp_4103`. Duplicate with survivor: `prp_4104`. Absent listing: `prp_4105`. Protected transition: `prp_4106`. Stale: `prp_4107`. Failure after successor creation: `prp_4108`. Rejected: `prp_4109`. Verified: `prp_4110`. Uncertain match and AI unavailable: `prp_4111`. Failed source: `run_1216`. Partial source: `run_1219`. No history: `fac_003`.
