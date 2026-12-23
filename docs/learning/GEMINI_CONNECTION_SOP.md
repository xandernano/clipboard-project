# Connect Gemini without exposing a key

Gemini is optional assistance for proposal evidence, run insights and aggregate learning analysis. The application continues to work if Gemini is unavailable. It does not make decisions or write to the CRM.

## 1. Create a free-tier key

Open [Google AI Studio](https://aistudio.google.com/apikey). Create an API key in a dedicated Free Tier project. Do not enable billing or add prepaid funds. Check [current model eligibility and limits](https://ai.google.dev/gemini-api/docs/pricing); the previously tested model was `gemini-3.1-flash-lite`. Store the key in a password manager, not GitHub, chat, the frontend, a screenshot or a shared file. If it has been exposed, revoke it and create a fresh one.

## 2. Configure only the backend

From the repository root in PowerShell:

```powershell
$secret = Read-Host "Gemini API key" -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new("", $secret).Password
Remove-Variable secret
$env:GEMINI_MODEL = "gemini-3.1-flash-lite"
$env:CRM_WRITES_ENABLED = "false"
python -m backend.clipboard_reconcile gemini-ping
```

The key is passed through the process environment of the backend, not stored persistently. Environment values are plaintext to the process and other suitably privileged local users. Use a trusted machine. Expect `{"gemini_reachable": true, "status": "ready"}`. This is a synthetic generation ping to Gemini only; it does not access the CRM or SQLite. Start the backend in the same terminal, then start the frontend separately as usual.

## 3. Use it

In a proposal, choose **Request evidence summary**. In a run, request run insights. Check the original deterministic evidence even if the suggestion sounds confident. An optional daily digest can be enabled privately using `GEMINI_DAILY_DIGEST=true`; it cannot affect run success. When done, stop the service, run `Remove-Item Env:GEMINI_API_KEY` and close the shell.

## If it fails

| Result | What to check |
|---|---|
| Not configured | Key AND model are present in the backend environment |
| 401/403 | Key activation, permissions and project |
| 402 | Wrong project or unavailable paid/prepaid credits. Do not fund it; use a Free Tier project |
| 404 | Model is not available to the key |
| 429 | Free-tier quota reached; wait, use normal evidence and do not loop requests |
| Timeout / invalid response | Use deterministic evidence; the rest of the application is unaffected |

The app cannot certify the project's billing status independently. Confirm free-tier status in AI Studio.

## For developers

[settings.py](../../backend/clipboard_reconcile/settings.py) loads backend environment settings and hides key representation. [advice.py](../../backend/clipboard_reconcile/advice.py) builds the restricted request, uses a fixed Google REST endpoint, validates structured output/evidence references, handles non-thought response parts and caches valid output by evidence, model and prompt version. [api.py](../../backend/clipboard_reconcile/api.py) serves the result to the browser. The CLI `gemini-ping` is independent. Keys never appear in browser variables such as VITE_GEMINI_API_KEY.

Free-tier inputs may be used for provider improvement. Do not send confidential, sensitive or personal data. The current payload uses allowlisted abstract signal values, counts, and aggregate evaluation results, not raw CRM data, names, locations, IDs, notes, URLs or financial amounts. Read [Google's terms](https://ai.google.dev/gemini-api/terms) before changing payload filtering.

[QA evidence](../engineering/LOCKED_SCOPE_QA.md) includes successful tiny synthetic prompts to the configured provider, cached proposal/run results, learning insights and failed response handling. The earlier prepaid-project key returned 402 and was not funded. No paid usage or remote CRM write is part of testing.
