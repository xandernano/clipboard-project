# Frontend scope and interaction design

The frontend is a TypeScript/React/Vite web interface for nontechnical CRM reviewers and analysts. It was designed separately against a typed local API, then integrated with the Python backend. This is the approved scope, not a request to redesign or add more features.

## Review experience

The [screen map](../../frontend/docs/VIEWS.md) lists all implemented routes. The [reviewer guide](../../frontend/docs/PROCEDURES.md) describes actual controls. The most important interaction is the proposal detail: show the raw source and CRM fields, distinct identity/ownership/change evidence, scored alternatives, billing, and the exact ordered operations. Expand technical detail on demand.

- Pending items can be filtered, searched and sorted. Individual confirmation and explicit selected bulk confirmation name exact revisions. The backend returns per-item results.
- Incorrect matches may be corrected with an observed alternative or allowed field values and rationale; save a new revision and require a new decision.
- Display latest run coverage and completeness. A failed run must not look like a complete zero-location census.
- Represent missing values honestly. Scores are not probabilities. Show timestamps and measured counts with their context.
- Show approval separately from remote execution/readback. Unknown and partial outcomes need investigation, not an automatic retry button.
- History, analytics, audit and configuration reveal details without making every reviewer learn the database.
- Gemini assistance is optional and explanatory. The interface must not silently decide, change rules, approve or write.
- Configuration exposes supported source and evaluated matching-rule changes only; no credentials or unrestricted CRM editing.

## Technology boundaries

The browser calls only the local application API. No production preview data, no upstream key, no model call, no independent classification. The backend validates every decision, revision, rule and write. Local service failures are shown as errors. Test-only fixtures are confined to the test entry and CI.

The UI must work with keyboard focus, readable contrast, responsive layouts and reduced motion. Status uses text and icons as well as color. The design system is documented [here](../../frontend/docs/DESIGN.md), and [API contracts](API_CONTRACTS.md) explain the interface.

## Acceptance

The frontend unit tests, isolated browser UI audit and production transport test cover the main workflow. The [QA record](../engineering/LOCKED_SCOPE_QA.md) identifies limitations and the separate live correction gate. The original pre-integration briefs and prompts are preserved in Git history as design evidence, not current instructions.
