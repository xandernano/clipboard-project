# Day-to-day operation and walkthrough practice

## Start of the day

1. Start the local Python service and web app using the [setup guide](../../README.md). Leave CRM writes disabled unless a separate authorized correction session has been validated.
2. Run reconciliation (from the Runs screen or terminal). Check coverage, errors, counts and proposals. Stop if the run is incomplete or counts look suspicious.
3. Follow the [reviewer guide](../../frontend/docs/PROCEDURES.md). Do not approve a record solely because of a confidence score or Gemini suggestion.
4. After an authorized real correction, confirm the CRM readback, run again and inspect unresolved items and decisions. During development, this procedure is rehearsed only with isolated data.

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
