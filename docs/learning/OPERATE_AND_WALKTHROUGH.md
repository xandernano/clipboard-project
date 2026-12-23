# Day-to-day operation and walkthrough practice

## Start of the day

1. Start the local Python service and web app using the [setup guide](../../README.md). Leave CRM writes disabled unless a separate authorized correction session has been validated.
2. Run reconciliation (from the Runs screen or terminal). Check coverage, errors, counts and proposals. Stop if the run is incomplete or counts look suspicious.
3. Follow the [reviewer guide](../../frontend/docs/PROCEDURES.md). Do not approve a record solely because of a confidence score or Gemini suggestion.
4. After an authorized real correction, confirm the CRM readback, run again and inspect unresolved items and decisions. During development, this procedure is rehearsed only with isolated data.

## Final authorized review session

1. Pull the latest repository on your own machine. Start as described in the README with writes disabled, run a fresh reconciliation and check that the run completed with full source and CRM coverage. Counts may change; an older census is not approval evidence.
2. Open the queue and inspect the source and CRM evidence. With writes still disabled, decide which cases you want to investigate; do not record an approval during rehearsal.
3. When you are ready to authorize real changes, stop the Python service with Ctrl+C. In the same PowerShell terminal, set `$env:CRM_WRITES_ENABLED = "true"` and restart the service using the original uvicorn command. Keep the same local database; never reset it to clear decisions.
4. Begin your screen recording. Explain a few examples. Start with one independently checked, simple field correction, not a new account or protected split. Confirm the exact change. Verify the execution result in the app and the corrected record in the real CRM browser before approving anything else. If the write or readback is uncertain, stop; do not click again.
5. Review duplicate survivors and losers carefully, preferably before editing the survivor's other fields. Inspect revenue and outstanding receivables on every parent move; when both are positive, preserve the old account and verify the new account and successor link. For an absent listing, check for a rename or missing coverage before deciding. For conflicting addresses, investigate alternatives or revise with a rationale; reject only if the evidence warrants it. A rehearsal rejection is not a real decision.
6. Review every remaining proposal. A fresh revision after material evidence changes requires a fresh decision. If an account changed since review, rerun and review the updated evidence rather than overriding safeguards.
7. Stop the service, set `$env:CRM_WRITES_ENABLED = "false"`, and restart it. Run reconciliation again and inspect the queue and audit trail. Check that decided unchanged items do not return and that the CRM reflects the decisions. Investigate any new or unresolved item; do not force the counts to match the rehearsal.
8. Finish the required short recording, including a real approval, a justified rejection and the approved change in the CRM browser. Share the recording using the requested link permissions, enter the actual time spent, and submit through the assessment workspace. Keep credentials out of the recording and public repository.

The first authorized correction is the final real mutation compatibility check. The upstream documentation does not specify its full response format, so no pre-review test can guarantee that a live write will succeed. If blocked or marked recovery required, stop and inspect the remote record read-only before any further action.

## Daily scheduling

The [cron example](../../ops/daily.cron.example) is a configuration template for 6 a.m. in the scheduler's local time, not an installed job. It loads a private environment file from a path outside Git, changes into the project directory and runs the `daily` command. Set the real private paths and the intended time zone if deploying it later. Keep that file and the log restricted. On Windows an equivalent Task Scheduler job can invoke the same command. Neither scheduled nor manual runs authorize CRM writes. If Gemini daily digest is enabled, its failure does not invalidate reconciliation.

## Check a problem before making changes

| Problem | First check |
|---|---|
| Web app cannot load records | Terminal 1 is running, correct local port, /api/v1/health responds |
| CRM census fails | Private configuration, credential, response or paging error; never treat failure as empty |
| Source count drops | Run checks, homepage/detail links and actual source coverage |
| Proposal seems wrong | Candidate conflicts, original fields, financial policy, fresh revision |
| Unknown write | Stop affected changes; audit/checkpoint and remote read-only investigation |
| Gemini unavailable | Continue with deterministic evidence; see the [Gemini guide](GEMINI_CONNECTION_SOP.md) |

## Rehearse a small live change

Use a disposable local test database or fixture, not the assessment copy. Start with the [learning roadmap](LEARNING_ROADMAP.md) and [code map](../engineering/MODULE_REGISTRY.md).

Example: propose a higher identity threshold. Predict that some weaker matches will move out of the confident set. Draft the setting, evaluate the candidate versus baseline, inspect affected cases and explain the trade-off. Do not promote if tests regress. Or edit one address alias in matching.py, run the isolated matching tests, inspect output and restore the alias.

Demonstrate source → match → evidence → human decision → guarded execution → verification. Explain why historical receivables matter and why a rerun should remember decisions. Practice a failure path too. Use honest timing and show real approved CRM changes only when actually performed and verified.
