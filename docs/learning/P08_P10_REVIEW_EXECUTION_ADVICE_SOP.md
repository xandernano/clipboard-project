# Lesson 5 — Decisions, safe writes and rule learning

## Operate without writing

Follow the [reviewer guide](../../frontend/docs/PROCEDURES.md). Inspect a proposal and its exact revision. Keep writes disabled for QA. Learn from the isolated tests: a rejected item records a decision but sends no remote mutation, and an edited proposal requires new authorization.

## Trace the code

[review.py](../../backend/clipboard_reconcile/review.py) checks the latest run, current revision and existing decisions. `decide` opens a transaction, checks write availability and eligibility, inserts a decision and outcome feedback, then commits. Any exception rolls back. `revise` validates allowed fields, alternatives and rationale, re-runs policy and inserts a new revision. Old evidence stays intact.

[execution.py](../../backend/clipboard_reconcile/execution.py) handles only authorized work. `execute` checks the decision, obtains a resource lock, fetches fresh account state, persists intent and step outcomes, and checks remote readback using `verify_fields`. `RemoteWriter` is the separate upstream mutation transport. Read the function's exception path: a partial or unknown outcome stops and leaves recovery evidence rather than blindly retrying.

[advice.py](../../backend/clipboard_reconcile/advice.py) builds restricted abstract evidence, validates it in `safe_data`, requests a structured Gemini response in `analyze`, validates references and caches valid results. No execution function is exposed to the provider. [Gemini setup](GEMINI_CONNECTION_SOP.md) explains secret management.

[rules.py](../../backend/clipboard_reconcile/rules.py): `draft` validates settings; `evaluate` compares both versions on labeled invented cases; `promote` checks the current active version, passing evaluation ID and rationale before switching versions in a transaction. Historical decisions are diagnostic feedback rather than labels.

## Practice the risks

Run these from the repository root:

```sh
python -m unittest discover -s tests -p "test_review_execution.py" -v
python -m unittest discover -s tests -p "test_advice_rules.py" -v
```

Open the fake writer in the first test file. Predict what happens if billing changes after authorization, or the second operation of a protected transition fails. See why the original account must not be moved and why the next operation must stop. In the second test file, investigate invalid model evidence references and the rule promotion checks. If you change a test fixture, restore it and re-run.

A successful model request does not authorize an operation. A passing candidate evaluation does not promote a rule. A successful write response does not verify a CRM result. Explain each distinction in your own words.
