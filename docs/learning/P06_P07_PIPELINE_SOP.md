# Lesson 4 — Run reconciliation and learn SQL

## Operator steps

Start with private source settings and read-only CRM configuration in the [setup guide](../../README.md). Run `python -m backend.clipboard_reconcile run` or start an appropriate run from the Runs screen. Inspect coverage, errors, account and proposal counts before reviewing. The pipeline writes its local database but never directly writes to the CRM.

## Follow the data

[reconciliation.py](../../backend/clipboard_reconcile/reconciliation.py), `run_reconciliation`:

1. Load operator and active rule; record the run scope and start.
2. Read the website and complete CRM census; store original and normalized snapshots separately.
3. Check coverage and parent identity. If incomplete or badly degraded, do not activate unsafe proposals.
4. Resolve candidates, decide proposed field changes using policy, and save the operation and evidence.
5. `persist_proposal` makes a fingerprint, a stable hash of material inputs. If the same plan was already recorded, the same fingerprint prevents duplicate decisions or proposals; time of day alone must not create a new item.
6. Store counts, run status and audit events. [queries.py](../../backend/clipboard_reconcile/queries.py) reads persisted records and presents the current queue and observed history.

Source care offerings are kept in full. The upstream CRM supports a single mapped care type; an already compatible one is preserved, otherwise the first mapped offering is proposed for reviewer inspection. The parent must be uniquely identified.

## SQL example (read only)

Open a disposable test database with SQLite tooling and inspect the [schema](../../contracts/schema.sql). Try:

```sql
SELECT v.classification, COUNT(*) AS revisions
FROM proposal_revisions AS v
LEFT JOIN decisions AS d ON d.revision_id = v.id
WHERE d.id IS NULL
GROUP BY v.classification;
```

`SELECT` chooses fields; `LEFT JOIN` attaches decisions if present; `WHERE` excludes decided revisions; `GROUP BY` counts by classification. This counts all undecided stored revisions, which can include superseded/history items. It is not the active queue count; `active_revisions` in queries.py applies run and current-revision rules. No UPDATE or DELETE is needed to inspect this state.

## Practice

Run `python -m unittest discover -s tests -p "test_pipeline.py" -v`. Read the two-run case, break a source observation, predict the effect and restore the fixture. The private offline replay recorded 29 revisions over two unchanged runs, not 58. See [run checks](../engineering/RUN_HEALTH_QA.md). Never commit a real database or raw source file.
