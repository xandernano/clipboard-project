# Product overview: ownership reconciliation

## Why this exists

A healthcare facility can keep the same building and address while changing its name or owner. If the CRM still points to the previous company, sales teams may contact the wrong decision maker. A careless change can also damage historical billing records.

The application is a reusable reconciliation workspace, with one initial supported operator adapter. It compares what is currently listed on the operator website with what the CRM records, then asks a human to decide what should change. It is not a general CRM editor or autonomous data-cleaning service.

A reviewer should be able to operate it without writing code. A technical analyst should be able to explain the matching evidence, inspect history, change a rule safely, and diagnose a failed run.

## What the application does

| Feature | What the user gets |
|---|---|
| Source discovery | All supported listing and detail pages, including links found only on the homepage; name, address, city, state, ZIP and all care offerings |
| CRM read | An authenticated, paginated account census across parents; original evidence retained locally |
| Matching | A ranked list of candidate accounts, normalized comparisons, conflicting or missing evidence, and separate history/duplicate context |
| Classification | Matches, corrections, wrong parent, new account, duplicate, absence, protected ownership transition and unresolved identity |
| Review queue | Search, sort and filter proposals. Compare exact fields and suggested changes. Approve/reject individually, or explicitly select eligible revisions for bulk approval |
| Proposal correction | Choose an observed alternative account or enter allowed fields with a reason. A revised plan needs fresh approval |
| Protected execution | Recheck account freshness and billing; save the decision first, execute only permitted steps, read back and log the outcome |
| Facility and ownership history | Explore dated observations, account relationships, proposals and recorded decisions; never invent dates of actual ownership transfers |
| Run history and analytics | See source coverage, failed checks, match metrics, changes and local audit events |
| Operator configuration | Register and configure supported website adapters; one layout is implemented initially |
| Rule configuration | Draft weights or thresholds, compare them with the active version on test cases, and explicitly promote a passing version |
| Gemini | Optional evidence analysis, conflicts and alternatives, investigation recommendations, run insights, daily digest and controlled learning assistance. It cannot approve, write or change rules |

## The daily operating loop

Read the website and CRM → check completeness → match physical locations → apply business policy → save proposals → human review → guarded write-back and verification → remember decisions.

A normal scheduled, manual or targeted run prepares evidence; it never approves or writes to CRM. Targeted runs cannot establish operator-wide absence. The [flow map](FLOW_REGISTRY.md) documents every step. The [reviewer guide](../../frontend/docs/PROCEDURES.md) shows exactly how to operate the screens.

## Rules that cannot be bypassed

- A facility is a physical location; an account represents a commercial relationship. Multiple accounts can be legitimate historical records.
- CRM controls account identity, billing and the applied record; the website is a source of evidence, not proof of legal ownership or closure.
- Both positive lifetime revenue and positive outstanding receivables require a protected change of ownership: preserve the original account and create/link the successor. If information is unavailable and no known zero establishes safety, block the move.
- Deterministic Python rules propose the plan. Only a person can authorize a fixed revision. Model advice has no authority.
- Never delete or merge accounts. Treat duplicates conservatively; mark them inactive and link the survivor when justified.
- A repeated unchanged observation must not re-open a decided proposal. A genuinely changed plan needs a fresh decision.
- Never retry an uncertain remote create just because an HTTP request timed out.

See [business rules](BUSINESS_RULES.md) and [execution](EXECUTION_SPEC.md) for details.

## Build choices and limits

Python, FastAPI, Pydantic, HTTPX and SQLite make up the backend. TypeScript, React and Vite make up the frontend. Local JSON contracts describe communication between the two. The implementation uses the standard library HTMLParser, difflib and unittest rather than the extra parsing/matching libraries in the early plan. See the [decision log](DECISION_LOG.md) and [code map](../engineering/MODULE_REGISTRY.md).

Core delivery comes first: a complete read, explainable match, safe review, persistent decisions and recurring execution. The accepted additions are history, monitoring, analytics, configuration and optional Gemini-assisted analysis/learning. No paid model, extra provider, autonomous approval, arbitrary website automation, public deployment, extra services or unrelated CRM functionality. Changes beyond this ceiling need a deliberate trade-off and approval.

The original eight design rounds are retained in the [decision log](DECISION_LOG.md) and [requirements](REQUIREMENTS.md). They define the agreed scope, not an assertion of completeness. The [QA record](../engineering/LOCKED_SCOPE_QA.md) distinguishes implemented, verified, limited and pending work.

## How success is measured

A reviewer can account for every observed location, explain and authorize the correct changes, verify the actual CRM end state, and rerun without repeating decided work. A stranger can follow the setup, verify tests, and explain a small rule change. Passing isolated QA alone does not complete the real CRM correction.
