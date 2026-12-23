# Ownership reconciliation web application

React and TypeScript interface for the local Python service. The normal application must use real data from the service only. Currently the service health check is connected; workflow calls fail closed until implemented.

## Run
1. Start the Python service from the repository root (see root README).
2. Copy `.env.example` to `.env.local`.
3. Run `npm ci` and `npm run dev`.

No upstream credentials belong in frontend settings. Test fixtures are used by Vitest and the isolated browser QA entry only; they are not imported by the normal app.

## Verify
Run `npm run build` and `npm test`. Browser QA uses the dedicated test entry in an isolated CI job; it never connects to the CRM.
