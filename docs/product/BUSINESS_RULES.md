# Decide what should happen to an account

These are the business rules the Python planner uses before any reviewer is asked to approve. A high match score never overrides a financial or safety rule.

## Choose the right action

| Situation | Proposed action | Why |
|---|---|---|
| Source and CRM agree | No change | Leave correct accounts alone |
| Same facility, outdated supported fields | Update only the differing fields | Preserve the existing account and history |
| Same facility, wrong parent | Move the existing account if billing permits; otherwise split | Parent governs sales ownership, but billing must be preserved |
| Listed facility with no plausible current account | Create a new account | Avoid duplicates by searching across all parents first |
| Multiple records for the same facility | Keep the supported survivor; mark the losing duplicate Inactive and link it to the survivor | Preserve history; never delete or merge |
| CRM child missing from complete listing | Set Needs Review and append an explanatory note | Absence is evidence to investigate, not proof of closure |
| Conflicting identities or uncertain billing | Ambiguous, review required or blocked | Do not turn missing facts into a mutation |

## Change of ownership (CHOW)

Outstanding AR means accounts receivable: the amount still owed. Lifetime revenue is the account's historical business with the company.

| Lifetime revenue | Outstanding AR | Parent-change rule |
|---|---|---|
| Positive | Positive | **Keep the old account exactly as it is except the required successor link.** Create a new account under the correct parent, then link the old one to the new ID. |
| Known zero | Any, including unknown | Direct move is allowed by this billing rule |
| Any, including unknown | Known zero | Direct move is allowed by this billing rule |
| Unknown | Positive or unknown | Block until billing is known |
| Positive | Unknown | Block until billing is known |

All values are validated. Negative, malformed or missing amounts are treated as unknown rather than zero. Even a direct move needs sufficient identity evidence, a human approval and fresh account data.

The CRM's `chow_current_account` field stores the successor link; the application calls this `successor_id` internally. In a duplicate resolution the CRM's `duplicate_of_account` field points to the surviving account (internal `duplicate_id`). Do not mark a legitimate historic predecessor as a duplicate. A possible losing copy with protected or unknown billing remains under review.

## Review it

Compare the original website and CRM fields, billing values, candidate alternatives and exact operation list. Check the proposed survivor in duplicate cases. Correct a supported field or choose a better candidate with a reason if needed, then review the new revision. Reject a genuinely unsupported change. Do not treat a model recommendation as approval.

## Where the rule lives

[policy.py](../../backend/clipboard_reconcile/policy.py) contains the pure planning functions `protected`, `facility_plan`, `duplicate_plan` and `absence_plan`. They return operations and reasons, not network writes. [execution.py](../../backend/clipboard_reconcile/execution.py) rechecks approved preconditions. [test_reconciliation_core.py](../../tests/test_reconciliation_core.py) and [test_review_execution.py](../../tests/test_review_execution.py) exercise billing and write safety.

Requirements: R05, R06, R08, R09, R24. See [matching](MATCHING_SPEC.md), [execution](EXECUTION_SPEC.md) and the [review guide](../../frontend/docs/PROCEDURES.md).
