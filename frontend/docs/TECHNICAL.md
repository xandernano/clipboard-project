# Learn the frontend code

The browser uses TypeScript (JavaScript with type checks), React (reusable UI components), and Vite (the development server and build tool). It displays what the backend reports; it never decides how to match facilities, authorize a change or call the upstream CRM.

## Follow a request

1. [main.tsx](../src/main.tsx) creates the real `LiveReconciliationClient` and sets up the routes/provider.
2. [routes.tsx](../src/app/routes.tsx) selects the screen and [Shell.tsx](../src/app/Shell.tsx) renders navigation.
3. A view calls `useRead` from [hooks.tsx](../src/data/hooks.tsx). A hook is a React function that keeps data and UI state in sync.
4. [liveClient.ts](../src/data/liveClient.ts) sends a request to the localhost Python service. [wire.ts](../src/data/wire.ts) describes JSON types; [types.ts](../src/domain/types.ts) describes the view model. The client adapts the wire response for the view. Types are maintained in code and checked against the contract, not generated automatically today.
5. [ReadView.tsx](../src/ui/ReadView.tsx) handles loading, error, partial and ready states. A disconnected service is an error, not an invitation to invent data.

## Change and verify

| Where | What you can learn or change |
|---|---|
| [labels.ts](../src/domain/labels.ts) | Consistent status wording and colors. Preserve the underlying state key when renaming text |
| [Queue.tsx](../src/views/Queue.tsx) | Search, filter and explicit selected bulk actions |
| [ProposalDetail.tsx](../src/views/ProposalDetail.tsx) | Field comparison, evidence, revision/decision forms and execution display |
| [Runs.tsx](../src/views/Runs.tsx) | Run creation, checks and insights |
| [Learning.tsx](../src/views/Learning.tsx) | Draft/evaluate/promote rule controls |
| [patina.css](../src/styles/patina.css) | Shared palette and material tokens |
| [app.css](../src/styles/app.css) | Layout, component styles and responsive changes |

Example: to change the primary accent, edit `--accent-primary: #faf98d;` in patina.css, not every button. Check both themes and text contrast, then run `npm run build` and `npm test` from the frontend directory. Revert the line after practice.

A decision goes through the local client with an exact revision; the server, not the UI, determines the resulting status. Always distinguish an approval from verified execution. Keep no direct upstream calls, keys or test data in the normal entry. The test-only [mock client](../src/data/mock/mockClient.ts) and [fixtures](../src/data/mock/fixtures.ts) exercise alternate conditions without touching actual data. [Browser QA scripts](../tools/qa/) test the isolated interface and local transport.

See the [local API guide](../../docs/frontend/API_CONTRACTS.md) for endpoint details.
