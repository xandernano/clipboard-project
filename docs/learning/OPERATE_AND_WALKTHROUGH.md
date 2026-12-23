# Operations and walkthrough guide

## Nontechnical operating checklist
1. Populate credentials in the local process environment only. Keep CRM writes disabled. Start the backend and frontend using README instructions.
2. Run the read-only pipeline. Review the latest run: source coverage, CRM count, match count, exceptions. Failed or partial coverage blocks approvals.
3. Open Review queue. Filter by parent, classification, score or decision. Inspect source address, account address, billing values, candidate alternatives and the exact proposed operation.
4. If a proposal is wrong or ambiguous, choose an observed alternative or enter a supported field correction and explain why. This creates a new revision. A prior decision never transfers to it.
5. Decide only after checking the ownership SOP. A protected transition must create a new current account, linking the historic account without changing its parent, revenue, or AR. Absence is not proof of closure.
6. During development do not enable writes. After separate authorization, approve each verified proposal and inspect the CRM browser read-back. If execution is uncertain, stop and investigate; never retry blindly.
7. Re-run and verify decided fingerprints are not re-proposed. Review audit records and export no credential-bearing artifacts.

## Technical code map
| File | Concept | Safe exercise |
|---|---|---|
| settings.py | Immutable private environment config | Test missing config |
| database.py | Transaction and schema version | Initialize twice |
| crm_reader.py | HTTP GET, paging, Decimal validation | Break a synthetic page |
| scraper.py | HTMLParser, bounded same-origin traversal | Remove a detail field |
| matching.py | Normalization, scored signals | Tune threshold with fixture |
| policy.py | Pure plans, billing guard | Change AR from positive to zero |
| reconciliation.py | Snapshots, fingerprint, effective queue | Repeat inputs |
| queries.py | SQL projection and paging | Inspect facility detail |
| review.py | Exact revision and decisions | Edit then try prior revision |
| execution.py | Durable lock, intent and read-back | Fail second fake operation |
| advice.py | Structured advisory response | Return unsupported evidence ID |
| rules.py | Benchmarks, comparison, explicit promotion | Evaluate candidate then promote |
| api.py | FastAPI typed local routes | Test contract and denied approval |
| src/data/liveClient.ts | Typed transport and wire-to-view adaptation | Disconnect service; no fake records |

A live change can be a threshold draft, an address abbreviation, or an absence policy change. Predict the outcome, change the smallest relevant rule, run tests, inspect evidence, and explain tradeoffs. Do not test an actual change on the assessment CRM without explicit approval.
