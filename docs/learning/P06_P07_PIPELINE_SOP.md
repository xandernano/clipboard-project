# Snapshot and reconciliation pipeline SOP

Set operator name, website origin, CRM base URL and token privately in the backend environment. Do not commit credentials or state files. The pipeline reads, then persists evidence and proposals to SQLite only. It does not execute CRM changes.

## What to inspect
- `reconciliation.py`: seed config and rules, acquire a run, check complete ingestion, write source and CRM snapshots, compare against previous coverage, resolve candidates, build policy plans, save revision fingerprints and audit events.
- `queries.py`: converts SQLite rows to the local API contract, scopes current queue to successful runs, preserves prior human decisions, and materializes observed history.
- A fallback parent label suffix was discovered through an actual read-only response. Account field aliases are in the CRM adapter. A parent must be uniquely identified before proposals are generated.
- Website care offerings are preserved in full. The CRM has a single care-type field; an existing compatible care type is preserved. For new or incompatible records, the first mapped website offering is proposed; review the complete offering list.

## Acceptance and QA
Live read-only census: 35 locations, 121 accounts, complete source coverage. During replay, direction and road abbreviations caused missed matches. Normalization was amended; same-name, same-city but different-address evidence is deliberately ambiguous. Result: 29 proposed items including 13 corrections/reparents, 3 creates, 7 duplicates, 3 absence reviews, 2 protected transitions, 1 ambiguous case. These are proposals, not authoritative decisions. Repeat tests use synthetic data and assert the revision count does not grow. No CRM mutation occurred.

## Experiment
Break a source page, observe a degraded run, and confirm it cannot activate new absence changes. Modify a synthetic account's billing state and inspect generated plans. Re-run unchanged inputs and compare fingerprints. Do not copy a live database into Git.
