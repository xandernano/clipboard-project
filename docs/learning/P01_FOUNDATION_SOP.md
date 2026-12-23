# P01 — Local configuration and SQLite initialization

Audience: operator/analyst (plain-language procedure), developer/maintainer (technical walkthrough). Purpose: safely configure the application and create its local state database before sources or writes are allowed. No CRM or Gemini request is made by the foundation.

## Operator procedure
1. From the repository root, use Python 3.12 or a tested compatible version. Set environment variables in a private shell or approved secret store; .env.example is a reference only, not automatically loaded. Use a local path for RECONCILE_DB_PATH; omit keys to run offline foundation.
2. Run `python -m backend.clipboard_reconcile config-status`. Output shows only whether CRM/Gemini configuration pairs are present; this is not an authorization or connectivity test.
3. Run `python -m backend.clipboard_reconcile init-db`. Expected verified foundation output: database_initialized true, schema_version 1. Re-running preserves data of current version. If unsupported/unversioned state is detected, stop, retain the database, and consult a maintainer; never delete/overwrite it to clear an error.
4. To choose another local state location, set RECONCILE_DB_PATH to an appropriate path and initialize it separately. Do not point a new instance at an unrelated database. Never commit database files, keys, or private config.
5. Test: `python -m unittest discover -s tests -v`. Verify all eight foundation tests pass; do not infer actual CRM connection from this command.

## Technical walkthrough
- `backend/clipboard_reconcile/settings.py`: Settings is a frozen dataclass (immutable after construction). `field(repr=False)` hides credential/endpoint values from default object representation. `from_env` accepts a Mapping for synthetic tests; absent injection uses process environment. `optional` trims values and turns empty strings into None. `urlsplit` constrains a configured remote base to HTTPS with no embedded credentials/query/fragment; no HTTP request occurs. Properties check pair presence only.
- `database.py`: DEFAULT_SCHEMA locates the tracked SQL contract relative to code. connect_database makes the target parent directory, opens SQLite, enables FK and busy timeout and sets row_factory. _apply_schema accumulates complete SQL statements so the BEGIN IMMEDIATE transaction is not implicitly committed by executescript. initialize_database serializes initialization, checks PRAGMA user_version, exits harmlessly for current version, refuses an unsupported version/nonempty unversioned DB, applies DDL and version in one transaction, rolls back on any error, closes in finally.
- `__main__.py`: argparse restricts commands to init-db/config-status, parses Settings and emits minimal JSON. Neither command invokes a scraper, CRM or model. Configured means keys present, not validated by live service.
- `contracts/schema.sql`: canonical local state; direct SQLite creates keys and checks. Business authorization and model policy are not enforced by schema alone and require later services.
- `tests/test_foundation.py`: temporary SQLite files prevent test pollution; cases verify default/invalid config, hidden secrets, repeat preservation, unsafe version and rollback, FK integrity.

## Safe change exercise
Modify RECONCILE_DB_PATH via environment, run init-db twice and inspect results. Technical change: increase the busy timeout thoughtfully by modifying both connect timeout and PRAGMA value in database.py, then run the test suite. Longer wait does not solve application-level concurrent execution; do not remove foreign keys or transaction guards. A schema change requires an explicit new migration and version, not silently editing an existing database's version.

## Teach-back
- Why separate config readiness from connectivity? Presence does not prove a valid credential or healthy service.
- Why BEGIN IMMEDIATE and no executescript? Serialization of migration and atomicity; avoid implicit commits.
- Why refuse unversioned nonempty databases? Prevent accidentally overwriting unrelated state.
