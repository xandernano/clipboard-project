# Test configuration and database startup without any network access or real secrets.

"""Synthetic, offline tests for M01 and M06 foundation. unittest/pytest compatible."""
import sqlite3
import tempfile
import unittest
from pathlib import Path

from backend.clipboard_reconcile.database import (
    SchemaError, connect_database, initialize_database,
)
from backend.clipboard_reconcile.settings import ConfigurationError, Settings


class SettingsTests(unittest.TestCase):
    def test_defaults_are_offline(self):
        settings = Settings.from_env({})
        self.assertEqual(settings.database_path, Path("state/reconciliation.sqlite3"))
        self.assertFalse(settings.crm_configured)
        self.assertFalse(settings.gemini_configured)

    def test_secret_repr_and_config_readiness(self):
        settings = Settings.from_env({
            "CRM_API_BASE_URL": "https://example.test/api/",
            "CRM_API_TOKEN": "synthetic-secret",
            "GEMINI_API_KEY": "synthetic-key",
            "GEMINI_MODEL": "example-model",
        })
        self.assertTrue(settings.crm_configured)
        self.assertTrue(settings.gemini_configured)
        self.assertEqual(settings.crm_base_url, "https://example.test/api")
        self.assertNotIn("synthetic-secret", repr(settings))
        self.assertNotIn("synthetic-key", repr(settings))

    def test_invalid_remote_base_rejected(self):
        for base in ("http://example.test", "https://user:pass@example.test", "https://example.test/?token=x"):
            with self.subTest(base=base), self.assertRaises(ConfigurationError):
                Settings.from_env({"CRM_API_BASE_URL": base})


class DatabaseTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.settings = Settings(Path(self.directory.name) / "reconciliation.sqlite3")

    # Restarting the app must preserve the review history, not initialize an empty database over it.
    def test_initialize_and_restart_preserve_state(self):
        self.assertEqual(initialize_database(self.settings), 1)
        conn = connect_database(self.settings)
        try:
            self.assertEqual(conn.execute("PRAGMA foreign_keys").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            conn.execute("INSERT INTO operators VALUES (?,?,?,?,?,?,?,?)",
                         ("op", "Example", "fixture", "{}", 1, 1, "t", "t"))
        finally:
            conn.close()
        self.assertEqual(initialize_database(self.settings), 1)
        conn = connect_database(self.settings)
        try:
            self.assertEqual(conn.execute("SELECT count(*) FROM operators").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA user_version").fetchone()[0], 1)
        finally:
            conn.close()

    def test_unversioned_nonempty_database_refused(self):
        conn = connect_database(self.settings)
        conn.execute("CREATE TABLE existing (id TEXT PRIMARY KEY)")
        conn.close()
        with self.assertRaises(SchemaError):
            initialize_database(self.settings)

    def test_unknown_version_refused(self):
        conn = connect_database(self.settings)
        conn.execute("PRAGMA user_version=99")
        conn.close()
        with self.assertRaises(SchemaError):
            initialize_database(self.settings)

    # A broken migration must leave neither a partial schema nor a falsely updated version.
    def test_failed_schema_rolls_back(self):
        broken = Path(self.directory.name) / "invalid.sql"
        broken.write_text("CREATE TABLE first (id TEXT);\nCREATE TABLE bad bad SQL;\n", encoding="utf-8")
        with self.assertRaises(sqlite3.DatabaseError):
            initialize_database(self.settings, broken)
        conn = connect_database(self.settings)
        try:
            self.assertEqual(conn.execute("PRAGMA user_version").fetchone()[0], 0)
            self.assertIsNone(conn.execute("SELECT name FROM sqlite_master WHERE name='first'").fetchone())
        finally:
            conn.close()

    def test_foreign_key_integrity_enforced(self):
        initialize_database(self.settings)
        conn = connect_database(self.settings)
        try:
            with self.assertRaises(sqlite3.IntegrityError):
                conn.execute("INSERT INTO facilities VALUES (?,?,?,?,?,?)",
                             ("facility", "missing_operator", "key", "{}", "t", "t"))
        finally:
            conn.close()


if __name__ == "__main__":
    unittest.main()
