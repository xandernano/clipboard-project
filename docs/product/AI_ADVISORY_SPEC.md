# Gemini evidence assistance and controlled learning

Gemini helps an analyst read the evidence faster. Python still computes matches, classifications, eligibility and intended operations; only a human can decide or change an active rule.

## What it helps with

- Analyze permitted evidence signals and identify contradictions or other possible matches.
- Explain risks, suggest investigation questions and recommend reviewer actions.
- Summarize a run's patterns and optionally generate a daily digest.
- Discuss historical decision patterns and aggregate rule evaluation results.

A recommendation is advice, not a decision. It might be wrong or incomplete. Compare it with the actual records and the deterministic plan. If unavailable, use the normal evidence view. No alternate or local model is used.

## Privacy and reliability

Only the Gemini Developer API free tier is supported. The local backend sends a restricted set of abstract signals, counts, evidence references and permitted aggregate metrics. Names, locations, private URLs, identifiers, notes, account billing amounts and keys do not enter the request. Calls use time limits and a structured response schema. Returned references must identify evidence supplied in the request. Cache matching valid output by evidence, prompt and model version; invalid or unavailable results never block core review.

[advice.py](../../backend/clipboard_reconcile/advice.py) implements these safeguards. [Set up Gemini](../learning/GEMINI_CONNECTION_SOP.md) privately. Synthetic requests to the real provider passed; free-tier status must be confirmed in the configured Google project.

## How learning works

1. Record human review outcomes as feedback, not automatically correct labels.
2. Draft a versioned threshold or weight change with reasons.
3. Evaluate the candidate and current version on labeled invented cases. Compare precision (how many predicted matches are correct) and recall (how many known matches were found).
4. Inspect historical review agreement separately. Optional run insights may discuss aggregate evaluation patterns.
5. Explicitly promote only a passing, current evaluation. Keep the earlier version and audit record.

The benchmark is small; it supports regression testing, not a calibrated accuracy claim. No AI output changes matching settings, promotes a rule, selects a record authoritatively, approves or writes. No extra providers, paid usage, training, retrieval infrastructure or vector database are in scope.

See [rules.py](../../backend/clipboard_reconcile/rules.py), [tests](../../tests/test_advice_rules.py) and [QA](../engineering/LOCKED_SCOPE_QA.md). Requirements R17, R18, R26.
