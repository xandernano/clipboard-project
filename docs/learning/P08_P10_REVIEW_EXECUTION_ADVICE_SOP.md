# Review, protected execution, advisory and rule control SOP

## Review
Open the Queue and review the evidence and exact revision. Choose an alternative observed account or edit allowed fields with a rationale to generate a fresh revision. No CRM fields are changed by editing proposals. Select only explicit revisions for bulk approval. Rejection is retained locally. Do not approve while the assessment write restriction remains in place.

## Execution code
`review.py` checks the active revision against complete run coverage, checks immutable decision uniqueness, and records explicit human decisions in SQLite. `execution.py` acquires a resource lock, creates local operation intents, reads current account data and compares it to approved preconditions. The protected transition must create a new account and link the old account to its successor without changing its other fields. Unknown or changed billing blocks a write. Every remote operation is read back; an uncertain outcome holds the lock for manual investigation. There is no automatic mutation retry. The remote client is disabled unless explicitly enabled via a private environment variable. Automated tests use FakeWriter; no live mutation contract has been exercised.

## Advisory
`advice.py` uses only the Gemini REST API with a privately configured free-tier key and model. It sends abstract evidence signals and aggregate counts, not account names, addresses, notes, CRM credentials or billing amounts. Output must have the required structure and refer to supplied evidence identifiers; otherwise it is unavailable or invalid. Suggestions have no authority and cannot approve changes. The key and model must be supplied locally. Live provider availability and billing-tier eligibility have not been verified with a real key. Consult https://ai.google.dev/gemini-api/docs/api-key and https://ai.google.dev/gemini-api/docs/pricing before connecting a free-tier project.

## Rules and learning
`rules.py` versions configurable matching thresholds, compares a draft against a small synthetic regression set, and separately reports historical review agreement. Reviewer decisions are not treated as true identity labels. Promotion requires a passing evaluation, an unchanged active baseline and an explicit rationale. The small regression set is a smoke check, not a calibrated accuracy claim.

## Exercise
Run the isolated tests. Change a fake account's AR after an approval and predict why the writer receives no calls. Force the second protected transition operation to fail and inspect the recovery lock and verified first step. Change a rule threshold, evaluate, and inspect the new rule version. Practice explaining an unknown billing value and a source-count drop. Never test these against the assessment CRM.
