# Ownership Reconciliation

A local web application that helps sales operations teams keep facility ownership and CRM accounts in sync. It compares an operator's public location listings with CRM records, explains differences, and lets a person review each suggested change before anything is written back.

## Start here

| I want to... | Read this |
|---|---|
| Start and use the application | [Setup below](#run-the-application), then the [reviewer guide](frontend/docs/PROCEDURES.md) |
| Understand why it works this way | [Product overview](docs/product/MASTER_PRODUCT_INTENT.md) |
| Learn or change the code | [Learning path](docs/learning/LEARNING_ROADMAP.md) |
| Set up optional Gemini analysis | [Gemini setup](docs/learning/GEMINI_CONNECTION_SOP.md) |
| See what was tested and what remains | [QA results](docs/engineering/LOCKED_SCOPE_QA.md) |
| Follow the original design decisions | [Decision log](docs/product/DECISION_LOG.md) and [documentation directory](docs/README.md) |

## How it works

1. Read all facility listings and the CRM account census.
2. Compare names and addresses, look for ownership changes, duplicates and missing listings.
3. Save evidence and suggested changes to a local SQLite database.
4. Let a reviewer inspect, correct, approve or reject an exact proposal. Only an authorized, eligible approval can start CRM write-back.
5. Check the CRM again after each authorized write and record the result. Tomorrow's run remembers previous decisions.

## Run the application

Requirements: Python 3.12, Node.js 24, and authorized access to the operator website and CRM. Use two terminals. These instructions use Windows PowerShell; the [operations guide](docs/learning/OPERATE_AND_WALKTHROUGH.md) explains daily use and the terminal commands.

**Terminal 1 — Python service** (from the repository root)

```powershell
python -m pip install -r requirements.txt
$env:CRM_API_BASE_URL = Read-Host "Private CRM API base URL"
$crmSecret = Read-Host "CRM API token" -AsSecureString
$env:CRM_API_TOKEN = [System.Net.NetworkCredential]::new("", $crmSecret).Password
Remove-Variable crmSecret
$env:OPERATOR_NAME = Read-Host "Operator name"
$env:OPERATOR_SOURCE_URL = Read-Host "Operator website URL"
$env:CRM_WRITES_ENABLED = "true"
python -m backend.clipboard_reconcile crm-ping
python -m backend.clipboard_reconcile crm-census
python -m backend.clipboard_reconcile run
python -m uvicorn backend.clipboard_reconcile.api:app --host 127.0.0.1 --port 8765
```

Check each command succeeded before continuing. A successful reconciliation prints a run ID and completed status. An incomplete run exits with a failure status. The application stores local state in `state/reconciliation.sqlite3` by default. The example environment file is a reference, not a file that Python loads automatically.

**Terminal 2 — Web interface** (from the repository root)

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The frontend reads the local Python service at port 8765; it does not substitute sample records if the backend is unavailable.

## Work safely

- CRM writing is on by default. Approving a proposal writes that approved change to the CRM. A run only reads the source and CRM and changes local state. Set `CRM_WRITES_ENABLED=false` only when you want approvals refused.
- A facility with historical revenue **and** positive outstanding accounts receivable must keep its old account and parent; a new current account is linked to it. Unknown required billing data blocks an unsafe ownership move.
- A missing listing is not proof of closure. Incomplete website coverage cannot justify absence changes.
- Keep API keys, private URLs, database files and raw observations out of public Git. This service is intended for a single person on localhost, not public hosting.

## Test and schedule

From the root: `python -m unittest discover -s tests -v`. From `frontend`: `npm test`, then `npm run build`. [GitHub Actions](https://github.com/xandernano/clipboard-project/actions) also checks browser interactions, accessibility, responsive layouts and local API transport. The tests use isolated invented records, not the assessment CRM.

The daily reconciliation is enabled by default. Starting the local service starts a daily scheduler and registers the same job with the operating system scheduler. The job reads the website and the CRM, saves the run in the local SQLite database, and does not approve or write CRM changes. The [daily workflow](.github/workflows/daily.yml) also runs this reconciliation every day when the repository secrets are set. The [daily schedule example](ops/daily.cron.example) shows the equivalent cron entry.

## Current status

The live source and CRM were read privately; local reconciliation, the UI and the optional Gemini connection were tested. Write-back was rehearsed end to end through the actual HTTP adapter against an isolated endpoint. **No assessment CRM changes have been made during development or QA.** The [final authorized review session](docs/learning/OPERATE_AND_WALKTHROUGH.md#final-authorized-review-session) is the remaining assessment step, including the first actual write/readback compatibility check, verification rerun, recording and submission. See the [QA record](docs/engineering/LOCKED_SCOPE_QA.md) for the evidence and limits.
