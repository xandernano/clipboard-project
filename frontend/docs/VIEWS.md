# Where to find things in the workspace

These routes are implemented in the normal app and consume local backend data. URLs in the development app use hash navigation, such as `http://localhost:5173/#/queue`.

| Screen | Route | Purpose |
|---|---|---|
| Dashboard | / | Count and navigate observed matches, differences and run results |
| Review queue | /queue | Find proposals; filter and select specific eligible revisions |
| Proposal | /proposals/:id | Evidence, exact operations, revisions, decision and verified/blocked results |
| Facilities | /facilities | Browse physical locations and their accounts |
| Facility record | /facilities/:id | Compare observations and relationships |
| Ownership history | /history | Observed snapshots and events |
| Runs | /runs | Manual/scoped runs and run history |
| Run detail | /runs/:id | Coverage, checks, comparisons, optional run insights |
| Audit log | /audit | Inspect decisions and recorded events |
| Analytics | /analytics | Run and review metrics |
| Advice and rules | /learning | Compare and promote evaluated rule versions |
| Operator | /operator | Supported source settings and registration |

Open the queue or facility details from dashboard counts and tiles; go to audit or history from an evidence record. Queue filters are preserved in the address. Data may be loading, unavailable, empty or partial; the UI communicates those states instead of substituting records. Themes change display only.

## Decision and execution states

Pending, approved and rejected are decisions. Awaiting, rechecking, writing, verifying, verified, stale, failed and recovery-needed describe execution progress/outcomes. The exact meaning of a failed or unknown result must be checked against recorded steps. Never equate a decision with successful application.

For actual steps see [reviewer guide](PROCEDURES.md); for API routes and design intent see [API contract](../../docs/frontend/API_CONTRACTS.md) and [frontend scope](../../docs/frontend/FRONTEND_MASTER_SPEC.md). Invented browser cases live in tests only.
