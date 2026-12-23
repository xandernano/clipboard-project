# Ownership Reconciliation Workspace — Frontend Product Brief v0.1

**Status:** confirmed product direction; pre-contract design handoff. Suitable for interaction design, TypeScript component architecture, and synthetic mock-backed prototyping. Not authorization to implement production integration, invent backend contracts, or alter CRM records.

## 1. Business purpose and audience
A physical care facility can keep its address while its name, operator or commercial relationship changes. The CRM may contain correct accounts, stale attributes, wrong parents, missing facilities, duplicated accounts or historical accounts with outstanding obligations. The system periodically compares an operator's website and CRM snapshots, resolves identities, proposes precisely described corrections, presents evidence to a human and applies only explicitly approved changes. The first deployment supports one fictional operator; the architecture accommodates multiple adapters.

Primary audiences: nontechnical reviewers who need clear decisions, evidence and outcome feedback; technical analysts who need scored signals, candidate comparisons, references, audit trails, run health and rule metadata. Use role-neutral SOP language and progressive disclosure. Never address a named individual.

## 2. Technology and ownership boundary
Frontend: TypeScript required by this project's design; React and Vite recommended. TypeScript is a project choice, not an external requirement. Use typed interfaces, accessible components, and a replaceable mock data adapter. Backend: Python, FastAPI and SQL state are the proposed stack. Backend owns source ingestion, matching, policies, proposal identity, decisions, all authoritative state, execution and remote access. Frontend owns presentation, navigation, local display preferences, interaction feedback and typed API client. Never contact an external CRM directly, expose credentials, implement billing policy as a client authority, duplicate matching logic, or infer a successful write from a click. No frontend auto-approval.

## 3. Complete workflow
Read-only scheduled/manual reconciliation → ingest source and CRM evidence → validate coverage → normalize → resolve candidate identities → classify discrepancies → enforce policy → persist immutable proposal revision → reviewer inspects evidence → approve or reject → backend revalidates live preconditions → executes allowed operations → verifies readback → records evidence and outcomes → next run suppresses unchanged decided proposals.

Key distinctions: physical facility vs commercial account; observed affiliation vs asserted historical ownership; identity confidence vs safety eligibility; decision vs execution status; approval vs applied; absence vs closure; ordinary duplication vs legitimate successor/predecessor account history.

## 4. Workspace capabilities

### Dashboard — F06, F21
Show latest run date/time, health status, source coverage, total facilities, account census, match coverage, classification breakdown, pending/rejected/approved counts and verified execution outcomes. Show exception counts and failed/degraded run warnings. Distinguish metrics sourced from a completed run from pending live execution activity. Click a count to open the relevant filtered view. No automatic writes from dashboard. Show unavailable metrics as unavailable rather than invented zeros.

### Review queue — F11, F12, F14
Search and filter proposals by operator, classification, confidence, account/facility, decision/execution state and run. Sort by confidence, age or severity; show pending count and filtered count. Each row/card: facility, type, confidence summary, short reason, evidence timestamp, current/proposed parent or fields when relevant, decision and execution state. Opening a proposal reveals complete evidence. Preserve filters on back navigation. Pending, rejected, approved-awaiting-execution, in-progress, verified applied, stale, failed and recovery-needed must not be conflated. Bulk decisions are not confirmed; reserve design space but do not implement bulk approval yet.

### Proposal detail — F08–F19
Show website record vs CRM account(s), raw source link/reference, observed times, field differences, current and proposed relationships, signal contributions, confidence, conflicting evidence, alternative candidates, policy reason, operation preview and expected preconditions. Represent correction, create, duplicate, absent listing, uncertain match, and protected ownership transition. Explain unchanged matches in facility details (no mutation). Clearly explain an ownership transition may preserve an old billing-bearing record and link it to a new current account; do not calculate or choose business policy on the client.
Decision affordances: approve or reject exact immutable revision; confirmation shows concrete operation group and risk. Rejection rationale can be supported in mock UX but mandatory status remains open. Disable duplicate submissions while pending; backend is still authoritative. On stale revision, show refreshed evidence and require a new decision. If approved but execution is partial, display completed steps, failed/unknown steps, and recovery-needed status; do not imply success or expose a blind retry action. If backend verifies success, display record ID, before/after and timestamp. Show any AI summary as advisory with evidence links, not an authority.

### Facility explorer — F07, F20
Search/sort by location, operator, name, city, state, observed data quality and reconciliation status. Facility detail distinguishes physical identity, current account, historical accounts, duplicate relationships and ownership evidence. Show source links, latest observed record, candidate IDs and associated proposals. Allow navigation to history and audit. Do not infer unobserved ownership dates or label legitimate historical accounts as duplicates.

### Ownership history — F20
Timeline of observed changes: source snapshots, affiliation observations, proposed changes, explicit decisions and verified execution events. Distinguish observation date from legal/effective date if not known. Show protected predecessor and successor relationships, with links to actual records. Empty history should explain that monitoring has not yet observed changes.

### Run history — F06, F21, F22
Run list/detail: run ID, operator, trigger, begin/end, status, source completeness, extracted facility count, CRM count, match coverage, proposal counts, errors, checks, previous-run delta. Explain a failed source cannot be treated as facility disappearance. Manual run entry can be mocked as a proposed affordance; targeted runs and operator registration remain unconfirmed. Show running, completed, degraded, failed states; permit inspection of errors. No scheduled or manual run may automatically approve changes.

### Audit log — F14, F18, F19
Chronological searchable events for proposals, revisions, decisions, operation attempts, checkpoints, errors and verified after states. Show who/what authorized an action using role or safe ID, time, correlation ID, policy version, before/after and links. A rejection is not a write. Unknown outcomes and partial writes must remain visible. Audit events are read-only in frontend design.

### Analytics — F21
Metrics based on backend definitions: source and CRM census, match and proposal rates, classification distribution, decision throughput, backlog, verified vs failed outcomes, detected data quality indicators and run-to-run trends. Label denominators and time ranges. Confidence is a signal, not probability unless calibrated. Display unavailable historical data cleanly.

### AI intelligence and controlled learning — F13, F23
Optional evidence summaries and conflict explanations, secondary analysis and suggested reviewer decisions. Clearly label advisory output and link supporting evidence. Show AI unavailable/error state without blocking deterministic review. Learning view shows labeled outcomes, candidate rule revision, benchmark metrics, regression comparison, version and promotion status. A human must promote changes; no auto-tuning silently modifies policy. Rule editing or approval workflow is not confirmed; design read-only first.

### Operator configuration — F01, F22
Operator/source adapter status, source metadata, schedule display, last successful run and adapter health. No credential values in browser. Proposed operator registration/configuration and manual/targeted run actions await discovery. No arbitrary URL scraper or undisclosed background write.

## 5. Interaction and accessibility contract
All views: loading, empty, ready, degraded, error and retry presentation (retry only safe reads). Use semantic controls, keyboard navigation, visible focus, accessible status messages, responsive layouts and clear labels. Do not use color alone for status or confidence. Default to human-readable explanations, expandable technical evidence. Status terminology must reflect backend state. Filter changes must not mutate source data. Confirmation should explain exact action, relevant policy, revision and consequences. Do not promise undo when remote writes may not be reversible. Keep documentation concise and task-oriented.

## 6. Synthetic prototype scenarios
Create fictional fixtures only. Include unchanged account, rebrand with same address, wrong parent with no protection condition, missing location, true duplicate with survivor, absent listing with uncertain cause, protected ownership transition with historical account, stale revision, failure after successor creation, rejected proposal, verified applied proposal, failed source coverage, AI unavailable and no prior history. Use arbitrary IDs and example.test URLs; exclude private source records, exact financial figures, credentials or private assessment text. Mock all writes locally with clearly simulated outcomes; never connect to a live service.

## 7. Frontend acceptance criteria before backend integration
- Navigation reaches every core view; detail links, filtering, sorting, and state display work against mock data.
- Every mutation affordance explicitly previews a particular proposal revision; no CRM token, direct remote write, autonomous approval or client authority.
- Proper visual and accessible differentiation of decision vs execution status; verify partial and stale states.
- Mock data/client interface is isolated so final OpenAPI-generated types and endpoints can replace it.
- All metrics label source/time and denominator where applicable.
- AI explanations do not replace evidence or safety decisions.
- No invented API endpoints presented as frozen contract. Maintain a list of placeholders and open decisions.

## 8. Open decisions / integration gate
Operator management, manual/targeted runs, selected bulk review, revision workflow, history depth, core-vs-enhancement views, exact statuses, filter names, API routes, types, pagination, error shapes, roles and configuration are not yet frozen. Await the final OPENAPI, interaction contracts and verified fixture schemas before connecting real calls. Do not commit speculative integration as final. Design mock-backed core first and report assumptions clearly.
