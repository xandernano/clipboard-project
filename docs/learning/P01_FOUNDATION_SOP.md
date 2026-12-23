# Lesson 1 — Configuration and the local database

## What this part does

The application needs a place to keep observations and decisions across restarts. SQLite stores them in a single local file. Python reads connection settings from the current process environment, so secrets never need to be hard-coded.

## Try it without a CRM

From the repository root in PowerShell, use a new disposable path:

```powershell
$env:RECONCILE_DB_PATH = Join-Path $env:TEMP ("reconcile-lesson-" + [guid]::NewGuid() + ".sqlite3")
$env:CRM_WRITES_ENABLED = "false"
python -m backend.clipboard_reconcile config-status
python -m backend.clipboard_reconcile init-db
python -m backend.clipboard_reconcile init-db
```

Expect a JSON readiness status and successful initialization with schema version 1 on both calls. Presence of a configured key is not proof of a connection. Neither command calls external services. If the database is unrelated, nonempty without a schema version, or a version is unsupported, stop rather than deleting it.

## Read the Python

[settings.py](../../backend/clipboard_reconcile/settings.py):

```python
@dataclass(frozen=True)
class Settings:
    database_path: Path
    crm_base_url: str | None = field(default=None, repr=False)
    crm_token: str | None = field(default=None, repr=False)
```

- A dataclass collects configuration fields. `frozen=True` stops later reassignment.
- `str | None` means a string may be absent; do not invent a default secret.
- `repr=False` hides the value in the usual object representation. It is not encryption.
- `from_env` reads environment variables and validates HTTPS base URLs; it does not connect.

[database.py](../../backend/clipboard_reconcile/database.py): `connect_database` opens SQLite, sets foreign keys (relationships must point to existing rows) and a wait time for busy files. `initialize_database` starts a transaction, checks the stored schema version, applies the [SQL schema](../../contracts/schema.sql) atomically and commits. If a step fails it rolls back. The helper executes complete statements rather than implicitly committing a script. `__main__.py` dispatches the terminal commands.

## Learn SQL

A table contains rows; a primary key identifies a row and a foreign key links to a parent row. A transaction applies related changes together or rolls them back together. A uniqueness constraint prevents repeated identities/decisions. Local data and secrets must stay out of Git.

Test: `python -m unittest discover -s tests -p "test_foundation.py" -v`. It checks initialization, reinitialization, rollback, unsafe versions, foreign keys and settings. Experiment with a new path; do not edit the active database's version or disable foreign keys. Close the practice terminal when done or restore its prior environment.
