# Reviewer guide

Use this guide to inspect facility/account evidence and understand how decisions are recorded in the web application. You do not need to know Python or SQL to review a proposal.

## Before starting

Follow the [setup guide](../../README.md). Keep CRM writes disabled during QA or practice. Approvals will be refused in this mode. Run reconciliation to populate the workspace with real local observations.

## 1. Check the latest run

Select **Runs** and open the most recent run. Read **Checks** and **What it counted**. Confirm the website coverage and account census are complete. Stop if coverage is partial, an error is reported or counts have changed unexpectedly. A missing listing does not establish closure.

## 2. Review a proposal

1. Open **Review queue**. Use the type buttons, search and filter controls to narrow the list.
2. Open a proposal. Compare the original CRM record and website fields. A joined bar indicates agreement; a split bar indicates a difference. Rose identifies CRM evidence; lemon yellow identifies the website side.
3. Under **Billing history and account status**, check lifetime revenue and outstanding receivables. Both positive means a parent move requires preserving the old account and creating/linking a new current one.
4. Read **What would be written**, the policy note and **Evidence**. Compare identity, ownership and change evidence separately. The score is not a probability.
5. Check **Other accounts considered** and verify any duplicate survivor. A historical account may be legitimate, not a mistake.
6. Decide whether the evidence justifies the exact changes. If unsure, leave the item pending and investigate.

## 3. Correct an incorrect proposal

Under **Correct the proposal**, choose an observed alternative account or enter permitted field corrections. Provide a reason and select **Save new revision**. The application re-applies policy and creates a new version for review. It does not write these edits to the CRM. Billing fields, system IDs and protected relationships cannot be overwritten through this form. Duplicate and absence plans cannot be edited this way.

## 4. Approve or reject

**Approval:** Only during a separately authorized live correction, when write permission and remote integration have been validated, select **Approve revision N** and check the exact changes and conditions in the confirmation sheet. Confirm only if all are right. During QA, do not enable writes.

For multiple items, select only specific eligible revisions in the queue, choose **Review selected approvals**, inspect the set and confirm. Each item is checked and reported independently. Never approve a whole queue without checking the evidence.

**Rejection:** Select **Reject**, enter the reason if useful, and confirm the revision. Rejection is retained locally and causes no CRM change. A genuinely changed proposal can require a new decision.

Approval and execution are separate. Only verified readback proves a CRM change occurred.

## 5. Investigate an execution result

| Result | What to do |
|---|---|
| Blocked or stale | Re-read the evidence and latest run; do not reuse the old approval |
| Failed before a write | Report the problem and check the actual CRM state before taking another action |
| Recovery needed | Stop work on affected accounts, give the audit or correlation ID to the maintainer and inspect the CRM read-only. Do not blindly retry |
| Verified | In the authorized review, check the confirmed fields in the CRM browser and audit trail |

## 6. Use the other screens

- **Facilities/Ownership history:** see observed source and CRM history; the timeline is not a claim of the actual legal transfer date.
- **Audit log:** find a proposal or event and inspect the recorded operation/decision/outcome.
- **Analytics:** inspect run and outcome counts in context; rates depend on the available observations.
- **Advice and rules:** optionally request evidence summaries or run insights; draft a rule, evaluate it, and promote only a passing version with a reason. See [Gemini setup](../../docs/learning/GEMINI_CONNECTION_SOP.md).
- **Operator:** inspect/configure supported operator source settings. Credentials belong only to the backend.

## After a review

Run reconciliation again and check that unchanged decisions do not return as pending changes. The [operations guide](../../docs/learning/OPERATE_AND_WALKTHROUGH.md) explains repeat runs and daily scheduling.
