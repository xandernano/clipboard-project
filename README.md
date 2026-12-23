# Clipboard Project — Ownership Reconciliation

An independent portfolio project for continuous facility identity and corporate ownership reconciliation. Designed to reconcile external operator listings against CRM records while preserving account history and requiring explicit human authorization for all mutations.

**Status:** Frontend imported; read-only CRM adapter and local health endpoint implemented. Reconciliation, decision execution and live record views remain under development. The normal frontend never falls back to example data.

## Goals
- Reusable operator-adapter architecture, with one initial operator integration.
- Python backend, SQL persistence, and explicit REST contracts.
- TypeScript frontend implemented independently against the published contracts.
- Deterministic matching and business rules; optional AI evidence assistance and controlled learning.
- Traceable human decisions, guarded writes, safe reruns, and operational visibility.

## Local foundation quickstart
From repository root with Python 3.12:
```sh
python -m backend.clipboard_reconcile config-status
python -m backend.clipboard_reconcile init-db
python -m unittest discover -s tests -v
```
The .env.example lists environment variables but is not automatically read. Keep real credentials in a private shell/environment manager. The commands perform no network requests. Initialization is versioned and non-destructive for the supported current schema. See [foundation SOP](docs/learning/P01_FOUNDATION_SOP.md).

## Engineering record

| Track | Directory | Purpose |
|---|---|---|
| A | [docs/product](docs/product/) | Intent, requirements, architecture, rules, flow registry |
| B | [docs/frontend](docs/frontend/) | Functional specification and frontend handoff |
| C | [docs/engineering](docs/engineering/) | Module boundaries, execution waves, agent prompts, verification |
| D | [docs/learning](docs/learning/) | Code education, operational ownership, walkthrough prep |

The documentation is version-controlled alongside implementation. Decisions are distinguished from proposals, and implementation claims must link to actual verification.

## Working method

Understand intent → specify contracts → segment work → implement → verify → teach → commit. Changes to scope or behavior update the relevant intent, requirement, and test records.

## Public data boundary

This repository is independent and is not affiliated with or endorsed by Clipboard. It contains generalized project design and synthetic examples only. Never commit assessment materials, private service URLs, credentials, account snapshots, personal information, or real financial data. Live integrations use local environment configuration; access secrets never belong in frontend code or Git history.

No private assessment dataset has been included. No live CRM modification is authorized by this repository.


## Web application
Install backend dependencies: `python -m pip install -r requirements.txt`. Start the local service: `python -m uvicorn backend.clipboard_reconcile.api:app --host 127.0.0.1 --port 8765`. In another terminal, enter `frontend`, copy `.env.example` to `.env.local`, run `npm ci`, then `npm run dev`.

The health indicator checks the local application database, not CRM reachability. For read-only upstream checks with locally configured credentials, use `python -m backend.clipboard_reconcile crm-ping` or `python -m backend.clipboard_reconcile crm-census`. They print only connection status or count; they do not write records. The CRM field mapping must be validated in the next integration stage before matching or decision execution.

The production entry does not use fixtures. Tests inject an isolated client; this does not contact the CRM. Unimplemented operations explicitly fail rather than display invented records or report successful writes.
