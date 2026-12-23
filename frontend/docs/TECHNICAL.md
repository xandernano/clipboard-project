# Technical appendix

**Purpose:** let a developer find the code, explain it and change it safely. **Audience:** developers, maintainers.

## Structure
| Path | Holds |
|---|---|
| `src/domain/types.ts` | Provisional types. Not a contract |
| `src/domain/labels.ts` | Every status word, its tone and its meaning |
| `src/data/client.ts` | `ReconciliationClient`, the only door to data |
| `src/data/hooks.tsx` | `ClientProvider`, `useRead`, `useSimulation` |
| `src/data/mock/` | Fixtures and `MockReconciliationClient` |
| `src/ui/` | Shared parts: status marks, sheets, charts, icons, `ReadView` |
| `src/views/` | One file per view |
| `src/app/` | Shell and routes |
| `src/styles/` | `patina.css` system, `app.css` layout |
| `src/test/workspace.test.tsx` | Interaction tests |

## Data flow
View → `useRead(key, c => c.method())` → client → `{ data, meta }` → `ReadView` → view. `meta` carries time, run and completeness. After any change the client calls its subscribers and open views read again, keeping current data on screen meanwhile.

## Replacing the mock
`src/main.tsx` has one integration point:
```ts
const client = new MockReconciliationClient();
```
Write a class that implements `ReconciliationClient` and map wire types to view types inside it. Views do not change. `subscribe` can be backed by polling or a server stream. The Simulation button disappears by itself when the client has no `configure` method, although its button should also be removed from `Shell.tsx`.

## Decision path
`DecisionCard` in `src/views/ProposalDetail.tsx` calls `client.decide({ proposalId, revision, decision, rationale })`. It disables its buttons while waiting, shows the returned error in the sheet and never sets a status itself. `RevisionConflict` has its own message. The display changes only when the client reports a new state.

## Safe change guide
**Invariants**
- No view imports from `src/data/mock/`.
- No view sets a decision or execution state.
- Every approval passes a `revision`.
- `Verified` appears only for `execution.state === 'verified'`.
- No retry control for writes.

**Example: rename a status.** In `src/domain/labels.ts`:
```ts
// before
failed: { label: 'Failed', tone: 'bad', meaning: 'Stopped before any write.' },
// after
failed: { label: 'Stopped', tone: 'bad', meaning: 'Stopped before any write.' },
```
The queue, dashboard, proposal header and menus all follow. Run `npm test`, then `npm run build`.

**Example: add a queue filter.** Add the parameter to `filterProposals` in `src/views/Queue.tsx`, add a `<Select>` that calls `set('name', value)`, and add a test beside the existing filter tests. The address, back navigation and Clear filters work without further code.

**Example: add a fixture.** Add a block in `buildProposals` in `src/data/mock/fixtures.ts`. Signal points must add up to `score`, and a test checks this. Counts elsewhere are computed from fixtures.

## Known limits of the mock
- State is lost on reload.
- A verified change does not alter the facility's type or account values. In the full system the next run would do that.
- Run history before the latest run is illustrative and is not derived from the proposals.
