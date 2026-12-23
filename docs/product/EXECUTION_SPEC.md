# Approval, write-back and recovery

A proposal explains what might change. A decision authorizes that exact version of the plan. A verified execution indicates the CRM actually reflects the change. These are three separate facts.

## Before a write

1. Inspect the latest complete run and the specific proposal revision, its before/after values, supporting evidence and eligibility.
2. If the evidence is incorrect, reject or save a carefully justified new revision. The old decision does not transfer.
3. During QA keep writes disabled. Once a separate real review and write authorization is in place, the individual approval sheet confirms the exact operations. Bulk approval requires explicitly selecting and confirming the displayed revisions.
4. The service records a decision before initiating any remote operation. A rejected or unapproved proposal cannot write.

The current interface deliberately uses a second individual confirmation, unlike the original one-click plan. It is a conservative safeguard.

## What the backend does

| Step | Why it matters |
|---|---|
| Check the revision and latest run | Old or incomplete evidence must not authorize current changes |
| Record decision in SQLite | An approved operation can be traced to a human choice |
| Acquire an affected-account lock and reread CRM state | Prevent overlapping changes and detect stale data or billing |
| Record the operation intent | Provide a durable checkpoint before remote effects |
| Execute the allowed step and record the remote ID | Know which record was affected |
| Read it again and compare the requested fields | A successful HTTP response is not enough |
| Record verified result or stop for investigation | Never report uncertainty as success |

For CHOW there are two ordered operations: create the successor under the intended parent and patch only the predecessor's successor link. Verify the first before continuing and preserve the old account and billing. See [business rules](BUSINESS_RULES.md).

## If something fails

- **Out of date or blocked:** stop and inspect fresh evidence; do not reuse the approval for another revision.
- **Failed before writing:** inspect the error and run health. Confirm the external state is unchanged; investigate before any new authorization.
- **Recovery needed or unknown:** stop approvals that touch the affected account. Inspect the audit/event IDs, stored checkpoints and the real CRM read-only. A timeout may mean the write succeeded. Do not repeat a create or clear locks merely to make the queue move.
- **Verified:** check the recorded readback and, in an authorized review, the CRM browser.

The implementation intentionally has no automatic resume/retry workflow for an unknown remote write. Manual reconciliation and further validation are needed; an unfinished step is never permission for unrelated work. Remote write format and recovery are still release gates.

Code: [review.py](../../backend/clipboard_reconcile/review.py) records authorization; [execution.py](../../backend/clipboard_reconcile/execution.py) handles operations and verification; [reconciliation.py](../../backend/clipboard_reconcile/reconciliation.py) saves stable proposal fingerprints. See [execution lesson](../learning/P08_P10_REVIEW_EXECUTION_ADVICE_SOP.md) and [QA](../engineering/LOCKED_SCOPE_QA.md). Requirements R07–R13, R23, R24.
