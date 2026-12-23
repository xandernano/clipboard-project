# Assumptions, open decisions and backend needs

**Purpose:** keep guesses visible until contracts are frozen. **Audience:** backend and frontend developers. **Status key:** Proposed, Confirmed, Deferred.

## Assumptions made to build the prototype
| # | Assumption | Status |
|---|---|---|
| A1 | Decision states: pending, approved, rejected | Proposed |
| A2 | Execution states: not started, awaiting, revalidating, executing, verifying, verified, stale, failed, recovery needed | Proposed |
| A3 | “Failed” means stopped before any write. Any unknown or partial write is “recovery needed” | Proposed |
| A4 | Execution begins on the backend after approval, with no separate start action | Proposed |
| A5 | Signal score is 0 to 100, the sum of its signal contributions. Strong is 85 and up, Moderate 65 to 84 | Proposed, thresholds are display only |
| A6 | An uncertain match has no operation and cannot be approved | Proposed |
| A7 | An absent listing may only change a listing-status field | Proposed |
| A8 | A stale stop produces a refreshed revision without a new run | Proposed |
| A9 | A rejection reason is optional | Proposed |
| A10 | All times are shown in UTC | Proposed |
| A11 | TypeScript, React and Vite | Confirmed as recommended in the brief |

## Open decisions
1. Can a reviewer restart a failed execution, and what should the control promise?
2. How does an uncertain match get resolved: choose a candidate, request more evidence, or both?
3. Is a rejection reason mandatory?
4. Bulk review. The queue has room for selection boxes. None are present.
5. Manual runs, targeted runs and operator registration.
6. Roles. The prototype shows one reviewer role and does not restrict views.
7. How far back history and analytics go.
8. How an analyst promotes a rule version.
9. Page size and server-side filtering for large queues.
10. Whether a second approval is needed for protected transitions.

## What the backend needs to supply
- Frozen OpenAPI document, then generated types to replace `src/domain/types.ts`.
- A decision operation that takes a proposal ID and revision, and a distinct response when the revision is no longer current.
- Idempotency for decisions, so a repeated request cannot record twice.
- Execution progress as ordered steps, each with state, time, note and record ID.
- An explicit “unknown” outcome, separate from failure.
- Field comparisons as data, including one per candidate, so the client never compares or matches.
- The policy outcome and its explanation as text.
- Read metadata: as-of time, run ID and completeness.
- Counts with their denominators for dashboard and analytics.
- A change signal, by stream or by a polling interval the backend recommends.
- An error shape with a stable code, a message fit to show and a correlation ID.

## Placeholders to remove or replace
| Item | Where |
|---|---|
| Provisional types | `src/domain/types.ts` |
| Mock client and fixtures | `src/data/mock/` |
| Simulation panel and prototype notice | `src/app/Shell.tsx` |
| Fixed operator option in the queue filter | `src/views/Queue.tsx` |
| “Proposed control, not confirmed” run button | `src/views/Runs.tsx` |
| Fixed start date in Source census, and successor parent name in Ownership history | `src/views/Analytics.tsx`, `src/views/History.tsx` |
