# Gemini connection and secrets SOP

## Purpose
Optional proposal evidence analysis and run insights use the Gemini Developer API only. Deterministic Python matching, billing rules, approvals and write-back do not depend on provider success. This is a single-user local application; do not enable paid billing.

## Nontechnical setup (Windows PowerShell)
1. Visit https://aistudio.google.com/apikey and create a key in a dedicated project explicitly marked Free Tier. Verify the project has no paid billing or prepaid funding requirement. See https://ai.google.dev/gemini-api/docs/pricing for current eligible models and limits. Use `gemini-3.1-flash-lite`, or another currently eligible Gemini model if validated later.
2. Store the key in a password manager. Do not enter it in chat, GitHub, frontend settings, browser developer tools, committed files or screenshots.
3. From the repository root, set the secret via a masked prompt. The process environment passes it to the backend; it is not persistent storage.

```powershell
$secret = Read-Host "Gemini API key" -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new("", $secret).Password
Remove-Variable secret
$env:GEMINI_MODEL = "gemini-3.1-flash-lite"
$env:CRM_WRITES_ENABLED = "false"
python -m backend.clipboard_reconcile gemini-ping
```

4. Expected: `{"gemini_reachable": true, "status": "ready"}`. This sends a tiny synthetic JSON prompt to Gemini only, does not open SQLite and does not access the CRM. Start the local backend from this same PowerShell session. Start React in a separate terminal without secrets.
5. Open a proposal and request its evidence summary, or open a run and request run insights. Read the underlying deterministic observations and independently decide. Provider recommendations cannot execute changes.
6. Stop the backend and remove the environment variable when finished: `Remove-Item Env:GEMINI_API_KEY`. Close the shell. Restart with a fresh key if needed. Environment variables are still plaintext in the process environment; a password manager is the persistent vault. Do not run under an untrusted OS account.

## Failure handling
- Not configured: provide a private key and model. Configuration status is not a generation test.
- 401 or 403: check activation, key permissions and project configuration.
- 402: paid/prepaid project has unavailable credits. Do not fund or switch to paid billing. Create a distinct Free Tier project/key instead.
- 404: model is unavailable for the key; check current free-tier model availability.
- 429: stop, respect the quota and continue reviewing without model assistance. No provider fallback or automatic repeated generations.
- Timeout, malformed response, unrecognized references: unavailable/invalid status with deterministic underlying evidence; no effects on decisions or writes.

## Technical path
- `settings.py`: loads local environment; marks key as repr-hidden. No key in HTTP responses, database or client-side bundle.
- `advice.py`: fixed Google API endpoint, authenticated header, bounded synchronous request, explicit JSON schema and independent validation. Only closed allowlisted classifications, bounded numbers and abstract evidence references enter the payload. When a rule version has been evaluated, run insights may also include its aggregate synthetic regression metrics and past-review agreement counts, with no raw labels, rationale, IDs or rule configuration. Names, addresses, source URLs, notes, financial amounts, IDs and keys are not included. Invalid payload is blocked before network. Valid data is cached by evidence fingerprint, prompt version and model. Model output is advisory and cannot invoke other functions.
- `__main__.py`: independent `gemini-ping`; optionally `GEMINI_DAILY_DIGEST=true` for the existing daily CLI (default off). Digest failure does not change reconciliation success.
- `api.py`: local analysis request and retrieval. The frontend uses local REST only and receives no secrets. Evidence summaries and run insights use the existing routes.
- `.gitignore`: excludes .env files, private config, keys, raw observations, SQLite files and logs. `.env.example` contains blanks only. Do not use `VITE_GEMINI_API_KEY` or equivalent browser-exposed environment names. Public GitHub Actions intentionally run credential-free fixtures.

Free-tier prompts may be used for provider product improvement; only permitted abstract/non-confidential data or synthetic data is suitable. Review Google terms before changes to payload filtering. Billing entitlement is governed by the Google project; the app cannot independently certify a project's free-tier status. Operators must confirm it in AI Studio. If a key is exposed, revoke/rotate it; ignoring a file does not erase Git history.

## QA evidence
Synthetic actual-provider checks: authenticated model metadata and JSON generation ping, proposal advice (three validated findings) and run insight (three validated findings), both reused the same cache ID on repeat; zero decisions and executions. A prior prepaid-project key returned HTTP 402; no funds were added. Initial response-shape failures led to explicit schema and non-thought-part handling. Stored results and fallback tests use fictitious data. Real assessment records and keys are not included in this SOP. 

Controlled learning: an additional live synthetic request produced five valid findings, four linked to learning_metrics. The active rule and decisions were unchanged. The current rule editor displays baseline/candidate metrics locally; run analysis may discuss evaluation patterns, never promote or modify a rule.
