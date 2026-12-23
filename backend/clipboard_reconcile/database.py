"""SQLite foundation for the reviewed application contract v0.1."""
from pathlib import Path
import sqlite3

from .settings import Settings

# This version is the format of the local SQLite database, not the version of a matching rule.
SCHEMA_VERSION = 1
DEFAULT_SCHEMA = Path(__file__).resolve().parents[2] / "contracts" / "schema.sql"


class SchemaError(RuntimeError):
    """Database requires inspection or a supported migration."""


def connect_database(settings: Settings, *, check_same_thread: bool = True) -> sqlite3.Connection:
    settings.database_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.database_path, timeout=5.0, isolation_level=None, check_same_thread=check_same_thread)
    # Named columns make query results easier to understand; foreign keys prevent dangling evidence and decision records.
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


def _apply_schema(conn: sqlite3.Connection, script: str) -> None:
    # Keep the enclosing transaction: executescript() may implicitly commit.
    statement = ""
    for line in script.splitlines(keepends=True):
        statement += line
        if sqlite3.complete_statement(statement):
            conn.execute(statement)
            statement = ""
    if statement.strip():
        raise SchemaError("Incomplete SQL migration statement.")


def initialize_database(settings: Settings, schema_path: Path = DEFAULT_SCHEMA) -> int:
    """Create a new v1 database or safely leave an existing v1 database intact."""
    script = schema_path.read_text(encoding="utf-8")
    conn = connect_database(settings)
    try:
        # Reserve the write transaction while inspecting/initializing the database so two starts cannot race.
        conn.execute("BEGIN IMMEDIATE")
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        if version == SCHEMA_VERSION:
            conn.commit()
            return version
        # Never recreate a database just because its format is unfamiliar. A migration must be deliberate.
        if version != 0:
            raise SchemaError(f"Unsupported database schema version: {version}.")
        existing = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        ).fetchall()
        if existing:
            raise SchemaError("Unversioned, nonempty database; refusing to overwrite it.")
        _apply_schema(conn, script)
        conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")
        conn.commit()
        return SCHEMA_VERSION
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
