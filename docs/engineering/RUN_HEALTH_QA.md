# How to tell whether a run can be trusted

Website failures can resemble a mass facility closure. The health checks are designed to stop unsupported changes rather than let a partial census appear complete.

- Read all directory pages and linked details; cross-check the homepage where it reports totals.
- Compare location count, CRM census, match-rate movement and absences with the last complete run.
- A location drop over 20% or match-rate decrease over 15 percentage points blocks proposals; smaller shifts and census/absence movement are reported for review.
- An incomplete or targeted run cannot establish global absence. An absent listing alone is not closure.

Open **Runs**, choose the latest run and inspect **Checks**. Investigate failed checks before approving anything. Review the local evidence and actual website without writing to the CRM.

Two private offline replays of the same previously observed source/CRM data produced 29 active revisions and 29 total revisions rather than 58. No decisions or remote writes occurred. A separate isolated write rehearsal then verified repeat suppression after decisions. See [QA evidence](LOCKED_SCOPE_QA.md).

For the implementation, read [reconciliation.py](../../backend/clipboard_reconcile/reconciliation.py) and the [pipeline lesson](../learning/P06_P07_PIPELINE_SOP.md). Daily scheduling remains a configuration example only.
