# How to test the application

Tests answer particular questions: can the system read completely, match consistently, enforce billing rules, record decisions and stop safely? Passing tests do not prove every real record is correct.

## Run locally

From the repository root:

```sh
python -m unittest discover -s tests -v
cd frontend
npm ci
npm test
npm run build
```

These commands use isolated fixtures. Keep private credentials out of the test environment. Test the backend from an isolated temporary database, not your local assessment database.

## What the suites cover

| Test file | Purpose |
|---|---|
| [test_foundation.py](../../tests/test_foundation.py) | Settings, schema initialization/repeat, rollback, foreign keys |
| [test_crm_reader.py](../../tests/test_crm_reader.py) | Authentication and checked page totals, missing or invalid values |
| [test_reconciliation_core.py](../../tests/test_reconciliation_core.py) | Discovery, normalization, matching conflicts and hard ownership/duplicate/absence policy |
| [test_pipeline.py](../../tests/test_pipeline.py) | Run completeness, state, repeat safety |
| [test_review_execution.py](../../tests/test_review_execution.py) | Immutable decisions, manual edits, stale/unknown outcomes, fake writer and protected ownership |
| [test_remote_writer.py](../../tests/test_remote_writer.py) | Actual HTTP adapter on an invented endpoint: field mapping, acknowledgements, readback, safe stop, protected ownership and rerun |
| [test_advice_rules.py](../../tests/test_advice_rules.py) | Restricted model payload, invalid outputs, caching, and explicit rule promotion |
| [test_api_health.py](../../tests/test_api_health.py), [test_wire_contract.py](../../tests/test_wire_contract.py) | Local readiness, JSON schema and tested response contract |
| [Frontend tests](../../frontend/src/test/) | Interface interactions, request and status handling |
| [Browser QA scripts](../../frontend/tools/qa/) | Isolated screen workflows, layout/accessibility and production local API connection |

## GitHub Actions

The [workflow](../../.github/workflows/qa.yml) runs on a push, pull request or manual dispatch. Four jobs: backend unit and local health checks; frontend build and tests; browser QA on isolated fixtures; real frontend transport against an isolated seeded local Python service. No CRM or Gemini key is available to these jobs. The daily reconciliation schedule is separate and is not installed.

Open the [Actions page](https://github.com/xandernano/clipboard-project/actions), choose a run and inspect every job and failed step. If a check fails, reproduce it on invented data before fixing it. Do not remove a safeguard merely to make CI pass.

## Release checklist

Check real source coverage and read-only census privately; review every proposed change using evidence. Enable writes only for an explicitly authorized session. Start with one independently checked, simple correction and verify the actual CRM readback before continuing; stop on any uncertainty. Apply only valid approved changes, verify their actual CRM state and rerun to check repeat safety. Keep the demonstration and time honest. See [current QA results](LOCKED_SCOPE_QA.md) for what has been verified versus still required.
