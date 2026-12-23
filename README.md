# Clipboard Project — Ownership Reconciliation

A reusable ownership reconciliation workspace: website census, read-only CRM snapshot, deterministic matching, proposal review, protected execution, observed history, operational analytics, and optional Gemini advisory analysis.

## Run locally (Windows PowerShell)

From the repository root, install Python 3.12+ and Node, then:

```powershell
python -m pip install -r requirements.txt
$env:CRM_API_BASE_URL = "YOUR_PRIVATE_CRM_API_BASE"
$crmSecret = Read-Host "CRM API token" -AsSecureString
$env:CRM_API_TOKEN = [System.Net.NetworkCredential]::new("", $crmSecret).Password
Remove-Variable crmSecret
$env:OPERATOR_NAME = "YOUR_OPERATOR_NAME"
$env:OPERATOR_SOURCE_URL = "YOUR_OPERATOR_WEBSITE"
$env:CRM_WRITES_ENABLED = "false"
python -m backend.clipboard_reconcile crm-ping
python -m backend.clipboard_reconcile crm-census
python -m backend.clipboard_reconcile run
python -m uvicorn backend.clipboard_reconcile.api:app --host 127.0.0.1 --port 8765
```

In a second terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The normal application reads the local API, not sample data. Do not commit environment variables, tokens, database files, or snapshots. The backend is intended for single-user loopback operation only.

## Safety
The run command reads the website and CRM and writes only local SQLite state. CRM mutations are blocked by default. Do not enable CRM writes until independently validating mutation response formats and reviewing the assessment authorization. All decisions are revision-specific; protected account transitions preserve billing identity. Rejection is remembered. Incomplete website coverage blocks approvals. Uncertain remote writes require manual reconciliation and cannot be automatically retried.

## Scheduling and checks
`ops/daily.cron.example` is a non-installed daily read-only schedule. Set private environment variables in the scheduler's runtime environment. Run `python -m unittest discover -s tests -v`, then `npm test` and `npm run build` from frontend. GitHub Actions tests against isolated fixtures and the local service; no CRM or Gemini credentials are needed.

## Evidence and learning
See docs/learning and docs/engineering for design decisions, SOPs, code walkthroughs, acceptance checks and the QA checkpoint. The Gemini integration is optional; only configure a free-tier key/model privately. It provides evidence findings and recommendations, not decisions. Rule changes require a benchmark and explicit promotion.

## Scope and status
The source census, CRM reader, local pipeline and read-only frontend were validated using actual observations in private local state. The CRM mutation implementation is tested using an isolated adapter only; no live approval or write occurred. Previous browser-to-service QA passed; see the latest acceptance audit for provider and remaining workflow verification. The assessment requires a separate authorized review session and CRM correction after validation.

## Gemini setup and current QA
Follow [Gemini connection and secrets SOP](docs/learning/GEMINI_CONNECTION_SOP.md) for a private masked key prompt and independent generation ping. Do not enable paid billing. See the [current locked-scope acceptance audit](docs/engineering/LOCKED_SCOPE_QA.md) and [documentation index](docs/README.md) for verified and remaining work.
